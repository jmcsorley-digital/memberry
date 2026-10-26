export type ReviewFormat = "mcq" | "flip" | "truefalse" | "blank" | "typed";

export const FORMAT_LABEL: Record<ReviewFormat, string> = {
  mcq: "Multiple choice",
  flip: "Flashcard",
  truefalse: "True or false",
  blank: "Fill in the blank",
  typed: "Type your answer",
};

export const MASTERED_DAYS = 180;
export function isMastered(fsrsState: number, scheduledDays: number): boolean {
  return fsrsState === 2 && scheduledDays >= MASTERED_DAYS;
}

type FormatInput = { kind: "quiz" | "flashcard"; stability: number | null; reps: number; hasChoices: boolean; answer: string };

// Format gets harder as you know a card better.
export function pickFormat(c: FormatInput, rand = Math.random): ReviewFormat {
  const s = c.stability ?? 0;
  const blankable = blankWord(c.answer) !== null;
  if (c.kind === "flashcard") {
    if (s < 21) return "flip";
    return rand() < 0.6 ? "typed" : "flip";
  }
  if (!c.hasChoices) return s >= 21 ? "typed" : "flip";
  if (c.reps < 2 || s < 3) return "mcq";
  if (s < 21) {
    const r = rand();
    if (r < 0.4) return "truefalse";
    if (r < 0.75 && blankable) return "blank";
    return "mcq";
  }
  const r = rand();
  if (r < 0.6) return "typed";
  return blankable ? "blank" : "typed";
}

const STOP = new Set(["about", "their", "there", "which", "would", "could", "should", "these", "those", "where", "while", "because"]);

/** The longest meaningful word to hide, or null if none. */
export function blankWord(answer: string): string | null {
  const words = answer.match(/[A-Za-z][A-Za-z'-]{4,}/g) ?? [];
  const good = words.filter((w) => !STOP.has(w.toLowerCase()));
  if (good.length === 0 || answer.split(/\s+/).length < 3) return null;
  return good.sort((a, b) => b.length - a.length)[0];
}

export function blankOut(answer: string, word: string): string {
  return answer.replace(word, "_____");
}

/** True/false statement: real answer or a distractor, chosen randomly. */
export function buildTrueFalse(choices: string[], correctIndex: number, rand = Math.random) {
  const truthy = rand() < 0.5 || choices.length < 2;
  if (truthy) return { statement: choices[correctIndex], isTrue: true };
  const wrong = choices.filter((_, i) => i !== correctIndex);
  return { statement: wrong[Math.floor(rand() * wrong.length)], isTrue: false };
}

export function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Lenient match: ignores case/punctuation, allows small typos (~20%). */
export function fuzzyMatch(input: string, target: string): boolean {
  const a = normalize(input);
  const b = normalize(target);
  if (!a || !b) return false;
  if (a === b) return true;
  return levenshtein(a, b) / Math.max(a.length, b.length) <= 0.2;
}
