// Shared (browser + server) rules for Ask Memberry actions.
// The tutor only PROPOSES actions as fenced blocks in its reply; nothing runs
// until the learner clicks. Changes need explicit approval; reading/practice
// (quiz) starts on click. Execution re-validates everything server-side.
import { z } from "zod";

export const MAX_ADD_TO_REVIEW = 50;
export const MAX_MORE_QUESTIONS = 10;
export const MAX_QUIZ = 10;
export const MAX_TAGS = 5;

const uuid = z.string().uuid();

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("quiz"), source_id: uuid.nullable().optional(), count: z.number().int().min(1).max(MAX_QUIZ) }),
  z.object({ type: z.literal("add_to_review"), source_id: uuid, count: z.number().int().min(1).max(MAX_ADD_TO_REVIEW) }),
  z.object({ type: z.literal("more_questions"), source_id: uuid, count: z.number().int().min(1).max(MAX_MORE_QUESTIONS), topic: z.string().max(120).optional() }),
  z.object({ type: z.literal("add_tags"), source_id: uuid, tags: z.array(z.string().trim().min(1).max(40)).min(1).max(MAX_TAGS) }),
]);
export type TutorAction = z.infer<typeof actionSchema>;

/** Actions that change the library or review queue need Approve first. */
export function needsApproval(a: TutorAction): boolean {
  return a.type !== "quiz";
}

export function actionKey(a: TutorAction): string {
  return JSON.stringify(a);
}

export function describeAction(a: TutorAction, title?: string | null): string {
  const from = title ? ` from "${title}"` : a.type === "quiz" && !a.source_id ? " from your library" : "";
  const n = (k: number, w: string) => `${k} ${w}${k === 1 ? "" : "s"}`;
  switch (a.type) {
    case "quiz": return `Quiz me on ${n(a.count, "question")}${from}`;
    case "add_to_review": return `Add up to ${n(a.count, "item")}${from} to review`;
    case "more_questions": return `Make ${n(a.count, "more quiz question")}${a.topic ? ` on ${a.topic}` : ""}${from}`;
    case "add_tags": return `Add tags${title ? ` to "${title}"` : ""}: ${a.tags.join(", ")}`;
  }
}

const BLOCK_RE = /```memberry-action\s*\n?([\s\S]*?)```/g;

/** Pull valid action proposals out of a reply; invalid blocks are dropped. */
export function parseActions(text: string): { text: string; actions: TutorAction[] } {
  const actions: TutorAction[] = [];
  const seen = new Set<string>();
  const clean = text.replace(BLOCK_RE, (_m, body: string) => {
    try {
      const r = actionSchema.safeParse(JSON.parse(body.trim()));
      if (r.success && !seen.has(actionKey(r.data)) && actions.length < 3) {
        seen.add(actionKey(r.data));
        actions.push(r.data);
      }
    } catch { /* ignore malformed */ }
    return "";
  });
  // Hide a half-streamed block until it closes.
  const open = clean.indexOf("```memberry-action");
  return { text: (open >= 0 ? clean.slice(0, open) : clean).trim(), actions };
}

/** Server: every source an action targets must belong to the caller. */
export function actionTargetsOwned(a: TutorAction, ownedIds: Set<string>): boolean {
  const id = "source_id" in a ? a.source_id : null;
  return !id || ownedIds.has(id);
}

export type CitedSource = { n: number; id: string; title: string };

export const ACTIONS_PROMPT = `
Actions: you cannot run anything yourself. When it would genuinely help, you may PROPOSE up to 2 actions by adding fenced blocks at the very end of your reply, exactly like:
\`\`\`memberry-action
{"type":"quiz","source_id":"<id or null for whole library>","count":3}
\`\`\`
Allowed types:
- {"type":"quiz","source_id":<id|null>,"count":1-${MAX_QUIZ}}  (practice in chat, changes nothing)
- {"type":"add_to_review","source_id":<id>,"count":1-${MAX_ADD_TO_REVIEW}}
- {"type":"more_questions","source_id":<id>,"count":1-${MAX_MORE_QUESTIONS},"topic":"<optional>"}
- {"type":"add_tags","source_id":<id>,"tags":["tag", ...up to ${MAX_TAGS}]}
Only use source ids from "Your library" below. The learner sees a card and decides; never say an action happened. Results of approved actions appear in the conversation as "Action result:" messages — only those are real.`;
