import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, Flame, List, Loader2, Map as MapIcon, RefreshCw, Sparkles, X } from "lucide-react";
import { getLearningMap, rebuildLearningMap, type LearningMapPayload } from "@/lib/learning-map.functions";
import { highlightTree, UNCATEGORIZED_ID, type MapFilter, type MapNode } from "@/lib/learning-map-tree";
import { LearningMapCanvas, STATUS_LABEL } from "@/components/learning-map-canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/map")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Learning Map — Memberry" },
      { name: "description", content: "See your categories, topics and concepts as a learning tree, with what to review next." },
      { property: "og:title", content: "Learning Map — Memberry" },
      { property: "og:description", content: "A left-to-right learning tree built from your Library." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LearningMapPage,
});

const FILTERS: { key: MapFilter; label: string; empty: string }[] = [
  { key: "all", label: "All", empty: "" },
  { key: "mastered", label: "Mastered", empty: "Nothing mastered yet. A topic is mastered once every card in it is scheduled 3+ weeks out." },
  { key: "progress", label: "In progress", empty: "Nothing in progress yet. Practice a quiz or review some cards to get started." },
  { key: "due", label: "Due for review", empty: "Nothing is due right now. You're all caught up." },
  { key: "recommended", label: "Not practiced yet", empty: "You've practiced something in every topic." },
];

function flatten(nodes: MapNode[]): MapNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)]);
}

function defaultExpanded(tree: MapNode[]): Set<string> {
  const s = new Set<string>();
  const concepts = tree.reduce((a, c) => a + c.children.reduce((b, t) => b + t.children.length, 0), 0);
  for (const c of tree) {
    s.add(c.id);
    if (concepts <= 12) for (const t of c.children) s.add(t.id);
  }
  return s;
}

function LearningMapPage() {
  const load = useServerFn(getLearningMap);
  const rebuild = useServerFn(rebuildLearningMap);
  const isMobile = useIsMobile();
  const [data, setData] = useState<LearningMapPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [building, setBuilding] = useState(false);
  const [view, setView] = useState<"map" | "list">("map");
  const [status, setStatus] = useState<MapFilter>("all");
  const [category, setCategory] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState<Set<string>>(new Set());
  const showMore = (id: string) => setShowAll((s) => new Set(s).add(id));

  const refresh = useCallback(async () => {
    try {
      const p = await load({ data: undefined });
      setData(p);
      setError(null);
      setExpanded((e) => (e.size ? e : defaultExpanded(p.tree)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your map");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => { void refresh(); }, [refresh]);

  const onRebuild = async () => {
    setBuilding(true);
    try {
      const r = await rebuild({ data: {} });
      toast.success(`Concepts refreshed · ${r.concepts} found across ${r.categories} categories`);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't refresh the map");
    } finally {
      setBuilding(false);
    }
  };

  const tree = data?.tree ?? [];
  const present = useMemo(() => new Set(tree.map((n) => n.category)), [tree]);
  const roots = useMemo(
    () => (category === "all" ? tree : tree.filter((n) => n.category === category)),
    [tree, category],
  );
  // Status filters fade non-matching items instead of hiding them, so the map keeps its shape.
  const highlight = useMemo(() => (status === "all" ? null : highlightTree(roots, status)), [roots, status]);
  const dimmed = useMemo(() => {
    if (!highlight) return undefined;
    return new Set(flatten(roots).map((n) => n.id).filter((id) => !highlight.matches.has(id)));
  }, [roots, highlight]);
  const pickStatus = (f: MapFilter) => {
    setStatus(f);
    if (f === "all") return;
    // Open the branches that lead to matches, including any tucked behind "Show more".
    const h = highlightTree(roots, f);
    setExpanded((e) => new Set([...e, ...h.openPath]));
    setShowAll((s) => new Set([...s, ...h.openPath]));
  };
  const emptyNote = highlight && highlight.matches.size === 0 ? FILTERS.find((f) => f.key === status)?.empty : null;
  const all = useMemo(() => flatten(tree), [tree]);
  const selected = all.find((n) => n.id === selectedId) ?? null;
  const toggle = (id: string) => setExpanded((e) => { const n = new Set(e); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  if (loading) {
    return <div className="flex h-64 items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading your map…</div>;
  }
  if (error) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <p className="font-medium">We couldn't load your Learning Map.</p>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <Button className="mt-4" onClick={() => { setLoading(true); void refresh(); }}>Try again</Button>
      </Card>
    );
  }
  if (!data || tree.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl p-10 text-center">
        <MapIcon className="mx-auto h-10 w-10 text-muted-foreground" />
        <h2 className="mt-4 text-lg font-semibold">Your learning map grows as you add content</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Add a source and Memberry sorts it into a category and topics. They'll show up here as a learning tree.</p>
      </Card>
    );
  }

  const { stats, recommendations: rec } = data;
  const detail = selected && <NodeDetails node={selected} onClose={() => setSelectedId(null)} />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold">Learning Map</h1>
          <p className="text-sm text-muted-foreground">Categories, topics and concepts from your Library, left to right.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full border bg-card px-3 py-1.5">{stats.sources} sources</span>
          <span className="rounded-full border bg-card px-3 py-1.5">{stats.topics} topics · {stats.concepts} concepts</span>
          <Button variant="outline" size="sm" onClick={() => void onRebuild()} disabled={building}>
            {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Refresh concepts
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-52" aria-label="Category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {tree.filter((n) => n.category !== UNCATEGORIZED_ID).map((n) => <SelectItem key={n.category} value={n.category}>{n.label}</SelectItem>)}
            {present.has(UNCATEGORIZED_ID) && <SelectItem value={UNCATEGORIZED_ID}>Uncategorized</SelectItem>}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Status">
          {FILTERS.map((f) => (
            <Button key={f.key} size="sm" className="rounded-full" variant={status === f.key ? "default" : "ghost"} aria-pressed={status === f.key} onClick={() => pickStatus(f.key)}>{f.label}</Button>
          ))}
        </div>
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant={view === "map" ? "secondary" : "ghost"} aria-pressed={view === "map"} onClick={() => setView("map")}><MapIcon className="h-4 w-4" />Map</Button>
          <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} aria-pressed={view === "list"} onClick={() => setView("list")}><List className="h-4 w-4" />List</Button>
        </div>
      </div>

      {stats.concepts === 0 && (
        <p className="text-sm text-muted-foreground">No concepts yet. Use "Refresh concepts" to find specific ideas within your topics.</p>
      )}

      {emptyNote && (
        <p role="status" className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">{emptyNote}</p>
      )}

      {view === "map" ? (
        <LearningMapCanvas roots={roots} expanded={expanded} onToggle={toggle} showAll={showAll} onShowMore={showMore}
          selectedId={selectedId} onSelect={setSelectedId} fitKey={category} dimmed={dimmed} />
      ) : (
        <Card className="p-4"><TreeList nodes={roots} expanded={expanded} onToggle={toggle} selectedId={selectedId} onSelect={setSelectedId} dimmed={dimmed} /></Card>
      )}

      {selected && !isMobile && <Card className="p-4">{detail}</Card>}

      <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
        <span className="text-muted-foreground">Strongest area: <span className="font-medium text-foreground">{stats.strongest ?? "Not practiced yet"}</span></span>
        <span className="inline-flex items-center gap-1 text-muted-foreground"><Flame className="h-4 w-4 text-streak" />{stats.streak}-day streak</span>
        <span className="flex-1" />
        {rec.review && (
          <Button asChild size="sm"><Link to="/review" search={{ tag: rec.review.tagId }}>Review {rec.review.label} · {rec.review.due} due<ArrowRight className="h-4 w-4" /></Link></Button>
        )}
        {rec.practice && (
          <Button asChild size="sm" variant="secondary"><Link to="/videos/$id" params={{ id: rec.practice.videoId }} search={{ tab: "quiz" }}>Start practicing {rec.practice.label}<ArrowRight className="h-4 w-4" /></Link></Button>
        )}
        {stats.uncategorized > 0 && (
          <Button asChild size="sm" variant="outline"><Link to="/library" search={{ category: "none" }}><Sparkles className="h-4 w-4" />Organize {stats.uncategorized} uncategorized</Link></Button>
        )}
      </div>

      {isMobile && (
        <Sheet open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
          <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto">
            <SheetHeader><SheetTitle>{selected?.label}</SheetTitle></SheetHeader>
            {detail}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold">{value}</p>
    </Card>
  );
}

function statusText(n: MapNode): string {
  const p = n.progress;
  const base = p.status === "progress" && p.percent !== null ? `${p.percent}% mastered` : STATUS_LABEL[p.status];
  return p.due > 0 ? `${base} · ${p.due} due` : base;
}

function TreeList({ nodes, expanded, onToggle, selectedId, onSelect, dimmed, depth = 0 }: { nodes: MapNode[]; expanded: Set<string>; onToggle: (id: string) => void; selectedId: string | null; onSelect: (id: string) => void; dimmed?: Set<string>; depth?: number }) {
  return (
    <ul role={depth === 0 ? "tree" : "group"} className="space-y-1">
      {nodes.map((n) => {
        const open = expanded.has(n.id);
        return (
          <li key={n.id} role="treeitem" aria-expanded={n.children.length ? open : undefined} aria-selected={n.id === selectedId}>
            <div className={cn("flex items-center gap-2 transition-opacity", dimmed?.has(n.id) && "opacity-40")} style={{ paddingLeft: depth * 20 }}>
              {n.children.length > 0 ? (
                <button type="button" className="w-5 text-muted-foreground" aria-label={`${open ? "Collapse" : "Expand"} ${n.label}`} onClick={() => onToggle(n.id)}>{open ? "▾" : "▸"}</button>
              ) : <span className="w-5" />}
              <button type="button" onClick={() => onSelect(n.id)} className={cn("flex-1 rounded-md px-2 py-1 text-left text-sm hover:bg-muted", n.id === selectedId && "bg-primary/10 font-medium", n.level === "category" && "font-semibold")}>
                {n.label}
              </button>
              <span className="text-xs text-muted-foreground">{n.sources.length} {n.sources.length === 1 ? "source" : "sources"} · {statusText(n)}</span>
            </div>
            {open && n.children.length > 0 && <TreeList nodes={n.children} expanded={expanded} onToggle={onToggle} selectedId={selectedId} onSelect={onSelect} dimmed={dimmed} depth={depth + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

function NodeDetails({ node, onClose }: { node: MapNode; onClose: () => void }) {
  const p = node.progress;
  const levelName = node.level === "category" ? "Category" : node.level === "topic" ? "Topic" : "Concept";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-start">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Badge variant="secondary">{levelName}</Badge>
            <h2 className="mt-1 text-lg font-semibold">{node.label}</h2>
            {node.level !== "category" && <p className="text-xs text-muted-foreground">{node.category === UNCATEGORIZED_ID ? "Uncategorized" : node.category}</p>}
          </div>
          <Button size="icon" variant="ghost" aria-label="Close details" onClick={onClose} className="hidden lg:hidden"><X className="h-4 w-4" /></Button>
        </div>
        {node.summary && <p className="text-sm">{node.summary}</p>}
        <div className="rounded-lg bg-muted/50 p-3 text-sm">
          <p className="font-medium">{p.percent === null ? STATUS_LABEL[p.status] : `${p.percent}% mastered`}</p>
          <p className="text-xs text-muted-foreground">{node.sources.length} {node.sources.length === 1 ? "source" : "sources"} · {p.items} study items · {p.started} practiced · {p.due} due now</p>
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Study packs</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {node.sources.slice(0, 12).map((s) => (
            <li key={s.id}>
              <Link to="/videos/$id" params={{ id: s.id }} className="block rounded-md px-2 py-1 text-sm hover:bg-muted">
                <span className="line-clamp-1">{s.title ?? "Untitled source"}</span>
                {s.channel && <span className="block text-xs text-muted-foreground">{s.channel}</span>}
              </Link>
            </li>
          ))}
          {node.sources.length > 12 && <li className="px-2 text-xs text-muted-foreground">+{node.sources.length - 12} more</li>}
        </ul>
      </div>
      <div className="flex flex-col gap-2 lg:w-48">
        {node.sources.length === 1 && (
          <Button asChild size="sm" variant="outline"><Link to="/videos/$id" params={{ id: node.sources[0].id }}>Open study pack</Link></Button>
        )}
        {p.due > 0 && node.tagId && (
          <Button asChild size="sm"><Link to="/review" search={{ tag: node.tagId }}>Review this topic<ArrowRight className="h-4 w-4" /></Link></Button>
        )}
        {p.due > 0 && !node.tagId && (
          <Button asChild size="sm"><Link to="/review">Review due cards</Link></Button>
        )}
        {node.category === UNCATEGORIZED_ID && (
          <Button asChild size="sm" variant="outline"><Link to="/library" search={{ category: "none" }}><Sparkles className="h-4 w-4" />Organize these sources</Link></Button>
        )}
        <Button size="sm" variant="ghost" onClick={onClose}><X className="h-4 w-4" />Close</Button>
      </div>
    </div>
  );
}
