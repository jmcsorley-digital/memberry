import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/videos/$id")({
  head: () => ({ meta: [{ title: "Video — YouTube University" }] }),
  component: VideoPage,
});

type Q = { id: string; question_text: string; answer: string; talking_point: string | null };
type V = { id: string; title: string | null; channel: string | null; youtube_url: string };

function VideoPage() {
  const { id } = Route.useParams();
  const [video, setVideo] = useState<V | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [remembered, setRemembered] = useState<Record<string, string>>({}); // questionId -> cardId

  const load = useCallback(async () => {
    const { data: v } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url")
      .eq("id", id)
      .maybeSingle();
    setVideo(v);
    const { data: q } = await supabase
      .from("questions")
      .select("id, question_text, answer, talking_point")
      .eq("video_id", id)
      .order("created_at", { ascending: true });
    setQuestions(q ?? []);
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

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{video?.title ?? "Video"}</h1>
        <p className="text-sm text-muted-foreground">{video?.channel ?? ""}</p>
        {video?.youtube_url && (
          <a href={video.youtube_url} target="_blank" rel="noreferrer" className="text-sm text-primary underline">
            Open on YouTube
          </a>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold">Questions</h2>
        <p className="text-sm text-muted-foreground">
          Toggle <em>Remember this</em> on the ones worth keeping. Only those enter your review queue.
        </p>
        <div className="mt-4 space-y-3">
          {questions.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">
              No questions yet. Generate them from the dashboard by pasting a transcript, or use the
              Chrome extension on the YouTube page.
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
  const [reveal, setReveal] = useState(false);
  return (
    <Card className="p-4">
      <p className="font-medium">{q.question_text}</p>
      {reveal ? (
        <div className="mt-3 space-y-1 rounded-md bg-muted p-3 text-sm">
          <p><span className="font-semibold">Answer:</span> {q.answer}</p>
          {q.talking_point && <p className="text-muted-foreground">{q.talking_point}</p>}
        </div>
      ) : (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setReveal(true)}>
          Reveal answer
        </Button>
      )}
      <div className="mt-3 flex items-center gap-2">
        <Switch id={`r-${q.id}`} checked={remembered} onCheckedChange={onToggle} />
        <Label htmlFor={`r-${q.id}`} className="text-sm">Remember this</Label>
      </div>
    </Card>
  );
}
