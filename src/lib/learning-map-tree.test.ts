import { describe, expect, it } from "vitest";
import { buildTree, highlightTree, progressFor, UNCATEGORIZED_ID, type TreeInput } from "./learning-map-tree";

function input(over: Partial<TreeInput> = {}): TreeInput {
  return {
    videos: [
      { id: "v1", title: "Hormozi pricing", channel: "Alex Hormozi", kind: "youtube", category: "Business" },
      { id: "v2", title: "Pricing PDF", channel: null, kind: "pdf", category: "Business" },
      { id: "v3", title: "Loose notes", channel: "Someone", kind: "text", category: null },
    ],
    videoTags: [{ video_id: "v1", tag_id: "t1" }, { video_id: "v2", tag_id: "t1" }],
    tags: [{ id: "t1", label: "Pricing strategy" }],
    concepts: [{ id: "c1", tag_id: "t1", label: "Value anchoring", summary: null, video_ids: ["v1", "v2"] }],
    itemsByVideo: new Map([["v1", ["q1", "q2"]], ["v2", ["q2", "f1"]]]),
    itemState: new Map([
      ["q1", { mastered: true, due: false, started: true }],
      ["q2", { mastered: false, due: true, started: true }],
    ]),
    ...over,
  };
}

describe("learning map tree", () => {
  it("uses Library category labels, never creator names, as top-level branches", () => {
    const tree = buildTree(input());
    expect(tree.map((n) => n.label)).toEqual(["Business", "Uncategorized"]);
    expect(tree.some((n) => n.label === "Alex Hormozi")).toBe(false);
  });

  it("merges several sources with the same tag into one topic", () => {
    const topics = buildTree(input())[0].children;
    expect(topics).toHaveLength(1);
    expect(topics[0].sources.map((s) => s.id)).toEqual(["v1", "v2"]);
  });

  it("puts unclassified sources in an Uncategorized group", () => {
    const unc = buildTree(input()).find((n) => n.category === UNCATEGORIZED_ID)!;
    expect(unc.sources.map((s) => s.id)).toEqual(["v3"]);
    expect(unc.children).toHaveLength(0);
  });

  it("counts a shared study item once", () => {
    const p = progressFor(["v1", "v2"], input());
    expect(p.items).toBe(3);
    expect(p.mastered).toBe(1);
    expect(p.percent).toBe(33);
  });

  it("shows Not practiced yet instead of a percentage when nothing was reviewed", () => {
    const p = progressFor(["v1"], input({ itemState: new Map() }));
    expect(p.status).toBe("recommended");
    expect(p.percent).toBeNull();
  });

  it("more sources without practice never raise mastery", () => {
    const one = progressFor(["v1"], input({ itemState: new Map() }));
    const two = progressFor(["v1", "v2"], input({ itemState: new Map() }));
    expect(two.percent).toBe(one.percent);
  });

  it("keeps a practiced node In progress even when cards are due", () => {
    const p = progressFor(["v1"], input());
    expect(p.status).toBe("progress");
    expect(p.due).toBe(1);
  });

  it("calls a node Mastered only when every item is mastered", () => {
    const all = new Map([
      ["q1", { mastered: true, due: false, started: true }],
      ["q2", { mastered: true, due: false, started: true }],
    ]);
    expect(progressFor(["v1"], input({ itemState: all })).status).toBe("mastered");
  });

  it("highlights matches and opens the path to them without removing anything", () => {
    const tree = buildTree(input());
    const h = highlightTree(tree, "due");
    expect(h.matches).toEqual(new Set(["category:Business", "topic:Business:t1", "concept:c1"]));
    expect(h.openPath).toEqual(new Set(["category:Business", "topic:Business:t1"]));
    expect(tree.map((n) => n.label)).toEqual(["Business", "Uncategorized"]);
  });

  it("matches progress statuses and reports nothing when none match", () => {
    const tree = buildTree(input());
    expect(highlightTree(tree, "progress").matches.has("topic:Business:t1")).toBe(true);
    expect(highlightTree(tree, "mastered").matches.size).toBe(0);
    expect(highlightTree(tree, "all").matches.size).toBe(4);
  });
});

import { parseConcepts } from "./learning-map.functions";
describe("concept parsing", () => {
  it("accepts concepts grouped per topic", () => {
    const r = parseConcepts('[{"tag_id":"t1","concepts":[{"label":"A","summary":"s","sources":["v1"]}]}]');
    expect(r).toEqual([{ tag_id: "t1", label: "A", summary: "s", video_ids: ["v1"] }]);
  });
});
