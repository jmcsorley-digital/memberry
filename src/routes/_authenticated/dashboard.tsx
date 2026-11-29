import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, FileText, Link2, Plus, Quote, Upload, CheckCircle2 } from "lucide-react";
import { sourceType, SOURCE_TYPE_LABEL } from "@/lib/text-source";
import { youtubeThumbnail, nextReviewDate, todayISO } from "@/lib/sm2";
import { computeSessionStatus, estimateSessionMinutes } from "@/lib/review-session";
import { pickDaily } from "@/lib/mindset";
import { cn } from "@/lib/utils";
import heroAsset from "@/assets/memberry-study-hero.png.asset.json";
import fireAsset from "@/assets/memberry-streak-fire.png.asset.json";
import goalAsset from "@/assets/memberry-weekly-goal.png.asset.json";
import conceptsAsset from "@/assets/memberry-concepts-learned.png.asset.json";

export const Route = createFileRoute("/_authenticated/dashboard")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Dashboard — Memberry" }] }),
  component: Dashboard,
});

type VideoRow = {
  id: string;
  title: string | null;
  channel: string | null;
  video_id: string;
  question_count: number;
};

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

/** Monday 00:00 local time of the current week. */
function startOfWeek(d = new Date()) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

function openAdd(detail: { url?: string; mode?: "youtube" | "pdf" | "file" | "text" } = {}) {
  window.dispatchEvent(new CustomEvent("yu:add-source", { detail }));
}

async function loadDashboard() {
  const weekStart = startOfWeek();
  const [{ data: v }, { data: { user } }, { count }, { data: aff }, { data: revs }, { count: m }] =
    await Promise.all([
      supabase
        .from("videos")
        .select("id, title, channel, video_id, questions(count)")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase.auth.getUser(),
      supabase.from("cards").select("id", { count: "exact", head: true }).lte("due_at", new Date().toISOString()),
      supabase.from("affirmations").select("text"),
      supabase.from("reviews").select("reviewed_at").gte("reviewed_at", weekStart.toISOString()),
      supabase.from("cards").select("id", { count: "exact", head: true }).eq("fsrs_state", 2).gte("stability", 21),
    ]);
  const videos: VideoRow[] = ((v ?? []) as any[]).map((row) => ({
    id: row.id,
    title: row.title,
    channel: row.channel,
    video_id: row.video_id,
    question_count: Array.isArray(row.questions) ? Number(row.questions[0]?.count ?? 0) : 0,
  }));
  const weekDays = Array(7).fill(false) as boolean[];
  for (const r of revs ?? []) {
    const idx = Math.floor((new Date(r.reviewed_at).getTime() - weekStart.getTime()) / 86400000);
    if (idx >= 0 && idx < 7) weekDays[idx] = true;
  }
  let cadenceDays = 1, nextReviewOn = todayISO(), currentStreak = 0, firstName: string | null = null;
  let session = computeSessionStatus({ dueCount: count ?? 0, today: todayISO() });
  if (user) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("first_name, review_cadence_days, last_reviewed_on, current_streak, daily_goal, session_done_on, session_progress, session_day")
      .eq("user_id", user.id)
      .maybeSingle();
    cadenceDays = prof?.review_cadence_days ?? 1;
    nextReviewOn = nextReviewDate(prof?.last_reviewed_on ?? null, cadenceDays);
    currentStreak = prof?.current_streak ?? 0;
    firstName = prof?.first_name?.trim() || null;
    session = computeSessionStatus({
      dailyGoal: prof?.daily_goal,
      sessionDoneOn: prof?.session_done_on,
      sessionProgress: prof?.session_progress,
      sessionDay: prof?.session_day,
      dueCount: count ?? 0,
      today: todayISO(),
    });
  }
  return {
    videos, dueCount: count ?? 0, session, mastered: m ?? 0,
    affirmation: pickDaily((aff ?? []).map((a) => a.text)) as string | null,
    weekDays, cadenceDays, nextReviewOn, currentStreak, firstName,
  };
}

function Dashboard() {
  const { data, isSuccess: loaded } = useQuery({ queryKey: ["dashboard"], queryFn: loadDashboard });
  const videos = data?.videos ?? [];
  const dueCount = data?.dueCount ?? 0;
  const session = data?.session ?? computeSessionStatus({ dueCount: 0, today: todayISO() });
  const nextReviewOn = data?.nextReviewOn ?? todayISO();
  const cadenceDays = data?.cadenceDays ?? 1;
  const firstName = data?.firstName ?? null;
  const currentStreak = data?.currentStreak ?? 0;
  const weekDays = data?.weekDays ?? (Array(7).fill(false) as boolean[]);
  const mastered = data?.mastered ?? 0;
  const affirmation = data?.affirmation ?? null;
  const [link, setLink] = useState("");

  const canReview = !session.doneToday && session.remaining > 0 && todayISO() >= nextReviewOn;
  const weeklyTarget = Math.max(1, Math.ceil(7 / Math.max(1, cadenceDays)));
  const weeklyDone = weekDays.filter(Boolean).length;
  const weeklyPct = Math.min(100, Math.round((weeklyDone / weeklyTarget) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">A little progress, every day.</h1>
        <p className="mt-1 text-base text-muted-foreground sm:text-lg">Let's make what you learn stick.</p>
        {affirmation && (
          <Link to="/affirmations" className="mt-2 inline-flex items-center gap-1.5 text-sm italic text-muted-foreground hover:text-foreground">
            <Quote className="h-3.5 w-3.5 text-primary" /> {affirmation}
          </Link>
        )}
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-[22px] border bg-hero shadow-soft">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-hero-shape opacity-70" />
        <div aria-hidden className="pointer-events-none absolute bottom-[-6rem] right-1/3 h-56 w-56 rounded-full bg-hero-shape opacity-50" />
        <div className="relative flex flex-col-reverse items-center gap-4 p-6 sm:p-8 md:flex-row md:items-center">
          <div className="w-full min-w-0 flex-1">
            <span className="inline-block rounded-full bg-card/70 px-3 py-1 text-xs font-bold uppercase tracking-wide text-secondary-foreground">
              Your next step
            </span>
            {!loaded ? (
              <div className="mt-4 h-24" />
            ) : canReview ? (
              <>
                <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                  Ready to make it stick{firstName ? `, ${firstName}` : ""}?
                </h2>
                <p className="mt-1 text-muted-foreground sm:text-lg">
                  Your {estimateSessionMinutes(session.remaining)} review is ready — {session.remaining} card{session.remaining === 1 ? "" : "s"}.
                </p>
                <Button asChild size="lg" className="mt-5 h-12 gap-2 rounded-xl px-6 text-base">
                  <Link to="/review">Start review <ArrowRight className="h-4 w-4" /></Link>
                </Button>
              </>
            ) : (
              <>
                <h2 className="mt-3 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
                  <CheckCircle2 className="h-7 w-7 text-primary" />
                  {session.doneToday ? `Done for today${firstName ? `, ${firstName}` : ""}!` : `You're all caught up${firstName ? `, ${firstName}` : ""}!`}
                </h2>
                <p className="mt-1 text-muted-foreground sm:text-lg">
                  {session.doneToday ? "You finished today's review session." : dueCount > 0 ? `Next review on ${nextReviewOn}.` : "No reviews due right now."} Add something new or revisit your library.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="lg" className="h-12 gap-2 rounded-xl px-6" onClick={() => openAdd()}>
                    <Plus className="h-4 w-4" /> Add source
                  </Button>
                  <Button asChild size="lg" variant="outline" className="h-12 rounded-xl bg-card/70 px-6">
                    <Link to="/library">Browse library</Link>
                  </Button>
                </div>
              </>
            )}
          </div>
          <img
            src={heroAsset.url}
            alt=""
            aria-hidden="true"
            className="w-56 max-w-full shrink-0 object-contain sm:w-64 md:-my-4 md:w-[34%] md:max-w-[360px]"
          />
        </div>
      </section>

      {/* Progress strip */}
      <Card className="grid divide-y rounded-[20px] p-0 md:grid-cols-3 md:divide-x md:divide-y-0">
        <Stat icon={fireAsset.url} title={`${currentStreak} day streak`}>
          <div className="mt-1.5 flex gap-2" aria-label={`Reviewed on ${weeklyDone} day${weeklyDone === 1 ? "" : "s"} this week`}>
            {DAY_LABELS.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className={cn("h-3 w-3 rounded-full", weekDays[i] ? "bg-primary" : "bg-muted")} />
                <span className="text-[10px] font-medium text-muted-foreground">{d}</span>
              </div>
            ))}
          </div>
        </Stat>
        <Stat icon={goalAsset.url} title="Weekly goal">
          <p className="text-sm text-muted-foreground">
            <span className="font-bold text-foreground">{weeklyDone}</span> of {weeklyTarget} review day{weeklyTarget === 1 ? "" : "s"}
          </p>
          <div className="mt-2 h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={weeklyPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${weeklyPct}%` }} />
          </div>
        </Stat>
        <Stat icon={conceptsAsset.url} title={`${mastered} concept${mastered === 1 ? "" : "s"} mastered`}>
          <p className="text-sm text-muted-foreground">
            {mastered > 0 ? "Cards you'll remember for 3+ weeks" : "Keep reviewing — mastered cards show up here"}
          </p>
        </Stat>
      </Card>

      {/* Continue studying */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-extrabold sm:text-2xl">Pick up where you left off</h2>
          <Link to="/library" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            View library <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {loaded && videos.length === 0 ? (
          <Card className="rounded-[20px] p-8 text-center">
            <p className="text-sm text-muted-foreground">Nothing here yet. Add your first source below to get started.</p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => {
              const st = sourceType(v.video_id);
              const pdf = st !== "video";
              return (
                <Card key={v.id} className="flex flex-col overflow-hidden rounded-[20px] p-2">
                  <Link to="/videos/$id" params={{ id: v.id }} className="block overflow-hidden rounded-[14px]" tabIndex={-1} aria-hidden="true">
                    <div className="relative aspect-video w-full bg-muted">
                      {pdf ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
                          <FileText className="h-10 w-10" />
                          <span className="text-xs font-semibold uppercase">{SOURCE_TYPE_LABEL[st]}</span>
                        </div>
                      ) : (
                        <img
                          src={youtubeThumbnail(v.video_id, "hq")}
                          alt=""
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
                      <span className="absolute left-2 top-2 rounded-full bg-card/90 px-2.5 py-0.5 text-xs font-semibold">
                        {SOURCE_TYPE_LABEL[st]}
                      </span>
                    </div>
                  </Link>
                  <div className="flex flex-1 flex-col px-2 pb-1 pt-3">
                    <p className="line-clamp-2 font-bold leading-snug">{v.title ?? "Untitled"}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {v.channel ?? (pdf ? "Document" : "Unknown channel")}
                      {v.question_count > 0 ? ` · ${v.question_count} questions` : " · Awaiting quiz"}
                    </p>
                    <Button asChild variant="secondary" className="mt-3 h-11 w-full rounded-xl">
                      <Link to="/videos/$id" params={{ id: v.id }}>
                        {v.question_count > 0 ? "View study pack" : "Open source"} <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Import */}
      <Card className="flex flex-col gap-4 rounded-[20px] p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
            <Plus className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold">Something new to learn?</p>
            <p className="text-sm text-muted-foreground">Paste a video link or upload your notes.</p>
          </div>
        </div>
        <form
          className="flex flex-1 flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            openAdd({ url: link.trim() || undefined, mode: "youtube" });
            setLink("");
          }}
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Paste a YouTube link…"
              aria-label="YouTube link"
              className="h-11 rounded-xl pl-9"
            />
          </div>
          <Button type="submit" className="h-11 rounded-xl px-5">Add source</Button>
          <Button type="button" variant="outline" className="h-11 gap-2 rounded-xl" onClick={() => openAdd({ mode: "file" })}>
            <Upload className="h-4 w-4" /> Upload file
          </Button>
        </form>
      </Card>
    </div>
  );
}

function Stat({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 p-5">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary">
        <img src={icon} alt="" aria-hidden="true" className="h-11 w-11 object-contain" />
      </span>
      <div className="min-w-0">
        <p className="font-bold">{title}</p>
        {children}
      </div>
    </div>
  );
}
