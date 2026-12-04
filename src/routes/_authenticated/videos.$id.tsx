import { useCallback, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useTutorPageContext } from "@/components/tutor/tutor-provider";
import { StudyPackHeader } from "@/components/study-pack/study-pack-header";
import { EditDetailsDialog } from "@/components/study-pack/edit-details-dialog";
import { OverviewTab, type OverviewStats } from "@/components/study-pack/overview-tab";
import { QuizPractice } from "@/components/study-pack/quiz-practice";
import { SourceTab } from "@/components/study-pack/source-tab";
import type { QuizAttempt, StudyQuestion, StudyTag, StudyVideo } from "@/components/study-pack/types";
import { FlashcardStudy } from "@/components/flashcards/flashcard-study";
import { WorkbookEditor } from "@/components/workbook/workbook-editor";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Layers } from "lucide-react";
import { playSound } from "@/lib/sound";
import {
  addSuggestedQuestion,
  deleteVideo,
  generateQuestions,
  generateTags,
  prepareExistingVideo,
  suggestQuestion,
} from "@/lib/quiz.functions";
import { generateQuizFor } from "@/lib/generate-quiz";
import { replenish, loadCandidates } from "@/lib/review-intake";
import { autoAddMissedQuestion } from "@/lib/review-intake.functions";
import { shouldAutoAddMissedQuestion } from "@/lib/review-session";
import { generateFlashcards } from "@/lib/flashcards.functions";
import { summarizeTranscript } from "@/lib/summary.functions";
import { workbookProgress } from "@/lib/study-collection";
import { resolveBackTarget } from "@/lib/study-pack";
import type { WorkbookField } from "@/lib/workbook.functions";

export const Route = createFileRoute("/_authenticated/videos/$id")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { tab?: string; from?: string } => ({
    tab: typeof s["tab"] === "string" ? s["tab"] : undefined,
    from: typeof s["from"] === "string" ? s["from"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Study pack — Memberry" },
      { name: "description", content: "Learn from your saved material with summaries, quizzes, flashcards, workbooks, and notes." },
      { property: "og:title", content: "Study pack — Memberry" },
      { property: "og:description", content: "Learn from your saved material with summaries, quizzes, flashcards, workbooks, and notes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VideoPage,
});

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "quiz", label: "Quiz" },
  { value: "flashcards", label: "Flashcards" },
  { value: "workbook", label: "Workbook" },
  { value: "source", label: "Source" },
] as const;

const EMPTY_STATS: OverviewStats = {
  quizCount: 0,
  quizSavedCount: 0,
  flashcardCount: 0,
  flashcardSavedCount: 0,
  deckId: null,
  workbookPromptTotal: 0,
  workbookAnswered: 0,
  hasWorkbook: false,
  teachSectionCount: 0,
  teachPracticedCount: 0,
  dueCount: 0,
  pendingReviewCount: 0,
};

function VideoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate({ from: "/videos/$id" });
  const search = Route.useSearch();
  const from = search.from;
  const tab = TABS.some((t) => t.value === search.tab) ? (search.tab as string) : "overview";
  const setTab = (v: string) => navigate({ to: ".", search: (prev) => ({ ...prev, tab: v }), replace: false });

  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [video, setVideo] = useState<StudyVideo | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [questions, setQuestions] = useState<StudyQuestion[]>([]);
  const [remembered, setRemembered] = useState<Record<string, string>>({});
  const [autoAdded, setAutoAdded] = useState<Record<string, boolean>>({});
  const [stats, setStats] = useState<OverviewStats>(EMPTY_STATS);
  const [tags, setTags] = useState<StudyTag[]>([]);
  const [allTags, setAllTags] = useState<StudyTag[]>([]);

  // Quiz practice session state lives above the tabs so switching tabs preserves attempts.
  const [attempts, setAttempts] = useState<Record<string, QuizAttempt>>({});
  const [quizIndex, setQuizIndex] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [quizSoundSession, setQuizSoundSession] = useState(() => Date.now());

  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | "delete" | "regen">(null);
  const [generating, setGenerating] = useState(false);
  const [makingCards, setMakingCards] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [addingAll, setAddingAll] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [flashError, setFlashError] = useState<string | null>(null);

  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const suggestFn = useServerFn(suggestQuestion);
  const addFn = useServerFn(addSuggestedQuestion);
  const genFlashcards = useServerFn(generateFlashcards);
  const summarize = useServerFn(summarizeTranscript);
  const autoAddMissedFn = useServerFn(autoAddMissedQuestion);

  useTutorPageContext({ key: `source:${id}`, kind: "source", sourceId: id, sourceTitle: video?.title ?? null });

  // Reset quiz session when switching to a different source.
  useEffect(() => {
    setAttempts({});
    setQuizIndex(0);
    setShowResults(false);
    setQuizSoundSession(Date.now());
    setAutoAdded({});
  }, [id]);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const [vRes, deckRes, wbRes, qRes, vtRes, allTagsRes, teachSecRes, teachAttRes, userRes] = await Promise.all([
        supabase
          .from("videos")
          .select("id, title, channel, youtube_url, video_id, transcript, notes, storage_path, summary, source_url, category")
          .eq("id", id)
          .maybeSingle(),
        supabase.from("flashcard_decks").select("id").eq("video_id", id).maybeSingle(),
        supabase.from("workbooks").select("id, fields, workbook_responses(field_key, value)").eq("video_id", id).maybeSingle(),
        supabase
          .from("questions")
          .select("id, question_text, answer, talking_point, choices, correct_index")
          .eq("video_id", id)
          .order("created_at", { ascending: true }),
        supabase.from("video_tags").select("tags(id, slug, label)").eq("video_id", id),
        supabase.from("tags").select("id, slug, label").order("label"),
        supabase.from("teach_sections").select("id").eq("video_id", id),
        supabase.from("teach_attempts").select("section_id").eq("video_id", id).eq("status", "submitted"),
        supabase.auth.getUser(),
      ]);
      if (vRes.error) throw vRes.error;
      setVideo(vRes.data as StudyVideo | null);
      setSummary(vRes.data?.summary ?? null);

      const qList = (qRes.data ?? []) as StudyQuestion[];
      setQuestions(qList);
      const qIds = qList.map((x) => x.id);

      const deckId = deckRes.data?.id ?? null;
      let fIds: string[] = [];
      if (deckId) {
        const { data: fRows } = await supabase.from("flashcards").select("id").eq("deck_id", deckId);
        fIds = (fRows ?? []).map((r) => r.id);
      }

      const nowIso = new Date().toISOString();
      const [qCardsRes, fCardsRes, pendingList] = await Promise.all([
        qIds.length > 0
          ? supabase.from("cards").select("id, question_id, due_at").in("question_id", qIds)
          : Promise.resolve({ data: [] as { id: string; question_id: string | null; due_at: string | null }[] }),
        fIds.length > 0
          ? supabase.from("cards").select("id, flashcard_id, due_at").in("flashcard_id", fIds)
          : Promise.resolve({ data: [] as { id: string; flashcard_id: string | null; due_at: string | null }[] }),
        userRes.data.user ? loadCandidates(supabase, userRes.data.user.id, id) : Promise.resolve([]),
      ]);

      const qMap: Record<string, string> = {};
      let dueCount = 0;
      for (const c of qCardsRes.data ?? []) {
        if (c.question_id) qMap[c.question_id] = c.id;
        if (!c.due_at || c.due_at <= nowIso) dueCount++;
      }
      setRemembered(qMap);

      let flashcardSavedCount = 0;
      for (const c of fCardsRes.data ?? []) {
        if (c.flashcard_id) flashcardSavedCount++;
        if (!c.due_at || c.due_at <= nowIso) dueCount++;
      }

      const wb = wbRes.data;
      const wbFields = (wb?.fields as unknown as WorkbookField[] | undefined) ?? [];
      const wbResponses: Record<string, string> = {};
      for (const r of (wb?.workbook_responses as { field_key: string; value: string }[] | undefined) ?? []) {
        wbResponses[r.field_key] = r.value;
      }
      const wbProg = workbookProgress(wbFields, wbResponses);
      const practicedSections = new Set((teachAttRes.data ?? []).map((a) => a.section_id)).size;

      setStats({
        quizCount: qList.length,
        quizSavedCount: Object.keys(qMap).length,
        flashcardCount: fIds.length,
        flashcardSavedCount,
        deckId,
        hasWorkbook: Boolean(wb),
        workbookPromptTotal: wbProg.total,
        workbookAnswered: wbProg.answered,
        teachSectionCount: (teachSecRes.data ?? []).length,
        teachPracticedCount: practicedSections,
        dueCount,
        pendingReviewCount: pendingList.length,
      });

      setTags(((vtRes.data ?? []) as { tags: StudyTag }[]).map((r) => r.tags).filter(Boolean));
      setAllTags((allTagsRes.data ?? []) as StudyTag[]);
      setLoaded(true);
    } catch {
      setLoadError(true);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const toggleRemember = async (q: StudyQuestion, on: boolean) => {
    try {
      if (on) {
        const { data: u } = await supabase.auth.getUser();
        if (!u.user) throw new Error("Not signed in");
        const today = new Date().toISOString().slice(0, 10);
        const { data, error } = await supabase
          .from("cards")
          .insert({
            user_id: u.user.id,
            question_id: q.id,
            ease_factor: 2.5,
            interval: 0,
            next_review_date: today,
            due_at: new Date().toISOString(),
            status: "new",
          })
          .select("id")
          .single();
        if (error) throw error;
        // Adding it back by hand undoes an earlier "Remove from review".
        await supabase.from("review_exclusions").delete().eq("question_id", q.id);
        setRemembered((r) => ({ ...r, [q.id]: data.id }));
        setStats((s) => ({
          ...s,
          quizSavedCount: s.quizSavedCount + 1,
          dueCount: s.dueCount + 1,
          pendingReviewCount: Math.max(0, s.pendingReviewCount - 1),
        }));
        window.dispatchEvent(new CustomEvent("yu:refresh"));
      } else {
        const cardId = remembered[q.id];
        if (!cardId) return;
        const { error } = await supabase.from("cards").delete().eq("id", cardId);
        if (error) throw error;
        setRemembered((r) => {
          const { [q.id]: _, ...rest } = r;
          return rest;
        });
        setAutoAdded((a) => {
          if (!a[q.id]) return a;
          const { [q.id]: _, ...rest } = a;
          return rest;
        });
        window.dispatchEvent(new CustomEvent("yu:refresh"));
        await load();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleAutoAddMissed = async (q: StudyQuestion) => {
    try {
      const res = await autoAddMissedFn({ data: { questionId: q.id } });
      if (!res.cardId) return; // removed from review earlier; leave it out
      const cardId = res.cardId;
      setRemembered((r) => ({ ...r, [q.id]: cardId }));
      if (res.created) {
        setAutoAdded((a) => ({ ...a, [q.id]: true }));
        setStats((s) => ({
          ...s,
          quizSavedCount: s.quizSavedCount + 1,
          dueCount: s.dueCount + 1,
          pendingReviewCount: Math.max(0, s.pendingReviewCount - 1),
        }));
      }
      window.dispatchEvent(new CustomEvent("yu:refresh"));
    } catch (err) {
      console.error("autoAddMissedQuestion failed", err);
    }
  };

  const handleSelectChoice = (questionId: string, choiceIndex: number) => {
    setAttempts((prev) => {
      const existing = prev[questionId];
      if (existing?.revealed) return prev;
      return { ...prev, [questionId]: { picked: choiceIndex, revealed: false, correct: null } };
    });
  };

  const handleCheckAnswer = (q: StudyQuestion) => {
    const existing = attempts[q.id];
    if (!existing || existing.picked === null || existing.revealed) return;
    const isCorrect = existing.picked === (q.correct_index ?? -1);
    const nextAttempts: Record<string, QuizAttempt> = {
      ...attempts,
      [q.id]: { picked: existing.picked, revealed: true, correct: isCorrect },
    };
    setAttempts(nextAttempts);
    if (shouldAutoAddMissedQuestion({ isFirstAttempt: true, isCorrect, alreadyInReview: !!remembered[q.id] })) {
      void handleAutoAddMissed(q);
    }
    const allDone = questions.every((x) => nextAttempts[x.id]?.revealed);
    if (allDone) playSound("complete", `quiz-complete:${id}:${quizSoundSession}`);
    else playSound(isCorrect ? "correct" : "tryAgain", `quiz-answer:${id}:${q.id}:${quizSoundSession}`);
  };

  const handleRevealRecall = (q: StudyQuestion) => {
    if (attempts[q.id]?.revealed) return;
    setAttempts((prev) => ({ ...prev, [q.id]: { picked: null, revealed: true, correct: null } }));
  };

  const handleRetryQuiz = () => {
    setAttempts({});
    setQuizIndex(0);
    setShowResults(false);
    setQuizSoundSession(Date.now());
  };

  const runGenerate = async () => {
    if (!video) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      await prep({ data: { video_id: video.id } });
      const count = await generateQuizFor(genQ, video.id);
      await genT({ data: { video_id: video.id } }).catch(() => {});
      handleRetryQuiz();
      toast.success(`Generated ${count} questions.`);
      await load();
    } catch (err) {
      const m = err instanceof Error ? err.message : "Generation failed";
      setGenerateError(m);
      toast.error(m);
    } finally {
      setGenerating(false);
    }
  };

  const makeFlashcards = async () => {
    if (!video) return;
    setMakingCards(true);
    setFlashError(null);
    try {
      const res = await genFlashcards({ data: { video_id: video.id } });
      toast.success(`Built ${res.count} flashcards.`);
      await load();
      setTab("flashcards");
    } catch (err) {
      const m = err instanceof Error ? err.message : "Couldn't build flashcards";
      setFlashError(m);
      toast.error(m);
    } finally {
      setMakingCards(false);
    }
  };

  const runSummarize = async () => {
    if (!video) return;
    setSummarizing(true);
    setSummaryError(null);
    try {
      const res = await summarize({ data: { video_id: video.id } });
      setSummary(res.summary);
    } catch (err) {
      const m = err instanceof Error ? err.message : "Couldn't summarize this source";
      setSummaryError(m);
      toast.error(m);
    } finally {
      setSummarizing(false);
    }
  };

  const addAllToReview = async () => {
    setAddingAll(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const r = await replenish(supabase, user.id, 0, { all: true, sourceId: id });
      toast.success(r.added > 0 ? `Added ${r.added} item${r.added === 1 ? "" : "s"} to review` : "All eligible items are already in review");
      window.dispatchEvent(new CustomEvent("yu:refresh"));
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add to review");
    } finally {
      setAddingAll(false);
    }
  };

  const runDelete = async () => {
    if (!video) return;
    try {
      await removeVideo({ data: { video_id: video.id } });
      window.dispatchEvent(new Event("memberry:library-changed"));
      toast.success("Source deleted");
      navigate({ to: resolveBackTarget(from).to });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-20 md:pb-8">
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "delete" ? "Delete this source?" : "Regenerate questions?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "delete"
                ? `"${video?.title ?? "This source"}" and all its questions, cards, and reviews will be removed. This can't be undone.`
                : "This replaces the quiz questions for this source. Review items you already saved stay in your queue but won't be linked to the new questions."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void (confirm === "delete" ? runDelete() : runGenerate())}>
              {confirm === "delete" ? "Delete" : "Regenerate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {video && (
        <EditDetailsDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          video={video}
          tags={tags}
          allTags={allTags}
          onSaved={load}
        />
      )}

      <StudyPackHeader
        video={video}
        tags={tags}
        from={from}
        hasSummary={!!summary}
        summarizing={summarizing}
        generating={generating}
        onEditDetails={() => setEditOpen(true)}
        onSummarize={() => void runSummarize()}
        onRegenerateQuestions={() => setConfirm("regen")}
        onDelete={() => setConfirm("delete")}
      />

      <Tabs value={tab} onValueChange={setTab}>
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="h-auto rounded-full bg-muted/70 p-1">
            {TABS.map((t) => (
              <TabsTrigger
                key={t.value}
                value={t.value}
                className="rounded-full px-4 py-1.5 text-sm font-medium data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-xs"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-5">
          {loadError ? (
            <Card className="rounded-3xl p-5">
              <p className="text-sm text-destructive">Couldn't load this study pack.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => void load()}>Retry</Button>
            </Card>
          ) : !loaded ? (
            <Card className="rounded-3xl p-6 text-sm text-muted-foreground">Loading study pack…</Card>
          ) : (
            <OverviewTab
              sourceId={id}
              hasTranscript={Boolean(video?.transcript)}
              summary={summary}
              stats={stats}
              generatingQuiz={generating}
              summarizing={summarizing}
              makingCards={makingCards}
              generateError={generateError}
              summaryError={summaryError}
              flashError={flashError}
              addingAll={addingAll}
              onSelectTab={(t) => setTab(t)}
              onGenerateQuiz={() => void runGenerate()}
              onSummarize={() => void runSummarize()}
              onMakeFlashcards={() => void makeFlashcards()}
              onAddAllToReview={() => void addAllToReview()}
            />
          )}
        </TabsContent>

        <TabsContent value="quiz" className="mt-5">
          {!loaded ? (
            <Card className="rounded-3xl p-6 text-sm text-muted-foreground">Loading quiz…</Card>
          ) : (
            <QuizPractice
              questions={questions}
              hasTranscript={Boolean(video?.transcript)}
              generating={generating}
              generateError={generateError}
              remembered={remembered}
              autoAdded={autoAdded}
              pendingCount={stats.pendingReviewCount}
              addingAll={addingAll}
              attempts={attempts}
              index={quizIndex}
              showResults={showResults}
              onSelectChoice={handleSelectChoice}
              onCheckAnswer={handleCheckAnswer}
              onRevealRecall={handleRevealRecall}
              onIndexChange={setQuizIndex}
              onShowResults={setShowResults}
              onRetryQuiz={handleRetryQuiz}
              onToggleRemember={(q, on) => void toggleRemember(q, on)}
              onAddAllToReview={() => void addAllToReview()}
              onGenerateQuiz={() => void runGenerate()}
              onBackToOverview={() => setTab("overview")}
              onSuggest={async (hint) => await suggestFn({ data: { video_id: id, hint } })}
              onAddSuggested={async (q) => {
                await addFn({ data: { video_id: id, question: q } });
                await load();
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="flashcards" className="mt-5">
          {!loaded ? (
            <Card className="mx-auto max-w-3xl rounded-3xl p-6 text-sm text-muted-foreground">Loading flashcards…</Card>
          ) : stats.deckId ? (
            <FlashcardStudy deckId={stats.deckId} onChanged={() => void load()} />
          ) : (
            <Card className="mx-auto max-w-2xl rounded-3xl p-8 text-center">
              <h2 className="text-xl font-bold text-foreground">No flashcards yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {video?.transcript
                  ? "Build a flashcard deck from this source to recall the key concepts."
                  : "This source has no text yet, so flashcards can't be created."}
              </p>
              {flashError && <p className="mt-2 text-sm text-destructive">{flashError}</p>}
              {video?.transcript && (
                <Button className="mt-5 gap-1.5 rounded-xl" onClick={() => void makeFlashcards()} disabled={makingCards}>
                  <Layers className="h-4 w-4" />
                  {makingCards ? "Building…" : flashError ? "Retry" : "Build flashcards"}
                </Button>
              )}
            </Card>
          )}
        </TabsContent>

        <TabsContent value="workbook" className="mt-5">
          {!loaded ? (
            <Card className="rounded-3xl p-6 text-sm text-muted-foreground">Loading workbook…</Card>
          ) : (
            <WorkbookEditor
              videoId={id}
              sourceSummary={summary}
              hasTranscript={Boolean(video?.transcript)}
              embedded
              onChanged={() => void load()}
            />
          )}
        </TabsContent>

        <TabsContent value="source" className="mt-5">
          {!loaded ? (
            <Card className="rounded-3xl p-6 text-sm text-muted-foreground">Loading source…</Card>
          ) : video ? (
            <SourceTab
              video={video}
              onSaveNotes={async (val) => {
                const { error } = await supabase.from("videos").update({ notes: val || null }).eq("id", id);
                if (error) throw error;
                setVideo((v) => (v ? { ...v, notes: val || null } : v));
              }}
            />
          ) : (
            <Card className="rounded-3xl p-6 text-sm text-muted-foreground">Source not found.</Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
