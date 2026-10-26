import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getLearningMap,
  rebuildLearningMap,
  type LearningMapPayload,
  type LearningMapSkill,
} from "@/lib/learning-map.functions";
import { LearningMapCanvas, STATUS_LABEL } from "@/components/learning-map-canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  Check,
  Flame,
  Layers,
  List,
  Loader2,
  Map as MapIcon,
  RefreshCw,
  Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/map")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Learning Map — Memberry" },
      {
        name: "description",
        content:
          "See the topics and skills your YouTube viewing has built, what you've mastered, and what to study next.",
      },
      { property: "og:title", content: "Learning Map — Memberry" },
      {
        property: "og:description",
        content: "A personalized map of everything you're learning on YouTube.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LearningMapPage,
});

const FILTERS = [
  { key: "all", label: "All" },
  { key: "mastered", label: "Mastered" },
  { key: "progress", label: "In progress" },
  { key: "review", label: "Needs review" },
  { key: "recommended", label: "Recommended" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function LearningMapPage() {
  const load = useServerFn(getLearningMap);
  const rebuild = useServerFn(rebuildLearningMap);

  const [data, setData] = useState<LearningMapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [building, setBuilding] = useState(false);
  const [view, setView] = useState<"map" | "list">("map");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [domainId, setDomainId] = useState<string | null>(null);
  const [skillId, setSkillId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const payload = await load({ data: undefined });
      setData(payload);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't load your map");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onRebuild = async () => {
    setBuilding(true);
    try {
      const res = await rebuild({ data: undefined });
      toast.success(`Map updated · ${res.domains} areas, ${res.skills} skills`);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't rebuild the map");
    } finally {
      setBuilding(false);
    }
  };

  const matches = useCallback(
    (s: LearningMapSkill) => filter === "all" || s.status === filter,
    [filter],
  );

  const domains = data?.domains ?? [];
  const activeDomain = domains.find((d) => d.id === domainId) ?? null;
  const selectedSkill = useMemo(
    () => domains.flatMap((d) => d.skills).find((s) => s.id === skillId) ?? null,
    [domains, skillId],
  );
  const overall = domains.length
    ? Math.round(domains.reduce((a, d) => a + d.progress, 0) / domains.length)
    : 0;

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building your view…
      </div>
    );
  }

  if (!data || domains.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl p-10 text-center">
        <MapIcon className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="mt-4 text-lg font-semibold">Your learning map grows as you watch</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Add a few videos and take their quizzes. We'll group what you're learning into subject
          areas and skills, then show you what to study next.
        </p>
        <div className="mt-6 grid grid-cols-3 gap-3 text-xs text-muted-foreground">
          <div className="rounded-lg border p-3">
            <p className="text-2xl font-semibold text-foreground">1</p>
            video · a first skill appears
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-2xl font-semibold text-foreground">3</p>
            videos · branches form
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-2xl font-semibold text-foreground">8</p>
            videos · a full curriculum
          </div>
        </div>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={onRebuild} disabled={building} className="gap-2">
            {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Build my map
          </Button>
          <Link to="/library">
            <Button variant="outline">Open library</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const stats = data.stats;
  const rec = data.recommendations;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border p-0.5">
          <Button
            variant={view === "map" ? "secondary" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("map")}
          >
            <MapIcon className="h-4 w-4" /> Map
          </Button>
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => setView("list")}
          >
            <List className="h-4 w-4" /> List
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                filter === f.key
                  ? "bg-secondary font-medium text-secondary-foreground"
                  : "text-muted-foreground hover:bg-accent",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="ml-auto gap-1.5"
          onClick={onRebuild}
          disabled={building}
        >
          {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh map
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="overflow-hidden p-3">
            <div className="mb-2 flex items-center gap-1.5 px-1 text-sm text-muted-foreground">
              <button type="button" className="hover:text-foreground" onClick={() => { setDomainId(null); setSkillId(null); }}>
                You
              </button>
              {activeDomain && (
                <>
                  <span>›</span>
                  <span className="font-medium text-foreground">{activeDomain.label}</span>
                </>
              )}
            </div>
            {view === "map" ? (
              <LearningMapCanvas
                domains={domains}
                profileLabel="Your learning"
                overallProgress={overall}
                selectedDomainId={domainId}
                selectedSkillId={skillId}
                matches={matches}
                onSelectDomain={setDomainId}
                onSelectSkill={setSkillId}
              />
            ) : (
              <div className="space-y-3 p-1">
                {domains.map((d) => (
                  <div key={d.id} className="rounded-lg border">
                    <div
                      className="flex items-center gap-3 rounded-t-lg px-3 py-2"
                      style={{ backgroundColor: `var(--map-${d.color_key}-soft)` }}
                    >
                      <Layers className="h-4 w-4" />
                      <p className="font-medium">{d.label}</p>
                      <span className="ml-auto text-xs text-muted-foreground">{d.progress}%</span>
                    </div>
                    <ul className="divide-y">
                      {d.skills.filter(matches).map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => setSkillId(s.id === skillId ? null : s.id)}
                            className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent"
                          >
                            <span className="flex-1 truncate">{s.label}</span>
                            <Badge variant="secondary" className="text-[10px]">
                              {STATUS_LABEL[s.status]}
                            </Badge>
                            <span className="w-10 text-right text-xs text-muted-foreground">
                              {s.progress}%
                            </span>
                          </button>
                        </li>
                      ))}
                      {d.skills.filter(matches).length === 0 && (
                        <li className="px-3 py-2 text-xs text-muted-foreground">
                          Nothing matches this filter here.
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Overall progress</p>
            <p className="mt-1 text-3xl font-semibold">{overall}%</p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${overall}%` }} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Skills mastered</dt>
                <dd className="font-medium">{stats.mastered_skills} / {stats.skills}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Quiz answers</dt>
                <dd className="font-medium">{stats.reviews}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Sources</dt>
                <dd className="font-medium">{stats.videos}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Flame className="h-3 w-3" /> Streak
                </dt>
                <dd className="font-medium">{stats.streak} day{stats.streak === 1 ? "" : "s"}</dd>
              </div>
            </dl>
            {stats.strongest && (
              <p className="mt-3 text-xs text-muted-foreground">
                Strongest area: <span className="font-medium text-foreground">{stats.strongest}</span>
              </p>
            )}
          </Card>

          {selectedSkill ? (
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Skill</p>
                  <h3 className="mt-0.5 font-semibold">{selectedSkill.label}</h3>
                </div>
                <Badge variant="secondary">{STATUS_LABEL[selectedSkill.status]}</Badge>
              </div>
              {selectedSkill.summary && (
                <p className="mt-2 text-sm text-muted-foreground">{selectedSkill.summary}</p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                {selectedSkill.mastered_count} of {selectedSkill.question_count} questions mastered
                {selectedSkill.due_count > 0 ? ` · ${selectedSkill.due_count} due` : ""}
              </p>
              <div className="mt-3 space-y-1">
                {selectedSkill.videos.map((v) => (
                  <Link
                    key={v.id}
                    to="/videos/$id"
                    params={{ id: v.id }}
                    className="block truncate text-sm text-primary hover:underline"
                  >
                    {v.title ?? "Untitled"}
                  </Link>
                ))}
              </div>
              {selectedSkill.due_count > 0 && (
                <Link to="/review" className="mt-3 block">
                  <Button size="sm" className="w-full gap-1.5">
                    Review these cards <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              )}
            </Card>
          ) : (
            <Card className="p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Recommended next</p>
              <div className="mt-3 space-y-2">
                {rec.study && (
                  <div className="rounded-lg border p-3">
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      <Sparkles className="h-3.5 w-3.5" /> Study {rec.study.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">in {rec.study.domain}</p>
                    {rec.study.video_id && (
                      <Link
                        to="/videos/$id"
                        params={{ id: rec.study.video_id }}
                        className="mt-1 inline-block text-xs text-primary hover:underline"
                      >
                        Open the source video
                      </Link>
                    )}
                  </div>
                )}
                {rec.review && (
                  <div className="rounded-lg border p-3">
                    <p className="text-sm font-medium">Review {rec.review.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {rec.review.due} card{rec.review.due === 1 ? "" : "s"} due in {rec.review.domain}
                    </p>
                    <Link to="/review" className="mt-1 inline-block text-xs text-primary hover:underline">
                      Start review
                    </Link>
                  </div>
                )}
                {rec.explore && (
                  <div className="rounded-lg border p-3">
                    <p className="text-sm font-medium">Go deeper on {rec.explore}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Your thinnest branch — add a video here to grow it.
                    </p>
                  </div>
                )}
                {!rec.study && !rec.review && !rec.explore && (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Check className="h-4 w-4" /> You're all caught up.
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}