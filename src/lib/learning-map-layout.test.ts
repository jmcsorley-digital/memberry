import { describe, expect, it } from "vitest";
import { boundsOf, fitView, layoutMap, LAYOUT } from "./learning-map-layout";
import type { MapNode } from "./learning-map-tree";

const prog = { status: "new" as const, items: 0, started: 0, mastered: 0, due: 0, percent: null };
const mk = (id: string, level: MapNode["level"], label: string, children: MapNode[] = []): MapNode => ({
  id, level, label, summary: null, category: "c", tagId: null, sources: [], progress: prog, children,
});

const tree = [
  mk("c1", "category", "Business", [
    mk("t1", "topic", "Pricing", [mk("k1", "concept", "Anchoring"), mk("k2", "concept", "A very long concept label that wraps")]),
    mk("t2", "topic", "Offers"),
  ]),
  mk("c2", "category", "Health", Array.from({ length: 10 }, (_, i) => mk(`h${i}`, "topic", `Topic ${i}`))),
  mk("c3", "category", "Solo"),
];
const all = new Set(["c1", "t1", "c2"]);

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("learning map layout", () => {
  it("is deterministic", () => {
    expect(layoutMap(tree, all).nodes).toEqual(layoutMap(tree, all).nodes);
  });
  it("never overlaps node boxes, including uneven branches", () => {
    const { nodes } = layoutMap(tree, all, new Set(["c2"]));
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) expect(overlaps(nodes[i], nodes[j])).toBe(false);
  });
  it("wraps long labels onto extra lines", () => {
    const k2 = layoutMap(tree, all).byId.get("k2")!;
    expect(k2.lines).toBe(3);
    expect(k2.h).toBe(LAYOUT.height.three);
  });
  it("collapses large branches behind a show-more node", () => {
    const l = layoutMap(tree, all);
    expect(l.nodes.filter((n) => n.parentId === "c2" && n.kind === "node")).toHaveLength(LAYOUT.moreLimit);
    expect(l.byId.get("c2::more")!.hidden).toBe(4);
    expect(layoutMap(tree, all, new Set(["c2"])).byId.has("c2::more")).toBe(false);
  });
  it("bounds and fit cover only visible nodes", () => {
    const collapsed = layoutMap(tree, new Set());
    expect(collapsed.nodes).toHaveLength(3);
    expect(collapsed.bounds).toEqual(boundsOf(collapsed.nodes));
    const v = fitView(collapsed.bounds, 1200, 800);
    expect(v.z).toBeLessThanOrEqual(1.1);
    expect(v.z).toBeGreaterThanOrEqual(0.85);
  });
});
