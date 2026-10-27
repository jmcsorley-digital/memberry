// Deterministic left-to-right tidy-tree layout for the Learning Map.
// Pure: the same tree + expansion state always yields the same positions. No AI involvement.
import type { MapNode } from "@/lib/learning-map-tree";

export const LAYOUT = {
  col: 360,
  stagger: 22,
  gap: 18,
  bandGap: 44,
  pad: 32,
  moreLimit: 6,
  charsPerLine: { category: 16, topic: 18, concept: 18 },
  maxWidth: 300,
  width: { category: 210, topic: 220, concept: 220, more: 160 },
  height: { one: 46, two: 64, three: 82, category: 56, categoryTwo: 72 },
} as const;

export type LaidNode = {
  id: string;
  kind: "node" | "more";
  node: MapNode | null;
  /** Hidden children count for "more" placeholders. */
  hidden: number;
  parentId: string | null;
  depth: number;
  band: number;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: 1 | 2 | 3;
  hasKids: boolean;
  open: boolean;
};

export type LaidEdge = { id: string; from: string; to: string; band: number; d: string };

export type Bounds = { x: number; y: number; w: number; h: number };

export type MapLayout = { nodes: LaidNode[]; edges: LaidEdge[]; bounds: Bounds; byId: Map<string, LaidNode> };

export function sortSiblings(nodes: MapNode[]): MapNode[] {
  return [...nodes].sort((a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
}

export function labelLines(label: string, level: MapNode["level"]): 1 | 2 | 3 {
  const max = level === "category" ? 2 : 3;
  return Math.min(max, Math.max(1, Math.ceil(label.length / LAYOUT.charsPerLine[level]))) as 1 | 2 | 3;
}

function size(level: MapNode["level"] | "more", lines: 1 | 2 | 3, label = "") {
  let w: number = LAYOUT.width[level];
  if (level !== "more") {
    const over = label.length - LAYOUT.charsPerLine[level] * (level === "category" ? 2 : 3);
    if (over > 0) w = Math.min(LAYOUT.maxWidth, w + Math.ceil(over / 3) * 8);
  }
  if (level === "category") return { w, h: lines === 2 ? LAYOUT.height.categoryTwo : LAYOUT.height.category };
  return { w, h: lines === 3 ? LAYOUT.height.three : lines === 2 ? LAYOUT.height.two : LAYOUT.height.one };
}

export function layoutMap(roots: MapNode[], expanded: Set<string>, showAll: Set<string> = new Set()): MapLayout {
  const nodes: LaidNode[] = [];
  const colBottom: number[] = [];
  let cursor = LAYOUT.pad;

  const colX = (depth: number, index: number) =>
    LAYOUT.pad + depth * LAYOUT.col + (depth > 0 && index % 2 === 1 ? LAYOUT.stagger : 0);

  const shift = (from: number, dy: number) => {
    for (let i = from; i < nodes.length; i++) nodes[i].y += dy;
    for (let i = from; i < nodes.length; i++) {
      const n = nodes[i];
      colBottom[n.depth] = Math.max(colBottom[n.depth] ?? 0, n.y + n.h);
    }
    cursor += dy;
  };

  const place = (n: MapNode | null, more: { parentId: string; hidden: number } | null, depth: number, index: number, parentId: string | null, band: number): LaidNode => {
    const start = nodes.length;
    const lines = n ? labelLines(n.label, n.level) : 1;
    const { w, h } = size(n ? n.level : "more", lines, n?.label);
    const kids = n ? sortSiblings(n.children) : [];
    const open = !!n && expanded.has(n.id) && kids.length > 0;
    const me: LaidNode = {
      id: n ? n.id : `${more!.parentId}::more`,
      kind: n ? "node" : "more",
      node: n,
      hidden: more?.hidden ?? 0,
      parentId, depth, band,
      x: colX(depth, index), y: 0, w, h, lines,
      hasKids: kids.length > 0, open,
    };
    nodes.push(me);
    if (open) {
      const limit = showAll.has(n!.id) ? kids.length : LAYOUT.moreLimit;
      const visible = kids.slice(0, limit);
      const placed = visible.map((c, i) => place(c, null, depth + 1, i, me.id, band));
      if (kids.length > visible.length) placed.push(place(null, { parentId: me.id, hidden: kids.length - visible.length }, depth + 1, visible.length, me.id, band));
      const top = placed[0].y + placed[0].h / 2;
      const last = placed[placed.length - 1];
      me.y = (top + last.y + last.h / 2) / 2 - h / 2;
    } else {
      me.y = cursor;
      cursor += h + LAYOUT.gap;
    }
    // Keep same-column nodes from overlapping: push this subtree down if needed.
    const minY = colBottom[depth] === undefined ? -Infinity : colBottom[depth] + LAYOUT.gap;
    if (me.y < minY) {
      const dy = minY - me.y;
      me.y += 0; // shift handles it
      shift(start, dy);
    } else {
      colBottom[depth] = Math.max(colBottom[depth] ?? 0, me.y + h);
    }
    return me;
  };

  roots.forEach((r, band) => {
    if (band > 0) {
      const lowest = Math.max(cursor, ...colBottom.filter((v) => v !== undefined).map((v) => v + LAYOUT.gap));
      cursor = lowest + LAYOUT.bandGap;
      for (let d = 0; d < colBottom.length; d++) colBottom[d] = cursor - LAYOUT.gap;
    }
    place(r, null, 0, band, null, band);
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: LaidEdge[] = nodes
    .filter((n) => n.parentId)
    .map((n) => {
      const p = byId.get(n.parentId!)!;
      const x1 = p.x + p.w, y1 = p.y + p.h / 2, x2 = n.x, y2 = n.y + n.h / 2;
      const mx = x1 + (x2 - x1) * 0.5;
      return { id: `e:${n.id}`, from: p.id, to: n.id, band: n.band, d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` };
    });

  const bounds = boundsOf(nodes);
  return { nodes, edges, bounds, byId };
}

export function boundsOf(nodes: Pick<LaidNode, "x" | "y" | "w" | "h">[]): Bounds {
  if (nodes.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...nodes.map((n) => n.x));
  const y = Math.min(...nodes.map((n) => n.y));
  const r = Math.max(...nodes.map((n) => n.x + n.w));
  const b = Math.max(...nodes.map((n) => n.y + n.h));
  return { x, y, w: r - x, h: b - y };
}

/** Selected node, its ancestors and its direct children. */
export function branchOf(layout: MapLayout, id: string | null): Set<string> | null {
  if (!id || !layout.byId.has(id)) return null;
  const s = new Set<string>([id]);
  let p = layout.byId.get(id)!.parentId;
  while (p) { s.add(p); p = layout.byId.get(p)?.parentId ?? null; }
  for (const n of layout.nodes) if (n.parentId === id) s.add(n.id);
  return s;
}

/** Zoom/offset that frames the bounds inside a viewport, never below a readable zoom. */
export function fitView(b: Bounds, vw: number, vh: number, minZ = 0.85, maxZ = 1.1) {
  const margin = 24;
  const raw = Math.min((vw - margin * 2) / Math.max(1, b.w), (vh - margin * 2) / Math.max(1, b.h));
  const z = Math.min(maxZ, Math.max(minZ, raw));
  const fitsW = b.w * z <= vw - margin * 2;
  const fitsH = b.h * z <= vh - margin * 2;
  return {
    z,
    x: fitsW ? (vw - b.w * z) / 2 - b.x * z : margin - b.x * z,
    y: fitsH ? (vh - b.h * z) / 2 - b.y * z : margin - b.y * z,
  };
}
