// Recovers quiz questions from model text that didn't match the structured-output schema
// (e.g. wrapped in a code fence, a bare array, or a list when one question was asked for).

export type RawQuestion = {
  question_text: string;
  choices: string[];
  correct_index: number;
  distractor_kind: string;
  answer: string;
  talking_point: string;
};

function parseJson(text: string): unknown {
  const t = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  const candidates = [fenced?.[1], t];
  // Fall back to the outermost {...} or [...] span when prose surrounds the JSON.
  const firstBrace = t.search(/[[{]/);
  if (firstBrace !== -1) {
    const close = t[firstBrace] === "[" ? "]" : "}";
    const last = t.lastIndexOf(close);
    if (last > firstBrace) candidates.push(t.slice(firstBrace, last + 1));
  }
  for (const c of candidates) {
    if (!c) continue;
    try {
      return JSON.parse(c);
    } catch {
      // try the next candidate
    }
  }
  return undefined;
}

function toQuestion(o: unknown): RawQuestion | null {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  const question_text = String(r.question_text ?? r.question ?? "").trim();
  if (!question_text) return null;
  return {
    question_text,
    choices: Array.isArray(r.choices) ? r.choices.map((c) => String(c)) : [],
    correct_index: Number(r.correct_index ?? 0),
    distractor_kind: String(r.distractor_kind ?? "easy"),
    answer: String(r.answer ?? ""),
    talking_point: String(r.talking_point ?? ""),
  };
}

/** All questions found in the text, whether it holds one object, an array, or { questions: [...] }. */
export function salvageQuestions(text: string | undefined): RawQuestion[] {
  const parsed = parseJson(text ?? "");
  if (parsed === undefined) return [];
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { questions?: unknown }).questions)
      ? (parsed as { questions: unknown[] }).questions
      : [parsed];
  return list.map(toQuestion).filter((q): q is RawQuestion => q !== null);
}
