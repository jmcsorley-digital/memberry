import type { SupabaseClient } from "@supabase/supabase-js";

/** Count only cards that the unfiltered Review queue can actually render. */
export async function loadDueReviewCount(client: SupabaseClient, now = new Date()): Promise<number> {
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in to load reviews");
  const cutoff = now.toISOString();
  const [quiz, flashcards] = await Promise.all([
    client.from("cards").select("id, questions!inner(id)", { count: "exact", head: true })
      .eq("user_id", user.id).lte("due_at", cutoff),
    client.from("cards").select("id, flashcards!inner(id, flashcard_decks!inner(id))", { count: "exact", head: true })
      .eq("user_id", user.id).lte("due_at", cutoff),
  ]);
  if (quiz.error) throw quiz.error;
  if (flashcards.error) throw flashcards.error;
  return (quiz.count ?? 0) + (flashcards.count ?? 0);
}