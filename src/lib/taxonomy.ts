// Pure, browser-safe rules for the Library's categories/topics and filtering.

export type LibrarySort = "recent" | "oldest" | "title";
export type LibraryView = "grid" | "list";
export const VIEW_STORAGE_KEY = "memberry:library-view";
export const PAGE_SIZE = 24;

export function parseView(raw: string | null | undefined): LibraryView {
  return raw === "list" ? "list" : "grid";
}

/** Links a topic merge should create: source's videos not already on the target. */
export function mergeLinks(
  links: { video_id: string; tag_id: string; source: string }[],
  fromId: string,
  intoId: string,
): { video_id: string; tag_id: string; source: string }[] {
  const already = new Set(links.filter((l) => l.tag_id === intoId).map((l) => l.video_id));
  const out = new Map<string, { video_id: string; tag_id: string; source: string }>();
  for (const l of links) {
    if (l.tag_id !== fromId || already.has(l.video_id) || out.has(l.video_id)) continue;
    out.set(l.video_id, { video_id: l.video_id, tag_id: intoId, source: l.source });
  }
  return [...out.values()];
}

export type FilterableSource = {
  id: string;
  title: string | null;
  channel: string | null;
  created_at: string;
  category: string | null;
  format: string;
};

export type LibraryFilters = {
  q?: string;
  categories?: string[]; // "none" = Uncategorized
  topics?: string[];
  formats?: string[];
  sort?: LibrarySort;
};

export function filterSources<T extends FilterableSource>(
  rows: T[],
  f: LibraryFilters,
  topicsByVideo: Map<string, Set<string>>,
): T[] {
  const needle = (f.q ?? "").trim().toLowerCase();
  const cats = f.categories ?? [];
  const tops = f.topics ?? [];
  const fmts = f.formats ?? [];
  const out = rows.filter((r) => {
    if (needle && !`${r.title ?? ""} ${r.channel ?? ""}`.toLowerCase().includes(needle)) return false;
    if (cats.length && !cats.some((c) => (c === "none" ? !r.category : r.category === c))) return false;
    if (fmts.length && !fmts.includes(r.format)) return false;
    if (tops.length) {
      const have = topicsByVideo.get(r.id);
      if (!have || !tops.some((t) => have.has(t))) return false;
    }
    return true;
  });
  const sort = f.sort ?? "recent";
  return out.sort((a, b) => {
    if (sort === "title") return (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base" });
    const d = a.created_at.localeCompare(b.created_at);
    return sort === "oldest" ? d : -d;
  });
}
