import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Rating } from "ts-fsrs";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { insertCards } from "@/lib/review-intake";
import { isExcluded, loadExcluded } from "@/lib/review-exclusions";
import { scheduler, toFsrsCard, toRowPatch, type CardRow } from "@/lib/fsrs";

const missedQuestionSchema = z.object({
  questionId: z.string().uuid(),
});

/**
 * Automatically adds a missed quiz question to the user's review queue (if not already present)
 * and schedules it as an FSRS "Again" rating so it shows up promptly in the next review session.
 */
export const autoAddMissedQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => missedQuestionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Verify ownership via the parent video/source row.
    const { data: q, error: qErr } = await supabase
      .from("questions")
      .select("id, video_id, videos!inner(user_id)")
      .eq("id", data.questionId)
      .eq("videos.user_id", userId)
      .maybeSingle();

    if (qErr) throw qErr;
    if (!q) throw new Error("Question not found");

    // The person removed this question from review; respect that.
    if (isExcluded(await loadExcluded(supabase, userId), { questionId: data.questionId, flashcardId: null })) {
      return { cardId: null, created: false };
    }

    // If a card already exists for this question, leave it untouched.
    const { data: existing, error: exErr } = await supabase
      .from("cards")
      .select("id")
      .eq("user_id", userId)
      .eq("question_id", data.questionId)
      .maybeSingle();

    if (exErr) throw exErr;
    if (existing) {
      return { cardId: existing.id, created: false };
    }

    // Create the card through the shared intake path so default columns stay consistent.
    await insertCards(supabase, userId, [
      { kind: "question", id: data.questionId, sourceId: q.video_id, sourceCreatedAt: "" },
    ]);

    const { data: created, error: fetchErr } = await supabase
      .from("cards")
      .select("id, ease_factor, interval, next_review_date, stability, difficulty, reps, lapses, fsrs_state, last_review, due_at")
      .eq("user_id", userId)
      .eq("question_id", data.questionId)
      .single();

    if (fetchErr || !created) throw fetchErr ?? new Error("Failed to load created card");

    const { data: prof } = await supabase
      .from("profiles")
      .select("target_retention")
      .eq("user_id", userId)
      .maybeSingle();

    const now = new Date();
    const row: CardRow = {
      ease_factor: Number(created.ease_factor),
      interval: created.interval,
      next_review_date: created.next_review_date,
      stability: created.stability,
      difficulty: created.difficulty,
      reps: created.reps ?? 0,
      lapses: created.lapses ?? 0,
      fsrs_state: created.fsrs_state ?? 0,
      last_review: created.last_review,
      due_at: created.due_at,
    };

    const next = scheduler(prof?.target_retention ? Number(prof.target_retention) : 0.9)
      .next(toFsrsCard(row, now), now, Rating.Again).card;

    const { error: patchErr } = await supabase
      .from("cards")
      .update({ ...toRowPatch(next), due_at: now.toISOString() })
      .eq("id", created.id)
      .eq("user_id", userId);

    if (patchErr) throw patchErr;

    return { cardId: created.id, created: true };
  });