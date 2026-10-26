// SM-2 spaced repetition scheduling.
export type SM2Input = { easeFactor: number; interval: number; result: "got_it" | "missed_it" };
export type SM2Output = { easeFactor: number; interval: number; status: "learning" | "review" };

export function sm2(inp: SM2Input): SM2Output {
  let { easeFactor, interval } = inp;
  if (inp.result === "missed_it") {
    return { easeFactor: Math.max(1.3, easeFactor - 0.2), interval: 1, status: "learning" };
  }
  if (interval === 0) interval = 1;
  else if (interval === 1) interval = 6;
  else interval = Math.round(interval * easeFactor);
  easeFactor = Math.min(easeFactor + 0.1, 3.0);
  return { easeFactor, interval, status: "review" };
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1) || null;
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const parts = u.pathname.split("/");
      const i = parts.findIndex((p) => p === "embed" || p === "shorts");
      if (i >= 0 && parts[i + 1]) return parts[i + 1];
    }
    return null;
  } catch {
    return null;
  }
}

export function youtubeThumbnail(videoId: string, quality: "hq" | "mq" = "hq"): string {
  return `https://img.youtube.com/vi/${videoId}/${quality}default.jpg`;
}

export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${videoId}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// Estimate how many questions a video deserves from its transcript.
// Spoken word rate ~150 wpm; YouTube talk carries intros, sponsor reads and
// repetition, so discount ~20% to get "effective content minutes".
const WORDS_PER_MINUTE = 150;
const FILLER_DISCOUNT = 0.8;
const MINUTES_PER_QUESTION = 2;

export function estimateQuestionTarget(transcript: string): {
  words: number;
  spokenMinutes: number;
  effectiveMinutes: number;
  target: number;
} {
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  const spokenMinutes = words / WORDS_PER_MINUTE;
  const effectiveMinutes = spokenMinutes * FILLER_DISCOUNT;
  const raw = Math.round(effectiveMinutes / MINUTES_PER_QUESTION);
  const target = Math.max(MIN_QUESTIONS, Math.min(25, raw));
  return {
    words,
    spokenMinutes: Math.round(spokenMinutes),
    effectiveMinutes: Math.round(effectiveMinutes),
    target,
  };
}

// Documents: roughly one question per ~600 words of real content (10% discount
// for headers, references, boilerplate), clamped to MIN_QUESTIONS–25.
export const MIN_QUESTIONS = 5;
const PDF_WORDS_PER_QUESTION = 600;
export function estimatePdfQuestionTarget(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const effective = words * 0.9;
  const target = Math.max(MIN_QUESTIONS, Math.min(25, Math.round(effective / PDF_WORDS_PER_QUESTION)));
  const minutes = Math.round(words / 230); // reading time
  return { words, spokenMinutes: minutes, effectiveMinutes: minutes, target };
}

export function isPdfSource(videoId: string | null | undefined): boolean {
  return !!videoId && videoId.startsWith("pdf:");
}

// Given the last review date (YYYY-MM-DD) and a cadence in days, return
// the next date the user should be nudged to review. If they've never
// reviewed, the answer is today.
export function nextReviewDate(lastReviewedOn: string | null, cadenceDays: number): string {
  if (!lastReviewedOn) return todayISO();
  const d = new Date(lastReviewedOn + "T00:00:00");
  d.setDate(d.getDate() + cadenceDays);
  return d.toISOString().slice(0, 10);
}
