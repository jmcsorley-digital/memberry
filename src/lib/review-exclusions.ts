// Items a person removed from spaced repetition (`review_exclusions`).
// Intake and auto-add skip these so a removed item never returns on its own.

export type Excluded = { questions: Set<string>; flashcards: Set<string> };

export type ReviewItemRef = { questionId: string | null; flashcardId: string | null };

/** Removed items for a user. Errors (e.g. table not yet created) count as "none removed". */
export async function loadExcluded(client: any, userId: string): Promise<Excluded> {
  const out: Excluded = { questions: new Set(), flashcards: new Set() };
  try {
    const { data, error } = await client.from("review_exclusions").select("question_id, flashcard_id").eq("user_id", userId);
    if (error) return out;
    for (const r of data ?? []) {
      if (r.question_id) out.questions.add(r.question_id);
      if (r.flashcard_id) out.flashcards.add(r.flashcard_id);
    }
  } catch { /* treat as none */ }
  return out;
}

export function isExcluded(ex: Excluded, ref: ReviewItemRef): boolean {
  return (!!ref.questionId && ex.questions.has(ref.questionId)) || (!!ref.flashcardId && ex.flashcards.has(ref.flashcardId));
}

/** Record the exclusion first, then delete the card, so a failure never leaves it half-removed. */
export async function removeFromReview(client: any, userId: string, cardId: string, ref: ReviewItemRef): Promise<void> {
  const { error: exErr } = await client.from("review_exclusions").insert({
    user_id: userId, question_id: ref.questionId, flashcard_id: ref.flashcardId,
  });
  // 23505 = already excluded; fine to continue.
  if (exErr && exErr.code !== "23505") throw exErr;
  const { error } = await client.from("cards").delete().eq("id", cardId);
  if (error) throw error;
}

/** Undo a removal: put the card back with its old schedule and drop the exclusion. */
export async function restoreToReview(client: any, userId: string, card: Record<string, unknown>, ref: ReviewItemRef): Promise<void> {
  const { error } = await client.from("cards").insert({ ...card, user_id: userId });
  if (error) throw error;
  let q = client.from("review_exclusions").delete().eq("user_id", userId);
  q = ref.questionId ? q.eq("question_id", ref.questionId) : q.eq("flashcard_id", ref.flashcardId);
  await q;
}
