import { playSound } from "@/lib/sound";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Check, FileText, FileUp, Layers, Link2, ListChecks, PenLine, X, Youtube } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ingestPdf, ingestText } from "@/lib/sources.functions";
import { useRef } from "react";
import { Label } from "@/components/ui/label";
import { TEXT_LIMITS, decodeUtf8Text, fileKind, validateSourceUrl, validateText, type TextKind } from "@/lib/text-source";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { generateFlashcards } from "@/lib/flashcards.functions";
import { generateWorkbook } from "@/lib/workbook.functions";
import { summarizeTranscript } from "@/lib/summary.functions";
import { packOutcomeMessage } from "@/lib/study-pack";
import { generateQuizFor } from "@/lib/generate-quiz";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  startGeneration,
  generateQuestions,
  generateTags,
  submitManualTranscript,
} from "@/lib/quiz.functions";
import { indexVideo } from "@/lib/embeddings.functions";
import { rebuildLearningMap } from "@/lib/learning-map.functions";
import { GenerationProgress, type ProgressStep } from "@/components/generation-progress";

type Props = {
  /** Called once the quiz is ready (other pieces may still be preparing). */
  onComplete?: (videoId: string) => void;
  /** Called when the user clicks a launch button (e.g. to close a surrounding dialog). */
  onLaunch?: () => void;
  compact?: boolean;
  initialUrl?: string;
  initialMode?: "youtube" | "pdf" | "file" | "text";
  /** True while closing would lose work (running build or substantial pasted text). */
  onGuardChange?: (guard: boolean) => void;
};

type Mode = "youtube" | "file" | "text";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function AddVideoFlow({ onComplete, onLaunch, compact: _compact, initialUrl, initialMode, onGuardChange }: Props) {
  const genF = useServerFn(generateFlashcards);
  const genW = useServerFn(generateWorkbook);
  const genS = useServerFn(summarizeTranscript);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const start = useServerFn(startGeneration);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const submitTranscript = useServerFn(submitManualTranscript);
  const idx = useServerFn(indexVideo);
  const rebuildMap = useServerFn(rebuildLearningMap);
  const ingest = useServerFn(ingestPdf);

  const [mode, setMode] = useState<Mode>(
    initialMode === "pdf" ? "file" : initialMode ?? "youtube",
  );
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const ingestTextFn = useServerFn(ingestText);
  const retryRef = useRef<(() => void) | null>(null);
  const [pasted, setPasted] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteUrl, setPasteUrl] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);
  const [needManualTranscript, setNeedManualTranscript] = useState(false);
  const [manualTranscript, setManualTranscript] = useState("");
  const [readyId, setReadyId] = useState<string | null>(null);
  const readyIdRef = useRef<string | null>(null);
  readyIdRef.current = readyId;

  const initialSteps: ProgressStep[] = useMemo(
    () => [
      { key: "fetch", label: "Reading content", status: "pending" },
      { key: "questions", label: "Writing quiz", status: "pending" },
      { key: "tags", label: "Organizing (category & topics)", status: "pending" },
      { key: "summary", label: "Summarizing", status: "pending" },
      { key: "flashcards", label: "Making flashcards", status: "pending" },
      { key: "workbook", label: "Building workbook", status: "pending" },
    ],
    [],
  );

  const updateStep = (key: string, patch: Partial<ProgressStep>) => {
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const launch = (to: string, params: Record<string, string>, label: string) => (
    <Button asChild size="sm" variant="outline" onClick={() => onLaunch?.()}>
      <Link to={to as never} params={params as never}>{label}</Link>
    </Button>
  );

  const runSummary = async (videoId: string) => {
    updateStep("summary", { status: "running", error: undefined });
    try {
      const r = await genS({ data: { video_id: videoId, if_missing: true } });
      setSummaryText(r.summary);
      updateStep("summary", {
        status: "done",
        detail: undefined,
        action: (
          <Button size="sm" variant="outline" onClick={() => setShowSummary((v) => !v)}>
            Read summary
          </Button>
        ),
      });
      return true;
    } catch (e) {
      updateStep("summary", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => void retryPart("summary", () => runSummary(videoId)) });
      return false;
    }
  };
  const runFlashcards = async (videoId: string) => {
    updateStep("flashcards", { status: "running", error: undefined });
    try {
      const r = await genF({ data: { video_id: videoId, if_missing: true } });
      updateStep("flashcards", {
        status: "done",
        detail: `${r.count} cards`,
        action: launch("/flashcards/$deckId", { deckId: r.deck_id }, "Open flashcards"),
      });
      return true;
    } catch (e) {
      updateStep("flashcards", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => void retryPart("flashcards", () => runFlashcards(videoId)) });
      return false;
    }
  };
  const runWorkbook = async (videoId: string) => {
    updateStep("workbook", { status: "running", error: undefined });
    try {
      await genW({ data: { video_id: videoId, if_missing: true } });
      updateStep("workbook", {
        status: "done",
        action: launch("/workbook/$videoId", { videoId }, "Open workbook"),
      });
      return true;
    } catch (e) {
      updateStep("workbook", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => void retryPart("workbook", () => runWorkbook(videoId)) });
      return false;
    }
  };

  // Track which parts succeeded so the final message never overstates.
  const outcomesRef = useRef<Record<string, boolean>>({});
  const [outcome, setOutcome] = useState<ReturnType<typeof packOutcomeMessage> | null>(null);
  const PART_NAMES: Record<string, string> = { questions: "quiz", tags: "tags", summary: "summary", flashcards: "flashcards", workbook: "workbook" };
  const settle = () => {
    const entries = Object.entries(outcomesRef.current);
    if (entries.length < 5) return;
    const result = packOutcomeMessage(entries.map(([k, ok]) => ({ name: PART_NAMES[k] ?? k, ok })));
    setOutcome(result);
    if (result.tone === "success" && entries.every(([, ok]) => ok) && readyIdRef.current) playSound("packReady", `pack:${readyIdRef.current}`);
  };
  const retryPart = async (key: string, fn: () => Promise<boolean>) => {
    outcomesRef.current[key] = await fn();
    settle();
  };

  const runQuiz = async (videoId: string) => {
    updateStep("questions", { status: "running", error: undefined });
    try {
      const count = await generateQuizFor(genQ, videoId);
      updateStep("questions", {
        status: "done",
        detail: `${count} questions ready`,
        action: launch("/videos/$id", { id: videoId }, "Start quiz"),
      });
      onComplete?.(videoId);
      return true;
    } catch (e) {
      updateStep("questions", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => void retryPart("questions", () => runQuiz(videoId)) });
      return false;
    }
  };
  const runTags = async (videoId: string) => {
    updateStep("tags", { status: "running", error: undefined });
    try {
      const s3 = await genT({ data: { video_id: videoId } });
      updateStep("tags", {
        status: "done",
        detail: s3.uncertain ? "Not sure how to organize this one yet. You can retry later from the source page." : `${s3.category} · ${s3.tags.map((t) => t.label).join(", ")}`,
      });
      window.dispatchEvent(new Event("memberry:library-changed"));
      return true;
    } catch (e) {
      updateStep("tags", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => void retryPart("tags", () => runTags(videoId)) });
      return false;
    }
  };

  const runQuestionsAndTags = async (videoId: string) => {
    setReadyId(videoId);
    outcomesRef.current = {};
    setOutcome(null);
    // Extras only need the content, so start them alongside the quiz.
    const extras = Promise.all([
      runSummary(videoId).then((ok) => { outcomesRef.current.summary = ok; }),
      runFlashcards(videoId).then((ok) => { outcomesRef.current.flashcards = ok; }),
      runWorkbook(videoId).then((ok) => { outcomesRef.current.workbook = ok; }),
    ]);
    outcomesRef.current.questions = await runQuiz(videoId);
    outcomesRef.current.tags = await runTags(videoId);
    void idx({ data: { video_id: videoId } }).catch(() => {});
    void rebuildMap({ data: { video_id: videoId } }).catch(() => {});
    await extras;
    settle();
    const final = packOutcomeMessage(Object.entries(outcomesRef.current).map(([k, ok]) => ({ name: PART_NAMES[k] ?? k, ok })));
    if (final.tone === "success") toast.success(final.text);
  };

  const run = async (fromUrl: string) => {
    setSteps(initialSteps.map((s) => ({ ...s })));
    setNeedManualTranscript(false);
    setRunning(true);
    let videoId = pendingVideoId;
    try {
      if (!videoId) {
        updateStep("fetch", { status: "running" });
        const s1 = await start({ data: { url: fromUrl } });
        videoId = s1.video_id;
        setPendingVideoId(videoId);
        if (s1.transcript_status === "failed") {
          updateStep("fetch", {
            status: "error",
            error:
              s1.transcript_error ??
              "We couldn't pull the transcript automatically. Paste it below to continue.",
          });
          setNeedManualTranscript(true);
          setRunning(false);
          return;
        }
        updateStep("fetch", {
          status: "done",
          detail: `${s1.title ?? "Video"} · ${s1.transcript_length.toLocaleString()} chars`,
        });
      } else {
        updateStep("fetch", { status: "done", detail: "Using saved transcript" });
      }
      await runQuestionsAndTags(videoId);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setSteps((prev) => {
        const idx = prev.findIndex((s) => s.status === "running");
        if (idx === -1) return prev;
        const next = prev.slice();
        next[idx] = { ...next[idx], status: "error", error: message };
        return next;
      });
      toast.error(message);
    } finally {
      setRunning(false);
    }
  };

  const onSubmitManual = async () => {
    if (!pendingVideoId) return;
    const text = manualTranscript.trim();
    if (text.length < 20) return toast.error("Paste the full transcript (at least a few sentences).");
    setRunning(true);
    try {
      await submitTranscript({ data: { video_id: pendingVideoId, transcript: text } });
      updateStep("fetch", {
        status: "done",
        detail: `Manual transcript · ${text.length.toLocaleString()} chars`,
      });
      setNeedManualTranscript(false);
      setManualTranscript("");
      await runQuestionsAndTags(pendingVideoId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRunning(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setPendingVideoId(null);
    retryRef.current = () => run(url.trim());
    setManualTranscript("");
    run(url.trim());
  };

  const onCancel = () => {
    setSteps([]);
    setPendingVideoId(null);
    setNeedManualTranscript(false);
    setManualTranscript("");
  };

  const docSteps = (): ProgressStep[] => [
      { key: "fetch", label: "Reading content", status: "running" },
      { key: "questions", label: "Writing quiz", status: "pending" },
      { key: "tags", label: "Organizing (category & topics)", status: "pending" },
      { key: "summary", label: "Summarizing", status: "pending" },
      { key: "flashcards", label: "Making flashcards", status: "pending" },
      { key: "workbook", label: "Building workbook", status: "pending" },
  ];

  const failRunning = (err: unknown) => {
    const message = err instanceof Error ? err.message : "Something went wrong";
    setSteps((prev) => prev.map((s) => (s.status === "running" ? { ...s, status: "error", error: message } : s)));
    toast.error(message);
  };

  const runText = async (input: { kind: TextKind; content: string; title?: string; source_url?: string; filename?: string }) => {
    const err = validateText(input.content) ?? validateSourceUrl(input.source_url);
    if (err) return setInputError(err);
    setInputError(null);
    retryRef.current = () => runText(input);
    setPendingVideoId(null);
    setSteps(docSteps());
    setRunning(true);
    try {
      const res = await ingestTextFn({ data: input });
      setPendingVideoId(res.video_id);
      updateStep("fetch", { status: "done", detail: `${res.title} · ${res.length.toLocaleString()} characters` });
      await runQuestionsAndTags(res.video_id);
    } catch (e) {
      failRunning(e);
    } finally {
      setRunning(false);
    }
  };

  const runFile = async (file: File) => {
    const kind = fileKind(file.name);
    if (!kind) return setInputError("That file type isn't supported yet. Use PDF, Markdown (.md, .markdown) or TXT.");
    if (kind === "pdf") return runPdf(file);
    if (file.size === 0) return setInputError("This file is empty.");
    if (file.size > TEXT_LIMITS.maxFileBytes) return setInputError("Text files must be 2 MB or smaller.");
    let text: string | null = null;
    try {
      text = decodeUtf8Text(new Uint8Array(await file.arrayBuffer()));
    } catch {
      text = null;
    }
    if (text === null) return setInputError("This doesn't look like a text file. Save it as UTF-8 text and try again.");
    if (!text.trim()) return setInputError("This file is empty.");
    return runText({ kind, content: text, filename: file.name });
  };

  const runPdf = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return setInputError("PDFs must be 20 MB or smaller.");
    if (file.size === 0) return setInputError("This file is empty.");
    setInputError(null);
    retryRef.current = () => runPdf(file);
    setPendingVideoId(null);
    setSteps(docSteps().map((s) => (s.key === "fetch" ? { ...s, status: "running" } : s)));
    setRunning(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");
      const path = `${user.id}/${crypto.randomUUID()}.pdf`;
      const { error: upErr } = await supabase.storage
        .from("sources")
        .upload(path, file, { contentType: "application/pdf" });
      if (upErr) throw new Error(upErr.message);
      const res = await ingest({ data: { storage_path: path, filename: file.name } });
      setPendingVideoId(res.video_id);
      updateStep("fetch", { status: "done", detail: `${res.title} · ${res.pages} pages` });
      await runQuestionsAndTags(res.video_id);
    } catch (err) {
      failRunning(err);
    } finally {
      setRunning(false);
    }
  };

  const fileInput = useRef<HTMLInputElement>(null);
  const over = pasted.length > TEXT_LIMITS.maxChars;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const guard = running || (steps.length === 0 && pasted.trim().length > 200);
  useEffect(() => { onGuardChange?.(guard); }, [guard, onGuardChange]);

  const switchMode = (m: Mode) => { setMode(m); setInputError(null); };
  const canSubmit =
    !running &&
    (mode === "youtube" ? !!url.trim() : mode === "file" ? !!pickedFile : !!pasted.trim() && !over);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    if (mode === "youtube") return onSubmit(e ?? ({ preventDefault() {} } as React.FormEvent));
    if (mode === "file" && pickedFile) return runFile(pickedFile);
    return runText({ kind: "text", content: pasted, title: pasteTitle.trim() || undefined, source_url: pasteUrl.trim() || undefined });
  };

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    setInputError(null);
    if (!fileKind(f.name)) {
      setPickedFile(null);
      return setInputError("That file type isn't supported yet. Use PDF, Markdown (.md, .markdown) or TXT.");
    }
    setPickedFile(f);
  };

  if (steps.length === 0) {
    const tabs: { id: Mode; label: string; icon: React.ReactNode }[] = [
      { id: "youtube", label: "YouTube link", icon: <Youtube className="h-7 w-7 text-primary" aria-hidden /> },
      { id: "file", label: "Upload file", icon: <FileUp className="h-7 w-7" aria-hidden /> },
      { id: "text", label: "Paste text", icon: <FileText className="h-7 w-7" aria-hidden /> },
    ];
    const onTabKey = (e: React.KeyboardEvent, i: number) => {
      let n = i;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % 3;
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i + 2) % 3;
      else if (e.key === "Home") n = 0;
      else if (e.key === "End") n = 2;
      else return;
      e.preventDefault();
      switchMode(tabs[n].id);
      tabRefs.current[n]?.focus();
    };

    return (
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div role="tablist" aria-label="How do you want to add content?" className="grid grid-cols-3 gap-2 sm:gap-3">
          {tabs.map((t, i) => {
            const sel = mode === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                type="button"
                role="tab"
                id={`src-tab-${t.id}`}
                aria-selected={sel}
                aria-controls={`src-panel-${t.id}`}
                tabIndex={sel ? 0 : -1}
                onClick={() => switchMode(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={`relative flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-[112px] sm:gap-3 sm:text-base ${
                  sel ? "border-primary bg-auth-blush text-foreground" : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {sel && (
                  <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                    <Check className="h-3 w-3" />
                  </span>
                )}
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`src-panel-${mode}`} aria-labelledby={`src-tab-${mode}`} className="space-y-3">
          {mode === "youtube" && (
            <>
              <h3 className="text-lg font-bold">Add a YouTube video</h3>
              <div className="space-y-1.5">
                <Label htmlFor="yt-url">Video link</Label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="yt-url"
                    className="h-12 pl-9"
                    placeholder="Paste a YouTube URL…"
                    value={url}
                    onChange={(e) => { setUrl(e.target.value); setInputError(null); }}
                    aria-invalid={!!inputError}
                    aria-describedby="yt-help"
                    autoFocus
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <p id="yt-help" className="text-muted-foreground">We'll use the available transcript to create your study pack.</p>
                <button
                  type="button"
                  onClick={() => switchMode("text")}
                  className="inline-flex min-h-[44px] items-center gap-1 self-start font-medium text-primary underline underline-offset-2 sm:min-h-0"
                >
                  Have a transcript? Paste it instead <ArrowRight className="h-3 w-3" aria-hidden />
                </button>
              </div>
            </>
          )}

          {mode === "file" && (
            <>
              <h3 className="text-lg font-bold">Upload a file</h3>
              {pickedFile ? (
                <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
                  <FileText className="h-6 w-6 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{pickedFile.name}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(pickedFile.size)}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" className="min-h-[44px]" onClick={() => fileInput.current?.click()}>Replace</Button>
                  <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" aria-label="Remove file" onClick={() => { setPickedFile(null); setInputError(null); }}>
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); pickFile(e.dataTransfer.files?.[0]); }}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-sm text-muted-foreground ${dragging ? "border-primary bg-auth-blush" : "border-border"}`}
                >
                  <FileUp className="h-7 w-7" aria-hidden />
                  <p className="font-medium text-foreground">Drag a file here, or</p>
                  <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => fileInput.current?.click()}>Browse files</Button>
                  <p className="text-xs">PDF up to 20 MB · Markdown (.md, .markdown) or UTF-8 TXT up to 2 MB</p>
                </div>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="application/pdf,.pdf,.md,.markdown,text/markdown,.txt,text/plain"
                className="hidden"
                aria-label="Choose a PDF, Markdown or TXT file"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pickFile(f); }}
              />
            </>
          )}

          {mode === "text" && (
            <>
              <h3 className="text-lg font-bold">Paste text</h3>
              <div className="space-y-1.5">
                <Label htmlFor="paste-title">Title (optional)</Label>
                <Input id="paste-title" className="h-11" value={pasteTitle} maxLength={300} onChange={(e) => setPasteTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="paste-body">Text to study</Label>
                <Textarea
                  id="paste-body"
                  className="h-40 sm:h-48"
                  placeholder="Paste your notes, an article, a transcript, or something you're learning."
                  value={pasted}
                  onChange={(e) => { setPasted(e.target.value); setInputError(null); }}
                  aria-invalid={over || undefined}
                  aria-describedby="paste-count"
                />
                <p id="paste-count" className={`text-right text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
                  {pasted.length.toLocaleString("en-US")} / {TEXT_LIMITS.maxChars.toLocaleString("en-US")}
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="paste-url" className="text-xs">Source link (optional)</Label>
                <Input id="paste-url" type="url" inputMode="url" className="h-10" placeholder="https://…" value={pasteUrl} onChange={(e) => setPasteUrl(e.target.value)} />
                <p className="text-xs text-muted-foreground">Saved for your reference only. Memberry never opens it.</p>
              </div>
            </>
          )}
        </div>

        {inputError && (
          <p role="alert" className="text-sm text-destructive">{inputError}</p>
        )}

        <div className="rounded-xl bg-auth-lavender p-4">
          <p className="text-sm font-medium">Your study pack includes</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {[
              { l: "Quiz", I: ListChecks },
              { l: "Summary", I: BookOpen },
              { l: "Flashcards", I: Layers },
              { l: "Workbook", I: PenLine },
            ].map(({ l, I }) => (
              <li key={l} className="flex items-center gap-2"><I className="h-4 w-4" aria-hidden />{l}</li>
            ))}
          </ul>
        </div>

        <Button type="submit" disabled={!canSubmit} className="h-12 w-full rounded-xl text-base">
          {running ? "Starting…" : <>Build study pack <ArrowRight className="h-4 w-4" aria-hidden /></>}
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <GenerationProgress
        title={outcome ? (outcome.tone === "success" ? "Study pack ready" : "Study pack finished with issues") : "Building your study pack"}
        subtitle={outcome ? outcome.text : "Quiz, tags, summary, flashcards and workbook. Open anything as soon as it's ready."}
        steps={steps}
        onRetry={() => (pendingVideoId ? run("") : retryRef.current ? retryRef.current() : run(url.trim()))}
        onCancel={onCancel}
        footer={
          <>
            {showSummary && summaryText && (
              <p className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{summaryText}</p>
            )}
            {readyId && (
              <div className="mt-4 flex justify-end">
                <Button asChild size="sm" onClick={() => onLaunch?.()}>
                  <Link to="/videos/$id" params={{ id: readyId }}>Go to source page</Link>
                </Button>
              </div>
            )}
          </>
        }
      />
      {needManualTranscript && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold">Paste the transcript manually</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            YouTube didn't return captions. Open the video, click "…" → "Show transcript", copy the
            text, and paste it here.
          </p>
          <Textarea
            className="mt-3 h-48"
            placeholder="Paste the transcript here…"
            value={manualTranscript}
            onChange={(e) => setManualTranscript(e.target.value)}
          />
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={onSubmitManual} disabled={running}>
              {running ? "Continuing…" : "Continue with this transcript"}
            </Button>
            <Button size="sm" variant="ghost" onClick={onCancel} disabled={running}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}