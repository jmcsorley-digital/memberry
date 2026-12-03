// Pure builder for the Learning Map tree: Category → Topic (Library tag) → Concept.
// Categories and topics come straight from Library classification so both views always agree.
import { CATEGORIES } from "@/lib/classification";

export const UNCATEGORIZED_ID = "uncategorized";

/** How far along a node is. Cards due for review are a separate count (`due`), not a status,
 *  so a topic can be "In progress" and have cards due at the same time. */
export type MapStatus = "mastered" | "progress" | "recommended" | "new";

/** Map filters: a progress status, or "due" for anything with cards due now. */
export type MapFilter = "all" | "mastered" | "progress" | "due" | "recommended";

export type ItemState = { mastered: boolean; due: boolean; started: boolean };

export type NodeProgress = {
  status: MapStatus;
  items: number;
  started: number;
  mastered: number;
  due: number;
  /** Percent mastered, or null when nothing has been practiced yet. */
  percent: number | null;
};

export type MapSource = { id: string; title: string | null; channel: string | null; kind: string | null };

export type MapNode = {
  id: string;
  level: "category" | "topic" | "concept";
  label: string;
  summary: string | null;
  category: string;
  tagId: string | null;
  sources: MapSource[];
  progress: NodeProgress;
  children: MapNode[];
};

export type TreeInput = {
  /** The person's category labels in order; defaults to the starter list. */
  categories?: readonly string[];
  videos: (MapSource & { category: string | null })[];
  videoTags: { video_id: string; tag_id: string }[];
  tags: { id: string; label: string }[];
  concepts: { id: string; tag_id: string; label: string; summary: string | null; video_ids: string[] }[];
  /** Study item ids (quiz questions + flashcards) per source. */
  itemsByVideo: Map<string, string[]>;
  itemState: Map<string, ItemState>;
};

/** Aggregate over unique item ids, so items linked to several nodes never count twice. */
export function progressFor(videoIds: Iterable<string>, input: Pick<TreeInput, "itemsByVideo" | "itemState">): NodeProgress {
  const ids = new Set<string>();
  for (const v of videoIds) for (const i of input.itemsByVideo.get(v) ?? []) ids.add(i);
  let started = 0, mastered = 0, due = 0;
  for (const id of ids) {
    const s = input.itemState.get(id);
    if (!s) continue;
    if (s.started) started++;
    if (s.mastered) mastered++;
    if (s.due) due++;
  }
  const items = ids.size;
  let status: MapStatus;
  if (items === 0) status = "new";
  else if (started === 0) status = "recommended";
  else if (mastered === items) status = "mastered";
  else status = "progress";
  return { status, items, started, mastered, due, percent: started === 0 ? null : Math.round((mastered / items) * 100) };
}

export function categoryOf(raw: string | null, list: readonly string[] = CATEGORIES): string {
  return raw && list.includes(raw) ? raw : UNCATEGORIZED_ID;
}

export function buildTree(input: TreeInput): MapNode[] {
  const tagLabel = new Map(input.tags.map((t) => [t.id, t.label] as const));
  const tagsByVideo = new Map<string, string[]>();
  for (const vt of input.videoTags) {
    if (!tagLabel.has(vt.tag_id)) continue;
    const l = tagsByVideo.get(vt.video_id) ?? [];
    l.push(vt.tag_id);
    tagsByVideo.set(vt.video_id, l);
  }
  const conceptsByTag = new Map<string, TreeInput["concepts"]>();
  for (const c of input.concepts) {
    const l = conceptsByTag.get(c.tag_id) ?? [];
    l.push(c);
    conceptsByTag.set(c.tag_id, l);
  }
  const videoById = new Map(input.videos.map((v) => [v.id, v] as const));
  const src = (v: MapSource): MapSource => ({ id: v.id, title: v.title, channel: v.channel, kind: v.kind });

  const list = input.categories ?? CATEGORIES;
  const order = [...list, UNCATEGORIZED_ID];
  const out: MapNode[] = [];
  for (const cat of order) {
    const vids = input.videos.filter((v) => categoryOf(v.category, list) === cat);
    if (vids.length === 0) continue;
    const label = cat === UNCATEGORIZED_ID ? "Uncategorized" : cat;
    const topics: MapNode[] = [];
    if (cat !== UNCATEGORIZED_ID) {
      const byTag = new Map<string, string[]>();
      for (const v of vids) for (const t of tagsByVideo.get(v.id) ?? []) {
        const l = byTag.get(t) ?? [];
        l.push(v.id);
        byTag.set(t, l);
      }
      for (const [tagId, tv] of byTag) {
        const inTopic = new Set(tv);
        const concepts: MapNode[] = (conceptsByTag.get(tagId) ?? [])
          .map((c) => {
            const cv = c.video_ids.filter((id) => inTopic.has(id));
            return {
              id: `concept:${c.id}`, level: "concept" as const, label: c.label, summary: c.summary,
              category: cat, tagId, sources: cv.map((id) => src(videoById.get(id)!)),
              progress: progressFor(cv, input), children: [],
            };
          })
          .filter((c) => c.sources.length > 0);
        topics.push({
          id: `topic:${cat}:${tagId}`, level: "topic", label: tagLabel.get(tagId)!, summary: null,
          category: cat, tagId, sources: tv.map((id) => src(videoById.get(id)!)),
          progress: progressFor(tv, input), children: concepts,
        });
      }
      topics.sort((a, b) => b.sources.length - a.sources.length || a.label.localeCompare(b.label));
    }
    out.push({
      id: `category:${cat}`, level: "category", label, summary: null, category: cat, tagId: null,
      sources: vids.map(src), progress: progressFor(vids.map((v) => v.id), input), children: topics,
    });
  }
  return out;
}

export function matchesFilter(n: MapNode, filter: MapFilter): boolean {
  if (filter === "all") return true;
  if (filter === "due") return n.progress.due > 0;
  return n.progress.status === filter;
}

export type FilterHighlight = {
  /** Nodes that match; everything else is shown faded rather than hidden. */
  matches: Set<string>;
  /** Nodes with a matching descendant, to expand so every match is visible. */
  openPath: Set<string>;
};

export function highlightTree(nodes: MapNode[], filter: MapFilter): FilterHighlight {
  const matches = new Set<string>();
  const openPath = new Set<string>();
  const walk = (n: MapNode): boolean => {
    let below = false;
    for (const c of n.children) if (walk(c)) below = true;
    if (below) openPath.add(n.id);
    const hit = matchesFilter(n, filter);
    if (hit) matches.add(n.id);
    return hit || below;
  };
  for (const n of nodes) walk(n);
  return { matches, openPath };
}
