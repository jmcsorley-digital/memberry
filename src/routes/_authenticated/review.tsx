import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { todayISO } from "@/lib/sm2";
import { toFsrsCard, scheduler, previewIntervals, toRowPatch, GRADES, formatInterval, type CardRow } from "@/lib/fsrs";
import { replenish, loadCandidates, DEFAULT_NEW_PER_DAY } from "@/lib/review-intake";
import { reviewEmptyState } from "@/lib/review-empty-state";
import {
  pickFormat, FORMAT_LABEL, isMastered, blankWord, blankOut, buildTrueFalse, fuzzyMatch, type ReviewFormat,
} from "@/lib/review-formats";
import type { Grade } from "ts-fsrs";
import { toast } from "sonner";
import { Check, X, Sparkles, Plus, Shuffle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTutorPageContext, useTutor } from "@/components/tutor/tutor-provider";
import { AskMemberryButton } from "@/components/tutor/tutor-panel";
import type { TutorContext } from "@/lib/tutor-context";
import celebratingMascot from "@/assets/memberry-celebrating.png.asset.json";

export const Route = createFileRoute("/_authenticated/review")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Review — Memberry" },
      { name: "description", content: "Review what you've learned with mixed formats and smart scheduling." },
      { property: "og:title", content: "Review — Memberry" },
      { property: "og:description", content: "Review what you've learned with mixed formats and smart scheduling." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { tag?: string } => ({ tag: typeof s.tag === "string" && s.tag ? s.tag : undefined }),
  component: Review,
});

function toRow(c: any): CardRow {
  return {
    ease_factor: Number(c.ease_factor), interval: c.interval, next_review_date: c.next_review_date,
    stability: c.stability, difficulty: c.difficulty, reps: c.reps ?? 0, lapses: c.lapses ?? 0,
    fsrs_state: c.fsrs_state ?? 0, last_review: c.last_review, due_at: c.due_at,
  };
}

type DueCard = {
  id: string;
  sourceId: string | null;
  row: CardRow;
  kind: "quiz" | "flashcard";
  format: ReviewFormat;
  mastered: boolean;
  tf?: { statement: string; isTrue: boolean };
  blank?: string;
  question: {
    question_text: string;
    answer: string;
    talking_point: string | null;
    choices: string[] | null;
    correct_index: number | null;
  };
};

type TagOpt = { id: string; label: string };
const CARD_COLS = "id, ease_factor, interval, next_review_date, stability, difficulty, reps, lapses, fsrs_state, last_review, due_at";

function build(c: any): DueCard | null {
  const row = toRow(c);
  let kind: "quiz" | "flashcard";
  let question: DueCard["question"];
  if (c.questions) {
    kind = "quiz";
    question = c.questions;
  } else if (c.flashcards) {
    kind = "flashcard";
    question = { question_text: c.flashcards.front, answer: c.flashcards.back, talking_point: null, choices: null, correct_index: null };
  } else return null;
  const hasChoices = (question.choices?.length ?? 0) >= 2 && question.correct_index != null;
  const format = pickFormat({ kind, stability: row.stability, reps: row.reps, hasChoices, answer: question.answer });
  const card: DueCard = { id: c.id, sourceId: c.questions?.video_id ?? c.flashcards?.flashcard_decks?.video_id ?? null, row, kind, format, question, mastered: isMastered(row.fsrs_state, row.interval) };
  if (format === "truefalse") card.tf = buildTrueFalse(question.choices!, question.correct_index!);
  if (format === "blank") card.blank = blankWord(question.answer) ?? undefined;
  return card;
}

function Review() {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagOptions, setTagOptions] = useState<TagOpt[]>([]);
  const initialTag = Route.useSearch().tag ?? null;
  const [selectedTagId, setSelectedTagId] = useState<string | null>(initialTag);
  const [retention, setRetention] = useState(0.9);
  const [perDay, setPerDay] = useState(DEFAULT_NEW_PER_DAY);
  const [bonus, setBonus] = useState(false);
  const [session, setSession] = useState({ done: 0, correct: 0 });
  const [empty, setEmpty] = useState<{ nextDue: string | null; unreviewed: number; sources: number; cards: number }>({ nextDue: null, unreviewed: 0, sources: 0, cards: 0 });
  // Per-card answer state
  const [picked, setPicked] = useState<number | null>(null);
  const [tfPick, setTfPick] = useState<boolean | null>(null);
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const lastRef = useRef<{ card: DueCard; reviewId: string | null } | null>(null);
  const userIdRef = useRef<string | null>(null);

  const resetCard = () => { setPicked(null); setTfPick(null); setTyped(""); setRevealed(false); setCorrect(null); };

  const loadEmptyInfo = async (uid: string) => {
    const [{ data: next }, cands, { count: sources }, { count: cardTotal }] = await Promise.all([
      supabase.from("cards").select("due_at").gt("due_at", new Date().toISOString()).order("due_at").limit(1).maybeSingle(),
      loadCandidates(supabase, uid),
      supabase.from("videos").select("id", { count: "exact", head: true }),
      supabase.from("cards").select("id", { count: "exact", head: true }),
    ]);
    setEmpty({ nextDue: next?.due_at ?? null, unreviewed: cands.length, sources: sources ?? 0, cards: cardTotal ?? 0 });
  };

  const load = useCallback(async (tagId: string | null, opts: { topUp?: boolean } = {}) => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    userIdRef.current = user.id;
    const { data: prof } = await supabase.from("profiles").select("target_retention, new_cards_per_day").maybeSingle();
    if (prof?.target_retention) setRetention(Number(prof.target_retention));
    const pd = prof?.new_cards_per_day ?? DEFAULT_NEW_PER_DAY;
    setPerDay(pd);
    if (opts.topUp !== false) {
      try {
        const r = await replenish(supabase, user.id, pd);
        if (r.added > 0) toast(`${r.added} new card${r.added === 1 ? "" : "s"} added from your library`);
      } catch (e) { console.error("replenish failed", e); }
    }

    const { data: tRows } = await supabase.from("tags").select("id, label").order("label");
    setTagOptions((tRows ?? []) as TagOpt[]);

    let srcFilter: string[] | null = null;
    if (tagId) {
      const { data: vt } = await supabase.from("video_tags").select("video_id").eq("tag_id", tagId);
      srcFilter = (vt ?? []).map((r) => r.video_id);
    }
    const now = new Date().toISOString();
    let q = supabase.from("cards")
      .select(`${CARD_COLS}, questions!inner(question_text, answer, talking_point, choices, correct_index, video_id)`)
      .lte("due_at", now).order("due_at");
    let f = supabase.from("cards")
      .select(`${CARD_COLS}, flashcards!inner(front, back, flashcard_decks!inner(video_id))`)
      .lte("due_at", now).order("due_at");
    if (srcFilter) {
      q = q.in("questions.video_id", srcFilter.length ? srcFilter : ["00000000-0000-0000-0000-000000000000"]);
      f = f.in("flashcards.flashcard_decks.video_id", srcFilter.length ? srcFilter : ["00000000-0000-0000-0000-000000000000"]);
    }
    const [qr, fr] = await Promise.all([q, f]);
    if (qr.error) toast.error(qr.error.message);
    const cards = [...(qr.data ?? []), ...(fr.data ?? [])].map(build).filter(Boolean) as DueCard[];
    setQueue(cards);
    window.dispatchEvent(new CustomEvent("yu:refresh"));
    setBonus(false);
    resetCard();
    if (cards.length === 0) await loadEmptyInfo(user.id);
    setLoading(false);
  }, []);

  useEffect(() => { load(selectedTagId); }, [load, selectedTagId]);

  const startBonus = async () => {
    setLoading(true);
    const [qr, fr] = await Promise.all([
      supabase.from("cards").select(`${CARD_COLS}, questions!inner(question_text, answer, talking_point, choices, correct_index, video_id)`).limit(200),
      supabase.from("cards").select(`${CARD_COLS}, flashcards!inner(front, back, flashcard_decks!inner(video_id))`).limit(200),
    ]);
    const all = [...(qr.data ?? []), ...(fr.data ?? [])].map(build).filter(Boolean) as DueCard[];
    // Mix formats on purpose in a bonus round.
    const formats: ReviewFormat[] = ["mcq", "truefalse", "blank", "typed", "flip"];
    const picked10 = all.sort(() => Math.random() - 0.5).slice(0, 10).map((c, i) => {
      const want = formats[i % formats.length];
      const hasChoices = (c.question.choices?.length ?? 0) >= 2 && c.question.correct_index != null;
      let fmt: ReviewFormat = want;
      if ((want === "mcq" || want === "truefalse") && !hasChoices) fmt = "flip";
      if (want === "blank" && !blankWord(c.question.answer)) fmt = hasChoices ? "mcq" : "typed";
      const out = { ...c, format: fmt };
      if (fmt === "truefalse") out.tf = buildTrueFalse(c.question.choices!, c.question.correct_index!);
      if (fmt === "blank") out.blank = blankWord(c.question.answer) ?? undefined;
      return out;
    });
    if (picked10.length === 0) { toast("Add some cards to review first"); setLoading(false); return; }
    setQueue(picked10);
    setBonus(true);
    setSession({ done: 0, correct: 0 });
    resetCard();
    setLoading(false);
  };

  const addNow = async (all = false) => {
    if (!userIdRef.current) return;
    try {
      const r = await replenish(supabase, userIdRef.current, perDay, all ? { all: true } : { extra: 10 });
      toast.success(r.added ? `Added ${r.added} card${r.added === 1 ? "" : "s"}` : "Nothing new to add");
      await load(selectedTagId, { topUp: false });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't add cards"); }
  };

  const undo = async () => {
    const last = lastRef.current;
    if (!last || bonus) return;
    lastRef.current = null;
    const r = last.card.row;
    await supabase.from("cards").update({
      stability: r.stability, difficulty: r.difficulty, reps: r.reps, lapses: r.lapses,
      fsrs_state: r.fsrs_state, last_review: r.last_review, due_at: r.due_at,
      next_review_date: r.next_review_date, interval: r.interval,
    }).eq("id", last.card.id);
    if (last.reviewId) await supabase.from("reviews").delete().eq("id", last.reviewId);
    setQueue((q) => [last.card, ...q]);
    setSession((s) => ({ done: Math.max(0, s.done - 1), correct: s.correct }));
    resetCard();
    toast("Last grade undone");
    window.dispatchEvent(new CustomEvent("yu:refresh"));
  };

  const reveal = (isCorrect: boolean | null) => { setCorrect(isCorrect); setRevealed(true); };

  const advance = (wasCorrect: boolean) => {
    setSession((s) => ({ done: s.done + 1, correct: s.correct + (wasCorrect ? 1 : 0) }));
    setQueue((q) => q.slice(1));
    resetCard();
  };

  const grade = async (rating: Grade) => {
    const current = queue[0];
    if (!current) return;
    const wasCorrect = correct ?? rating > 1;
    if (bonus) { advance(wasCorrect); return; }
    const now = new Date();
    const next = scheduler(retention).next(toFsrsCard(current.row, now), now, rating).card;
    const { error: uErr } = await supabase.from("cards").update(toRowPatch(next)).eq("id", current.id);
    if (uErr) { toast.error(uErr.message); return; }
    const { data: rev } = await supabase
      .from("reviews")
      .insert({ card_id: current.id, result: rating === 1 ? "missed_it" : "got_it", rating, scheduled_days: next.scheduled_days })
      .select("id").single();
    lastRef.current = { card: current, reviewId: rev?.id ?? null };
    const uid = userIdRef.current;
    if (uid) {
      const today = todayISO();
      const patch: Record<string, unknown> = { user_id: uid, last_reviewed_on: today };
      if (queue.length === 1) {
        const { data: p } = await supabase.from("profiles").select("current_streak, longest_streak, streak_last_day").eq("user_id", uid).maybeSingle();
        const last = p?.streak_last_day ?? null;
        const y = new Date(); y.setDate(y.getDate() - 1);
        let streak = p?.current_streak ?? 0;
        if (last !== today) streak = last === y.toISOString().slice(0, 10) ? streak + 1 : 1;
        patch.current_streak = streak;
        patch.longest_streak = Math.max(p?.longest_streak ?? 0, streak);
        patch.streak_last_day = today;
      }
      await supabase.from("profiles").upsert(patch as any, { onConflict: "user_id" });
      window.dispatchEvent(new CustomEvent("yu:refresh"));
    }
    advance(wasCorrect);
    if (queue.length === 1 && userIdRef.current) void loadEmptyInfo(userIdRef.current);
  };

  const current = queue[0];
  const tutor = useTutor();
  const tutorCtx: TutorContext | null = current
    ? {
        key: `review:${current.id}`,
        kind: "review",
        sourceId: current.sourceId,
        questionLabel: "Review card",
        questionText: current.format === "truefalse" ? `${current.question.question_text}\nStatement: ${current.tf?.statement}` : current.question.question_text,
        correctAnswer: current.question.answer,
        studentAnswer: typed.trim() || null,
        revealed,
      }
    : null;
  useTutorPageContext(tutorCtx);

  const submitTyped = () => {
    if (!current || !typed.trim()) return;
    const target = current.format === "blank" && current.blank ? current.blank : current.question.answer;
    reveal(fuzzyMatch(typed, target));
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === "z" || e.key === "Z") { void undo(); return; }
    if (!current) return;
    if (!revealed) {
      if (e.key === " " && current.format === "flip") { e.preventDefault(); reveal(null); }
      if (current.format === "mcq" && ["1", "2", "3", "4"].includes(e.key)) {
        const i = Number(e.key) - 1; setPicked(i); reveal(i === current.question.correct_index);
      }
      if (current.format === "truefalse" && (e.key === "t" || e.key === "f")) {
        const v = e.key === "t"; setTfPick(v); reveal(v === current.tf!.isTrue);
      }
      return;
    }
    if (["1", "2", "3", "4"].includes(e.key)) void grade(Number(e.key) as Grade);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const filterBar = !bonus && tagOptions.length > 0 && (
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

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (!current) {
    const nextLabel = empty.nextDue ? formatInterval(new Date(empty.nextDue).getTime() - Date.now()) : null;
    const state = reviewEmptyState({ sources: empty.sources, cards: empty.cards, filtered: !!selectedTagId, sessionDone: session.done });
    const nextLine = nextLabel ? <p className="text-sm text-muted-foreground">Your next card is due in {nextLabel}.</p> : null;
    const addMore = empty.unreviewed > 0 && (
      <Button variant="outline" onClick={() => addNow(false)}><Plus className="mr-1 h-4 w-4" /> Add {Math.min(10, empty.unreviewed)} more cards</Button>
    );
    const bonusBtn = empty.cards > 0 && (
      <Button variant="outline" onClick={startBonus}><Shuffle className="mr-1 h-4 w-4" /> Bonus round</Button>
    );
    const dashBtn = <Button asChild><Link to="/dashboard">Back to dashboard</Link></Button>;
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {filterBar}
        <Card className="space-y-4 p-8 text-center">
          <img src={celebratingMascot.url} alt="" aria-hidden="true" width={160} height={160} className="mx-auto h-40 w-40 object-contain" />
          {state === "session-done" && (
            <>
              <h2 className="text-xl font-semibold">A little practice. Lasting progress.</h2>
              <p className="text-sm text-muted-foreground">
                {bonus ? "Bonus round: " : ""}You reviewed {session.done} card{session.done === 1 ? "" : "s"} and remembered {session.correct}.
              </p>
              {!bonus && nextLine}
              {bonus && <p className="text-xs text-muted-foreground">Bonus rounds are practice only and don't change your schedule.</p>}
              <div className="flex flex-wrap justify-center gap-2">{dashBtn}{bonusBtn}{addMore}</div>
            </>
          )}
          {state === "filtered" && (
            <>
              <h2 className="text-xl font-semibold">Nothing due in this topic.</h2>
              <div className="flex justify-center"><Button onClick={() => setSelectedTagId(null)}>View all reviews</Button></div>
            </>
          )}
          {state === "no-sources" && (
            <>
              <h2 className="text-xl font-semibold">Your study space starts with one source.</h2>
              <p className="text-sm text-muted-foreground">Add a video, document or notes and Memberry builds a quiz you can review.</p>
              <div className="flex justify-center">
                <Button onClick={() => window.dispatchEvent(new CustomEvent("yu:add-source", { detail: {} }))}><Plus className="mr-1 h-4 w-4" /> Add source</Button>
              </div>
            </>
          )}
          {state === "nothing-in-review" && (
            <>
              <h2 className="text-xl font-semibold">Choose what you'd like to remember.</h2>
              <p className="text-sm text-muted-foreground">Open a study pack and add questions to your reviews. Memberry also adds a few new items each day automatically.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild><Link to="/library">Browse study packs</Link></Button>
                {addMore}
              </div>
            </>
          )}
          {state === "caught-up" && (
            <>
              <h2 className="text-xl font-semibold">You're caught up for now.</h2>
              {nextLine}
              <div className="flex flex-wrap justify-center gap-2">{dashBtn}{bonusBtn}{addMore}</div>
              {bonusBtn && <p className="text-xs text-muted-foreground">Bonus rounds are practice only and don't change your schedule.</p>}
            </>
          )}
          {state !== "filtered" && empty.unreviewed > 10 && (
            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => addNow(true)}>
              Add everything ({empty.unreviewed})
            </button>
          )}
        </Card>
      </div>
    );
  }

  const choices = current.question.choices ?? [];
  const correctIdx = current.question.correct_index ?? -1;
  const previews = previewIntervals(toFsrsCard(current.row), retention);
  const suggested: Grade = correct === false ? 1 : 3;
  const isTypeIn = current.format === "typed" || current.format === "blank";

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {filterBar}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{bonus ? "Bonus round · " : ""}{queue.length} card{queue.length === 1 ? "" : "s"} left</span>
        {session.done > 0 && <span>{session.correct}/{session.done} remembered</span>}
      </div>
      <Card className="p-6">
        <div className="mb-3 flex items-center gap-2">
          <Badge variant="secondary">{FORMAT_LABEL[current.format]}</Badge>
          {current.mastered && <Badge variant="outline">Mastered</Badge>}
          {tutorCtx && <AskMemberryButton className="ml-auto h-7 gap-1.5 text-xs" onClick={() => tutor.openWith(tutorCtx)} />}
        </div>

        {current.format === "truefalse" ? (
          <>
            <p className="text-sm text-muted-foreground">{current.question.question_text}</p>
            <p className="mt-3 text-lg font-medium">"{current.tf!.statement}"</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <Button
                  key={String(v)}
                  variant="outline"
                  disabled={revealed}
                  className={cn(revealed && v === current.tf!.isTrue && "border-primary", revealed && tfPick === v && v !== current.tf!.isTrue && "border-destructive")}
                  onClick={() => { setTfPick(v); reveal(v === current.tf!.isTrue); }}
                >
                  {v ? "True (T)" : "False (F)"}
                </Button>
              ))}
            </div>
          </>
        ) : current.format === "blank" && current.blank ? (
          <>
            <p className="text-sm text-muted-foreground">{current.question.question_text}</p>
            <p className="mt-3 text-lg font-medium">{blankOut(current.question.answer, current.blank)}</p>
          </>
        ) : (
          <p className="text-lg font-medium">{current.question.question_text}</p>
        )}

        {current.format === "mcq" && (
          <div className="mt-4 grid gap-2">
            {choices.map((c, i) => {
              const isC = i === correctIdx;
              const isP = i === picked;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={revealed}
                  onClick={() => { setPicked(i); reveal(i === correctIdx); }}
                  className={cn(
                    "flex items-start gap-2 rounded-md border p-3 text-left text-sm transition-colors",
                    !revealed && "hover:bg-accent",
                    revealed && isC && "border-primary bg-primary/10",
                    revealed && isP && !isC && "border-destructive bg-destructive/10",
                    revealed && !isC && !isP && "opacity-60",
                  )}
                >
                  {revealed && isC && <Check className="mt-0.5 h-4 w-4 text-primary" />}
                  {revealed && isP && !isC && <X className="mt-0.5 h-4 w-4 text-destructive" />}
                  <span>{c}</span>
                </button>
              );
            })}
          </div>
        )}

        {isTypeIn && !revealed && (
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); submitTyped(); }}>
            <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={current.format === "blank" ? "Missing word…" : "Type what you remember…"} />
            <Button type="submit" disabled={!typed.trim()}>Check</Button>
            <Button type="button" variant="ghost" onClick={() => reveal(false)}>Show</Button>
          </form>
        )}

        {current.format === "flip" && !revealed && (
          <Button variant="outline" className="mt-4" onClick={() => reveal(null)}>Reveal answer</Button>
        )}

        {revealed && (
          <div className="mt-4 space-y-2 rounded-md bg-muted p-4 text-sm">
            {correct !== null && (
              <p className={cn("font-semibold", correct ? "text-primary" : "text-destructive")}>
                {correct ? "Nice — you got it." : "Not quite."}
              </p>
            )}
            {isTypeIn && typed && <p className="text-muted-foreground">You wrote: {typed}</p>}
            <p><span className="font-semibold">Answer:</span> {current.question.answer}</p>
            {current.question.talking_point && <p className="text-muted-foreground">{current.question.talking_point}</p>}
          </div>
        )}
      </Card>

      {revealed && (
        bonus ? (
          <Button className="w-full" onClick={() => grade(correct === false ? 1 : 3)}>Next</Button>
        ) : (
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
        )
      )}
      <p className="text-center text-xs text-muted-foreground">
        Space to flip · 1–4 to pick or grade · T/F for true or false · Z to undo
      </p>
    </div>
  );
}
