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
  { text: "I get a little better every time I try.", category: "growth" },
  { text: "I am curious, and curiosity takes me far.", category: "growth" },
  { text: "I welcome feedback because it helps me grow.", category: "growth" },
  { text: "Every lesson I learn makes the next one easier.", category: "growth" },
  { text: "I am allowed to outgrow old versions of myself.", category: "growth" },
  { text: "I choose what matters over what is easy.", category: "discipline" },
  { text: "I build habits that make my goals inevitable.", category: "discipline" },
  { text: "I can do this for just ten minutes, and ten minutes is enough to start.", category: "discipline" },
  { text: "I honor my plans, even on low-energy days.", category: "discipline" },
  { text: "I focus on the next right action.", category: "discipline" },
  { text: "I am proud of how far I have come.", category: "confidence" },
  { text: "I belong in the rooms I walk into.", category: "confidence" },
  { text: "I can handle whatever today brings.", category: "confidence" },
  { text: "I speak to myself with respect.", category: "confidence" },
  { text: "My effort is real, and it shows.", category: "confidence" },
  { text: "I breathe in calm and breathe out tension.", category: "calm" },
  { text: "I let go of what I can't control.", category: "calm" },
  { text: "I am safe to take things one step at a time.", category: "calm" },
  { text: "Quiet moments help me think clearly.", category: "calm" },
  { text: "I give myself permission to pause.", category: "calm" },
  { text: "I notice the good that is already here.", category: "abundance" },
  { text: "I attract people who lift me up.", category: "abundance" },
  { text: "What I learn, I can share, and sharing makes it grow.", category: "abundance" },
  { text: "I have more resources than I realize.", category: "abundance" },
  { text: "Good things are on their way to me.", category: "abundance" },
  { text: "I am worthy of rest, joy, and success.", category: "general" },
  { text: "I am exactly where I need to be to begin.", category: "general" },
  { text: "I can start again at any moment.", category: "general" },
  { text: "My best is enough, and it changes day to day.", category: "general" },
  { text: "I am building a life I'm excited to live.", category: "general" },
];

/** Deterministic pick for the day so the "daily" affirmation is stable. */
export function pickDaily<T>(items: T[], date = new Date()): T | null {
  if (!items.length) return null;
  const key = date.toISOString().slice(0, 10);
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}

export function localDayKey(date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Same order all day for the same person; a fresh order each local day. */
export function dailyShuffle<T extends { id: string }>(items: T[], seed: string, date = new Date()): T[] {
  const arr = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let h = 2166136261;
  for (const c of `${localDayKey(date)}|${seed}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rand = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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
