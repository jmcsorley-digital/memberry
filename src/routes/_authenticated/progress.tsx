import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/progress")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Progress — Memberry" },
      { name: "description", content: "Your review activity, retention rate and upcoming workload." },
    ],
  }),
  component: Progress,
});

type Rev = { reviewed_at: string; result: string; card_id: string };
type CardInfo = {
  id: string;
  due_at: string | null;
  next_review_date: string;
  stability: number | null;
  interval: number;
  source: string | null;
  title: string | null;
};

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

function Progress() {
  const [reviews, setReviews] = useState<Rev[]>([]);
  const [cards, setCards] = useState<CardInfo[]>([]);
  const [tagsBySource, setTagsBySource] = useState<Map<string, string[]>>(new Map());
  const [retention, setRetention] = useState(0.9);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const since = new Date();
      since.setDate(since.getDate() - 365);
      const [r, c, vt, p] = await Promise.all([
        supabase.from("reviews").select("reviewed_at, result, card_id").gte("reviewed_at", since.toISOString()).limit(10000),
        supabase
          .from("cards")
          .select("id, due_at, next_review_date, stability, interval, questions(video_id, videos(title))"),
        supabase.from("video_tags").select("video_id, tags(label)"),
        supabase.from("profiles").select("target_retention").maybeSingle(),
      ]);
      setReviews((r.data ?? []) as Rev[]);
      setCards(
        (c.data ?? []).map((x: any) => ({
          id: x.id,
          due_at: x.due_at,
          next_review_date: x.next_review_date,
          stability: x.stability,
          interval: x.interval,
          source: x.questions?.video_id ?? null,
          title: x.questions?.videos?.title ?? null,
        })),
      );
      const m = new Map<string, string[]>();
      for (const row of (vt.data ?? []) as any[]) {
        const l = row.tags?.label;
        if (!l) continue;
        m.set(row.video_id, [...(m.get(row.video_id) ?? []), l]);
      }
      setTagsBySource(m);
      if (p.data?.target_retention) setRetention(Number(p.data.target_retention));
      setLoading(false);
    })();
  }, []);

  const heat = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reviews) {
      const k = r.reviewed_at.slice(0, 10);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const days: { key: string; n: number }[] = [];
    const start = new Date();
    start.setDate(start.getDate() - 364 - start.getDay());
    for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1)) {
      const k = dayKey(d);
      days.push({ key: k, n: counts.get(k) ?? 0 });
    }
    return days;
  }, [reviews]);

  const stats = useMemo(() => {
    const cutoff = Date.now() - 30 * 86400000;
    const recent = reviews.filter((r) => new Date(r.reviewed_at).getTime() >= cutoff);
    const ok = recent.filter((r) => r.result === "got_it").length;
    return { recent: recent.length, rate: recent.length ? Math.round((ok / recent.length) * 100) : null };
  }, [reviews]);

  const forecast = useMemo(() => {
    const today = new Date();
    const out: { key: string; n: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      out.push({ key: dayKey(d), n: 0 });
    }
    for (const c of cards) {
      const k = (c.due_at ?? c.next_review_date).slice(0, 10);
      const idx = k <= out[0].key ? 0 : out.findIndex((o) => o.key === k);
      if (idx >= 0) out[idx].n += 1;
    }
    return out;
  }, [cards]);

  // A card counts as "mastered" once it would survive ~3 weeks without review.
  const mastery = useMemo(() => {
    const bySource = new Map<string, { title: string; total: number; strong: number }>();
    const byTag = new Map<string, { total: number; strong: number }>();
    for (const c of cards) {
      if (!c.source) continue;
      const strong = (c.stability ?? c.interval) >= 21 ? 1 : 0;
      const s = bySource.get(c.source) ?? { title: c.title ?? "Untitled", total: 0, strong: 0 };
      s.total++; s.strong += strong;
      bySource.set(c.source, s);
      for (const t of tagsBySource.get(c.source) ?? []) {
        const e = byTag.get(t) ?? { total: 0, strong: 0 };
        e.total++; e.strong += strong;
        byTag.set(t, e);
      }
    }
    const pct = (x: { total: number; strong: number }) => Math.round((x.strong / x.total) * 100);
    return {
      sources: [...bySource.values()].sort((a, b) => b.total - a.total).slice(0, 10).map((s) => ({ label: s.title, pct: pct(s), total: s.total })),
      tags: [...byTag.entries()].sort((a, b) => b[1].total - a[1].total).map(([label, v]) => ({ label, pct: pct(v), total: v.total })),
    };
  }, [cards, tagsBySource]);

  const saveRetention = async (v: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ target_retention: v }).eq("user_id", user.id);
    if (error) toast.error(error.message);
    else toast.success(`Target retention set to ${Math.round(v * 100)}%`);
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const maxF = Math.max(1, ...forecast.map((f) => f.n));
  const level = (n: number) => (n === 0 ? "bg-muted" : n < 3 ? "bg-primary/30" : n < 8 ? "bg-primary/60" : "bg-primary");

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Retention (last 30 days)</p>
          <p className="mt-1 text-3xl font-semibold">{stats.rate === null ? "—" : `${stats.rate}%`}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Reviews (last 30 days)</p>
          <p className="mt-1 text-3xl font-semibold">{stats.recent}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Active cards</p>
          <p className="mt-1 text-3xl font-semibold">{cards.length}</p>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold">Activity — last 12 months</h2>
        <div className="overflow-x-auto">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
            {heat.map((d) => (
              <div key={d.key} title={`${d.key}: ${d.n} reviews`} className={`h-3 w-3 rounded-sm ${level(d.n)}`} />
            ))}
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold">Cards due — next 30 days</h2>
        <div className="flex h-32 items-end gap-1">
          {forecast.map((f, i) => (
            <div key={f.key} className="flex flex-1 flex-col items-center gap-1" title={`${f.key}: ${f.n} due`}>
              <div className="w-full rounded-t bg-primary/70" style={{ height: `${(f.n / maxF) * 100}%` }} />
              {i % 5 === 0 && <span className="text-[10px] text-muted-foreground">{f.key.slice(5)}</span>}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {([["Mastery by tag", mastery.tags], ["Mastery by source", mastery.sources]] as const).map(([title, rows]) => (
          <Card key={title} className="p-4">
            <h2 className="mb-3 text-sm font-semibold">{title}</h2>
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing yet — review some cards first.</p>
            ) : (
              <div className="space-y-2">
                {rows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs">
                      <span className="truncate">{r.label}</span>
                      <span className="text-muted-foreground">{r.pct}% · {r.total} cards</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded bg-muted">
                      <div className="h-full rounded bg-primary" style={{ width: `${r.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <h2 className="text-sm font-semibold">Target retention: {Math.round(retention * 100)}%</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Higher means cards come back more often so you forget less. 90% is a good balance.
        </p>
        <Slider
          className="mt-4 max-w-md"
          min={80}
          max={95}
          step={1}
          value={[Math.round(retention * 100)]}
          onValueChange={([v]) => setRetention(v / 100)}
          onValueCommit={([v]) => saveRetention(v / 100)}
        />
      </Card>
    </div>
  );
}
