import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ingestPdf } from "@/lib/sources.functions";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { generateFlashcards } from "@/lib/flashcards.functions";
import { generateWorkbook } from "@/lib/workbook.functions";
import { summarizeTranscript } from "@/lib/summary.functions";
import { runPackTasks } from "@/lib/study-pack";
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
  initialMode?: "youtube" | "pdf";
};

export function AddVideoFlow({ onComplete, onLaunch, compact, initialUrl, initialMode }: Props) {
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

  const [mode, setMode] = useState<"youtube" | "pdf">(initialMode ?? "youtube");
  const [url, setUrl] = useState(initialUrl ?? "");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);
  const [needManualTranscript, setNeedManualTranscript] = useState(false);
  const [manualTranscript, setManualTranscript] = useState("");
  const [readyId, setReadyId] = useState<string | null>(null);

  const initialSteps: ProgressStep[] = useMemo(
    () => [
      { key: "fetch", label: "Reading content", status: "pending" },
      { key: "questions", label: "Writing quiz", status: "pending" },
      { key: "tags", label: "Tagging", status: "pending" },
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
    } catch (e) {
      updateStep("summary", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => runSummary(videoId) });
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
    } catch (e) {
      updateStep("flashcards", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => runFlashcards(videoId) });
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
    } catch (e) {
      updateStep("workbook", { status: "error", error: e instanceof Error ? e.message : "Failed", onRetry: () => runWorkbook(videoId) });
    }
  };

  const runQuestionsAndTags = async (videoId: string) => {
    setReadyId(videoId);
    // Extras only need the content, so start them alongside the quiz.
    const extras = runPackTasks([
      { key: "summary", run: () => runSummary(videoId) },
      { key: "flashcards", run: () => runFlashcards(videoId) },
      { key: "workbook", run: () => runWorkbook(videoId) },
    ]);
    updateStep("questions", { status: "running" });
    const s2 = await genQ({ data: { video_id: videoId } });
    updateStep("questions", {
      status: "done",
      detail: `${s2.count} questions ready`,
      action: launch("/videos/$id", { id: videoId }, "Start quiz"),
    });
    onComplete?.(videoId);
    updateStep("tags", { status: "running" });
    try {
      const s3 = await genT({ data: { video_id: videoId } });
      updateStep("tags", {
        status: "done",
        detail: s3.tags.length ? s3.tags.map((t) => t.label).join(", ") : "No tags detected",
      });
    } catch (e) {
      updateStep("tags", { status: "error", error: e instanceof Error ? e.message : "Failed" });
    }
    void idx({ data: { video_id: videoId } }).catch(() => {});
    void rebuildMap({ data: undefined }).catch(() => {});
    await extras;
    toast.success("Your study pack is ready.");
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
    setManualTranscript("");
    run(url.trim());
  };

  const onCancel = () => {
    setSteps([]);
    setPendingVideoId(null);
    setNeedManualTranscript(false);
    setManualTranscript("");
  };

  const runPdf = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
      return toast.error("Please choose a PDF file.");
    if (file.size > 20 * 1024 * 1024) return toast.error("PDFs must be 20 MB or smaller.");
    setSteps([
      { key: "fetch", label: "Reading document", status: "running" },
      { key: "questions", label: "Writing quiz", status: "pending" },
      { key: "tags", label: "Tagging", status: "pending" },
      { key: "summary", label: "Summarizing", status: "pending" },
      { key: "flashcards", label: "Making flashcards", status: "pending" },
      { key: "workbook", label: "Building workbook", status: "pending" },
    ]);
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
      updateStep("fetch", { status: "done", detail: `${res.title} · ${res.pages} pages` });
      await runQuestionsAndTags(res.video_id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setSteps((prev) => prev.map((s) => (s.status === "running" ? { ...s, status: "error", error: message } : s)));
      toast.error(message);
    } finally {
      setRunning(false);
    }
  };

  if (steps.length === 0) {
    return (
      <Card className={compact ? "p-3" : "p-4"}>
        <div className="mb-3 flex gap-1 rounded-md bg-muted p-1 text-sm">
          {(["youtube", "pdf"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 rounded px-3 py-1.5 ${mode === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
            >
              {m === "youtube" ? "YouTube link" : "PDF"}
            </button>
          ))}
        </div>
        {mode === "youtube" ? (
          <form onSubmit={onSubmit} className="space-y-3">
            <Input
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              autoFocus
            />
            <Button type="submit" disabled={running}>
              {running ? "Generating…" : "Generate quiz"}
            </Button>
          </form>
        ) : (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) runPdf(f);
            }}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed p-6 text-center text-sm text-muted-foreground hover:bg-accent"
          >
            <FileText className="h-8 w-8" />
            <span>Drop a PDF here or click to choose (up to 20 MB)</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) runPdf(f);
              }}
            />
          </label>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <GenerationProgress
        title="Building your study pack"
        subtitle="Quiz, tags, summary, flashcards and workbook. Open anything as soon as it's ready."
        steps={steps}
        onRetry={() => run(url.trim())}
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