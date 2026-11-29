// Pure helpers for the Study pack workspace: summary formatting, transcript search, and back navigation.

// Runs the independent Study Pack extras (summary, flashcards, workbook) side by side.
// One failing step never stops the others.
export type PackTask<T = unknown> = { key: string; run: () => Promise<T> };
export type PackResult = { key: string; ok: boolean; value?: unknown; error?: string };

export async function runPackTasks(
  tasks: PackTask[],
  onSettled?: (r: PackResult) => void,
): Promise<PackResult[]> {
  return Promise.all(
    tasks.map(async (t) => {
      let r: PackResult;
      try {
        r = { key: t.key, ok: true, value: await t.run() };
      } catch (e) {
        r = { key: t.key, ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
      }
      onSettled?.(r);
      return r;
    }),
  );
}

/** Honest end-of-run wording: never says "ready" for parts that failed. */
export function packOutcomeMessage(outcomes: { name: string; ok: boolean }[]): { tone: "success" | "partial" | "error"; text: string } {
  const ok = outcomes.filter((o) => o.ok).map((o) => o.name);
  const bad = outcomes.filter((o) => !o.ok).map((o) => o.name);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!bad.length) return { tone: "success", text: "Your study pack is ready." };
  if (!ok.length) return { tone: "error", text: "We couldn't build your study pack. Try again." };
  return {
    tone: "partial",
    text: `${cap(list(ok.map((n) => `your ${n}`)))} ${ok.length > 1 ? "are" : "is"} ready. The ${list(bad)} ${bad.length > 1 ? "need" : "needs"} another try.`,
  };
}

export type SummaryPoint = {
  title: string | null;
  body: string;
};

export type ParsedSummary = {
  overview: string[];
  keyPoints: SummaryPoint[];
  takeaway: string | null;
};

/**
 * Format a stored plain-text summary into readable paragraphs and key points
 * without inventing or rewriting any content.
 */
export function parseSummary(raw: string): ParsedSummary {
  const text = raw.trim();
  if (!text) return { overview: [], keyPoints: [], takeaway: null };

  const lines = text.split(/\r?\n/);
  const overview: string[] = [];
  const keyPoints: SummaryPoint[] = [];
  let takeaway: string | null = null;
  let section: "overview" | "points" | "takeaway" = "overview";
  let paraBuf: string[] = [];

  const flushPara = () => {
    if (!paraBuf.length) return;
    const joined = paraBuf.join(" ").trim();
    paraBuf = [];
    if (!joined) return;
    if (section === "takeaway") {
      takeaway = takeaway ? `${takeaway} ${joined}` : joined;
    } else {
      overview.push(joined);
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushPara();
      continue;
    }

    const overviewMatch = line.match(/^overview\s*:\s*(.*)$/i);
    if (overviewMatch) {
      flushPara();
      section = "overview";
      if (overviewMatch[1]?.trim()) paraBuf.push(overviewMatch[1].trim());
      continue;
    }

    if (/^(key\s+(points|ideas|takeaways)|highlights)\s*:?$/i.test(line)) {
      flushPara();
      section = "points";
      continue;
    }

    const takeawayMatch = line.match(/^(key\s+)?takeaway\s*:\s*(.*)$/i);
    if (takeawayMatch) {
      flushPara();
      section = "takeaway";
      if (takeawayMatch[2]?.trim()) paraBuf.push(takeawayMatch[2].trim());
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      flushPara();
      section = "points";
      const content = (bulletMatch[1] ?? "").trim();
      if (!content) continue;
      // Split bold/colon-prefixed bullet ("Title: body") only when clearly structured.
      const colonMatch = content.match(/^\*{0,2}([^:*]{3,70})\*{0,2}\s*:\s+(.+)$/);
      if (colonMatch && colonMatch[1] && colonMatch[2]) {
        keyPoints.push({ title: colonMatch[1].trim(), body: colonMatch[2].trim() });
      } else {
        keyPoints.push({ title: null, body: content });
      }
      continue;
    }

    if (section === "points" && keyPoints.length > 0) {
      // Continuation line of the last bullet or trailing paragraph.
      const last = keyPoints[keyPoints.length - 1];
      if (last) last.body = `${last.body} ${line}`;
    } else {
      paraBuf.push(line);
    }
  }
  flushPara();

  return { overview, keyPoints, takeaway };
}

export type TranscriptParagraph = {
  index: number;
  timestamp: string | null;
  text: string;
};

const TS_RE = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.*)$/;

/**
 * Split stored transcript text into readable paragraphs.
 * Preserves real timestamps only if the stored transcript includes them.
 */
export function splitTranscript(raw: string): TranscriptParagraph[] {
  const clean = raw.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];

  const blocks = clean.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const items: TranscriptParagraph[] = [];

  for (const block of blocks) {
    // If a block has multiple timestamped lines, split by line so each timestamp stays intact.
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const hasLineTimestamps = lines.length > 1 && lines.filter((l) => TS_RE.test(l)).length >= 2;
    if (hasLineTimestamps) {
      for (const l of lines) {
        const m = l.match(TS_RE);
        items.push({
          index: items.length,
          timestamp: m?.[1] ?? null,
          text: (m?.[2] ?? l).trim(),
        });
      }
      continue;
    }

    const joined = lines.join(" ");
    const m = joined.match(TS_RE);
    if (m && m[1] && m[2]) {
      items.push({ index: items.length, timestamp: m[1], text: m[2].trim() });
      continue;
    }

    // Break very long single-block transcripts into comfortable ~450-char paragraphs at sentence boundaries.
    if (joined.length > 550) {
      const sentences = joined.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [joined];
      let buf = "";
      for (const s of sentences) {
        if (buf && buf.length + s.length > 460) {
          items.push({ index: items.length, timestamp: null, text: buf.trim() });
          buf = s;
        } else {
          buf += s;
        }
      }
      if (buf.trim()) items.push({ index: items.length, timestamp: null, text: buf.trim() });
    } else {
      items.push({ index: items.length, timestamp: null, text: joined });
    }
  }

  return items;
}

export type HighlightPart = { text: string; match: boolean };

export function highlightText(text: string, query: string): HighlightPart[] {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: HighlightPart[] = [];
  let cursor = 0;
  let idx = lower.indexOf(needle, cursor);
  while (idx !== -1) {
    if (idx > cursor) parts.push({ text: text.slice(cursor, idx), match: false });
    parts.push({ text: text.slice(idx, idx + needle.length), match: true });
    cursor = idx + needle.length;
    idx = lower.indexOf(needle, cursor);
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

export function searchTranscript(paragraphs: TranscriptParagraph[], query: string): {
  results: TranscriptParagraph[];
  matchCount: number;
} {
  const q = query.trim().toLowerCase();
  if (!q) return { results: paragraphs, matchCount: 0 };
  let matchCount = 0;
  const results: TranscriptParagraph[] = [];
  for (const p of paragraphs) {
    const lower = p.text.toLowerCase();
    let pos = 0;
    let count = 0;
    while ((pos = lower.indexOf(q, pos)) !== -1) {
      count++;
      pos += q.length;
    }
    if (count > 0) {
      matchCount += count;
      results.push(p);
    }
  }
  return { results, matchCount };
}

export type BackTarget = {
  to: "/library" | "/quizzes" | "/flashcards" | "/workbooks" | "/teach" | "/dashboard" | "/map" | "/progress";
  label: string;
};

export function resolveBackTarget(from?: string): BackTarget {
  switch (from) {
    case "quizzes":
      return { to: "/quizzes", label: "Back to Quizzes" };
    case "flashcards":
      return { to: "/flashcards", label: "Back to Flashcards" };
    case "workbooks":
      return { to: "/workbooks", label: "Back to Workbooks" };
    case "teach":
      return { to: "/teach", label: "Back to Teach" };
    case "dashboard":
      return { to: "/dashboard", label: "Back to Home" };
    case "map":
      return { to: "/map", label: "Back to Learning Map" };
    case "progress":
      return { to: "/progress", label: "Back to Progress" };
    case "library":
    default:
      return { to: "/library", label: "Back to Library" };
  }
}