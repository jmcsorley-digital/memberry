import { playSound } from "@/lib/sound";
import { SoundToggle } from "@/components/sound-toggle";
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
import { removeFromReview, restoreToReview, type ReviewItemRef } from "@/lib/review-exclusions";
import { pickSession, normalizeDailyGoal, DEFAULT_DAILY_GOAL, type DailyGoal } from "@/lib/review-session";
import { reviewEmptyState } from "@/lib/review-empty-state";
import {
  pickFormat, FORMAT_LABEL, isMastered, blankWord, blankOut, buildTrueFalse, fuzzyMatch, type ReviewFormat,
} from "@/lib/review-formats";
import type { Grade } from "ts-fsrs";
import { toast } from "sonner";
import { Check, X, Plus, Shuffle, Lightbulb, ArrowRight, Focus, FileText, Sparkles, Minimize2, Flame, SkipForward, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTutorPageContext, useTutor } from "@/components/tutor/tutor-provider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ReviewMascot } from "@/components/review/review-mascot";
import { reviewReaction } from "@/lib/review-reaction";
import { setFocusMode, useFocusMode } from "@/lib/focus-mode";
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
  validateSearch: (s: Record<string, unknown>): { tag?: string; category?: string; source?: string } => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    return { tag: str(s.tag), category: str(s.category), source: str(s.source) };
  },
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
  ref: ReviewItemRef;
  /** Original card columns, used to put a removed card back on undo. */
  raw: Record<string, unknown>;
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
type SourceOpt = { id: string; title: string; category: string | null };
export type ReviewFilters = { category: string | null; tag: string | null; source: string | null };
const CARD_COLS = "id, question_id, flashcard_id, status, ease_factor, interval, next_review_date, stability, difficulty, reps, lapses, fsrs_state, last_review, due_at";
const RAW_KEYS = CARD_COLS.split(", ");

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
  const raw = Object.fromEntries(RAW_KEYS.map((k) => [k, c[k]]));
  const ref: ReviewItemRef = { questionId: c.question_id ?? null, flashcardId: c.flashcard_id ?? null };
  const card: DueCard = { id: c.id, sourceId: c.questions?.video_id ?? c.flashcards?.flashcard_decks?.video_id ?? null, ref, raw, row, kind, format, question, mastered: isMastered(row.fsrs_state, row.interval) };
  if (format === "truefalse") card.tf = buildTrueFalse(question.choices!, question.correct_index!);
  if (format === "blank") card.blank = blankWord(question.answer) ?? undefined;
  return card;
}

function Review() {
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagOptions, setTagOptions] = useState<TagOpt[]>([]);
  const initialSearch = Route.useSearch();
  const initialTag = initialSearch.tag ?? null;
  const [filters, setFilters] = useState<ReviewFilters>({ category: initialSearch.category ?? null, tag: initialTag, source: initialSearch.source ?? null });
  const [sources, setSources] = useState<SourceOpt[]>([]);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);
  const focus = useFocusMode();
  useEffect(() => () => setFocusMode(false), []);
  const [retention, setRetention] = useState(0.9);
  const [perDay, setPerDay] = useState(DEFAULT_NEW_PER_DAY);
  const [dailyGoal, setDailyGoal] = useState<DailyGoal>(DEFAULT_DAILY_GOAL);
  const [doneToday, setDoneToday] = useState(false);
  const [hasMoreDue, setHasMoreDue] = useState(false);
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
  const completedTodayRef = useRef(0);

  const resetCard = () => { setPicked(null); setTfPick(null); setTyped(""); setRevealed(false); setCorrect(null); setSaveError(false); };

  const loadEmptyInfo = async (uid: string) => {
    const nowIso = new Date().toISOString();
    const [{ data: next }, { data: moreDue }, cands, { count: sources }, { count: cardTotal }] = await Promise.all([
      supabase.from("cards").select("due_at").gt("due_at", nowIso).order("due_at").limit(1).maybeSingle(),
      supabase.from("cards").select("id").lte("due_at", nowIso).limit(1).maybeSingle(),
      loadCandidates(supabase, uid),
      supabase.from("videos").select("id", { count: "exact", head: true }),
      supabase.from("cards").select("id", { count: "exact", head: true }),
    ]);
    setHasMoreDue(!!moreDue);
    setEmpty({ nextDue: next?.due_at ?? null, unreviewed: cands.length, sources: sources ?? 0, cards: cardTotal ?? 0 });
  };

  const load = useCallback(async (flt: ReviewFilters, opts: { topUp?: boolean; extraRound?: boolean } = {}) => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    userIdRef.current = user.id;
    const { data: prof } = await supabase
      .from("profiles")
      .select("target_retention, new_cards_per_day, current_streak, daily_goal, session_done_on, session_progress, session_day")
      .maybeSingle();
    setStreak(prof?.current_streak ?? 0);
    if (prof?.target_retention) setRetention(Number(prof.target_retention));
    const pd = prof?.new_cards_per_day ?? DEFAULT_NEW_PER_DAY;
    setPerDay(pd);
    const goal = normalizeDailyGoal(prof?.daily_goal);
    setDailyGoal(goal);
    const today = todayISO();
    const alreadyDoneToday = prof?.session_done_on === today;
    setDoneToday(alreadyDoneToday);
    const completedToday = prof?.session_day === today ? Math.max(0, prof?.session_progress ?? 0) : 0;
    completedTodayRef.current = completedToday;
    if (opts.topUp !== false) {
      try {
        const r = await replenish(supabase, user.id, pd, { dailyGoal: goal });
        if (r.added > 0) toast(`${r.added} new card${r.added === 1 ? "" : "s"} added from your library`);
      } catch (e) { console.error("replenish failed", e); }
    }

    const { data: tRows } = await supabase.from("tags").select("id, label").order("label");
    setTagOptions((tRows ?? []) as TagOpt[]);

    const { data: vRows } = await supabase.from("videos").select("id, title, category").order("title");
    const srcList = (vRows ?? []) as SourceOpt[];
    setSources(srcList);
    let srcFilter: string[] | null = null;
    const narrow = (ids: string[]) => { srcFilter = srcFilter ? srcFilter.filter((x) => ids.includes(x)) : ids; };
    if (flt.tag) {
      const { data: vt } = await supabase.from("video_tags").select("video_id").eq("tag_id", flt.tag);
      narrow((vt ?? []).map((r) => r.video_id));
    }
    if (flt.category) narrow(srcList.filter((v) => v.category === flt.category).map((v) => v.id));
    if (flt.source) narrow([flt.source]);
    const now = new Date().toISOString();
    let q = supabase.from("cards")
      .select(`${CARD_COLS}, questions!inner(question_text, answer, talking_point, choices, correct_index, video_id)`)
      .lte("due_at", now).order("due_at");
    let f = supabase.from("cards")
      .select(`${CARD_COLS}, flashcards!inner(front, back, flashcard_decks!inner(video_id))`)
      .lte("due_at", now).order("due_at");
    const ids = srcFilter as string[] | null;
    if (ids) {
      q = q.in("questions.video_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
      f = f.in("flashcards.flashcard_decks.video_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    }
    const [qr, fr] = await Promise.all([q, f]);
    if (qr.error) toast.error(qr.error.message);
    const allDue = [...(qr.data ?? []), ...(fr.data ?? [])].map(build).filter(Boolean) as DueCard[];
    const hasFilters = !!(flt.category || flt.tag || flt.source);

    if (alreadyDoneToday && !opts.extraRound && !hasFilters) {
      setQueue([]);
      setTotal(0);
      setHasMoreDue(allDue.length > 0);
      setSession({ done: 0, correct: 0 });
      soundSessionRef.current += 1;
      lastRef.current = null;
      setBonus(false);
      resetCard();
      await loadEmptyInfo(user.id);
      setLoading(false);
      return;
    }

    const sessionTarget = (!alreadyDoneToday && !opts.extraRound && !hasFilters)
      ? Math.max(1, goal - completedToday)
      : goal;
    const pickedCards = pickSession(allDue, sessionTarget, new Date());
    setQueue(pickedCards);
    setTotal(pickedCards.length);
    setHasMoreDue(allDue.length > pickedCards.length);
    setSession({ done: 0, correct: 0 }); soundSessionRef.current += 1;
    lastRef.current = null;
    window.dispatchEvent(new CustomEvent("yu:refresh"));
    setBonus(false);
    resetCard();
    if (pickedCards.length === 0) await loadEmptyInfo(user.id);
    setLoading(false);
  }, []);

  useEffect(() => { load(filters); }, [load, filters]);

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
    setTotal(picked10.length);
    setBonus(true);
    setSession({ done: 0, correct: 0 }); soundSessionRef.current += 1;
    resetCard();
    setLoading(false);
  };

  const addNow = async (all = false) => {
    if (!userIdRef.current) return;
    try {
      const r = await replenish(supabase, userIdRef.current, perDay, all ? { all: true } : { extra: 10 });
      toast.success(r.added ? `Added ${r.added} card${r.added === 1 ? "" : "s"}` : "Nothing new to add");
      await load(filters, { topUp: false });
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
    if (userIdRef.current && completedTodayRef.current > 0) {
      completedTodayRef.current = Math.max(0, completedTodayRef.current - 1);
      await supabase.from("profiles").update({
        session_day: todayISO(),
        session_progress: completedTodayRef.current,
      }).eq("user_id", userIdRef.current);
    }
    setQueue((q) => [last.card, ...q]);
    setSession((s) => ({ done: Math.max(0, s.done - 1), correct: s.correct }));
    resetCard();
    toast("Last grade undone");
    window.dispatchEvent(new CustomEvent("yu:refresh"));
  };

  const soundSessionRef = useRef(0);
  const soundSeqRef = useRef(0);
  const reveal = (isCorrect: boolean | null) => {
    setCorrect(isCorrect); setRevealed(true);
    if (isCorrect !== null && queue[0]) playSound(isCorrect ? "correct" : "tryAgain", `review-answer:${queue[0].id}:${++soundSeqRef.current}`);
  };

  const advance = (wasCorrect: boolean) => {
    if (queue.length === 1) playSound("complete", `review-complete:${soundSessionRef.current}`);
    setSession((s) => ({ done: s.done + 1, correct: s.correct + (wasCorrect ? 1 : 0) }));
    setQueue((q) => q.slice(1));
    resetCard();
  };

  const grade = async (rating: Grade) => {
    const current = queue[0];
    if (!current || !revealed || savingRef.current) return;
    const wasCorrect = correct ?? rating > 1;
    if (bonus) { advance(wasCorrect); return; }
    savingRef.current = true; setSaving(true); setSaveError(false);
    try { await gradeInner(current, rating, wasCorrect); }
    catch (e) { console.error(e); setSaveError(true); }
    finally { savingRef.current = false; setSaving(false); }
  };

  /** Streak + "done today" fields for finishing today's session. */
  const sessionDonePatch = async (uid: string, today: string): Promise<Record<string, unknown>> => {
    const { data: p } = await supabase.from("profiles").select("current_streak, longest_streak, streak_last_day").eq("user_id", uid).maybeSingle();
    const last = p?.streak_last_day ?? null;
    const y = new Date(); y.setDate(y.getDate() - 1);
    let streak = p?.current_streak ?? 0;
    if (last !== today) streak = last === y.toISOString().slice(0, 10) ? streak + 1 : 1;
    setStreak(streak);
    setDoneToday(true);
    return {
      current_streak: streak,
      longest_streak: Math.max(p?.longest_streak ?? 0, streak),
      streak_last_day: today,
      session_done_on: today,
    };
  };

  /** The queue just ran out without a grade (last card skipped or removed). */
  const queueEmptied = async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    if (!bonus && session.done > 0) {
      const today = todayISO();
      const patch = await sessionDonePatch(uid, today);
      await supabase.from("profiles").update(patch as any).eq("user_id", uid);
      window.dispatchEvent(new CustomEvent("yu:refresh"));
    }
    void loadEmptyInfo(uid);
  };

  /** Leave the current card out of this session without grading it; it stays due. */
  const skip = () => {
    if (!queue[0] || revealed || savingRef.current) return;
    const wasLast = queue.length === 1;
    setQueue((q) => q.slice(1));
    setTotal((t) => Math.max(0, t - 1));
    resetCard();
    if (wasLast) void queueEmptied();
  };

  /** Take the current card out of spaced repetition for good (undo from the toast). */
  const removeCurrent = async () => {
    const card = queue[0];
    const uid = userIdRef.current;
    if (!card || !uid || savingRef.current) return;
    savingRef.current = true; setSaving(true);
    try {
      await removeFromReview(supabase, uid, card.id, card.ref);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't remove that card. Please try again.");
      return;
    } finally { savingRef.current = false; setSaving(false); }
    if (lastRef.current?.card.id === card.id) lastRef.current = null;
    const wasLast = queue.length === 1;
    setQueue((q) => q.slice(1));
    setTotal((t) => Math.max(0, t - 1));
    resetCard();
    window.dispatchEvent(new CustomEvent("yu:refresh"));
    toast("Removed from your reviews", {
      description: "It won't come back unless you add it again from its study pack.",
      action: {
        label: "Undo",
        onClick: async () => {
          try {
            await restoreToReview(supabase, uid, card.raw, card.ref);
            setQueue((q) => [card, ...q]);
            setTotal((t) => t + 1);
            resetCard();
            window.dispatchEvent(new CustomEvent("yu:refresh"));
          } catch (e) {
            console.error(e);
            toast.error("Couldn't put that card back.");
          }
        },
      },
    });
    if (wasLast) void queueEmptied();
  };

  const gradeInner = async (current: DueCard, rating: Grade, wasCorrect: boolean) => {
    const now = new Date();
    const next = scheduler(retention).next(toFsrsCard(current.row, now), now, rating).card;
    const { error: uErr } = await supabase.from("cards").update(toRowPatch(next)).eq("id", current.id);
    if (uErr) { setSaveError(true); return; }
    const { data: rev, error: rErr } = await supabase
      .from("reviews")
      .insert({ card_id: current.id, result: rating === 1 ? "missed_it" : "got_it", rating, scheduled_days: next.scheduled_days })
      .select("id").single();
    if (rErr) {
      // Roll the schedule back so a failed review record can't half-apply.
      const r = current.row;
      await supabase.from("cards").update({ stability: r.stability, difficulty: r.difficulty, reps: r.reps, lapses: r.lapses, fsrs_state: r.fsrs_state, last_review: r.last_review, due_at: r.due_at, next_review_date: r.next_review_date, interval: r.interval }).eq("id", current.id);
      setSaveError(true); return;
    }
    lastRef.current = { card: current, reviewId: rev?.id ?? null };
    const uid = userIdRef.current;
    if (uid) {
      const today = todayISO();
      const nextProgress = completedTodayRef.current + 1;
      completedTodayRef.current = nextProgress;
      const patch: Record<string, unknown> = {
        user_id: uid,
        last_reviewed_on: today,
        session_day: today,
        session_progress: nextProgress,
      };
      if (queue.length === 1) Object.assign(patch, await sessionDonePatch(uid, today));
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

  const checkAnswer = () => {
    if (!current || revealed) return;
    if (current.format === "mcq" && picked != null) reveal(picked === current.question.correct_index);
    if (current.format === "truefalse" && tfPick != null) reveal(tfPick === current.tf!.isTrue);
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.key === "Escape" && focus) { setFocusMode(false); return; }
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === "z" || e.key === "Z") { void undo(); return; }
    if (!current) return;
    if (!revealed) {
      if (e.key === " " && current.format === "flip") { e.preventDefault(); reveal(null); }
      if (current.format === "mcq" && ["1", "2", "3", "4"].includes(e.key)) {
        const i = Number(e.key) - 1; if (i < (current.question.choices?.length ?? 0)) setPicked(i);
      }
      if (current.format === "truefalse" && (e.key === "t" || e.key === "f")) setTfPick(e.key === "t");
      if (e.key === "s" || e.key === "S") { skip(); return; }
      if (e.key === "Enter") { e.preventDefault(); checkAnswer(); }
      return;
    }
    if (e.key === "Escape" && focus) { setFocusMode(false); return; }
    if (["1", "2", "3", "4"].includes(e.key)) void grade(Number(e.key) as Grade);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const tagLabel = tagOptions.find((t) => t.id === filters.tag)?.label;
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const categories = Array.from(new Set(sources.map((s) => s.category).filter(Boolean))) as string[];
  const filtered = !!(filters.category || filters.tag || filters.source);
  const setF = (k: keyof ReviewFilters, v: string) => setFilters((f) => ({ ...f, [k]: v === "all" ? null : v }));

  const filterBar = !bonus && !focus && (
    <div className="grid gap-3 sm:grid-cols-3">
      <Select value={filters.category ?? "all"} onValueChange={(v) => setF("category", v)}>
        <SelectTrigger aria-label="Filter by category" className="h-11 rounded-xl bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          {categories.sort().map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filters.tag ?? "all"} onValueChange={(v) => setF("tag", v)}>
        <SelectTrigger aria-label="Filter by topic" className="h-11 rounded-xl bg-card"><SelectValue placeholder={tagLabel} /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All topics</SelectItem>
          {tagOptions.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filters.source ?? "all"} onValueChange={(v) => setF("source", v)}>
        <SelectTrigger aria-label="Filter by source" className="h-11 rounded-xl bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All sources</SelectItem>
          {sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.title}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  const header = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
      <div className="min-w-0">
        {!focus && <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">A little practice. A stronger memory.</h1>}
        {!focus && <p className="mt-1 text-base text-muted-foreground sm:text-lg">Bring what you've learned back to mind, one card at a time.</p>}
      </div>
      {current && (focus ? (
        <Button variant="outline" className="h-11 gap-2 rounded-xl" onClick={() => setFocusMode(false)}>
          <Minimize2 className="h-4 w-4" /> Exit focus
        </Button>
      ) : (
        <div className="flex items-center gap-2">
        <SoundToggle />
        <Button variant="outline" className="h-11 gap-2 rounded-xl" onClick={() => setFocusMode(true)}>
          <Focus className="h-4 w-4" /> Focus mode
        </Button>
        </div>
      ))}
    </div>
  );

  if (loading) return <div className="mx-auto max-w-6xl space-y-6">{header}<p className="text-sm text-muted-foreground">Loading…</p></div>;

  if (!current) {
    const nextLabel = empty.nextDue ? formatInterval(new Date(empty.nextDue).getTime() - Date.now()) : null;
    const state = reviewEmptyState({ sources: empty.sources, cards: empty.cards, filtered, sessionDone: session.done });
    const nextLine = nextLabel ? <p className="text-sm text-muted-foreground">Your next card is due in {nextLabel}.</p> : null;
    const addMore = empty.unreviewed > 0 && (
      <Button variant="outline" onClick={() => addNow(false)}><Plus className="mr-1 h-4 w-4" /> Add {Math.min(10, empty.unreviewed)} more cards</Button>
    );
    const bonusBtn = empty.cards > 0 && (
      <Button variant="outline" onClick={startBonus}><Shuffle className="mr-1 h-4 w-4" /> Bonus round</Button>
    );
    const keepGoingBtn = hasMoreDue && (
      <Button onClick={() => load(filters, { topUp: false, extraRound: true })}>
        Keep going ({dailyGoal} more) <ArrowRight className="ml-1 h-4 w-4" />
      </Button>
    );
    const dashBtn = <Button variant={keepGoingBtn ? "outline" : "default"} asChild><Link to="/dashboard">Back to dashboard</Link></Button>;
    const showDoneToday = state === "session-done" || (doneToday && !filtered);
    return (
      <div className="mx-auto max-w-6xl space-y-8">
        {header}
        {filterBar}
        <Card className="mx-auto max-w-xl space-y-4 rounded-3xl p-8 text-center">
          <img src={celebratingMascot.url} alt="" aria-hidden="true" width={160} height={160} className="mx-auto h-40 w-40 object-contain" />
          {showDoneToday && (
            <>
              <h2 className="text-2xl font-bold">{bonus ? "Bonus round complete!" : "Done for today!"}</h2>
              {streak > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
                  <Flame className="h-4 w-4" /> {streak}-day streak
                </div>
              )}
              {session.done > 0 ? (
                <p className="text-sm text-muted-foreground">
                  {bonus ? "Bonus round: " : ""}You reviewed {session.done} card{session.done === 1 ? "" : "s"} and remembered {session.correct}.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  You finished today's {dailyGoal}-card session. Come back tomorrow, or do another quick round now.
                </p>
              )}
              {!bonus && !hasMoreDue && nextLine}
              {bonus && <p className="text-xs text-muted-foreground">Bonus rounds are practice only and don't change your schedule.</p>}
              <div className="flex flex-wrap justify-center gap-2">
                {keepGoingBtn}
                {dashBtn}
                {!hasMoreDue && bonusBtn}
                {!hasMoreDue && addMore}
              </div>
            </>
          )}
          {!showDoneToday && state === "filtered" && (
            <>
              <h2 className="text-xl font-semibold">Nothing due for these filters.</h2>
              <div className="flex justify-center"><Button onClick={() => setFilters({ category: null, tag: null, source: null })}>View all reviews</Button></div>
            </>
          )}
          {!showDoneToday && state === "no-sources" && (
            <>
              <h2 className="text-xl font-semibold">Your study space starts with one source.</h2>
              <p className="text-sm text-muted-foreground">Add a video, document or notes and Memberry builds a quiz you can review.</p>
              <div className="flex justify-center">
                <Button onClick={() => window.dispatchEvent(new CustomEvent("yu:add-source", { detail: {} }))}><Plus className="mr-1 h-4 w-4" /> Add source</Button>
              </div>
            </>
          )}
          {!showDoneToday && state === "nothing-in-review" && (
            <>
              <h2 className="text-xl font-semibold">Choose what you'd like to remember.</h2>
              <p className="text-sm text-muted-foreground">Open a study pack and add questions to your reviews. Memberry also adds a few new items each day automatically.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild><Link to="/library">Browse study packs</Link></Button>
                {addMore}
              </div>
            </>
          )}
          {!showDoneToday && state === "caught-up" && (
            <>
              <h2 className="text-xl font-semibold">You're caught up for now.</h2>
              {nextLine}
              <div className="flex flex-wrap justify-center gap-2">{dashBtn}{bonusBtn}{addMore}</div>
              {bonusBtn && <p className="text-xs text-muted-foreground">Bonus rounds are practice only and don't change your schedule.</p>}
            </>
          )}
          {!showDoneToday && state !== "filtered" && empty.unreviewed > 10 && (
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
  const reaction = reviewReaction({ revealed, correct, error: saveError });
  const src = current.sourceId ? sourceMap.get(current.sourceId) : undefined;
  const totalCards = Math.max(total, session.done + queue.length);
  const pct = totalCards ? Math.round((session.done / totalCards) * 100) : 0;
  const canCheck = (current.format === "mcq" && picked != null) || (current.format === "truefalse" && tfPick != null);
  const instruction = current.format === "mcq" ? "Choose the best answer." : current.format === "truefalse" ? "Is this statement true or false?" : current.format === "flip" ? "Recall the answer, then reveal it." : "Type what you remember.";

  const hint = () => { if (tutorCtx) tutor.ask(tutorCtx, "Give me a hint"); };

  const optionRow = (key: string | number, letter: string, label: string, selected: boolean, isC: boolean, onClick: () => void) => (
    <button
      key={key}
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={revealed}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl sm:gap-4 border bg-card p-2 pr-4 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        !revealed && !selected && "border-border hover:bg-accent/60",
        !revealed && selected && "border-primary bg-accent",
        revealed && isC && "border-primary bg-primary/10",
        revealed && selected && !isC && "border-destructive bg-destructive/10",
        revealed && !isC && !selected && "opacity-60",
      )}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted font-semibold text-foreground sm:h-10 sm:w-10">{letter}</span>
      <span aria-hidden="true" className={cn("hidden h-6 w-6 sm:grid shrink-0 place-items-center rounded-full border-2", selected ? "border-primary" : "border-border")}>
        {selected && <span className="h-3 w-3 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-foreground">{label}</span>
      {revealed && isC && <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary"><Check className="h-4 w-4" /> Correct answer</span>}
      {revealed && selected && !isC && <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-destructive"><X className="h-4 w-4" /> Your answer</span>}
      </span>
    </button>
  );

  return (
    <div className={cn("mx-auto space-y-5", focus ? "max-w-3xl" : "max-w-6xl")}>
      {header}
      <div className={cn("grid gap-6", !focus && "lg:grid-cols-[minmax(0,1fr)_300px]")}>
        <div className="min-w-0 space-y-4">
          {filterBar}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-5 py-3">
            <span className="font-bold text-foreground">{bonus ? "Bonus round" : "Today's review"}</span>
            <div className="h-2.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={totalCards} aria-valuenow={session.done}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-sm text-muted-foreground">{session.done} of {totalCards} reviewed <span aria-hidden="true">|</span> {queue.length} remaining</span>
          </div>

          {!focus && <div className="lg:hidden"><ReviewMascot reaction={reaction} streak={streak} compact /></div>}
          {focus && <div className="sr-only" role="status" aria-live="polite">{reaction !== "idle" ? reaction : ""}</div>}

          <Card className="rounded-3xl border-t-4 border-t-review-panel p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1 rounded-lg px-3 py-1 text-sm"><Sparkles className="h-3.5 w-3.5" />{FORMAT_LABEL[current.format]}</Badge>
              {src?.category && <Badge variant="outline" className="rounded-lg px-3 py-1 text-sm">{src.category}</Badge>}
              {current.mastered && <Badge variant="outline" className="rounded-lg">Mastered</Badge>}
              <span className="ml-auto text-sm text-muted-foreground">Card {Math.min(session.done + 1, totalCards)} of {totalCards}</span>
            </div>
            {src && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">From: <Link to="/videos/$id" params={{ id: src.id }} className="text-foreground hover:underline">{src.title}</Link></span>
              </p>
            )}

            {current.format === "truefalse" ? (
              <>
                <p className="mt-5 text-sm text-muted-foreground">{current.question.question_text}</p>
                <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">"{current.tf!.statement}"</h2>
              </>
            ) : current.format === "blank" && current.blank ? (
              <>
                <p className="mt-5 text-sm text-muted-foreground">{current.question.question_text}</p>
                <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">{blankOut(current.question.answer, current.blank)}</h2>
              </>
            ) : (
              <h2 className="mt-5 text-2xl font-bold text-foreground sm:text-3xl">{current.question.question_text}</h2>
            )}
            <p className="mt-2 text-base text-muted-foreground">{instruction}</p>

            {current.format === "mcq" && (
              <div className="mt-5 grid gap-3.5" role="radiogroup" aria-label="Answer choices">
                {choices.map((c, i) => optionRow(i, String.fromCharCode(65 + i), c, picked === i, i === correctIdx, () => setPicked(i)))}
              </div>
            )}
            {current.format === "truefalse" && (
              <div className="mt-5 grid gap-3.5" role="radiogroup" aria-label="True or false">
                {[true, false].map((v) => optionRow(String(v), v ? "T" : "F", v ? "True" : "False", tfPick === v, v === current.tf!.isTrue, () => setTfPick(v)))}
              </div>
            )}

            {isTypeIn && !revealed && (
              <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); submitTyped(); }}>
                <Input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={current.format === "blank" ? "Missing word…" : "Type what you remember…"} className="h-11" />
                <Button type="submit" className="h-11" disabled={!typed.trim()}>Check</Button>
                <Button type="button" variant="ghost" className="h-11" onClick={() => reveal(false)}>Show</Button>
              </form>
            )}

            {revealed && (
              <div className="mt-5 space-y-2 rounded-2xl bg-muted p-4 text-sm">
                {isTypeIn && typed && <p className="text-muted-foreground">You wrote: {typed}</p>}
                <p><span className="font-semibold">Answer:</span> {current.question.answer}</p>
                {current.question.talking_point && <p className="text-muted-foreground">{current.question.talking_point}</p>}
              </div>
            )}
            {saveError && (
              <p role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                We couldn't save that review. Nothing was recorded — please try rating again.
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              {!revealed ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" className="h-11 gap-2 rounded-xl" onClick={hint} disabled={!tutorCtx}>
                    <Lightbulb className="h-4 w-4" /> Get a hint
                  </Button>
                  <Button variant="ghost" className="h-11 gap-2 rounded-xl text-muted-foreground" onClick={skip}>
                    <SkipForward className="h-4 w-4" aria-hidden /> Skip
                  </Button>
                </div>
              ) : <span />}
              {!revealed && current.format === "flip" && (
                <Button className="h-11 gap-2 rounded-xl px-6" onClick={() => reveal(null)}>Reveal answer <ArrowRight className="h-4 w-4" /></Button>
              )}
              {!revealed && (current.format === "mcq" || current.format === "truefalse") && (
                <Button className="h-11 gap-2 rounded-xl px-6" disabled={!canCheck} onClick={checkAnswer}>Check answer <ArrowRight className="h-4 w-4" /></Button>
              )}
            </div>

            {revealed && (
              bonus ? (
                <Button className="mt-4 h-11 w-full rounded-xl" onClick={() => grade(correct === false ? 1 : 3)}>Continue</Button>
              ) : (
                <div className="mt-2">
                  <p className="mb-2 text-sm text-muted-foreground">How well did you remember it?</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GRADES.map((g) => (
                      <Button
                        key={g.grade}
                        variant={g.grade === suggested ? "default" : "outline"}
                        className="flex h-auto flex-col rounded-xl py-2"
                        disabled={saving}
                        onClick={() => grade(g.grade)}
                      >
                        <span>{g.label}</span>
                        <span className="text-xs opacity-90">{previews[g.grade]} · {g.key}</span>
                      </Button>
                    ))}
                  </div>
                </div>
              )
            )}
            {revealed && (
              <div className="mt-3 flex justify-end">
                <Button variant="ghost" size="sm" className="gap-1.5 rounded-lg text-muted-foreground" disabled={saving} onClick={() => void removeCurrent()}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove from review
                </Button>
              </div>
            )}
          </Card>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>1–4 select or grade · Enter check · Space flip · S skip · Z undo{focus ? " · Esc exit focus" : ""}</span>
            <Link to="/dashboard" onClick={() => setFocusMode(false)} className="underline">End session</Link>
          </div>
        </div>
        {!focus && (
          <aside className="hidden lg:block">
            <ReviewMascot reaction={reaction} streak={streak} />
          </aside>
        )}
      </div>
    </div>
  );
}
