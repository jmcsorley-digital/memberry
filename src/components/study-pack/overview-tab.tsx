import { Link } from "@tanstack/react-router";
import { parseSummary } from "@/lib/study-pack";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Layers,
  MessageSquareText,
  Sparkles,
  Target,
} from "lucide-react";
import readingMascot from "@/assets/memberry-reading.png.asset.json";
import { cn } from "@/lib/utils";
import { reviewBreakdown } from "@/lib/review-breakdown";

export type OverviewStats = {
  quizCount: number;
  quizSavedCount: number;
  flashcardCount: number;
  flashcardSavedCount: number;
  deckId: string | null;
  workbookPromptTotal: number;
  workbookAnswered: number;
  hasWorkbook: boolean;
  teachSectionCount: number;
  teachPracticedCount: number;
  dueCount: number;
  pendingReviewCount: number;
};

export function OverviewTab({
  sourceId,
  hasTranscript,
  summary,
  stats,
  generatingQuiz,
  summarizing,
  makingCards,
  generateError,
  summaryError,
  flashError,
  addingAll,
  onSelectTab,
  onGenerateQuiz,
  onSummarize,
  onMakeFlashcards,
  onAddAllToReview,
}: {
  sourceId: string;
  hasTranscript: boolean;
  summary: string | null;
  stats: OverviewStats;
  generatingQuiz: boolean;
  summarizing: boolean;
  makingCards: boolean;
  generateError: string | null;
  summaryError: string | null;
  flashError: string | null;
  addingAll: boolean;
  onSelectTab: (tab: "quiz" | "flashcards" | "workbook" | "source") => void;
  onGenerateQuiz: () => void;
  onSummarize: () => void;
  onMakeFlashcards: () => void;
  onAddAllToReview: () => void;
}) {
  const parsed = summary ? parseSummary(summary) : null;
  const totalSaved = stats.quizSavedCount + stats.flashcardSavedCount;
  const totalEligible = stats.quizCount + stats.flashcardCount;

  const practiceTileClass = (tint: "blush" | "lavender", clickable: boolean) =>
    cn(
      "group flex items-center gap-3.5 rounded-2xl border border-border/80 p-4 text-left transition-colors",
      tint === "blush" ? "bg-auth-blush/55 hover:bg-auth-blush" : "bg-auth-lavender/55 hover:bg-auth-lavender",
      clickable && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_310px]">
      {/* Left main column */}
      <div className="min-w-0 space-y-6">
        <Card className="rounded-3xl p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="secondary" className="rounded-full bg-auth-lavender px-3 py-0.5 text-xs font-semibold text-foreground">
              Summary
            </Badge>
            <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              The big picture
            </h2>
          </div>

          {parsed && (parsed.overview.length > 0 || parsed.keyPoints.length > 0) ? (
            <div className="mt-4 space-y-5">
              {parsed.overview.length > 0 && (
                <div className="space-y-3 text-sm leading-relaxed text-foreground/90 sm:text-base">
                  {parsed.overview.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              )}

              {parsed.keyPoints.length > 0 && (
                <div>
                  <h3 className="text-base font-bold text-foreground">Key ideas</h3>
                  <ol className="mt-4 space-y-5">
                    {parsed.keyPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-auth-blush text-xs font-bold text-primary">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1 text-sm leading-relaxed sm:text-base">
                          {pt.title && <p className="font-semibold text-foreground">{pt.title}</p>}
                          <p className="mt-0.5 text-foreground/90">{pt.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {parsed.takeaway && (
                <div className="rounded-2xl border border-border bg-review-panel/50 px-4 py-3 text-sm">
                  <span className="font-semibold text-foreground">Takeaway: </span>
                  <span className="text-foreground/90">{parsed.takeaway}</span>
                </div>
              )}

              <p className="border-t border-border pt-3 text-xs text-muted-foreground">
                AI-generated summary · Check the source for context
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-sm text-muted-foreground">
                {summaryError
                  ? `Summary failed: ${summaryError}`
                  : hasTranscript
                    ? "No summary has been created for this source yet."
                    : "This source has no text yet, so a summary can't be generated."}
              </p>
              {hasTranscript && (
                <Button size="sm" variant="outline" className="gap-1.5 rounded-xl" onClick={onSummarize} disabled={summarizing}>
                  <Sparkles className="h-4 w-4" />
                  {summarizing ? "Summarizing…" : summaryError ? "Retry summary" : "Create summary"}
                </Button>
              )}
            </div>
          )}
        </Card>

        <Card className="rounded-3xl p-5 sm:p-7">
          <h2 className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
            Choose how to practice
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {/* Quiz */}
            <button
              type="button"
              className={practiceTileClass("blush", true)}
              onClick={() => (stats.quizCount > 0 ? onSelectTab("quiz") : hasTranscript ? onGenerateQuiz() : onSelectTab("quiz"))}
              disabled={generatingQuiz}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-xs">
                <Target className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground">Quiz</p>
                <p className="text-xs text-muted-foreground">
                  {generatingQuiz
                    ? "Generating questions…"
                    : generateError
                      ? "Generation failed — tap to retry"
                      : stats.quizCount > 0
                        ? `${stats.quizCount} question${stats.quizCount === 1 ? "" : "s"} · Test your understanding`
                        : hasTranscript
                          ? "Generate questions to practice"
                          : "Needs source text"}
                </p>
              </div>
              {generateError ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              )}
            </button>

            {/* Flashcards */}
            <button
              type="button"
              className={practiceTileClass("lavender", true)}
              onClick={() => (stats.deckId ? onSelectTab("flashcards") : hasTranscript ? onMakeFlashcards() : onSelectTab("flashcards"))}
              disabled={makingCards}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-xs">
                <Layers className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground">Flashcards</p>
                <p className="text-xs text-muted-foreground">
                  {makingCards
                    ? "Building deck…"
                    : flashError
                      ? "Generation failed — tap to retry"
                      : stats.deckId
                        ? `${stats.flashcardCount} card${stats.flashcardCount === 1 ? "" : "s"} · Recall the key ideas`
                        : hasTranscript
                          ? "Build flashcards from this source"
                          : "Needs source text"}
                </p>
              </div>
              {flashError ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
              ) : (
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              )}
            </button>

            {/* Workbook */}
            <button
              type="button"
              className={practiceTileClass("lavender", true)}
              onClick={() => onSelectTab("workbook")}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-xs">
                <BookOpen className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground">Workbook</p>
                <p className="text-xs text-muted-foreground">
                  {stats.hasWorkbook
                    ? stats.workbookAnswered > 0
                      ? `${stats.workbookAnswered} of ${stats.workbookPromptTotal} prompts answered`
                      : `${stats.workbookPromptTotal} prompt${stats.workbookPromptTotal === 1 ? "" : "s"} · Put it into practice`
                    : hasTranscript
                      ? "Create reflection prompts"
                      : "Needs source text"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>

            {/* Teach */}
            <Link
              to="/teach/$videoId"
              params={{ videoId: sourceId }}
              className={practiceTileClass("blush", true)}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-card text-primary shadow-xs">
                <MessageSquareText className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-foreground">Teach</p>
                <p className="text-xs text-muted-foreground">
                  {stats.teachSectionCount > 0
                    ? `${stats.teachPracticedCount} of ${stats.teachSectionCount} sections practiced`
                    : "Explain it in your own words"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Right supporting rail */}
      <div className="space-y-6">
        <div className="rounded-3xl border border-border bg-review-panel p-5 text-center sm:text-left">
          <img
            src={readingMascot.url}
            alt=""
            aria-hidden="true"
            className="mx-auto h-36 w-36 object-contain"
          />
          <p className="mt-3 text-xl font-extrabold text-foreground">Make it yours.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Read the ideas, then test your recall or explain one in your own words.
          </p>
        </div>

        <Card className="space-y-4 rounded-3xl p-5">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-foreground" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">Spaced review</h2>
          </div>

          <div className="grid grid-cols-2 divide-x divide-border rounded-2xl border border-border bg-background/60 p-3">
            <div className="pr-3">
              <p className="text-2xl font-extrabold text-foreground">{totalSaved}</p>
              <p className="text-xs text-muted-foreground">saved to review</p>
            </div>
            <div className="pl-3">
              <p className={cn("text-2xl font-extrabold", stats.dueCount > 0 ? "text-primary" : "text-foreground")}>
                {stats.dueCount}
              </p>
              <p className="text-xs text-muted-foreground">due now</p>
            </div>
          </div>

          {(stats.quizCount > 0 || stats.flashcardCount > 0) && (
            <div className="space-y-1 text-xs text-muted-foreground">
              {stats.quizCount > 0 && (
                <p>{stats.quizSavedCount} of {stats.quizCount} quiz question{stats.quizCount === 1 ? "" : "s"} saved</p>
              )}
              {stats.flashcardCount > 0 && (
                <p>{stats.flashcardSavedCount} of {stats.flashcardCount} flashcard{stats.flashcardCount === 1 ? "" : "s"} saved</p>
              )}
            </div>
          )}

          <div className="space-y-2 border-t border-border pt-3">
            {stats.dueCount > 0 ? (
              <Link
                to="/review"
                search={{ source: sourceId }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Review due cards <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <p className="text-xs text-muted-foreground">
                {totalSaved > 0 ? "Nothing due right now. Cards return when they're due." : "Save items to bring them back over time."}
              </p>
            )}

            {totalEligible > 0 && (
              stats.pendingReviewCount > 0 ? (
                <div className="space-y-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 rounded-xl"
                    disabled={addingAll}
                    onClick={onAddAllToReview}
                  >
                    <Check className="h-4 w-4" />
                    {addingAll ? "Adding…" : `Add to review (${stats.pendingReviewCount})`}
                  </Button>
                  {reviewBreakdown(stats.pendingReviewCount, stats.quizCount - stats.quizSavedCount) && (
                    <p className="text-center text-xs text-muted-foreground">
                      {reviewBreakdown(stats.pendingReviewCount, stats.quizCount - stats.quizSavedCount)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Check className="h-3.5 w-3.5 text-primary" /> All eligible items are saved to review
                </p>
              )
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}