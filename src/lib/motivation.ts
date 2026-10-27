export type Reminder = {
  id: string; url: string; platform: string; title: string | null; creator: string | null;
  takeaway: string | null; tags: string[]; is_favorite: boolean; video_id: string | null;
};

export const MOTIVATION_THEMES = ["discipline", "focus", "courage", "consistency", "perspective", "rest", "growth"];

/** The reminder text is the saved takeaway; never invented. */
export function reminderText(r: Pick<Reminder, "takeaway">): string | null {
  const t = r.takeaway?.trim();
  return t ? t : null;
}

/** Internal study pack wins; otherwise a safe http(s) link; otherwise none. */
export function reminderLink(r: Pick<Reminder, "url" | "video_id">):
  { kind: "internal"; id: string } | { kind: "external"; href: string } | null {
  if (r.video_id) return { kind: "internal", id: r.video_id };
  const u = r.url?.trim();
  if (!u) return null;
  try {
    const p = new URL(u);
    return p.protocol === "http:" || p.protocol === "https:" ? { kind: "external", href: p.href } : null;
  } catch { return null; }
}
