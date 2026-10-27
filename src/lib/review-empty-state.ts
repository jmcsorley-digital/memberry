export type ReviewEmptyState = "session-done" | "filtered" | "no-sources" | "nothing-in-review" | "caught-up";

/** Decides which message the Review page shows when nothing is left in the queue. */
export function reviewEmptyState(i: { sources: number; cards: number; filtered: boolean; sessionDone: number }): ReviewEmptyState {
  if (i.sessionDone > 0) return "session-done";
  if (i.filtered) return "filtered";
  if (i.sources === 0) return "no-sources";
  if (i.cards === 0) return "nothing-in-review";
  return "caught-up";
}
