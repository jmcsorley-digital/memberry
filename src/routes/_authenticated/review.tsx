import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { todayISO } from "@/lib/sm2";
import { toFsrsCard, scheduler, previewIntervals, toRowPatch, GRADES, type CardRow } from "@/lib/fsrs";
import type { Grade } from "ts-fsrs";

function toRow(c: any): CardRow {
  return {
    ease_factor: Number(c.ease_factor), interval: c.interval, next_review_date: c.next_review_date,
    stability: c.stability, difficulty: c.difficulty, reps: c.reps ?? 0, lapses: c.lapses ?? 0,
    fsrs_state: c.fsrs_state ?? 0, last_review: c.last_review, due_at: c.due_at,
  };
}
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Review — YouTube University" }] }),
  component: Review,
});

type DueCard = {
  id: string;
  ease_factor: number;
  interval: number;
  row: CardRow;
  kind: "quiz" | "flashcard";
  question: {
    id: string;
    question_text: string;
    answer: string;
    talking_point: string | null;
    choices: string[] | null;
    correct_index: number | null;
    video_id: string;
  };
};

type TagOpt = { id: string; label: string };

function Review() {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tagOptions, setTagOptions] = useState<TagOpt[]>([]);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [retention, setRetention] = useState(0.9);
  const lastRef = useRef<{ card: DueCard; reviewId: string | null } | null>(null);

  useEffect(() => {
    supabase.from("profiles").select("target_retention").maybeSingle().then(({ data }) => {
      if (data?.target_retention) setRetention(Number(data.target_retention));
    });
  }, []);

  const undo = async () => {
    const last = lastRef.current;
    if (!last) return;
    lastRef.current = null;
    const r = last.card.row;
    await supabase.from("cards").update({
      stability: r.stability, difficulty: r.difficulty, reps: r.reps, lapses: r.lapses,
      fsrs_state: r.fsrs_state, last_review: r.last_review, due_at: r.due_at,
      next_review_date: r.next_review_date, interval: r.interval,
    }).eq("id", last.card.id);
    if (last.reviewId) await supabase.from("reviews").delete().eq("id", last.reviewId);
    setQueue((q) => [last.card, ...q]);
    setPicked(null);
    setFlipped(false);
    toast("Last grade undone");
  };

  const load = useCallback(async (tagId: string | null) => {
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);

    // Load tag options for the filter bar.
    const { data: tRows } = await supabase.from("tags").select("id, label").order("label");
    setTagOptions((tRows ?? []) as TagOpt[]);

    let videoIdFilter: string[] | null = null;
    if (tagId) {
      const { data: vt } = await supabase
        .from("video_tags")
        .select("video_id")
        .eq("tag_id", tagId);
      videoIdFilter = (vt ?? []).map((r) => r.video_id);
      if (videoIdFilter.length === 0) {
        setQueue([]);
        setPicked(null);
        setLoading(false);
        return;
      }
    }

    let query = supabase
      .from("cards")
      .select(
        "id, ease_factor, interval, next_review_date, stability, difficulty, reps, lapses, fsrs_state, last_review, due_at, questions!inner(id, question_text, answer, talking_point, choices, correct_index, video_id)",
      )
      .lte("next_review_date", today)
      .order("next_review_date", { ascending: true });
    if (videoIdFilter) {
      query = query.in("questions.video_id", videoIdFilter);
    }
    const { data, error } = await query;
    if (error) toast.error(error.message);
    const mapped: DueCard[] = (data ?? []).map((c: any) => ({
      id: c.id,
      ease_factor: Number(c.ease_factor),
      interval: c.interval,
      row: toRow(c),
      kind: "quiz",
      question: c.questions,
    }));

    const { data: fData } = await supabase
      .from("cards")
      .select("id, ease_factor, interval, next_review_date, stability, difficulty, reps, lapses, fsrs_state, last_review, due_at, flashcards!inner(id, front, back, deck_id)")
      .lte("next_review_date", today)
      .order("next_review_date", { ascending: true });
    const flashMapped: DueCard[] = (fData ?? []).map((c: any) => ({
      id: c.id,
      ease_factor: Number(c.ease_factor),
      interval: c.interval,
      row: toRow(c),
      kind: "flashcard" as const,
      question: {
        id: c.flashcards.id,
        question_text: c.flashcards.front,
        answer: c.flashcards.back,
        talking_point: null,
        choices: null,
        correct_index: null,
        video_id: "",
      },
    }));
    setQueue(videoIdFilter ? mapped : [...mapped, ...flashMapped]);
    setPicked(null);
    setFlipped(false);
    setLoading(false);
  }, []);

  useEffect(() => { load(selectedTagId); }, [load, selectedTagId]);

  const grade = async (rating: Grade) => {
    const current = queue[0];
    if (!current) return;
    const now = new Date();
    const next = scheduler(retention).next(toFsrsCard(current.row, now), now, rating).card;
    const result = rating === 1 ? "missed_it" : "got_it";
    const { error: uErr } = await supabase
      .from("cards")
      .update(toRowPatch(next))
      .eq("id", current.id);
    if (uErr) { toast.error(uErr.message); return; }
    const { data: rev } = await supabase
      .from("reviews")
      .insert({ card_id: current.id, result, rating, scheduled_days: next.scheduled_days })
      .select("id")
      .single();
    lastRef.current = { card: current, reviewId: rev?.id ?? null };
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const wasLast = queue.length === 1;
      const today = todayISO();
      const patch: {
        user_id: string;
        last_reviewed_on: string;
        current_streak?: number;
        longest_streak?: number;
        streak_last_day?: string;
      } = { user_id: user.id, last_reviewed_on: today };
      if (wasLast) {
        const { data: p } = await supabase
          .from("profiles")
          .select("current_streak, longest_streak, streak_last_day")
          .eq("user_id", user.id)
          .maybeSingle();
        const last = p?.streak_last_day ?? null;
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yStr = yesterday.toISOString().slice(0, 10);
        let streak = p?.current_streak ?? 0;
        if (last === today) {
          /* already counted today */
        } else if (last === yStr) {
          streak += 1;
        } else {
          streak = 1;
        }
        patch.current_streak = streak;
        patch.longest_streak = Math.max(p?.longest_streak ?? 0, streak);
        patch.streak_last_day = today;
      }
      await supabase.from("profiles").upsert(patch, { onConflict: "user_id" });
      window.dispatchEvent(new CustomEvent("yu:refresh"));
    }
    setQueue((q) => q.slice(1));
    setPicked(null);
    setFlipped(false);
  };

  const filterBar = tagOptions.length > 0 && (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs text-muted-foreground">Filter:</span>
      <button type="button" onClick={() => setSelectedTagId(null)}>
        <Badge variant={selectedTagId === null ? "default" : "outline"}>All</Badge>
      </button>
      {tagOptions.map((t) => (
        <button key={t.id} type="button" onClick={() => setSelectedTagId(t.id)}>
          <Badge variant={selectedTagId === t.id ? "default" : "outline"}>{t.label}</Badge>
        </button>
      ))}
    </div>
  );

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    const cur = queue[0];
    if (e.key === "z" || e.key === "Z") { void undo(); return; }
    if (!cur) return;
    const flash = cur.kind === "flashcard";
    const rev = flash ? flipped : picked !== null;
    if (e.key === " " && !rev) {
      e.preventDefault();
      if (flash) setFlipped(true);
      else setPicked(cur.question.correct_index ?? 0);
      return;
    }
    if (rev && ["1", "2", "3", "4"].includes(e.key)) void grade(Number(e.key) as Grade);
    else if (!rev && !flash && ["1", "2", "3", "4"].includes(e.key)) setPicked(Number(e.key) - 1);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (queue.length === 0) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {filterBar}
        <Card className="p-8 text-center">
          <h2 className="text-xl font-semibold">You're all caught up 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {selectedTagId ? "Nothing due in this category." : "No cards due right now. Come back tomorrow."}
          </p>
          <Link to="/dashboard"><Button className="mt-4">Back to dashboard</Button></Link>
        </Card>
      </div>
    );
  }

  const current = queue[0];
  const choices = current.question.choices ?? [];
  const correct = current.question.correct_index ?? -1;
  const isFlashcard = current.kind === "flashcard";
  const revealed = isFlashcard ? flipped : picked !== null;
  const previews = previewIntervals(toFsrsCard(current.row), retention);
  const suggested: Grade = isFlashcard ? 3 : picked === correct ? 3 : 1;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {filterBar}
      <p className="text-sm text-muted-foreground">{queue.length} card{queue.length === 1 ? "" : "s"} left</p>
      <Card className="p-6">
        {isFlashcard && (
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Flashcard
          </p>
        )}
        <p className="text-lg font-medium">{current.question.question_text}</p>
        {!isFlashcard && choices.length === 4 ? (
          <div className="mt-4 grid gap-2">
            {choices.map((c, i) => {
              const isCorrect = i === correct;
              const isPicked = i === picked;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={revealed}
                  onClick={() => setPicked(i)}
                  className={cn(
                    "flex items-start gap-2 rounded-md border p-3 text-left text-sm transition-colors",
                    !revealed && "hover:bg-accent",
                    revealed && isCorrect && "border-green-500 bg-green-500/10",
                    revealed && isPicked && !isCorrect && "border-red-500 bg-red-500/10",
                    revealed && !isCorrect && !isPicked && "opacity-60",
                  )}
                >
                  {revealed && isCorrect && <Check className="mt-0.5 h-4 w-4 text-green-600" />}
                  {revealed && isPicked && !isCorrect && <X className="mt-0.5 h-4 w-4 text-red-600" />}
                  <span>{c}</span>
                </button>
              );
            })}
          </div>
        ) : null}
        {isFlashcard && !flipped && (
          <Button variant="outline" className="mt-4" onClick={() => setFlipped(true)}>
            Reveal answer
          </Button>
        )}
        {revealed && (
          <div className="mt-4 space-y-2 rounded-md bg-muted p-4 text-sm">
            <p><span className="font-semibold">Answer:</span> {current.question.answer}</p>
            {current.question.talking_point && (
              <p className="text-muted-foreground">{current.question.talking_point}</p>
            )}
          </div>
        )}
      </Card>
      {revealed && (
        <div className="grid grid-cols-4 gap-2">
          {GRADES.map((g) => (
            <Button
              key={g.grade}
              variant={g.grade === suggested ? "default" : "outline"}
              className="flex h-auto flex-col py-2"
              onClick={() => grade(g.grade)}
            >
              <span>{g.label}</span>
              <span className="text-xs opacity-70">{previews[g.grade]} · {g.key}</span>
            </Button>
          ))}
        </div>
      )}
      <p className="text-center text-xs text-muted-foreground">
        Space to reveal · 1–4 to grade · Z to undo
      </p>
    </div>
  );
}
