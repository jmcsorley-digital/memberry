export type Announcement = {
  id: string;
  title: string;
  summary: string;
  details: string;
  publishedAt: string; // ISO date
  expiresAt?: string; // ISO date
  active: boolean;
  link?: { label: string; to: string };
};

/** Central list of product updates. Only announce features that actually work. */
export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "2026-10-ask-memberry",
    title: "Ask Memberry is here",
    summary: "A study tutor that gives hints and cites your sources.",
    details:
      "Stuck on a question? Ask Memberry gives you a hint before revealing the answer, explains ideas using your own sources, and shows where each point came from. Open it from the sidebar or the Ask button on review cards and source pages.",
    publishedAt: "2026-10-26T00:00:00Z",
    expiresAt: "2026-12-25T00:00:00Z",
    active: true,
    link: { label: "Open Ask Memberry", to: "/agent" },
  },
];

export function pickAnnouncement(
  list: Announcement[],
  readIds: Iterable<string>,
  now: Date = new Date(),
): Announcement | null {
  const read = new Set(readIds);
  const t = now.getTime();
  const eligible = list.filter(
    (a) =>
      a.active &&
      !read.has(a.id) &&
      Date.parse(a.publishedAt) <= t &&
      (!a.expiresAt || Date.parse(a.expiresAt) > t),
  );
  eligible.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return eligible[0] ?? null;
}

export const readKey = (userId: string) => `memberry:announcements-read:${userId}`;

export function loadReadIds(userId: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(readKey(userId)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markRead(userId: string, id: string) {
  try {
    const ids = new Set(loadReadIds(userId));
    ids.add(id);
    localStorage.setItem(readKey(userId), JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}
