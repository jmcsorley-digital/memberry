import { playSound } from "@/lib/sound";
import { SoundToggle } from "@/components/sound-toggle";
import { SourceCategory } from "@/components/source-category";
import { SaveStatus } from "@/components/save-status";
import type { SaveState } from "@/hooks/use-autosave";
import { useTutorPageContext } from "@/components/tutor/tutor-provider";
import { createFileRoute, Link, useNavigate, useBlocker } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowRight, MoreHorizontal, CheckCircle2, Circle, AlertCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ArrowLeft, Check, X, Trash2, Sparkles, Lightbulb, Plus, Pencil, ClipboardList, Layers, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { deleteVideo, prepareExistingVideo, generateQuestions, generateTags, suggestQuestion, addSuggestedQuestion } from "@/lib/quiz.functions";
import { youtubeEmbedUrl } from "@/lib/sm2";
import { PdfViewer } from "@/components/pdf-viewer";
import { TextSourceView } from "@/components/text-source-view";
import { sourceType } from "@/lib/text-source";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { slugify } from "@/lib/onboarding-tags";
import { ChatWindow } from "@/components/chat-window";
import { replenish, loadCandidates } from "@/lib/review-intake";
import { autoAddMissedQuestion } from "@/lib/review-intake.functions";
import { shouldAutoAddMissedQuestion } from "@/lib/review-session";
import { listThreads } from "@/lib/chat.functions";
import { MessageSquare } from "lucide-react";
import { generateFlashcards } from "@/lib/flashcards.functions";
import { summarizeTranscript } from "@/lib/summary.functions";

export const Route = createFileRoute("/_authenticated/videos/$id")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { tab?: string; from?: string } => ({
    tab: typeof s.tab === "string" ? s.tab : undefined,
    from: typeof s.from === "string" ? s.from : undefined,
  }),
  head: () => ({ meta: [{ title: "Study pack — Memberry" }] }),
  component: VideoPage,
});

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "quiz", label: "Quiz" },
  { value: "flashcards", label: "Flashcards" },
  { value: "workbook", label: "Workbook" },
  { value: "source", label: "Source" },
] as const;

function ReadyRow({ label, ready, detail, action, error }: { label: string; ready: boolean; detail: string; action: React.ReactNode; error?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2">
      {error ? <AlertCircle className="h-4 w-4 shrink-0 text-destructive" /> : ready ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />}
      <span className="w-24 shrink-0 text-sm font-medium">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate text-sm", error ? "text-destructive" : "text-muted-foreground")}>{detail}</span>
      {action}
    </li>
  );
}

type Q = {
  id: string;
  question_text: string;
  answer: string;
  talking_point: string | null;
  choices: string[] | null;
  correct_index: number | null;
};
type V = { id: string; title: string | null; channel: string | null; youtube_url: string; video_id: string; transcript: string | null; notes: string | null; storage_path: string | null; source_url?: string | null };
type Tag = { id: string; slug: string; label: string };

type SuggestedQ = {
  question_text: string;
  answer: string;
  talking_point: string;
  choices: string[];
  correct_index: number;
  distractor_kind: string;
};

function VideoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate({ from: "/videos/$id" });
  const search = Route.useSearch();
  const from = search.from;
  const tab = TABS.some((t) => t.value === search.tab) ? (search.tab as string) : "overview";
  const setTab = (v: string) => navigate({ search: (prev) => ({ ...prev, tab: v }) });
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [hasWorkbook, setHasWorkbook] = useState(false);
  const [cardCount, setCardCount] = useState(0);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [flashError, setFlashError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "delete" | "regen">(null);
  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const suggestFn = useServerFn(suggestQuestion);
  const addFn = useServerFn(addSuggestedQuestion);
  const genFlashcards = useServerFn(generateFlashcards);
  const summarize = useServerFn(summarizeTranscript);
  const listThreadsFn = useServerFn(listThreads);
  const [chatThreadId, setChatThreadId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [makingCards, setMakingCards] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [deckId, setDeckId] = useState<string | null>(null);
  const [video, setVideo] = useState<V | null>(null);
  useTutorPageContext({ key: `source:${id}`, kind: "source", sourceId: id, sourceTitle: video?.title ?? null });
  const [questions, setQuestions] = useState<Q[]>([]);
  const [remembered, setRemembered] = useState<Record<string, string>>({});
  const [autoAdded, setAutoAdded] = useState<Record<string, boolean>>({});
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  const autoAddMissedFn = useServerFn(autoAddMissedQuestion);
  const [quizSoundSession] = useState(() => Date.now());
  const [pendingCount, setPendingCount] = useState(0);
  const [addingAll, setAddingAll] = useState(false);
  const [tags, setTags] = useState<Tag[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [tagQuery, setTagQuery] = useState("");
  const [tagPickerOpen, setTagPickerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try { await loadInner(); setLoaded(true); } catch { setLoadError(true); }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadInner = async () => {
    const { data: v, error: vErr } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url, video_id, transcript, notes, storage_path, summary, source_url")
      .eq("id", id)
      .maybeSingle();
    setVideo(v);
    if (v?.summary) setSummary(v.summary);
    const { data: deck } = await supabase.from("flashcard_decks").select("id").eq("video_id", id).maybeSingle();
    if (vErr) throw vErr;
    setDeckId(deck?.id ?? null);
    if (deck?.id) {
      const { count } = await supabase.from("flashcards").select("id", { count: "exact", head: true }).eq("deck_id", deck.id);
      setCardCount(count ?? 0);
    }
    const { data: wb } = await supabase.from("workbooks").select("id").eq("video_id", id).limit(1);
    setHasWorkbook((wb ?? []).length > 0);
    const { data: q } = await supabase
      .from("questions")
      .select("id, question_text, answer, talking_point, choices, correct_index")
      .eq("video_id", id)
      .order("created_at", { ascending: true });
    setQuestions((q ?? []) as Q[]);
    const qids = (q ?? []).map((x) => x.id);
    if (qids.length) {
      const { data: cards } = await supabase
        .from("cards")
        .select("id, question_id")
        .in("question_id", qids);
      const map: Record<string, string> = {};
      (cards ?? []).forEach((c) => {
        if (c.question_id) map[c.question_id] = c.id;
      });
      setRemembered(map);
    } else {
      setRemembered({});
    }
    const { data: { user: me } } = await supabase.auth.getUser();
    if (me) setPendingCount((await loadCandidates(supabase, me.id, id)).length);
    const { data: vt } = await supabase
      .from("video_tags")
      .select("tags(id, slug, label)")
      .eq("video_id", id);
    setTags(((vt ?? []) as { tags: Tag }[]).map((r) => r.tags).filter(Boolean));
    const { data: all } = await supabase
      .from("tags")
      .select("id, slug, label")
      .order("label");
    setAllTags((all ?? []) as Tag[]);
  };

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const rows = await listThreadsFn({ data: { scope: "video", video_id: id } });
        if (rows.length > 0) setChatThreadId(rows[0].id);
      } catch { /* ignore */ }
    })();
  }, [id, listThreadsFn]);

  const detachTag = async (tagId: string) => {
    const { error } = await supabase
      .from("video_tags")
      .delete()
      .eq("video_id", id)
      .eq("tag_id", tagId);
    if (error) { toast.error(error.message); return; }
    setTags((prev) => prev.filter((t) => t.id !== tagId));
  };

  const attachTag = async (tagId: string) => {
    const { error } = await supabase
      .from("video_tags")
      .insert({ video_id: id, tag_id: tagId });
    if (error && !error.message.toLowerCase().includes("duplicate")) {
      toast.error(error.message);
      return;
    }
    await load();
  };

  const createAndAttachTag = async (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const slug = slugify(clean);
    const { error: upErr } = await supabase
      .from("tags")
      .upsert(
        { user_id: u.user.id, label: clean, slug },
        { onConflict: "user_id,slug", ignoreDuplicates: false },
      );
    if (upErr) { toast.error(upErr.message); return; }
    const { data: tagRow } = await supabase
      .from("tags")
      .select("id, slug, label")
      .eq("user_id", u.user.id)
      .eq("slug", slug)
      .maybeSingle();
    if (!tagRow) return;
    await attachTag(tagRow.id);
    setTagQuery("");
  };

  const toggleRemember = async (q: Q, on: boolean) => {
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
            status: "new",
          })
          .select("id")
          .single();
        if (error) throw error;
        setRemembered((r) => ({ ...r, [q.id]: data.id }));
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
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleAutoAddMissed = async (q: Q) => {
    try {
      const res = await autoAddMissedFn({ data: { questionId: q.id } });
      setRemembered((r) => ({ ...r, [q.id]: res.cardId }));
      if (res.created) {
        setAutoAdded((a) => ({ ...a, [q.id]: true }));
        setPendingCount((c) => Math.max(0, c - 1));
      }
      window.dispatchEvent(new CustomEvent("yu:refresh"));
    } catch (err) {
      console.error("autoAddMissedQuestion failed", err);
    }
  };

  const runGenerate = async () => {
    if (!video) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      await prep({ data: { video_id: video.id } });
      const q = await genQ({ data: { video_id: video.id } });
      await genT({ data: { video_id: video.id } }).catch(() => {}); // organizing has its own retry
      toast.success(`Generated ${q.count} questions.`);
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
      navigate({ to: "/flashcards/$deckId", params: { deckId: res.deck_id } });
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
      toast.success(`Added ${r.added} item${r.added === 1 ? "" : "s"} to review`);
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
      navigate({ to: from === "library" ? "/library" : "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-0">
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
      {from === "library" ? (
        <Link to="/library" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Library
        </Link>
      ) : from === "quizzes" ? (
        <Link to="/quizzes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Quizzes
        </Link>
      ) : (
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <EditableText
            value={video?.title ?? ""}
            placeholder="Untitled"
            maxLength={300}
            ariaLabel="Title"
            onSave={async (val) => {
              const { error } = await supabase.from("videos").update({ title: val || null }).eq("id", id);
              if (error) throw error;
              setVideo((v) => (v ? { ...v, title: val || null } : v));
            }}
            render={(val) => <h1 className="text-2xl font-semibold">{val || "Untitled"}</h1>}
          />
          <EditableText
            value={video?.channel ?? ""}
            placeholder="Add channel"
            maxLength={200}
            ariaLabel="Author or channel"
            onSave={async (val) => {
              const { error } = await supabase.from("videos").update({ channel: val || null }).eq("id", id);
              if (error) throw error;
              setVideo((v) => (v ? { ...v, channel: val || null } : v));
            }}
            render={(val) => (
              <p className="text-sm text-muted-foreground">{val || "Add channel"}</p>
            )}
          />
          {video?.youtube_url && (
            <a href={video.youtube_url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">
              Open on YouTube
            </a>
          )}
          {video?.source_url && (
            <a href={video.source_url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-primary underline">
              Original: {(() => { try { return new URL(video.source_url).hostname; } catch { return video.source_url; } })()}
            </a>
          )}
          <SourceCategory sourceId={id} onChanged={() => void load()} />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {tags.map((t) => (
              <Badge key={t.id} variant="secondary" className="gap-1 pr-1">
                {t.label}
                <button
                  type="button"
                  onClick={() => void detachTag(t.id)}
                  aria-label={`Remove ${t.label}`}
                  className="rounded-sm p-0.5 hover:bg-background/60"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            <Popover open={tagPickerOpen} onOpenChange={setTagPickerOpen}>
              <PopoverTrigger asChild>
                <Badge variant="outline" className="cursor-pointer gap-1 hover:bg-accent">
                  <Plus className="h-3 w-3" /> Add tag
                </Badge>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-2" align="start">
                <Input
                  placeholder="Search or create…"
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const q = tagQuery.trim();
                      if (!q) return;
                      const attachedIds = new Set(tags.map((t) => t.id));
                      const match = allTags.find(
                        (t) => t.label.toLowerCase() === q.toLowerCase(),
                      );
                      if (match && !attachedIds.has(match.id)) {
                        void attachTag(match.id);
                        setTagQuery("");
                      } else if (!match) {
                        void createAndAttachTag(q);
                      }
                    }
                  }}
                  maxLength={40}
                  autoFocus
                />
                <div className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
                  {(() => {
                    const attachedIds = new Set(tags.map((t) => t.id));
                    const q = tagQuery.trim().toLowerCase();
                    const available = allTags
                      .filter((t) => !attachedIds.has(t.id))
                      .filter((t) => !q || t.label.toLowerCase().includes(q));
                    const exactExists = allTags.some(
                      (t) => t.label.toLowerCase() === q,
                    );
                    return (
                      <>
                        {available.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => { void attachTag(t.id); setTagQuery(""); }}
                            className="flex w-full items-center rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                          >
                            {t.label}
                          </button>
                        ))}
                        {q && !exactExists && (
                          <button
                            type="button"
                            onClick={() => void createAndAttachTag(tagQuery)}
                            className="flex w-full items-center gap-1 rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                          >
                            <Plus className="h-3.5 w-3.5" /> Create "{tagQuery.trim()}"
                          </button>
                        )}
                        {available.length === 0 && (!q || exactExists) && (
                          <p className="px-2 py-1.5 text-xs text-muted-foreground">
                            No more tags to add.
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!video?.transcript || summarizing} onSelect={() => void runSummarize()}>
                <FileText className="h-4 w-4" /> {summary ? "Regenerate summary" : "Summarize"}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={!video?.transcript || generating} onSelect={() => setConfirm("regen")}>
                <Sparkles className="h-4 w-4" /> Regenerate questions
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirm("delete")}>
                <Trash2 className="h-4 w-4" /> Delete source
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => navigate({ to: ".", search: (prev: Record<string, unknown>) => ({ ...prev, tab: v }), replace: true })}>
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="h-auto">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="px-3 py-1.5">{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4 space-y-4">
          {loadError ? (
            <Card className="p-4">
              <p className="text-sm text-destructive">Couldn't load this study pack.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => void load()}>Retry</Button>
            </Card>
          ) : !loaded ? (
            <Card className="p-4"><p className="text-sm text-muted-foreground">Loading study pack…</p></Card>
          ) : (
            <>
              <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-lg font-bold">{questions.length > 0 ? "Ready to practice" : "No quiz yet"}</p>
                  <p className="text-sm text-muted-foreground">
                    {questions.length > 0
                      ? `${questions.length} question${questions.length === 1 ? "" : "s"} from this source.`
                      : video?.transcript ? "Generate questions from this source to start practicing." : "This source has no text yet, so a quiz can't be made."}
                  </p>
                  {generateError && <p className="mt-1 text-sm text-destructive">Generation failed: {generateError}</p>}
                </div>
                {questions.length > 0 ? (
                  <Button size="lg" className="gap-2" onClick={() => setTab("quiz")}>Start the quiz <ArrowRight className="h-4 w-4" /></Button>
                ) : video?.transcript ? (
                  <Button size="lg" className="gap-2" onClick={runGenerate} disabled={generating}>
                    <Sparkles className="h-4 w-4" /> {generating ? "Generating…" : generateError ? "Retry" : "Generate questions"}
                  </Button>
                ) : null}
              </Card>

              <Card className="p-4">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">What's ready</h2>
                <ul className="mt-2 divide-y">
                  <ReadyRow label="Quiz" ready={questions.length > 0} detail={questions.length > 0 ? `${questions.length} questions` : "Not generated yet"}
                    action={questions.length > 0 ? <Button size="sm" variant="ghost" onClick={() => setTab("quiz")}>Open</Button> : null} />
                  <ReadyRow label="Summary" ready={!!summary} detail={summary ? "Below" : summaryError ? `Failed: ${summaryError}` : "Not generated yet"} error={!!summaryError}
                    action={!summary && video?.transcript ? <Button size="sm" variant="ghost" onClick={runSummarize} disabled={summarizing}>{summarizing ? "Summarizing…" : summaryError ? "Retry" : "Create"}</Button> : null} />
                  <ReadyRow label="Flashcards" ready={!!deckId} detail={deckId ? `${cardCount} card${cardCount === 1 ? "" : "s"}` : flashError ? `Failed: ${flashError}` : "Not generated yet"} error={!!flashError}
                    action={deckId ? <Button size="sm" variant="ghost" onClick={() => navigate({ to: "/flashcards/$deckId", params: { deckId } })}>Open</Button>
                      : video?.transcript ? <Button size="sm" variant="ghost" onClick={makeFlashcards} disabled={makingCards}>{makingCards ? "Building…" : flashError ? "Retry" : "Create"}</Button> : null} />
                  <ReadyRow label="Workbook" ready={hasWorkbook} detail={hasWorkbook ? "Ready" : "Created when you open it"}
                    action={video?.transcript ? <Button asChild size="sm" variant="ghost"><Link to="/workbook/$videoId" params={{ videoId: id }}>Open</Link></Button> : null} />
                </ul>
                {video?.transcript && <Link to="/teach/$videoId" params={{ videoId: id }} className="mt-2 inline-block text-sm font-medium text-primary hover:underline">Teach this source</Link>}
              </Card>

              {questions.length > 0 && (
                <Card className="p-4">
                  <h2 className="font-semibold">Review</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {Object.keys(remembered).length} of {questions.length} questions in your reviews. A quiz helps you practice; your reviews bring saved items back over time. Memberry also adds a few new items to your reviews each day automatically.
                  </p>
                  <Button variant="outline" size="sm" className="mt-3 gap-1.5" disabled={addingAll || pendingCount === 0} onClick={addAllToReview}>
                    <Check className="h-4 w-4" />
                    {addingAll ? "Adding…" : pendingCount === 0 ? "All in review" : `Add all to review (${pendingCount})`}
                  </Button>
                </Card>
              )}

              {summary && (
                <Card className="p-4">
                  <h2 className="font-semibold">Summary</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{summary}</p>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="quiz" className="mt-4">
          <p className="text-sm text-muted-foreground">
            A quiz helps you practice this source. Your reviews bring saved items back over time. Memberry also adds a few new items to your reviews each day automatically.
          </p>
        <div className="mt-4 space-y-3">
          {questions.length === 0 ? (
            <Card className="p-4">
              <p className="text-sm text-muted-foreground">
                {video?.transcript
                  ? "This source was added but hasn't been quizzed yet."
                  : "No transcript on file for this source."}
              </p>
              {video?.transcript && (
                <Button className="mt-3 gap-1.5" onClick={runGenerate} disabled={generating}>
                  <Sparkles className="h-4 w-4" />
                  {generating ? "Generating…" : "Generate quiz from transcript"}
                </Button>
              )}
            </Card>
          ) : (
            questions.map((q) => (
              <QuestionCard
                key={q.id}
                q={q}
                remembered={!!remembered[q.id]}
                autoAdded={!!autoAdded[q.id]}
                onToggle={(on) => toggleRemember(q, on)}
                onAnswered={(ok) => {
                  const isFirstAttempt = !(q.id in answered);
                  if (!isFirstAttempt) return;
                  const next = { ...answered, [q.id]: ok };
                  setAnswered(next);
                  if (shouldAutoAddMissedQuestion({ isFirstAttempt, isCorrect: ok, alreadyInReview: !!remembered[q.id] })) {
                    void handleAutoAddMissed(q);
                  }
                  const allDone = questions.every((x) => x.id in next);
                  if (allDone) playSound("complete", `quiz-complete:${id}:${quizSoundSession}`);
                  else playSound(ok ? "correct" : "tryAgain", `quiz-answer:${id}:${q.id}:${quizSoundSession}`);
                }}
              />
            ))
          )}
        </div>

        {questions.length > 0 && (
          <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">Sound effects <SoundToggle className="h-9 w-9" /></div>
        )}
        {questions.length > 0 && (
          <QuizNextStep
            total={questions.length}
            answered={questions.filter((q) => q.id in answered).length}
            correct={questions.filter((q) => answered[q.id]).length}
            inReview={questions.filter((q) => remembered[q.id]).length}
            pending={pendingCount}
            adding={addingAll}
            onAddAll={addAllToReview}
            onBack={() => setTab("overview")}
          />
        )}

        {questions.length > 0 && (
          <SuggestQuestion
            videoId={id}
            suggest={async (hint) => await suggestFn({ data: { video_id: id, hint } })}
            add={async (q) => {
              await addFn({ data: { video_id: id, question: q } });
              await load();
            }}
          />
        )}
        </TabsContent>

        <TabsContent value="flashcards" className="mt-4">
          <Card className="p-5">
            {!loaded ? <p className="text-sm text-muted-foreground">Loading…</p> : deckId ? (
              <>
                <p className="font-semibold">{cardCount} flashcard{cardCount === 1 ? "" : "s"} ready</p>
                <Button className="mt-3 gap-1.5" onClick={() => navigate({ to: "/flashcards/$deckId", params: { deckId } })}><Layers className="h-4 w-4" /> Open flashcards</Button>
              </>
            ) : (
              <>
                <p className="font-semibold">No flashcards yet</p>
                {flashError && <p className="mt-1 text-sm text-destructive">Generation failed: {flashError}</p>}
                {video?.transcript ? (
                  <Button className="mt-3 gap-1.5" onClick={makeFlashcards} disabled={makingCards}><Layers className="h-4 w-4" /> {makingCards ? "Building…" : flashError ? "Retry" : "Make flashcards"}</Button>
                ) : <p className="mt-1 text-sm text-muted-foreground">This source has no text yet.</p>}
              </>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="workbook" className="mt-4">
          <Card className="p-5">
            {!loaded ? <p className="text-sm text-muted-foreground">Loading…</p> : video?.transcript ? (
              <>
                <p className="font-semibold">{hasWorkbook ? "Your workbook is ready" : "No workbook yet"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{hasWorkbook ? "Pick up your reflection exercises where you left off." : "It's created when you open it."}</p>
                <Button asChild className="mt-3 gap-1.5"><Link to="/workbook/$videoId" params={{ videoId: id }}><ClipboardList className="h-4 w-4" /> Open workbook</Link></Button>
              </>
            ) : <p className="text-sm text-muted-foreground">This source has no text yet, so a workbook can't be made.</p>}
          </Card>
        </TabsContent>

        <TabsContent value="source" className="mt-4 space-y-6">
      {video?.storage_path && (
        <PdfViewer storagePath={video.storage_path} title={video.title ?? "Document"} />
      )}
      {video && ["text", "markdown"].includes(sourceType(video.video_id)) && video.transcript && (
        <TextSourceView content={video.transcript} markdown={sourceType(video.video_id) === "markdown"} />
      )}
      {video?.video_id && !video.storage_path && sourceType(video.video_id) === "video" && (
        <div className="aspect-video w-full overflow-hidden rounded-lg border bg-black">
          <iframe
            src={youtubeEmbedUrl(video.video_id)}
            title={video.title ?? "YouTube video"}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}
      {video && (
        <NotesEditor
          value={video.notes ?? ""}
          onSave={async (val) => {
            const { error } = await supabase.from("videos").update({ notes: val || null }).eq("id", id);
            if (error) throw error;
            setVideo((v) => (v ? { ...v, notes: val || null } : v));
          }}
        />
      )}
      <div className="pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <MessageSquare className="h-5 w-5" /> Ask about this source
            </h2>
            <p className="text-sm text-muted-foreground">
              Grounded in the transcript. Answers are labeled from transcript vs. general knowledge.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setChatOpen((v) => !v)}>
            {chatOpen ? "Hide chat" : "Open chat"}
          </Button>
        </div>
        {chatOpen && (
          <div className="mt-3 h-[500px] rounded-lg border p-3">
            <ChatWindow
              threadId={chatThreadId}
              lazyCreate={{ scope: "video", video_id: id }}
              onThreadCreated={setChatThreadId}
              placeholder="Ask anything about this source…"
              emptyHint="Ask about a specific moment, concept, or how it relates to something else you've watched."
              className="h-full"
            />
          </div>
        )}
      </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SuggestQuestion({
  videoId: _videoId,
  suggest,
  add,
}: {
  videoId: string;
  suggest: (hint: string) => Promise<SuggestedQ>;
  add: (q: SuggestedQ) => Promise<void>;
}) {
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<SuggestedQ | null>(null);

  const run = async () => {
    const h = hint.trim();
    if (h.length < 3) return toast.error("Give it a bit more to work with.");
    setBusy(true);
    try {
      const q = await suggest(h);
      setPreview(q);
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
      await add(preview);
      toast.success("Question added.");
      setPreview(null);
      setHint("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-6 p-4">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-primary" />
        <h3 className="font-semibold">Suggest a question</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Missed a key point? Tell us what to test and we'll write a question from the transcript.
      </p>
      <Textarea
        value={hint}
        onChange={(e) => setHint(e.target.value)}
        placeholder="e.g. Why does he compare exiting a business to closing a loop for an athlete?"
        rows={3}
        className="mt-3"
        disabled={busy}
      />
      <div className="mt-2 flex justify-end">
        <Button onClick={run} disabled={busy || preview !== null} size="sm" className="gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          {busy && !preview ? "Generating…" : "Generate question"}
        </Button>
      </div>

      {preview && (
        <div className="mt-4 space-y-3 rounded-md border bg-muted/30 p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Preview</p>
          <p className="font-medium">{preview.question_text}</p>
          <ul className="space-y-1 text-sm">
            {preview.choices.map((c, i) => (
              <li
                key={i}
                className={cn(
                  "rounded border p-2",
                  i === preview.correct_index && "border-green-500 bg-green-500/10",
                )}
              >
                {c}
                {i === preview.correct_index && (
                  <Check className="ml-1 inline h-3.5 w-3.5 text-green-600" />
                )}
              </li>
            ))}
          </ul>
          <p className="text-sm"><span className="font-semibold">Answer:</span> {preview.answer}</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={confirm} disabled={busy}>
              {busy ? "Adding…" : "Add to quiz"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPreview(null)} disabled={busy}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function EditableText({
  value,
  placeholder,
  maxLength,
  ariaLabel,
  onSave,
  render,
  multiline = false,
}: {
  value: string;
  placeholder: string;
  maxLength: number;
  ariaLabel: string;
  onSave: (val: string) => Promise<void>;
  render: (val: string) => React.ReactNode;
  multiline?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  const save = async () => {
    const trimmed = draft.trim();
    if (trimmed === (value ?? "").trim()) { setEditing(false); return; }
    setBusy(true);
    try {
      await onSave(trimmed);
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Edit ${ariaLabel}`}
        className="group inline-flex items-center gap-1.5 rounded text-left hover:opacity-80"
      >
        {render(value)}
        <Pencil className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={maxLength}
        aria-label={ariaLabel}
        autoFocus
        disabled={busy}
        onKeyDown={(e) => {
          if (!multiline && e.key === "Enter") { e.preventDefault(); void save(); }
          if (e.key === "Escape") { e.preventDefault(); setDraft(value); setEditing(false); }
        }}
        className="h-8"
      />
      <Button size="sm" variant="ghost" onClick={() => void save()} disabled={busy} aria-label="Save">
        <Check className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => { setDraft(value); setEditing(false); }} disabled={busy} aria-label="Cancel">
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

function NotesEditor({ value, onSave }: { value: string; onSave: (val: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  const unsaved = editing && draft.trim() !== value.trim();
  useBlocker({
    shouldBlockFn: () => unsaved && !window.confirm("Your notes haven't been saved. Leave anyway?"),
    enableBeforeUnload: () => unsaved,
  });

  const save = async () => {
    setBusy(true);
    setSaveState("saving");
    try {
      await onSave(draft.trim());
      setEditing(false);
      setSaveState("saved");
    } catch {
      // Keep the draft open so nothing typed is lost.
      setSaveState("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Your notes</h2>
        {!editing && saveState === "saved" && <span className="ml-auto mr-2"><SaveStatus state="saved" /></span>}
        {!editing && (
          <Button variant="ghost" size="sm" onClick={() => { setEditing(true); setSaveState("idle"); }} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" />
            {value ? "Edit" : "Add notes"}
          </Button>
        )}
      </div>
      {editing ? (
        <div className="mt-3 space-y-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={5}
            maxLength={5000}
            placeholder="Jot down your own thoughts, takeaways, or reminders about this source…"
            disabled={busy}
            autoFocus
          />
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto"><SaveStatus state={saveState === "saving" ? "saving" : saveState === "error" ? "error" : "idle"} onRetry={() => void save()} /></span>
            <Button variant="ghost" size="sm" onClick={() => { setDraft(value); setEditing(false); setSaveState("idle"); }} disabled={busy}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      ) : value ? (
        <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{value}</p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">No notes yet.</p>
      )}
    </Card>
  );
}

function QuizNextStep({ total, answered, correct, inReview, pending, adding, onAddAll, onBack }: {
  total: number; answered: number; correct: number; inReview: number; pending: number; adding: boolean; onAddAll: () => void; onBack: () => void;
}) {
  const done = answered >= total;
  return (
    <Card className="mt-4 p-4" aria-live="polite">
      <h2 className="font-semibold">{done ? `You got ${correct} of ${total} right` : `${answered} of ${total} answered`}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {inReview} of {total} in your reviews. Keep these ideas fresh by adding them to your reviews.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {pending > 0 && (
          <Button size="sm" className="gap-1.5" disabled={adding} onClick={onAddAll}>
            <Check className="h-4 w-4" /> {adding ? "Adding…" : `Add all to review (${pending})`}
          </Button>
        )}
        <Button size="sm" variant={pending > 0 ? "outline" : "default"} onClick={onBack}>Back to study pack</Button>
      </div>
    </Card>
  );
}

function QuestionCard({ q, remembered, autoAdded, onToggle, onAnswered }: { q: Q; remembered: boolean; autoAdded?: boolean; onToggle: (on: boolean) => void; onAnswered?: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const choices = q.choices ?? [];
  const correct = q.correct_index ?? -1;
  const revealed = picked !== null;
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{q.question_text}</p>
      </div>
      {choices.length === 4 ? (
        <div className="mt-3 grid gap-2">
          {choices.map((c, i) => {
            const isCorrect = i === correct;
            const isPicked = i === picked;
            return (
              <button
                key={i}
                type="button"
                disabled={revealed}
                onClick={() => { setPicked(i); onAnswered?.(i === correct); }}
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
      {revealed && (
        <div className="mt-3 space-y-1 rounded-md bg-muted p-3 text-sm">
          <p><span className="font-semibold">Answer:</span> {q.answer}</p>
          {q.talking_point && <p className="text-muted-foreground">{q.talking_point}</p>}
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <Switch id={`r-${q.id}`} checked={remembered} onCheckedChange={onToggle} aria-describedby={`rh-${q.id}`} />
        <Label htmlFor={`r-${q.id}`} className="text-sm">{remembered ? "In your reviews" : "Add to review"}</Label>
        {autoAdded && remembered && (
          <span className="text-xs font-medium text-primary">Added to your reviews</span>
        )}
        {revealed && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setPicked(null)}>
            Try again
          </Button>
        )}
      </div>
      {!remembered && (
        <p id={`rh-${q.id}`} className="mt-1 text-xs text-muted-foreground">Add this to your reviews to practice it again over time.</p>
      )}
    </Card>
  );
}
