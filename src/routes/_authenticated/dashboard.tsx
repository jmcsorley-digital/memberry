import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PlayCircle, FileText, Flame, Library as LibraryIcon, ArrowRight, Quote } from "lucide-react";
import { isPdfSource, youtubeThumbnail, nextReviewDate, todayISO } from "@/lib/sm2";
import { pickDaily } from "@/lib/mindset";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Memberry" }] }),
  component: Dashboard,
});

type VideoRow = {
  id: string;
  title: string | null;
  channel: string | null;
  video_id: string;
  created_at: string;
  question_count: number;
};

function Dashboard() {
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [nextReviewOn, setNextReviewOn] = useState<string>(todayISO());
  const [cadenceDays, setCadenceDays] = useState<number>(1);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [affirmation, setAffirmation] = useState<string | null>(null);

  const refresh = async () => {
    const { data: v } = await supabase
      .from("videos")
      .select("id, title, channel, video_id, created_at, questions(count)")
      .order("created_at", { ascending: false })
      .limit(6);
    setVideos(
      ((v ?? []) as any[]).map((row) => ({
        id: row.id,
        title: row.title,
        channel: row.channel,
        video_id: row.video_id,
        created_at: row.created_at,
        question_count: Array.isArray(row.questions) ? Number(row.questions[0]?.count ?? 0) : 0,
      })),
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("review_cadence_days, last_reviewed_on, current_streak, longest_streak")
        .eq("user_id", user.id)
        .maybeSingle();
      const cad = prof?.review_cadence_days ?? 1;
      setCadenceDays(cad);
      setNextReviewOn(nextReviewDate(prof?.last_reviewed_on ?? null, cad));
      setCurrentStreak(prof?.current_streak ?? 0);
      setLongestStreak(prof?.longest_streak ?? 0);
    }
    const { count } = await supabase
      .from("cards")
      .select("id", { count: "exact", head: true })
      .lte("next_review_date", todayISO());
    setDueCount(count ?? 0);
    const { data: aff } = await supabase.from("affirmations").select("text");
    setAffirmation(pickDaily((aff ?? []).map((a) => a.text)));
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("yu:refresh", handler);
    return () => window.removeEventListener("yu:refresh", handler);
  }, []);

  const canReview = dueCount > 0 && todayISO() >= nextReviewOn;

  return (
    <div className="space-y-6">
      {affirmation && (
        <Link to="/affirmations" className="block">
          <Card className="flex items-center gap-3 p-4 transition-colors hover:bg-accent">
            <Quote className="h-5 w-5 shrink-0 text-primary" />
            <p className="text-sm italic">{affirmation}</p>
          </Card>
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Card className="flex items-center justify-between p-5">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {todayISO() >= nextReviewOn ? "Due for review" : `Next review · ${nextReviewOn}`}
            </p>
            <p className="mt-1 text-3xl font-semibold">{dueCount}</p>
            {todayISO() < nextReviewOn && cadenceDays > 1 && (
              <p className="mt-0.5 text-xs text-muted-foreground">On a {cadenceDays}-day cadence</p>
            )}
          </div>
          <Link to="/review">
            <Button disabled={!canReview} className="gap-2">
              <PlayCircle className="h-4 w-4" /> Start review
            </Button>
          </Link>
        </Card>
        <Card className="flex items-center justify-between p-5">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Review streak</p>
            <p className="mt-1 flex items-baseline gap-2 text-3xl font-semibold">
              {currentStreak}
              <span className="text-sm font-normal text-muted-foreground">
                day{currentStreak === 1 ? "" : "s"}
              </span>
            </p>
            {longestStreak > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">Longest: {longestStreak}</p>
            )}
          </div>
          <Flame
            className={
              "h-10 w-10 " +
              (currentStreak >= 7
                ? "fill-streak text-streak"
                : currentStreak > 0
                  ? "text-streak"
                  : "text-muted-foreground")
            }
          />
        </Card>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LibraryIcon className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Recent content</h2>
          </div>
          <Link to="/library" className="text-sm text-primary hover:underline">
            Open library <ArrowRight className="ml-0.5 inline h-3.5 w-3.5" />
          </Link>
        </div>
        {videos.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nothing here yet. Use <span className="font-medium">Add source</span> to bring in a video or PDF.
            </p>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {videos.map((v) => (
              <Link key={v.id} to="/videos/$id" params={{ id: v.id }} className="block">
                <Card className="overflow-hidden p-0 transition-colors hover:bg-accent">
                  <div className="relative aspect-video w-full overflow-hidden bg-muted">
                    {isPdfSource(v.video_id) && (
<div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground"><FileText className="h-10 w-10" /><span className="text-xs font-medium uppercase">PDF</span></div>
)}
{v.video_id && !isPdfSource(v.video_id) && (
                      <img
                        src={youtubeThumbnail(v.video_id, "hq")}
                        alt={v.title ?? "Video thumbnail"}
                        loading="lazy"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = "1";
                            img.src = `https://img.youtube.com/vi/${v.video_id}/mqdefault.jpg`;
                          }
                        }}
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-overlay">
                      {!isPdfSource(v.video_id) && <PlayCircle className="h-10 w-10 text-on-media drop-shadow" />}
                    </div>
                    {" "}<Badge variant="outline" className="absolute left-2 top-2 bg-background/90">{isPdfSource(v.video_id) ? "PDF" : "Video"}</Badge>
                    {v.question_count === 0 && (
                      <Badge variant="secondary" className="absolute right-2 top-2">
                        Awaiting quiz
                      </Badge>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium">{v.title ?? "Untitled"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {v.channel ?? (isPdfSource(v.video_id) ? "Document" : "Unknown channel")}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}