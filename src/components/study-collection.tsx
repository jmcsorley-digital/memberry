import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArrowRight, ArrowUpDown, LayoutGrid, List, MoreVertical, Search } from "lucide-react";
import { FilterMenu } from "@/components/library/filter-menu";
import { categoryCounts, filterAndSort, parseView, topicCounts, type CollectionQuery, type CollectionSort, type CollectionView, type Sortable } from "@/lib/study-collection";
import { cn } from "@/lib/utils";

export type CollectionSource = { id: string; title: string; category: string | null; topics: string[]; createdAt: string };

/** Loads category + topic labels for the given source ids (read-only, same taxonomy as the Library). */
export async function loadSourceMeta(ids: string[]): Promise<Map<string, CollectionSource>> {
  const out = new Map<string, CollectionSource>();
  if (ids.length === 0) return out;
  const [{ data, error }, { data: links }, { data: tags }] = await Promise.all([
    supabase.from("videos").select("id, title, category, created_at").in("id", ids),
    supabase.from("video_tags").select("video_id, tag_id").in("video_id", ids),
    supabase.from("tags").select("id, label"),
  ]);
  if (error) throw error;
  const tagName = new Map((tags ?? []).map((t) => [t.id, t.label]));
  const topics = new Map<string, string[]>();
  for (const l of links ?? []) {
    const n = tagName.get(l.tag_id);
    if (n) topics.set(l.video_id, [...(topics.get(l.video_id) ?? []), n]);
  }
  for (const v of data ?? []) {
    out.set(v.id, { id: v.id, title: v.title ?? "Untitled source", category: v.category ?? null, topics: topics.get(v.id) ?? [], createdAt: v.created_at });
  }
  return out;
}

/** Cached list loader for collection pages; key lives under ["collection", name]. */
export function useAsyncLoad<T>(name: string, fn: () => Promise<T>, initial: T) {
  const q = useQuery({ queryKey: ["collection", name], queryFn: fn });
  return {
    data: q.data ?? initial,
    loading: q.isPending,
    error: q.isError && !q.data ? "Couldn't load this list. Please try again." : null,
    retry: () => { void q.refetch(); },
  };
}

/** Filters, sort and view state; view persists per page, others survive view changes. */
export function useCollectionState<T extends Sortable>(items: T[], opts: { storageKey: string; q?: string; defaultSort?: CollectionSort }) {
  const [view, setViewState] = useState<CollectionView>("grid");
  useEffect(() => { setViewState(parseView(localStorage.getItem(opts.storageKey))); }, [opts.storageKey]);
  const setView = (v: CollectionView) => { setViewState(v); try { localStorage.setItem(opts.storageKey, v); } catch { /* ignore */ } };
  const [localQ, setLocalQ] = useState(opts.q ?? "");
  useEffect(() => { setLocalQ(opts.q ?? ""); }, [opts.q]);
  const [categories, setCategories] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [sort, setSort] = useState<CollectionSort>(opts.defaultSort ?? "added");
  const query: CollectionQuery = { q: localQ, categories, topics, sort };
  const filtered = useMemo(() => filterAndSort(items, query), [items, localQ, categories, topics, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasFilter = !!localQ.trim() || categories.length > 0 || topics.length > 0;
  const clear = () => { setLocalQ(""); setCategories([]); setTopics([]); };
  return { view, setView, q: localQ, setQ: setLocalQ, categories, setCategories, topics, setTopics, sort, setSort, filtered, hasFilter, clear };
}

type State = ReturnType<typeof useCollectionState>;

export function CollectionControls({ items, state, sortOptions, noun }: {
  items: Sortable[]; state: State; sortOptions: { value: CollectionSort; label: string }[]; noun: string;
}) {
  const cats = useMemo(() => categoryCounts(items), [items]);
  const tops = useMemo(() => topicCounts(items), [items]);
  return (
    <div className="space-y-3">
      {/* The top bar search drives this on larger screens; phones get a compact field. */}
      <div className="relative md:hidden">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={state.q} onChange={(e) => state.setQ(e.target.value)} placeholder={`Search ${noun}…`} aria-label={`Search ${noun}`} className="h-10 rounded-xl bg-card pl-9" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {cats.length > 0 && <FilterMenu label="Category" plural="categories" options={cats} selected={state.categories} onChange={state.setCategories} />}
        {tops.length > 0 && <FilterMenu label="Topic" plural="topics" options={tops} selected={state.topics} onChange={state.setTopics} searchable />}
        {state.hasFilter && <Button variant="link" size="sm" onClick={state.clear}>Clear filters</Button>}
        <div className="ml-auto flex items-center gap-2">
          <Select value={state.sort} onValueChange={(v) => state.setSort(v as CollectionSort)}>
            <SelectTrigger className="h-9 w-auto gap-2 rounded-full bg-card" aria-label="Sort by"><ArrowUpDown className="h-4 w-4 opacity-70" /><SelectValue /></SelectTrigger>
            <SelectContent>{sortOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
          <ToggleGroup type="single" value={state.view} onValueChange={(v) => v && state.setView(v as CollectionView)} variant="outline" size="sm" aria-label="Layout">
            <ToggleGroupItem value="grid" aria-label="Grid view" className="gap-1.5 px-3 data-[state=on]:bg-secondary data-[state=on]:text-primary"><LayoutGrid className="h-4 w-4" /><span className="hidden sm:inline">Grid</span></ToggleGroupItem>
            <ToggleGroupItem value="list" aria-label="List view" className="gap-1.5 px-3 data-[state=on]:bg-secondary data-[state=on]:text-primary"><List className="h-4 w-4" /><span className="hidden sm:inline">List</span></ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
    </div>
  );
}

export function CollectionPage({ title, subtitle, countLine, reviewLink, resume, controls, sectionTitle, loading, error, onRetry, empty, noResults, footer, children }: {
  title: string; subtitle: string; countLine?: string; reviewLink?: ReactNode; resume?: ReactNode; controls?: ReactNode; sectionTitle: string;
  loading: boolean; error: string | null; onRetry: () => void; empty: ReactNode | null; noResults: ReactNode | null; footer?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-20">
      <header className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="mt-1 text-base text-muted-foreground sm:text-lg">{subtitle}</p>
          {countLine && !loading && !error && <p className="mt-2 text-sm text-muted-foreground">{countLine}</p>}
        </div>
        {reviewLink && <div className="text-sm text-muted-foreground sm:pt-3">{reviewLink}</div>}
      </header>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}
        </div>
      ) : error ? (
        <Card className="p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>
        </Card>
      ) : empty ? empty : (
        <>
          {resume}
          {controls}
          <section className="space-y-4" aria-label={sectionTitle}>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">{sectionTitle}</h2>
            {noResults ?? children}
          </section>
          {footer}
        </>
      )}
    </div>
  );
}

export function ReviewLink({ children }: { children: ReactNode }) {
  return <Link to="/review" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">{children}<ArrowRight className="h-4 w-4" /></Link>;
}

export function ResumePanel({ icon, title, detail, progress, hint, action }: {
  icon: ReactNode; title: string; detail: string; progress?: number; hint?: string; action: ReactNode;
}) {
  return (
    <Card className="grid gap-4 rounded-2xl border-primary/15 bg-secondary/50 p-5 shadow-sm sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
      <div className="hidden h-14 w-14 place-items-center rounded-xl bg-card text-primary sm:grid">{icon}</div>
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Pick up where you left off</p>
        <p className="text-lg font-semibold leading-snug text-foreground">{title}</p>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>{detail}</span>
          {progress != null && (
            <span className="flex min-w-40 flex-1 items-center gap-2">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <span className="block h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </span>
              <span>{progress}%</span>
            </span>
          )}
        </div>
        {hint && <p className="truncate text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div>{action}</div>
    </Card>
  );
}

export function CategoryChip({ label, className }: { label: string | null; className?: string }) {
  if (!label) return null;
  return <span className={cn("inline-flex max-w-full items-center truncate rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-primary", className)}>{label}</span>;
}

/** One menu per card with only real actions. */
export function CardMenu({ label, sourceId, from, extra }: { label: string; sourceId: string | null; from: string; extra?: ReactNode }) {
  if (!sourceId && !extra) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`More actions for ${label}`}><MoreVertical className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {extra}
        {sourceId && (
          <DropdownMenuItem asChild>
            <Link to="/videos/$id" params={{ id: sourceId }} search={{ from }}>Open study pack</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NoResults({ noun, onClear }: { noun: string; onClear: () => void }) {
  return (
    <Card className="p-8 text-center">
      <p className="font-medium">No {noun} match your filters.</p>
      <Button variant="link" onClick={onClear}>Clear filters</Button>
    </Card>
  );
}

export function EmptyCollection({ title, body }: { title: string; body: string }) {
  return (
    <Card className="p-8 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button asChild><Link to="/dashboard">Add material</Link></Button>
        <Button asChild variant="outline"><Link to="/library">Open Library</Link></Button>
      </div>
    </Card>
  );
}
