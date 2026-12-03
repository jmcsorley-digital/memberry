import { useEffect, useRef, useState } from "react";
import { ReviewMascot } from "@/components/review/review-mascot";
import { SoundToggle } from "@/components/sound-toggle";
import { reviewReaction } from "@/lib/review-reaction";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  Lightbulb,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import celebratingMascot from "@/assets/memberry-celebrating.png.asset.json";
import { cn } from "@/lib/utils";
import { reviewBreakdown } from "@/lib/review-breakdown";
import type { QuizAttempt, StudyQuestion } from "./types";

export type SuggestedQ = {
  question_text: string;
  answer: string;
  talking_point: string;
  choices: string[];
  correct_index: number;
  distractor_kind: string;
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuizPractice({
  questions,
  hasTranscript,
  generating,
  generateError,
  remembered,
  autoAdded,
  pendingCount,
  addingAll,
  attempts,
  index,
  showResults,
  onSelectChoice,
  onCheckAnswer,
  onRevealRecall,
  onIndexChange,
  onShowResults,
  onRetryQuiz,
  onToggleRemember,
  onAddAllToReview,
  onGenerateQuiz,
  onBackToOverview,
  onSuggest,
  onAddSuggested,
}: {
  questions: StudyQuestion[];
  hasTranscript: boolean;
  generating: boolean;
  generateError: string | null;
  remembered: Record<string, string>;
  autoAdded: Record<string, boolean>;
  pendingCount: number;
  addingAll: boolean;
  attempts: Record<string, QuizAttempt>;
  index: number;
  showResults: boolean;
  onSelectChoice: (questionId: string, choiceIndex: number) => void;
  onCheckAnswer: (q: StudyQuestion) => void;
  onRevealRecall: (q: StudyQuestion) => void;
  onIndexChange: (next: number) => void;
  onShowResults: (show: boolean) => void;
  onRetryQuiz: () => void;
  onToggleRemember: (q: StudyQuestion, on: boolean) => void;
  onAddAllToReview: () => void;
  onGenerateQuiz: () => void;
  onBackToOverview: () => void;
  onSuggest: (hint: string) => Promise<SuggestedQ>;
  onAddSuggested: (q: SuggestedQ) => Promise<void>;
}) {
  const safeIdx = Math.max(0, Math.min(index, Math.max(0, questions.length - 1)));
  const current = questions[safeIdx];
  const attempt: QuizAttempt = current
    ? attempts[current.id] ?? { picked: null, revealed: false, correct: null }
    : { picked: null, revealed: false, correct: null };

  const choices = current?.choices ?? [];
  const isMcq = choices.length >= 2 && current?.correct_index != null;
  const answeredCount = questions.filter((q) => attempts[q.id]?.revealed).length;
  const correctCount = questions.filter((q) => attempts[q.id]?.correct === true).length;
  const inReviewCount = questions.filter((q) => !!remembered[q.id]).length;
  const remaining = Math.max(0, questions.length - answeredCount);
  const pct = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
  const reaction = reviewReaction({ revealed: attempt.revealed, correct: attempt.correct, error: false });

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (!current || showResults) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (!attempt.revealed) {
      if (isMcq && ["1", "2", "3", "4"].includes(e.key)) {
        const i = Number(e.key) - 1;
        if (i < choices.length) onSelectChoice(current.id, i);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (isMcq && attempt.picked !== null) onCheckAnswer(current);
        else if (!isMcq) onRevealRecall(current);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (safeIdx < questions.length - 1) onIndexChange(safeIdx + 1);
      else onShowResults(true);
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  if (questions.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl rounded-3xl p-8 text-center">
        <h2 className="text-xl font-bold text-foreground">No quiz questions yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {hasTranscript
            ? "Generate multiple-choice questions from this source to test your understanding."
            : "This source has no text yet, so a quiz can't be created."}
        </p>
        {generateError && <p className="mt-2 text-sm text-destructive">{generateError}</p>}
        {hasTranscript && (
          <Button className="mt-5 gap-1.5 rounded-xl" onClick={onGenerateQuiz} disabled={generating}>
            <Sparkles className="h-4 w-4" />
            {generating ? "Generating…" : generateError ? "Retry" : "Generate quiz"}
          </Button>
        )}
      </Card>
    );
  }

  if (showResults) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Card className="space-y-5 rounded-3xl p-7 text-center sm:p-9" aria-live="polite">
          <img
            src={celebratingMascot.url}
            alt=""
            aria-hidden="true"
            className="mx-auto h-36 w-36 object-contain"
          />
          <div>
            <h2 className="text-2xl font-extrabold text-foreground sm:text-3xl">
              You got {correctCount} of {questions.length} right
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {inReviewCount} of {questions.length} question{questions.length === 1 ? "" : "s"} saved to your spaced reviews.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {pendingCount > 0 && (
              <Button className="gap-1.5 rounded-xl" disabled={addingAll} onClick={onAddAllToReview}>
                <Check className="h-4 w-4" />
                {addingAll ? "Adding…" : `Add to review (${pendingCount})`}
              </Button>
            )}
            <Button variant={pendingCount > 0 ? "outline" : "default"} className="gap-1.5 rounded-xl" onClick={onRetryQuiz}>
              <RotateCcw className="h-4 w-4" /> Retry quiz
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={() => { onShowResults(false); onIndexChange(0); }}>
              Review answers
            </Button>
            <Button variant="ghost" className="rounded-xl" onClick={onBackToOverview}>
              Back to Overview
            </Button>
          </div>
          {pendingCount > 0 && reviewBreakdown(pendingCount, questions.length - inReviewCount) && (
            <p className="text-sm text-muted-foreground">{reviewBreakdown(pendingCount, questions.length - inReviewCount)}</p>
          )}
        </Card>
        <SuggestQuestionSection onSuggest={onSuggest} onAdd={onAddSuggested} />
      </div>
    );
  }

  if (!current) return null;
  const correctIdx = current.correct_index ?? -1;

  return (
    <div className="space-y-7">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-6">
          {/* Progress bar */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-5 py-3">
            <span className="font-bold text-foreground">Quiz practice</span>
            <div
              className="h-2.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={0}
              aria-valuemax={questions.length}
              aria-valuenow={answeredCount}
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-sm text-muted-foreground">
              {answeredCount} of {questions.length} answered <span aria-hidden="true">|</span> {remaining} remaining
            </span>
            <SoundToggle className="h-8 w-8" />
          </div>

          <div className="lg:hidden">
            <ReviewMascot reaction={reaction} compact mode="quiz" />
          </div>

          {/* Active question card */}
          <Card className="rounded-3xl border-t-4 border-t-review-panel p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1 rounded-lg px-3 py-1 text-sm">
                <Sparkles className="h-3.5 w-3.5" />
                {isMcq ? "Multiple choice" : "Recall"}
              </Badge>
              <span className="ml-auto text-sm text-muted-foreground">
                Question {safeIdx + 1} of {questions.length}
              </span>
            </div>

            <h2 className="mt-5 text-xl font-bold leading-snug text-foreground sm:text-2xl">
              {current.question_text}
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {isMcq ? "Choose the best answer." : "Think of the answer, then reveal it."}
            </p>

            {isMcq && (
              <div className="mt-5 space-y-3.5" role="radiogroup" aria-label="Answer choices">
                {choices.map((c, i) => {
                  const selected = attempt.picked === i;
                  const isCorrect = i === correctIdx;
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={attempt.revealed}
                      onClick={() => onSelectChoice(current.id, i)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border bg-card p-2.5 pr-4 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4",
                        !attempt.revealed && !selected && "border-border hover:bg-accent/60",
                        !attempt.revealed && selected && "border-primary bg-accent",
                        attempt.revealed && isCorrect && "border-primary bg-primary/10",
                        attempt.revealed && selected && !isCorrect && "border-destructive bg-destructive/10",
                        attempt.revealed && !isCorrect && !selected && "opacity-60",
                      )}
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted font-semibold text-foreground sm:h-10 sm:w-10">
                        {LETTERS[i] ?? i + 1}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "hidden h-6 w-6 shrink-0 place-items-center rounded-full border-2 sm:grid",
                          selected ? "border-primary" : "border-border",
                        )}
                      >
                        {selected && <span className="h-3 w-3 rounded-full bg-primary" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-foreground">{c}</span>
                        {attempt.revealed && isCorrect && (
                          <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary">
                            <Check className="h-4 w-4" /> Correct answer
                          </span>
                        )}
                        {attempt.revealed && selected && !isCorrect && (
                          <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-destructive">
                            <X className="h-4 w-4" /> Your answer
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {attempt.revealed && (
              <div className="mt-5 space-y-1.5 rounded-2xl border border-border bg-review-panel/50 p-4 text-sm">
                <p className="font-semibold text-foreground">
                  Answer: <span className="font-normal text-foreground">{current.answer}</span>
                </p>
                {current.talking_point && (
                  <p className="text-muted-foreground">{current.talking_point}</p>
                )}
              </div>
            )}

            {/* Review enrollment row */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
              <Switch
                id={`q-rem-${current.id}`}
                checked={!!remembered[current.id]}
                onCheckedChange={(on) => onToggleRemember(current, on)}
              />
              <Label htmlFor={`q-rem-${current.id}`} className="cursor-pointer text-sm">
                {remembered[current.id] ? "In your reviews" : "Add to review"}
              </Label>
              {autoAdded[current.id] && remembered[current.id] && (
                <span className="text-xs font-semibold text-primary">Added to your reviews</span>
              )}
            </div>

            {/* Action footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="outline"
                className="gap-1.5 rounded-xl"
                disabled={safeIdx === 0}
                onClick={() => onIndexChange(safeIdx - 1)}
              >
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>

              {!attempt.revealed ? (
                isMcq ? (
                  <Button
                    className="gap-1.5 rounded-xl px-6"
                    disabled={attempt.picked === null}
                    onClick={() => onCheckAnswer(current)}
                  >
                    Check answer
                  </Button>
                ) : (
                  <Button className="gap-1.5 rounded-xl px-6" onClick={() => onRevealRecall(current)}>
                    <Eye className="h-4 w-4" /> Reveal answer
                  </Button>
                )
              ) : safeIdx < questions.length - 1 ? (
                <Button className="gap-1.5 rounded-xl px-6" onClick={() => onIndexChange(safeIdx + 1)}>
                  Next question <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button className="gap-1.5 rounded-xl px-6" onClick={() => onShowResults(true)}>
                  See results <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </Card>

          <SuggestQuestionSection onSuggest={onSuggest} onAdd={onAddSuggested} />
        </div>

        <div className="hidden lg:block">
          <ReviewMascot reaction={reaction} mode="quiz" />
        </div>
      </div>
    </div>
  );
}

function SuggestQuestionSection({
  onSuggest,
  onAdd,
}: {
  onSuggest: (hint: string) => Promise<SuggestedQ>;
  onAdd: (q: SuggestedQ) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<SuggestedQ | null>(null);

  const run = async () => {
    const h = hint.trim();
    if (h.length < 3) return toast.error("Give it a bit more to work with.");
    setBusy(true);
    try {
      setPreview(await onSuggest(h));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      await onAdd(preview);
      toast.success("Question added.");
      setPreview(null);
      setHint("");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="rounded-2xl p-4">
        <CollapsibleTrigger asChild>
          <button type="button" className="flex w-full items-center justify-between text-left">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-primary" /> Suggest a question
            </span>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <p className="text-sm text-muted-foreground">
            Missed a key point? Tell Memberry what to test and we'll write a question from this source.
          </p>
          <Textarea
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder="e.g. What should you check before publishing generated legal policies?"
            rows={3}
            className="mt-3 rounded-xl"
            disabled={busy}
          />
          <div className="mt-2 flex justify-end">
            <Button onClick={() => void run()} disabled={busy || preview !== null} size="sm" className="gap-1.5 rounded-xl">
              <Sparkles className="h-3.5 w-3.5" />
              {busy && !preview ? "Generating…" : "Generate question"}
            </Button>
          </div>
          {preview && (
            <div className="mt-4 space-y-3 rounded-xl border bg-muted/30 p-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Preview</p>
              <p className="font-medium">{preview.question_text}</p>
              <ul className="space-y-2 text-sm">
                {preview.choices.map((c, i) => (
                  <li
                    key={i}
                    className={cn(
                      "rounded border p-2",
                      i === preview.correct_index && "border-primary bg-primary/10",
                    )}
                  >
                    {c}
                    {i === preview.correct_index && <Check className="ml-1 inline h-3.5 w-3.5 text-primary" />}
                  </li>
                ))}
              </ul>
              <p className="text-sm"><span className="font-semibold">Answer:</span> {preview.answer}</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => void confirm()} disabled={busy}>
                  {busy ? "Adding…" : "Add to quiz"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={busy}>
                  Discard
                </Button>
              </div>
            </div>
          )}
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}