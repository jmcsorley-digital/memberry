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
    if (!transcript.trim()) {
      toast.error("Paste the transcript so we can generate questions.");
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

      const result = await gen({ data: { video_id: inserted.id, transcript: transcript.trim() } });
      setUrl("");
      setTranscript("");
      toast.success(`Generated ${result.count} questions${result.tags?.length ? ` · tagged ${result.tags.map((t) => t.label).join(", ")}` : ""}.`);
      navigate({ to: "/videos/$id", params: { id: inserted.id } });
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
          Paste a YouTube URL and its transcript. We'll generate multiple-choice questions and
          auto-tag the video so you can filter later by topic. The Chrome extension will capture the
          transcript automatically once it ships.
        </p>
        <Card className="mt-4 p-4">
          <form onSubmit={addVideo} className="space-y-3">
            <Input
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            <Textarea
              rows={5}
              placeholder="Paste the video transcript here…"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              required
            />
            <Button type="submit" disabled={loading}>
              {loading ? "Generating…" : "Generate quiz"}
            </Button>
          </form>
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
