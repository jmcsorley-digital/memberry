// Shared category/tag rules for source classification (browser + server).

export const CATEGORIES = [
  "Business",
  "Marketing & sales",
  "Technology",
  "Science",
  "Health & fitness",
  "Learning & study",
  "Personal development",
  "Finance",
  "Arts & culture",
  "History & society",
  "Language",
  "Spirituality",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
}

export const MAX_TAGS = 5;

/** A person's own category labels in display order; falls back to the defaults. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function loadCategoryLabels(client: any, userId?: string): Promise<string[]> {
  let q = client.from("categories").select("label, sort_order").order("sort_order").order("label");
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  const labels = ((data ?? []) as { label: string }[]).map((r) => r.label);
  return labels.length ? labels : [...CATEGORIES];
}

/** Labels that describe the medium or nothing at all. */
const GENERIC = new Set([
  "video", "videos", "pdf", "document", "text", "content", "markdown", "article", "source", "interesting",
  "misc", "miscellaneous", "general", "other", "notes", "youtube", "podcast", "tutorial", "lesson", "learning",
]);

export function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

/** Meaning key used to reuse an existing tag instead of creating a near-duplicate. */
export function tagKey(label: string): string {
  return slugify(label)
    .split("-")
    .filter((w) => w && !["skills", "skill", "basics", "the", "and", "of", "101"].includes(w))
    .map((w) => (w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .join("-");
}

export function cleanLabel(label: string): string {
  const t = label.replace(/\s+/g, " ").trim().slice(0, 40);
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

export function isGenericTag(label: string): boolean {
  const k = slugify(label);
  return !k || GENERIC.has(k) || GENERIC.has(k.replace(/-/g, ""));
}

/** Clean, dedupe and map model tags onto existing tags where the meaning matches. */
export function resolveTags(
  proposed: string[],
  existing: { id: string; label: string; slug: string }[],
): { label: string; slug: string; existingId?: string }[] {
  const byKey = new Map<string, { id: string; label: string; slug: string }>();
  for (const e of existing) {
    const k = tagKey(e.label) || tagKey(e.slug);
    if (k && !byKey.has(k)) byKey.set(k, e);
  }
  const out: { label: string; slug: string; existingId?: string }[] = [];
  const seen = new Set<string>();
  for (const raw of proposed) {
    const label = cleanLabel(raw);
    if (!label || isGenericTag(label)) continue;
    const key = tagKey(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const match = byKey.get(key);
    out.push(match ? { label: match.label, slug: match.slug, existingId: match.id } : { label, slug: slugify(label) });
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** Minimum usable text before we try to classify. */
export const MIN_CLASSIFY_CHARS = 200;
