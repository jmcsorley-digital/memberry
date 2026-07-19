import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { generateQuiz } from "@/lib/quiz.functions";
import { extractYouTubeId } from "@/lib/sm2";
import { PlayCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — YouTube University" }] }),
  component: Dashboard,
});

type VideoRow = { id: string; title: string | null; channel: string | null; youtube_url: string; created_at: string };

function Dashboard() {
  const navigate = useNavigate();
  const gen = useServerFn(generateQuiz);
  const [url, setUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [loading, setLoading] = useState(false);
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

  const addVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYouTubeId(url.trim());
    if (!ytId) {
      toast.error("That doesn't look like a YouTube URL.");
      return;
    }
    setLoading(true);
    try {
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes.user?.id;
      if (!uid) throw new Error("Not signed in");
      const { data: inserted, error } = await supabase
        .from("videos")
        .insert({
          user_id: uid,
          youtube_url: url.trim(),
          video_id: ytId,
          title: `YouTube video ${ytId}`,
          channel: null,
        })
        .select("id")
        .single();
      if (error) throw error;
      setUrl("");
      setPendingVideoId(inserted.id);
      toast.success("Video saved. Paste a transcript to generate questions, or use the Chrome extension.");
      await refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setLoading(false);
    }
  };

  const runGenerate = async () => {
    if (!pendingVideoId || !transcript.trim()) return;
    setLoading(true);
    try {
      await gen({ data: { video_id: pendingVideoId, transcript: transcript.trim() } });
      toast.success("Questions generated. Open the video to review them.");
      navigate({ to: "/_authenticated/videos/$id" as never, params: { id: pendingVideoId } as never });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Add a video</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a YouTube URL to save it. For best results, use the Chrome extension on the YouTube
          page — it captures the transcript automatically. Or paste a transcript here to generate
          placeholder questions now.
        </p>
        <Card className="mt-4 p-4">
          <form onSubmit={addVideo} className="flex gap-2">
            <Input
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            <Button type="submit" disabled={loading}>Generate quiz</Button>
          </form>
          {pendingVideoId && (
            <div className="mt-4 space-y-2 border-t pt-4">
              <p className="text-sm font-medium">Optional: paste a transcript</p>
              <Textarea
                rows={4}
                placeholder="Paste the transcript here to generate placeholder questions…"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
              />
              <div className="flex gap-2">
                <Button onClick={runGenerate} disabled={loading || !transcript.trim()}>
                  Create questions
                </Button>
                <Button variant="ghost" onClick={() => { setPendingVideoId(null); setTranscript(""); }}>
                  Skip
                </Button>
              </div>
            </div>
          )}
        </Card>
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
