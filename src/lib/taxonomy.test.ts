import { describe, it, expect } from "vitest";
import { filterSources, mergeLinks, parseView } from "./taxonomy";

const rows = [
  { id: "a", title: "Banana", channel: null, created_at: "2026-01-01", category: "Science", format: "video" },
  { id: "b", title: "apple", channel: "Bob", created_at: "2026-03-01", category: null, format: "pdf" },
  { id: "c", title: "Cherry", channel: null, created_at: "2026-02-01", category: "Science", format: "pdf" },
];
const topics = new Map([["a", new Set(["t1"])], ["c", new Set(["t1", "t2"])]]);

describe("library taxonomy", () => {
  it("merge combines links without duplicates", () => {
    const links = [
      { video_id: "v1", tag_id: "old", source: "ai" },
      { video_id: "v2", tag_id: "old", source: "manual" },
      { video_id: "v1", tag_id: "new", source: "ai" },
    ];
    expect(mergeLinks(links, "old", "new")).toEqual([{ video_id: "v2", tag_id: "new", source: "manual" }]);
  });
  it("combines category, format and topic filters", () => {
    expect(filterSources(rows, { categories: ["Science"], formats: ["pdf"], topics: ["t1"] }, topics).map((r) => r.id)).toEqual(["c"]);
    expect(filterSources(rows, { categories: ["none"] }, topics).map((r) => r.id)).toEqual(["b"]);
  });
  it("sorts by recent, oldest and title", () => {
    expect(filterSources(rows, {}, topics).map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(filterSources(rows, { sort: "oldest" }, topics).map((r) => r.id)).toEqual(["a", "c", "b"]);
    expect(filterSources(rows, { sort: "title" }, topics).map((r) => r.id)).toEqual(["b", "a", "c"]);
  });
  it("defaults the view to grid", () => {
    expect(parseView(null)).toBe("grid");
    expect(parseView("list")).toBe("list");
  });
});
