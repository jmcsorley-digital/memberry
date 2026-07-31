import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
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
  onComplete?: (videoId: string) => void;
  compact?: boolean;
};

export function AddVideoFlow({ onComplete, compact }: Props) {
  const navigate = useNavigate();
  const start = useServerFn(startGeneration);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const submitTranscript = useServerFn(submitManualTranscript);
  const idx = useServerFn(indexVideo);
  const rebuildMap = useServerFn(rebuildLearningMap);

  const [url, setUrl] = useState("");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);
  const [needManualTranscript, setNeedManualTranscript] = useState(false);
  const [manualTranscript, setManualTranscript] = useState("");

  const initialSteps: ProgressStep[] = useMemo(
    () => [
      { key: "fetch", label: "Fetching transcript from YouTube", status: "pending" },
      { key: "questions", label: "Generating multiple-choice questions", status: "pending" },
      { key: "tags", label: "Auto-tagging the video", status: "pending" },
    ],
    [],
  );

  const updateStep = (key: string, patch: Partial<ProgressStep>) => {
    setSteps((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const finish = (videoId: string) => {
    if (onComplete) onComplete(videoId);
    else setTimeout(() => navigate({ to: "/videos/$id", params: { id: videoId } }), 600);
  };

  const runQuestionsAndTags = async (videoId: string) => {
    updateStep("questions", { status: "running" });
    const s2 = await genQ({ data: { video_id: videoId } });
    updateStep("questions", { status: "done", detail: `${s2.count} questions ready` });
    updateStep("tags", { status: "running" });
    const s3 = await genT({ data: { video_id: videoId } });
    updateStep("tags", {
      status: "done",
      detail: s3.tags.length ? `Tagged: ${s3.tags.map((t) => t.label).join(", ")}` : "No tags detected",
    });
    void idx({ data: { video_id: videoId } }).catch(() => {});
    void rebuildMap({ data: undefined }).catch(() => {});
    toast.success(`Generated ${s2.count} questions.`);
    finish(videoId);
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

  useEffect(() => {
    return () => {
      // no-op cleanup
    };
  }, []);

  if (steps.length === 0) {
    return (
      <Card className={compact ? "p-3" : "p-4"}>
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
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <GenerationProgress steps={steps} onRetry={() => run(url.trim())} onCancel={onCancel} />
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