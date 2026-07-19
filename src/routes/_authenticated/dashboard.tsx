import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { startGeneration, generateQuestions, generateTags } from "@/lib/quiz.functions";
import { GenerationProgress, type ProgressStep } from "@/components/generation-progress";
import { PlayCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — YouTube University" }] }),
  component: Dashboard,
});

type VideoRow = { id: string; title: string | null; channel: string | null; youtube_url: string; created_at: string };

function Dashboard() {
  const navigate = useNavigate();
  const start = useServerFn(startGeneration);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const [url, setUrl] = useState("");
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);

  const refresh = async () => {
    const { data: v } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url, created_at")
      .order("created_at", { ascending: false });
    setVideos(v ?? []);
    const today = new Date().toISOString().slice(0, 10);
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

  const run = async (fromUrl: string) => {
    setSteps(initialSteps.map((s) => ({ ...s })));
    setRunning(true);
    let videoId = pendingVideoId;
    try {
      // Step 1
      if (!videoId) {
        updateStep("fetch", { status: "running" });
        const s1 = await start({ data: { url: fromUrl } });
        videoId = s1.video_id;
        setPendingVideoId(videoId);
        updateStep("fetch", {
          status: "done",
          detail: `${s1.title ?? "Video"} · ${s1.transcript_length.toLocaleString()} chars`,
        });
      } else {
        updateStep("fetch", { status: "done", detail: "Using cached transcript" });
      }

      // Step 2
      updateStep("questions", { status: "running" });
      const s2 = await genQ({ data: { video_id: videoId } });
      updateStep("questions", { status: "done", detail: `${s2.count} questions ready` });

      // Step 3
      updateStep("tags", { status: "running" });
      const s3 = await genT({ data: { video_id: videoId } });
      updateStep("tags", {
        status: "done",
        detail: s3.tags.length ? `Tagged: ${s3.tags.map((t) => t.label).join(", ")}` : "No tags detected",
      });

      toast.success(`Generated ${s2.count} questions.`);
      const goId = videoId;
      setTimeout(() => {
        navigate({ to: "/videos/$id", params: { id: goId } });
      }, 600);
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

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setPendingVideoId(null);
    run(url.trim());
  };

  const onRetry = () => run(url.trim());

  const onCancel = () => {
    setSteps([]);
    setPendingVideoId(null);
    refresh();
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
          </div>
        )}
      </section>

      <section>
        <Card className="flex items-center justify-between p-4">
          <div>
            <p className="text-sm text-muted-foreground">Due for review today</p>
            <p className="text-2xl font-semibold">{dueCount}</p>
          </div>
          <Link to="/review">
            <Button disabled={dueCount === 0} className="gap-2">
              <PlayCircle className="h-4 w-4" /> Start review
            </Button>
          </Link>
        </Card>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Your videos</h2>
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
                <Card className="p-4 transition-colors hover:bg-accent">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{v.title ?? "Untitled"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {v.channel ?? "Unknown channel"} · {new Date(v.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">View →</span>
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
