export const AFFIRMATION_CATEGORIES = [
  "general",
  "confidence",
  "discipline",
  "growth",
  "calm",
  "abundance",
] as const;

// Keep in sync with public.default_affirmations() (seeded for every new account).
export const STARTER_AFFIRMATIONS: { text: string; category: string }[] = [
  { text: "I am becoming the person I keep promising myself I'll be.", category: "growth" },
  { text: "I learn something every day, and it compounds.", category: "growth" },
  { text: "I do the work even when no one is watching.", category: "discipline" },
  { text: "Small actions, done daily, are building my future.", category: "discipline" },
  { text: "I trust myself to figure it out.", category: "confidence" },
  { text: "My voice and ideas are worth sharing.", category: "confidence" },
  { text: "I can slow down and still move forward.", category: "calm" },
  { text: "I respond with intention, not reaction.", category: "calm" },
  { text: "Opportunities find me because I am prepared.", category: "abundance" },
  { text: "I am grateful for what I have and open to more.", category: "abundance" },
  { text: "Today, I choose progress over perfection.", category: "general" },
  { text: "I am capable of hard things.", category: "general" },
  { text: "Mistakes are how I learn, not who I am.", category: "growth" },
  { text: "I keep my promises to myself, one small one at a time.", category: "discipline" },
  { text: "I show up as myself, and that is enough.", category: "confidence" },
  { text: "I can rest without earning it first.", category: "calm" },
  { text: "There is enough room for my success and others' too.", category: "abundance" },
  { text: "I am patient with myself while I grow.", category: "growth" },
  { text: "I finish what I start, even when it's messy.", category: "discipline" },
  { text: "I deserve the good things I am working toward.", category: "general" },
];

/** Deterministic pick for the day so the "daily" affirmation is stable. */
export function pickDaily<T>(items: T[], date = new Date()): T | null {
  if (!items.length) return null;
  const key = date.toISOString().slice(0, 10);
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}

/** Next random index that is never the current one when more than one exists. */
export function nextIndex(len: number, current: number, rand: () => number = Math.random): number {
  if (len <= 1) return 0;
  const step = 1 + Math.floor(rand() * (len - 1));
  return (Math.max(0, current) + step) % len;
}

export type ClipPlatform = "instagram" | "tiktok" | "youtube" | "other";

export function detectPlatform(url: string): ClipPlatform {
  const u = url.toLowerCase();
  if (u.includes("instagram.com")) return "instagram";
  if (u.includes("tiktok.com")) return "tiktok";
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube";
  return "other";
}

export function clipEmbedUrl(url: string): string | null {
  const ig = url.match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  if (ig) return `https://www.instagram.com/p/${ig[1]}/embed`;
  const tt = url.match(/tiktok\.com\/.*\/video\/(\d+)/);
  if (tt) return `https://www.tiktok.com/embed/v2/${tt[1]}`;
  const yt =
    url.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{6,})/) ||
    url.match(/[?&]v=([A-Za-z0-9_-]{6,})/) ||
    url.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  return null;
}
