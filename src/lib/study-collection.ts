// Pure helpers shared by the Quizzes, Flashcards and Workbooks collection pages.

export type CollectionView = "grid" | "list";
export type CollectionSort = "added" | "edited" | "title";
export type CollectionQuery = { q: string; categories: string[]; topics: string[]; sort: CollectionSort };
export type Sortable = { title: string; category: string | null; topics: string[]; createdAt: string; editedAt?: string | null };

export function parseView(v: string | null | undefined): CollectionView {
  return v === "list" ? "list" : "grid";
}

/** Drop generated activity suffixes for display only ("X — flashcards" → "X"). */
export function displayTitle(title: string): string {
  const t = title.replace(/\s*[—–-]\s*(flashcards|workbook|quiz)\s*$/i, "").trim();
  return t || title;
}

export function filterAndSort<T extends Sortable>(items: T[], query: CollectionQuery): T[] {
  const s = query.q.trim().toLowerCase();
  const out = items.filter((i) =>
    (!query.categories.length || (i.category != null && query.categories.includes(i.category))) &&
    (!query.topics.length || i.topics.some((t) => query.topics.includes(t))) &&
    (!s || i.title.toLowerCase().includes(s) || i.topics.some((t) => t.toLowerCase().includes(s)) || (i.category ?? "").toLowerCase().includes(s)),
  );
  const by = query.sort;
  return out.sort((a, b) => {
    if (by === "title") return a.title.localeCompare(b.title);
    if (by === "edited") {
      const ea = a.editedAt ?? "", eb = b.editedAt ?? "";
      if (ea !== eb) return ea < eb ? 1 : -1;
    }
    return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.title.localeCompare(b.title);
  });
}

export type WorkbookProgress = { answered: number; total: number; status: "not-started" | "in-progress" | "completed"; nextPrompt: string | null; firstPrompt: string | null };

/** Progress is derived only from saved, non-empty responses to the workbook's current prompts. */
export function workbookProgress(fields: { key: string; title: string }[], responses: Record<string, string>): WorkbookProgress {
  const filled = (k: string) => (responses[k] ?? "").trim() !== "" && responses[k] !== "[]" && responses[k] !== "{}";
  const answered = fields.filter((f) => filled(f.key)).length;
  const total = fields.length;
  const next = fields.find((f) => !filled(f.key)) ?? null;
  const status = answered === 0 ? "not-started" : answered >= total ? "completed" : "in-progress";
  return { answered, total, status, nextPrompt: next?.title ?? null, firstPrompt: fields[0]?.title ?? null };
}

export function categoryCounts(items: Sortable[]) {
  const m = new Map<string, number>();
  for (const i of items) if (i.category) m.set(i.category, (m.get(i.category) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count }));
}
export function topicCounts(items: Sortable[]) {
  const m = new Map<string, number>();
  for (const i of items) for (const t of new Set(i.topics)) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count }));
}
