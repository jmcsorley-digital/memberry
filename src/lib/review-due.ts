import type { SupabaseClient } from "@supabase/supabase-js";
import { computeSessionStatus, type SessionStatus } from "./review-session";

function localTodayISO(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Loads today's Review session status for the nav badge and dashboard:
 * returns how many cards remain in today's short session (never the raw backlog)
 * and whether today's session is already complete.
 */
export async function loadDueReviewCount(client: SupabaseClient, now = new Date()): Promise<SessionStatus> {
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in to load reviews");
  const cutoff = now.toISOString();
  const [quiz, flashcards, prof] = await Promise.all([
    client.from("cards").select("id, questions!inner(id)", { count: "exact", head: true })
      .eq("user_id", user.id).lte("due_at", cutoff),
    client.from("cards").select("id, flashcards!inner(id, flashcard_decks!inner(id))", { count: "exact", head: true })
      .eq("user_id", user.id).lte("due_at", cutoff),
    client.from("profiles").select("daily_goal, session_done_on, session_progress, session_day")
      .eq("user_id", user.id).maybeSingle(),
  ]);
  if (quiz.error) throw quiz.error;
  if (flashcards.error) throw flashcards.error;
  if (prof.error) throw prof.error;
  const dueCount = (quiz.count ?? 0) + (flashcards.count ?? 0);
  return computeSessionStatus({
    dailyGoal: prof.data?.daily_goal,
    sessionDoneOn: prof.data?.session_done_on,
    sessionProgress: prof.data?.session_progress,
    sessionDay: prof.data?.session_day,
    dueCount,
    today: localTodayISO(now),
  });
}