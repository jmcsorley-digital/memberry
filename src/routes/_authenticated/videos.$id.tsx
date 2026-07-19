import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Check, X, Trash2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { deleteVideo, prepareExistingVideo, generateQuestions, generateTags } from "@/lib/quiz.functions";
import { youtubeEmbedUrl } from "@/lib/sm2";

export const Route = createFileRoute("/_authenticated/videos/$id")({
  head: () => ({ meta: [{ title: "Video — YouTube University" }] }),
  component: VideoPage,
});

type Q = {
  id: string;
  question_text: string;
  answer: string;
  talking_point: string | null;
  choices: string[] | null;
  correct_index: number | null;
};
type V = { id: string; title: string | null; channel: string | null; youtube_url: string; video_id: string; transcript: string | null };
type Tag = { id: string; slug: string; label: string };

function VideoPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const [generating, setGenerating] = useState(false);
  const [video, setVideo] = useState<V | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [remembered, setRemembered] = useState<Record<string, string>>({});
  const [tags, setTags] = useState<Tag[]>([]);

  const load = useCallback(async () => {
    const { data: v } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url, video_id, transcript")
      .eq("id", id)
      .maybeSingle();
    setVideo(v);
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
      (cards ?? []).forEach((c) => (map[c.question_id] = c.id));
      setRemembered(map);
    } else {
      setRemembered({});
    }
    const { data: vt } = await supabase
      .from("video_tags")
      .select("tags(id, slug, label)")
      .eq("video_id", id);
    setTags(((vt ?? []) as { tags: Tag }[]).map((r) => r.tags).filter(Boolean));
  }, [id]);

  useEffect(() => { load(); }, [load]);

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
      } else {
        const cardId = remembered[q.id];
        if (!cardId) return;
        const { error } = await supabase.from("cards").delete().eq("id", cardId);
        if (error) throw error;
        setRemembered((r) => {
          const { [q.id]: _, ...rest } = r;
          return rest;
        });
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const runGenerate = async () => {
    if (!video) return;
    setGenerating(true);
    try {
      await prep({ data: { video_id: video.id } });
      const q = await genQ({ data: { video_id: video.id } });
      await genT({ data: { video_id: video.id } });
      toast.success(`Generated ${q.count} questions.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{video?.title ?? "Video"}</h1>
          <p className="text-sm text-muted-foreground">{video?.channel ?? ""}</p>
          {video?.youtube_url && (
            <a href={video.youtube_url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">
              Open on YouTube
            </a>
          )}
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Badge key={t.id} variant="secondary">{t.label}</Badge>
              ))}
            </div>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={async () => {
            if (!video) return;
            if (!confirm(`Delete "${video.title ?? "this video"}" and all its questions, cards, and reviews?`)) return;
            try {
              await removeVideo({ data: { video_id: video.id } });
              toast.success("Video deleted");
              navigate({ to: "/dashboard" });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Delete failed");
            }
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete video
        </Button>
      </div>

      {video?.video_id && (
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

      <div>
        <h2 className="text-lg font-semibold">Questions</h2>
        <p className="text-sm text-muted-foreground">
          Try each question. Toggle <em>Remember this</em> on the ones worth keeping — only those
          enter your review queue.
        </p>
        <div className="mt-4 space-y-3">
          {questions.length === 0 ? (
            <Card className="p-4">
              <p className="text-sm text-muted-foreground">
                {video?.transcript
                  ? "This video was captured but hasn't been quizzed yet."
                  : "No transcript on file for this video."}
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
                onToggle={(on) => toggleRemember(q, on)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function QuestionCard({ q, remembered, onToggle }: { q: Q; remembered: boolean; onToggle: (on: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const choices = q.choices ?? [];
  const correct = q.correct_index ?? -1;
  const revealed = picked !== null;
  return (
    <Card className="p-4">
      <p className="font-medium">{q.question_text}</p>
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
                onClick={() => setPicked(i)}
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
        <Switch id={`r-${q.id}`} checked={remembered} onCheckedChange={onToggle} />
        <Label htmlFor={`r-${q.id}`} className="text-sm">Remember this</Label>
        {revealed && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setPicked(null)}>
            Try again
          </Button>
        )}
      </div>
    </Card>
  );
}
