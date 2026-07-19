import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  startGeneration,
  generateQuestions,
  generateTags,
  submitManualTranscript,
  deleteVideo,
  prepareExistingVideo,
} from "@/lib/quiz.functions";
import { GenerationProgress, type ProgressStep } from "@/components/generation-progress";
import { PlayCircle, Trash2, Sparkles } from "lucide-react";
import { youtubeThumbnail, nextReviewDate, todayISO } from "@/lib/sm2";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — YouTube University" }] }),
  component: Dashboard,
});

type VideoRow = {
  id: string;
  title: string | null;
  channel: string | null;
  youtube_url: string;
  video_id: string;
  created_at: string;
  question_count: number;
};

function Dashboard() {
  const navigate = useNavigate();
  const start = useServerFn(startGeneration);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const submitTranscript = useServerFn(submitManualTranscript);
  const removeVideo = useServerFn(deleteVideo);
  const prepExisting = useServerFn(prepareExistingVideo);
  const [url, setUrl] = useState("");
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [nextReviewOn, setNextReviewOn] = useState<string>(todayISO());
  const [cadenceDays, setCadenceDays] = useState<number>(1);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);
  const [needManualTranscript, setNeedManualTranscript] = useState(false);
  const [manualTranscript, setManualTranscript] = useState("");

  const refresh = async () => {
    const { data: v } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url, video_id, created_at, questions(count)")
      .order("created_at", { ascending: false });
    const rows: VideoRow[] = (v ?? []).map((row: any) => ({
      id: row.id,
      title: row.title,
      channel: row.channel,
      youtube_url: row.youtube_url,
      video_id: row.video_id,
      created_at: row.created_at,
      question_count: Array.isArray(row.questions) ? Number(row.questions[0]?.count ?? 0) : 0,
    }));
    setVideos(rows);
    const today = todayISO();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("review_cadence_days, last_reviewed_on")
        .eq("user_id", user.id)
        .maybeSingle();
      const cad = prof?.review_cadence_days ?? 1;
      setCadenceDays(cad);
      setNextReviewOn(nextReviewDate(prof?.last_reviewed_on ?? null, cad));
    }
    const { count } = await supabase
      .from("cards")
      .select("id", { count: "exact", head: true })
      .lte("next_review_date", today);
    setDueCount(count ?? 0);
  };

  useEffect(() => {
    refresh();
  }, []);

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

    toast.success(`Generated ${s2.count} questions.`);
    setTimeout(() => {
      navigate({ to: "/videos/$id", params: { id: videoId } });
    }, 600);
  };

  const run = async (fromUrl: string) => {
    setSteps(initialSteps.map((s) => ({ ...s })));
    setNeedManualTranscript(false);
    setRunning(true);
    let videoId = pendingVideoId;
    try {
      // Step 1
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
    if (text.length < 20) {
      toast.error("Paste the full transcript (at least a few sentences).");
      return;
    }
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
      const message = err instanceof Error ? err.message : "Something went wrong";
      toast.error(message);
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

  const onRetry = () => run(url.trim());

  const onCancel = () => {
    setSteps([]);
    setPendingVideoId(null);
    setNeedManualTranscript(false);
    setManualTranscript("");
    refresh();
  };

  const generateForExisting = async (videoId: string) => {
    setSteps([
      { key: "fetch", label: "Loading captured transcript", status: "pending" },
      { key: "questions", label: "Generating multiple-choice questions", status: "pending" },
      { key: "tags", label: "Auto-tagging the video", status: "pending" },
    ]);
    setNeedManualTranscript(false);
    setPendingVideoId(videoId);
    setRunning(true);
    try {
      updateStep("fetch", { status: "running" });
      const s1 = await prepExisting({ data: { video_id: videoId } });
      updateStep("fetch", {
        status: "done",
        detail: `${s1.title ?? "Video"} · ${s1.transcript_length.toLocaleString()} chars (from extension)`,
      });
      await runQuestionsAndTags(videoId);
    } catch (err) {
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

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Add a video</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a YouTube URL. We'll pull the transcript, generate multiple-choice questions, and
          auto-tag the video so you can filter later by topic.
        </p>
        {steps.length === 0 ? (
          <Card className="mt-4 p-4">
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
        ) : (
          <div className="mt-4">
            <GenerationProgress steps={steps} onRetry={onRetry} onCancel={onCancel} />
            {needManualTranscript && (
              <Card className="mt-4 p-4">
                <h3 className="text-sm font-semibold">Paste the transcript manually</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  YouTube didn't return captions for this video. Open the video, click the "…"
                  menu → "Show transcript", copy the text, and paste it here.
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
        )}
      </section>

      <section>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-sm text-muted-foreground">
              {todayISO() >= nextReviewOn ? "Due for review today" : `Next review on ${nextReviewOn}`}
            </p>
            <p className="text-2xl font-semibold">{dueCount}</p>
            {todayISO() < nextReviewOn && cadenceDays > 1 && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                On a {cadenceDays}-day cadence — change in Settings.
              </p>
            )}
          </div>
          <Link to="/review">
            <Button disabled={dueCount === 0 || todayISO() < nextReviewOn} className="gap-2">
              <PlayCircle className="h-4 w-4" /> Start review
            </Button>
          </Link>
        </Card>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Your videos</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Tip: capture videos on YouTube directly with the{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              fetch("/youtube-university-extension.zip")
                .then((r) => {
                  if (!r.ok) throw new Error(`Download failed: ${r.status}`);
                  return r.blob();
                })
                .then((blob) => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "youtube-university-extension.zip";
                  a.click();
                  URL.revokeObjectURL(a.href);
                })
                .catch((err) => toast.error(err.message));
            }}
          >
            Chrome extension
          </button>
          . Unzip, then load unpacked at chrome://extensions.
        </p>
        <div className="mt-3 space-y-2">
          {videos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No videos yet. Add one above.</p>
          ) : (
            videos.map((v) => (
              <Link
                key={v.id}
                to="/videos/$id"
                params={{ id: v.id }}
                className="block"
              >
                <Card className="overflow-hidden p-0 transition-colors hover:bg-accent">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-muted sm:w-56">
                      {v.video_id ? (
                        <img
                          src={youtubeThumbnail(v.video_id, "hq")}
                          alt={v.title ?? "Video thumbnail"}
                          loading="lazy"
                          className="pointer-events-none h-full w-full object-cover"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallback) {
                              img.dataset.fallback = "1";
                              img.src = `https://img.youtube.com/vi/${v.video_id}/mqdefault.jpg`;
                            }
                          }}
                        />
                      ) : null}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10">
                        <PlayCircle className="h-10 w-10 text-white/90 drop-shadow" />
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{v.title ?? "Untitled"}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {v.channel ?? "Unknown channel"} · {new Date(v.created_at).toLocaleDateString()}
                          {v.question_count === 0 && " · Captured, awaiting quiz"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                      {v.question_count === 0 && (
                        <Button
                          size="sm"
                          className="gap-1.5"
                          disabled={running}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            generateForExisting(v.id);
                          }}
                        >
                          <Sparkles className="h-4 w-4" /> Generate quiz
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete video"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!confirm(`Delete "${v.title ?? "this video"}" and all its questions, cards, and reviews?`)) return;
                          try {
                            await removeVideo({ data: { video_id: v.id } });
                            toast.success("Video deleted");
                            refresh();
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Delete failed");
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <span className="text-xs text-muted-foreground">View →</span>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
