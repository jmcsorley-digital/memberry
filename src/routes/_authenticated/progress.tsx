import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight, Clock, Info, Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { isMastered, MASTERED_DAYS } from "@/lib/review-formats";
import {
  browserTimezone, buildCalendar, dueSplit, filterByRange, forecast, groupMastery, pickNextStep, recallStats,
  type GroupRow, type ProgressCard, type RangeKey, type ReviewRow,
} from "@/lib/progress-stats";

export const Route = createFileRoute("/_authenticated/progress")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Progress — Memberry" },
      { name: "description", content: "See how your learning is sticking: recall, activity, upcoming reviews and next steps." },
      { property: "og:title", content: "Progress — Memberry" },
      { property: "og:description", content: "See how your learning is sticking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Progress,
});

type Data = {
  reviews: ReviewRow[];
  cards: ProgressCard[];
  sources: Map<string, { title: string; category: string | null }>;
  tagsBySource: Map<string, { id: string; label: string }[]>;
  tz: string;
  retention: number;
};

async function loadProgress(): Promise<Data> {
  const cardCols = "id, due_at, fsrs_state, interval, reps";
  const [r, q, f, v, vt, p] = await Promise.all([
    supabase.from("reviews").select("reviewed_at, result, card_id").order("reviewed_at", { ascending: false }).limit(20000),
    supabase.from("cards").select(`${cardCols}, questions!inner(video_id)`),
    supabase.from("cards").select(`${cardCols}, flashcards!inner(flashcard_decks!inner(video_id))`),
    supabase.from("videos").select("id, title, category"),
    supabase.from("video_tags").select("video_id, tags(id, label)"),
    supabase.from("profiles").select("target_retention, timezone").maybeSingle(),
  ]);
  for (const x of [r, q, f, v, vt]) if (x.error) throw x.error;
  const reviews = (r.data ?? []) as ReviewRow[];
  const reviewed = new Set(reviews.map((x) => x.card_id));
  const toCard = (c: any, sourceId: string | null): ProgressCard => ({
    id: c.id, dueAt: c.due_at, sourceId, mastered: isMastered(c.fsrs_state ?? 0, c.interval ?? 0),
    practiced: (c.reps ?? 0) > 0 || reviewed.has(c.id),
  });
  const cards = [
    ...(q.data ?? []).map((c: any) => toCard(c, c.questions?.video_id ?? null)),
    ...(f.data ?? []).map((c: any) => toCard(c, c.flashcards?.flashcard_decks?.video_id ?? null)),
  ];
  const sources = new Map((v.data ?? []).map((s: any) => [s.id, { title: s.title ?? "Untitled", category: s.category }]));
  const tagsBySource = new Map<string, { id: string; label: string }[]>();
  for (const row of (vt.data ?? []) as any[]) {
    if (!row.tags) continue;
    tagsBySource.set(row.video_id, [...(tagsBySource.get(row.video_id) ?? []), { id: row.tags.id, label: row.tags.label }]);
  }
  let tz = (p.data?.timezone as string | undefined) || browserTimezone();
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { tz = browserTimezone(); }
  return { reviews, cards, sources, tagsBySource, tz, retention: p.data?.target_retention ? Number(p.data.target_retention) : 0.9 };
}

const RANGE_LABEL: Record<RangeKey, string> = { "7d": "Last 7 days", "30d": "Last 30 days", all: "All time" };
const DOT = ["bg-primary", "bg-accent-foreground", "bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

function Hint({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={label} className="inline-flex rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Info className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs leading-relaxed">{children}</TooltipContent>
    </Tooltip>
  );
}

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border bg-card p-1">
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={`rounded-lg px-4 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${value === o.v ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:text-foreground"}`}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

const fmtDay = (key: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: "UTC" });

function Progress() {
  const { data, isLoading, error } = useQuery({ queryKey: ["progress"], queryFn: loadProgress });
  const [range, setRange] = useState<RangeKey>("30d");
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data) return <p role="alert" className="text-sm text-destructive">Couldn't load your progress. Please refresh.</p>;
  return (
    <TooltipProvider delayDuration={150}>
      <ProgressView data={data} range={range} setRange={setRange} />
    </TooltipProvider>
  );
}

function ProgressView({ data, range, setRange }: { data: Data; range: RangeKey; setRange: (r: RangeKey) => void }) {
  const now = useMemo(() => new Date(), []);
  const { tz } = data;
  const inRange = useMemo(() => filterByRange(data.reviews, range, now, tz), [data.reviews, range, now, tz]);
  const recall = recallStats(inRange);
  const rangeLabel = RANGE_LABEL[range];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">See how your learning is sticking.</h1>
          <p className="mt-1 text-lg text-muted-foreground">Understand your practice. Find your next step.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Segmented label="History range" value={range} onChange={setRange}
            options={[{ v: "7d", l: "7 days" }, { v: "30d", l: "30 days" }, { v: "all", l: "All time" }]} />
          <p className="text-xs text-muted-foreground">History range applies to recall and review totals.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Recall success</h2>
              <Hint label="What recall success means">
                The share of your rated review answers in this period that you marked as recalled. It reflects past answers, not a prediction of long-term memory.
              </Hint>
            </div>
            <span className="text-xs text-muted-foreground">{rangeLabel}</span>
          </div>
          {recall.rate === null ? (
            <><p className="mt-2 text-2xl font-semibold">Not enough data yet</p><p className="mt-1 text-sm text-muted-foreground">Answer a few review cards to see this.</p></>
          ) : (
            <><p className="mt-2 text-5xl font-bold">{recall.rate}%</p><p className="mt-1 text-sm text-muted-foreground">{recall.recalled} of {recall.total} rated reviews recalled</p></>
          )}
        </Card>
        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Review attempts</h2>
              <Hint label="What review attempts means">Each saved answer to a review card counts once. This is not the number of sessions or unique cards.</Hint>
            </div>
            <span className="text-xs text-muted-foreground">{rangeLabel}</span>
          </div>
          <p className="mt-2 text-5xl font-bold">{inRange.length}</p>
          <p className="mt-1 text-sm text-muted-foreground">Card answers recorded</p>
        </Card>
        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Active cards</h2>
              <Hint label="What active cards means">All quiz questions and flashcards currently in your review collection.</Hint>
            </div>
            <span className="text-xs text-muted-foreground">Current total</span>
          </div>
          <p className="mt-2 text-5xl font-bold">{data.cards.length}</p>
          <p className="mt-1 text-sm text-muted-foreground">In your review collection</p>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ActivityPanel reviews={data.reviews} now={now} tz={tz} />
        <UpcomingPanel cards={data.cards} now={now} tz={tz} />
      </div>

      <BreakdownAndNext data={data} now={now} />

      <RetentionPanel initial={data.retention} />
    </div>
  );
}

function ActivityPanel({ reviews, now, tz }: { reviews: ReviewRow[]; now: Date; tz: string }) {
  const [full, setFull] = useState(false);
  const weeks = full ? 53 : 12;
  const cols = useMemo(() => buildCalendar(reviews, weeks, now, tz), [reviews, weeks, now, tz]);
  const days = cols.flat().filter((d) => !d.future);
  const active = days.filter((d) => d.n > 0);
  const level = (n: number) => (n === 0 ? "bg-muted" : n < 3 ? "bg-primary/30" : n < 8 ? "bg-primary/60" : "bg-primary");
  const months = cols.map((c, i) => {
    const m = c[0].key.slice(0, 7);
    return i === 0 || cols[i - 1][0].key.slice(0, 7) !== m ? fmtDay(c[0].key, { month: "short" }) : "";
  });
  const cell = full ? "h-3 w-3" : "h-7 w-full rounded-md";
  const gridCols = full
    ? `auto repeat(${cols.length}, max-content)`
    : `auto repeat(${cols.length}, minmax(0, 1fr))`;
  return (
    <Card className="rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Your activity</h2>
          <p className="text-sm text-muted-foreground">Small sessions add up. {active.length} active {active.length === 1 ? "day" : "days"} shown.</p>
        </div>
        <Segmented label="Calendar length" value={full ? "year" : "12w"} onChange={(v) => setFull(v === "year")}
          options={[{ v: "12w", l: "12 weeks" }, { v: "year", l: "Full year" }]} />
      </div>
      <div className="mt-4 overflow-x-auto pb-2">
        <div className="grid w-full gap-1" style={{ gridTemplateColumns: gridCols }} aria-hidden="true">
          <span />
          {months.map((m, i) => <span key={i} className={`${cell} overflow-visible whitespace-nowrap text-xs leading-4 text-muted-foreground`}>{m}</span>)}
          {[0, 1, 2, 3, 4, 5, 6].map((r) => (
            <div key={r} className="contents">
              <span className={`flex pr-2 text-xs leading-4 text-muted-foreground ${full ? "items-center" : "self-center"}`}>{r % 2 === 0 ? ["Mon", "", "Wed", "", "Fri", "", "Sun"][r] : ""}</span>
              {cols.map((c) => {
                const d = c[r];
                if (d.future) return <span key={d.key} className={cell} />;
                return (
                  <Tooltip key={d.key}>
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className={`${cell} rounded-[4px] ${level(d.n)} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`} />
                    </TooltipTrigger>
                    <TooltipContent>{fmtDay(d.key)} · {d.n} review {d.n === 1 ? "attempt" : "attempts"}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground">List active days</summary>
        {active.length === 0 ? <p className="mt-2 text-muted-foreground">No completed reviews in this period yet.</p> : (
          <table className="mt-2 text-sm">
            <thead><tr><th className="pr-6 text-left font-medium">Date</th><th className="text-left font-medium">Review attempts</th></tr></thead>
            <tbody>{[...active].reverse().map((d) => <tr key={d.key}><td className="pr-6">{fmtDay(d.key, { weekday: "short", month: "short", day: "numeric" })}</td><td>{d.n}</td></tr>)}</tbody>
          </table>
        )}
      </details>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Days with saved review answers (opening a page doesn't count). Times shown in {tz}.</span>
        <span className="flex items-center gap-1.5">Less
          {["bg-muted", "bg-primary/30", "bg-primary/60", "bg-primary"].map((c, i) => <span key={c} className={`h-3.5 w-3.5 rounded-[4px] ${c}`} title={["0", "1–2", "3–7", "8+"][i]} />)}
          More <span className="sr-only">(0, 1–2, 3–7, 8 or more attempts)</span>
        </span>
      </div>
    </Card>
  );
}

function UpcomingPanel({ cards, now, tz }: { cards: ProgressCard[]; now: Date; tz: string }) {
  const [days, setDays] = useState<7 | 30>(7);
  const due = dueSplit(cards, now, tz);
  const fc = forecast(cards, days, now, tz);
  const max = Math.max(1, ...fc.map((f) => f.n));
  const totalAhead = fc.reduce((a, b) => a + b.n, 0);
  return (
    <Card className="rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold">Upcoming reviews</h2>
          <Hint label="How upcoming reviews work">Based on each card's current due time. The schedule changes as you review: cards you recall come back later, missed cards sooner.</Hint>
        </div>
        <Segmented label="Forecast length" value={String(days) as "7" | "30"} onChange={(v) => setDays(Number(v) as 7 | 30)}
          options={[{ v: "7", l: "7 days" }, { v: "30", l: "30 days" }]} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/5 p-4">
        <div className="flex items-center gap-3">
          <Clock className="h-6 w-6 text-primary" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold text-primary">{due.total} due now</p>
            <p className="text-sm text-muted-foreground">{due.overdue} overdue · {due.today} due today{due.laterToday ? ` · ${due.laterToday} later today` : ""}</p>
          </div>
        </div>
        {due.total > 0 && (
          <Button asChild className="rounded-xl"><Link to="/review">Start review <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
        )}
      </div>
      <p className="mt-4 text-sm font-medium">Next {days} days <span className="font-normal text-muted-foreground">· after today</span></p>
      {totalAhead === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No more cards are scheduled in the next {days} days.</p>
      ) : (
        <div className="mt-3 flex h-40 items-end gap-1" role="list" aria-label={`Cards scheduled for the next ${days} days`}>
          {fc.map((f, i) => (
            <div key={f.key} role="listitem" aria-label={`${fmtDay(f.key, { weekday: "short", month: "short", day: "numeric" })}: ${f.n} cards`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              {(days === 7 || f.n > 0) && <span className="text-xs font-medium">{f.n}</span>}
              <div className="w-full rounded-t-md bg-primary/50" style={{ height: `${(f.n / max) * 75}%`, minHeight: f.n ? 4 : 0 }} />
              <span className="truncate text-[11px] text-muted-foreground">{days === 7 || i % 5 === 0 ? fmtDay(f.key, days === 7 ? { weekday: "short", day: "numeric" } : { month: "numeric", day: "numeric" }) : "\u00a0"}</span>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Based on your current schedule.</p>
    </Card>
  );
}

const STATE_LABEL = { not_practiced: "Not practiced yet", building: "Building recall", mastered: "Mastered" } as const;

function BreakdownAndNext({ data, now }: { data: Data; now: Date }) {
  const groups = useMemo(() => {
    const categories = groupMastery(data.cards, (s) => {
      const c = data.sources.get(s)?.category;
      return [{ id: c ?? "__none", label: c ?? "Uncategorized" }];
    }, now);
    const topics = groupMastery(data.cards, (s) => data.tagsBySource.get(s) ?? [], now);
    const sources = groupMastery(data.cards, (s) => [{ id: s, label: data.sources.get(s)?.title ?? "Untitled" }], now);
    return { categories, topics, sources };
  }, [data, now]);
  const totalDue = dueSplit(data.cards, now, data.tz).total;
  const next = pickNextStep(groups.topics, groups.categories.filter((c) => c.id !== "__none"), groups.sources, totalDue);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-5">
        <Tabs defaultValue="categories">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Where your learning stands</h2>
              <p className="text-sm text-muted-foreground">Explore progress across your study collection.</p>
            </div>
            <TabsList className="rounded-xl">
              <TabsTrigger value="categories">Categories</TabsTrigger>
              <TabsTrigger value="topics">Topics</TabsTrigger>
              <TabsTrigger value="sources">Sources</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="categories"><GroupList rows={groups.categories} kind="category" /></TabsContent>
          <TabsContent value="topics">
            <p className="mt-2 text-xs text-muted-foreground">A card can belong to several topics, so topic counts may add up to more than your total.</p>
            <GroupList rows={groups.topics} kind="tag" />
          </TabsContent>
          <TabsContent value="sources"><GroupList rows={groups.sources} kind="source" /></TabsContent>
        </Tabs>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">How mastery is measured
            <Hint label="How mastery is measured">A card is mastered once it has graduated from learning and is scheduled at least {MASTERED_DAYS} days out. "Not practiced yet" means none of the group's cards has been reviewed.</Hint>
          </span>
          <Link to="/map" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">View Learning Map <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </Card>
      <NextStepPanel next={next} />
    </div>
  );
}

function GroupList({ rows, kind }: { rows: GroupRow[]; kind: "category" | "tag" | "source" }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing here yet. Add a source to start building cards.</p>;
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <div className="mt-3">
      <p className="mb-1 text-center text-xs text-muted-foreground">Cards mastered</p>
      <ul className="divide-y rounded-xl border">
        {shown.map((r, i) => {
          const inner = (
            <>
              <span className={`h-3 w-3 shrink-0 rounded-full ${DOT[i % DOT.length]}`} aria-hidden="true" />
              <span className="min-w-[8rem] flex-1 truncate font-medium" title={r.label}>{r.label}</span>
              <span className="hidden w-28 shrink-0 text-sm text-muted-foreground sm:block">{r.practiced ? `${r.mastered} of ${r.total} cards` : `${r.total} cards`}</span>
              <span className="hidden h-2 w-28 shrink-0 overflow-hidden rounded-full bg-muted md:block" aria-hidden="true"><span className="block h-full rounded-full bg-primary" style={{ width: `${r.pct}%` }} /></span>
              <span className="w-10 shrink-0 text-right text-sm text-muted-foreground">{r.practiced ? `${r.pct}%` : ""}</span>
              <span className={`w-32 shrink-0 rounded-full px-2 py-1 text-center text-xs ${r.state === "not_practiced" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>{STATE_LABEL[r.state]}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </>
          );
          const cls = "flex items-center gap-3 px-4 py-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
          const aria = `${r.label}: ${r.mastered} of ${r.total} cards mastered, ${STATE_LABEL[r.state]}`;
          return (
            <li key={r.id}>
              {kind === "source" ? (
                <Link to="/videos/$id" params={{ id: r.id }} className={cls} aria-label={aria}>{inner}</Link>
              ) : r.id === "__none" ? (
                <Link to="/library" className={cls} aria-label={aria}>{inner}</Link>
              ) : (
                <Link to="/review" search={kind === "tag" ? { tag: r.id } : { category: r.id }} className={cls} aria-label={aria}>{inner}</Link>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > 6 && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(!all)}>{all ? "Show fewer" : `View all ${rows.length}`}</Button>
      )}
    </div>
  );
}

function NextStepPanel({ next }: { next: ReturnType<typeof pickNextStep> }) {
  return (
    <Card className="flex flex-col rounded-2xl bg-primary/5 p-6">
      <div className="flex items-center gap-3">
        <Target className="h-7 w-7 text-primary" aria-hidden="true" />
        <h2 className="text-xl font-semibold">A useful next step</h2>
      </div>
      {next.kind === "review" ? (
        <>
          <p className="mt-5 text-2xl font-bold">Revisit {next.label}</p>
          <p className="mt-1 text-muted-foreground">{next.due} {next.due === 1 ? "card is" : "cards are"} ready for another look.</p>
          <Button asChild size="lg" className="mt-5 rounded-xl">
            {next.scope === "source"
              ? <Link to="/review" search={{ source: next.id }}>Review {next.due} {next.due === 1 ? "card" : "cards"} <ArrowRight className="ml-1 h-4 w-4" /></Link>
              : <Link to="/review" search={next.scope === "tag" ? { tag: next.id } : { category: next.id }}>Review {next.due} {next.due === 1 ? "card" : "cards"} <ArrowRight className="ml-1 h-4 w-4" /></Link>}
          </Button>
          <p className="mt-auto border-t pt-4 text-xs text-muted-foreground">Suggested from cards currently due.</p>
        </>
      ) : next.kind === "review-all" ? (
        <>
          <p className="mt-5 text-2xl font-bold">Clear your review queue</p>
          <p className="mt-1 text-muted-foreground">{next.due} cards are ready for another look.</p>
          <Button asChild size="lg" className="mt-5 rounded-xl"><Link to="/review">Start review <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>
        </>
      ) : (
        <>
          <p className="mt-5 text-2xl font-bold">You're all caught up</p>
          <p className="mt-1 text-muted-foreground">Nothing is due right now. Add something new or explore how your topics connect.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild className="rounded-xl"><Link to="/library">Open Library</Link></Button>
            <Button asChild variant="outline" className="rounded-xl"><Link to="/map">Learning Map</Link></Button>
          </div>
        </>
      )}
    </Card>
  );
}

function RetentionPanel({ initial }: { initial: number }) {
  const [retention, setRetention] = useState(initial);
  const save = async (v: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ target_retention: v }).eq("user_id", user.id);
    if (error) toast.error(error.message);
    else toast.success(`Target retention set to ${Math.round(v * 100)}%`);
  };
  return (
    <Card className="rounded-2xl p-5">
      <h2 className="font-semibold">Scheduling target: {Math.round(retention * 100)}%</h2>
      <p className="mt-1 text-sm text-muted-foreground">Higher brings cards back more often so you forget less. 90% is a good balance.</p>
      <Slider aria-label="Target retention" className="mt-4 max-w-md" min={80} max={95} step={1}
        value={[Math.round(retention * 100)]} onValueChange={([v]) => setRetention(v / 100)} onValueCommit={([v]) => save(v / 100)} />
    </Card>
  );
}

