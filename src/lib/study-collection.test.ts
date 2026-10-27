import { describe, expect, it } from "vitest";
import { displayTitle, filterAndSort, parseView, workbookProgress } from "./study-collection";

const items = [
  { title: "Beta", category: "Business", topics: ["sales"], createdAt: "2026-01-02", editedAt: "2026-03-01" },
  { title: "Alpha", category: "Health", topics: ["sleep"], createdAt: "2026-01-03", editedAt: null },
  { title: "Gamma", category: "Business", topics: ["pricing", "sales"], createdAt: "2026-01-01", editedAt: "2026-04-01" },
];
const q = { q: "", categories: [], topics: [], sort: "added" as const };

describe("study collections", () => {
  it("sorts by most recently added by default", () => expect(filterAndSort(items, q).map((i) => i.title)).toEqual(["Alpha", "Beta", "Gamma"]));
  it("sorts by recently edited, then added", () => expect(filterAndSort(items, { ...q, sort: "edited" }).map((i) => i.title)).toEqual(["Gamma", "Beta", "Alpha"]));
  it("filters by category and topic together", () => expect(filterAndSort(items, { ...q, categories: ["Business"], topics: ["pricing"] }).map((i) => i.title)).toEqual(["Gamma"]));
  it("searches titles and topics", () => expect(filterAndSort(items, { ...q, q: "sleep" }).map((i) => i.title)).toEqual(["Alpha"]));
  it("defaults to grid view", () => { expect(parseView(null)).toBe("grid"); expect(parseView("list")).toBe("list"); });
  it("hides generated suffixes for display only", () => { expect(displayTitle("My talk — flashcards")).toBe("My talk"); expect(displayTitle("Plain")).toBe("Plain"); });
  it("derives workbook progress only from saved answers", () => {
    const f = [{ key: "a", title: "A?" }, { key: "b", title: "B?" }];
    expect(workbookProgress(f, {})).toMatchObject({ answered: 0, status: "not-started", nextPrompt: "A?" });
    expect(workbookProgress(f, { a: "yes", b: "  " })).toMatchObject({ answered: 1, status: "in-progress", nextPrompt: "B?" });
    expect(workbookProgress(f, { a: "x", b: "y" })).toMatchObject({ status: "completed", nextPrompt: null });
  });
});
