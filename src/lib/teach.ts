// Pure Teach helpers shared by browser and server.

export const TEACH_ANSWER_MAX = 4000;
export const TEACH_CHUNK_SIZE = 1200;

export type TeachPassage = { n: number; text: string };
export type TeachRevisit = { point: string; kind: "missing" | "contradicts" | "unclear_in_source"; passages: number[] };
export type TeachFeedback = { well: string[]; revisit: TeachRevisit[]; follow_up: string };

/** Approximately three to five sections, scaled by source length. */
export function sectionCountFor(chars: number): number {
  if (chars < 6000) return 3;
  if (chars < 20000) return 4;
  return 5;
}

/** Stable short fingerprint of the source text, so sections are reused until the text changes. */
export function contentVersion(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length}-${(h >>> 0).toString(16)}`;
}

/** Splits source text into numbered passages on paragraph/sentence boundaries. */
export function chunkSource(text: string, size = TEACH_CHUNK_SIZE): TeachPassage[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  const out: TeachPassage[] = [];
  let i = 0;
  while (i < clean.length) {
    let end = Math.min(clean.length, i + size);
    if (end < clean.length) {
      const slice = clean.slice(i, end);
      const brk = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(". "));
      if (brk > size * 0.5) end = i + brk + 1;
    }
    const t = clean.slice(i, end).trim();
    if (t) out.push({ n: out.length + 1, text: t });
    i = end;
  }
  return out;
}

/** Keeps only citations that point at passages actually linked to the section. */
export function filterCitations(feedback: TeachFeedback, allowed: number[]): TeachFeedback {
  const ok = new Set(allowed);
  return {
    well: feedback.well.map((s) => s.trim()).filter(Boolean).slice(0, 5),
    revisit: feedback.revisit
      .filter((r) => r.point?.trim())
      .slice(0, 5)
      .map((r) => ({ ...r, point: r.point.trim(), passages: [...new Set(r.passages)].filter((n) => ok.has(n)) })),
    follow_up: feedback.follow_up.trim(),
  };
}

type AttemptLike = { section_id: string; status: string; feedback: unknown };

/** Practiced = at least one submitted explanation that received feedback. */
export function practicedSections(attempts: AttemptLike[]): Set<string> {
  const s = new Set<string>();
  for (const a of attempts) if (a.status === "submitted" && a.feedback) s.add(a.section_id);
  return s;
}

export function validateAnswer(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write your explanation first.";
  if (t.length > TEACH_ANSWER_MAX) return `Keep it under ${TEACH_ANSWER_MAX.toLocaleString()} characters.`;
  return null;
}
