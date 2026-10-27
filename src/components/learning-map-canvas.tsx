import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MapNode, MapStatus } from "@/lib/learning-map-tree";

export const STATUS_LABEL: Record<MapStatus, string> = {
  mastered: "Mastered",
  progress: "In progress",
  review: "Needs review",
  recommended: "Not practiced yet",
  new: "No study items yet",
};

const COL = 260;
const NODE_W = 200;
const NODE_H = 44;
const ROW = 58;
const LANE_GAP = 28;
const PAD = 24;
const MIN_Z = 0.5;
const MAX_Z = 2;

type Placed = { node: MapNode; x: number; y: number; depth: number; parent: Placed | null; hasKids: boolean; open: boolean };

/** Leaves take consecutive rows; parents sit at the middle of their children. */
export function layoutTree(roots: MapNode[], expanded: Set<string>) {
  const placed: Placed[] = [];
  let cursor = PAD;
  const lanes: { y: number; h: number; label: string }[] = [];
  const place = (n: MapNode, depth: number, parent: Placed | null): Placed => {
    const open = expanded.has(n.id);
    const me: Placed = { node: n, x: PAD + depth * COL, y: 0, depth, parent, hasKids: n.children.length > 0, open };
    placed.push(me);
    if (open && n.children.length) {
      const kids = n.children.map((c) => place(c, depth + 1, me));
      me.y = (kids[0].y + kids[kids.length - 1].y) / 2;
    } else {
      me.y = cursor;
      cursor += ROW;
    }
    return me;
  };
  for (const r of roots) {
    const start = cursor;
    place(r, 0, null);
    lanes.push({ y: start - LANE_GAP / 2 + 6, h: cursor - start + LANE_GAP / 2 - 6, label: r.label });
    cursor += LANE_GAP;
  }
  const maxDepth = Math.max(0, ...placed.map((p) => p.depth));
  return { placed, lanes, width: PAD * 2 + maxDepth * COL + NODE_W, height: Math.max(cursor, 200) };
}

const statusTone: Record<MapStatus, string> = {
  mastered: "fill-chart-2",
  progress: "fill-chart-1",
  review: "fill-primary",
  recommended: "fill-muted-foreground",
  new: "fill-muted-foreground",
};

type Props = {
  roots: MapNode[];
  expanded: Set<string>;
  onToggle: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function LearningMapCanvas({ roots, expanded, onToggle, selectedId, onSelect }: Props) {
  const { placed, lanes, width, height } = useMemo(() => layoutTree(roots, expanded), [roots, expanded]);
  const wrap = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);

  const fit = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    // Never shrink below a readable size; pan to see the rest.
    const z = Math.min(1.1, Math.max(0.85, Math.min(el.clientWidth / width, el.clientHeight / height)));
    setView({ x: Math.max(8, (el.clientWidth - width * z) / 2), y: 8, z });
  }, [width, height]);

  useEffect(() => { fit(); }, [roots.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = (next: number, px: number, py: number) => {
    const v = viewRef.current;
    const z = Math.min(MAX_Z, Math.max(MIN_Z, next));
    const k = z / v.z;
    setView({ z, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
        zoomAt(viewRef.current.z * Math.exp(-dy * 0.004), e.clientX - r.left, e.clientY - r.top);
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const center = () => {
    const el = wrap.current!;
    return [el.clientWidth / 2, el.clientHeight / 2] as const;
  };

  return (
    <div className="relative overflow-hidden rounded-xl border bg-card">
      <div
        ref={wrap}
        className="h-[min(70vh,720px)] min-h-[420px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.px, dy = e.clientY - d.py;
          if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
          setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy }));
        }}
        onPointerUp={() => { drag.current = null; }}
      >
        <div className="relative origin-top-left" style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          <svg width={width} height={height} className="absolute inset-0" aria-hidden>
            {lanes.length > 1 && lanes.map((l, i) => (
              <rect key={i} x={4} y={l.y} width={width - 8} height={l.h} rx={14} className={i % 2 ? "fill-muted/40" : "fill-accent/30"} />
            ))}
            {placed.filter((p) => p.parent).map((p) => {
              const a = p.parent!;
              const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = p.x, y2 = p.y + NODE_H / 2;
              const mx = (x1 + x2) / 2;
              return (
                <g key={`e-${p.node.id}`}>
                  <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 6},${y2}`} fill="none" strokeWidth={1.5} className="stroke-border" />
                  <path d={`M${x2 - 8},${y2 - 4} L${x2 - 2},${y2} L${x2 - 8},${y2 + 4}`} fill="none" strokeWidth={1.5} className="stroke-muted-foreground/60" />
                </g>
              );
            })}
          </svg>
          {placed.map((p) => {
            const n = p.node;
            const sel = n.id === selectedId;
            return (
              <div key={n.id} className="absolute flex items-center" style={{ left: p.x, top: p.y, width: NODE_W + 28, height: NODE_H }}>
                <button
                  type="button"
                  onClick={() => { if (!drag.current?.moved) onSelect(n.id); }}
                  aria-pressed={sel}
                  title={n.label}
                  className={cn(
                    "flex h-full items-center gap-2 rounded-full border px-3 text-left text-sm shadow-sm transition-colors",
                    n.level === "category" ? "bg-primary/10 font-semibold" : n.level === "topic" ? "bg-card font-medium" : "bg-secondary/60",
                    sel ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-primary/50",
                  )}
                  style={{ width: NODE_W }}
                >
                  <svg width="8" height="8" aria-hidden><circle cx="4" cy="4" r="4" className={statusTone[n.progress.status]} /></svg>
                  <span className="min-w-0 flex-1 truncate">{n.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{n.sources.length}</span>
                </button>
                {p.hasKids && (
                  <button
                    type="button"
                    onClick={() => onToggle(n.id)}
                    aria-expanded={p.open}
                    aria-label={`${p.open ? "Collapse" : "Expand"} ${n.label}`}
                    className="ml-1 flex h-6 w-6 items-center justify-center rounded-full border bg-card text-muted-foreground hover:text-foreground"
                  >
                    {p.open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="absolute bottom-3 right-3 flex gap-1 rounded-lg border bg-card/90 p-1 shadow-sm">
        <Button size="icon" variant="ghost" aria-label="Zoom in" onClick={() => zoomAt(view.z * 1.2, ...center())}><ZoomIn className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" aria-label="Zoom out" onClick={() => zoomAt(view.z / 1.2, ...center())}><ZoomOut className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" onClick={fit}><Maximize className="h-4 w-4" />Fit to view</Button>
      </div>
    </div>
  );
}
