import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { toast } from "sonner";
import { ArrowUpDown, BookOpen, Clock, FileText, LayoutGrid, List, MoreVertical, Sparkles, Tag } from "lucide-react";
import { sourceType, SOURCE_TYPE_LABEL } from "@/lib/text-source";
import { youtubeThumbnail } from "@/lib/sm2";
import { deleteVideo, prepareExistingVideo, generateQuestions, generateTags } from "@/lib/quiz.functions";
import { generateQuizFor } from "@/lib/generate-quiz";
import { FilterMenu, type FilterOption } from "@/components/library/filter-menu";
import { ManageTagsSheet } from "@/components/library/manage-tags-sheet";
import { filterSources, parseView, PAGE_SIZE, VIEW_STORAGE_KEY, type LibrarySort, type LibraryView } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

type Search = { q?: string; category?: string; tag?: string; format?: string; sort?: LibrarySort; page?: number };
const list = (s?: string) => (s ? s.split(",").filter(Boolean) : []);
const join = (a: string[]) => (a.length ? a.join(",") : undefined);

export const Route = createFileRoute("/_authenticated/library")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Library — Memberry" },
    { name: "description", content: "Browse your learning sources, filter by category and topic, and open your study packs in Memberry." },
    { property: "og:title", content: "Library — Memberry" },
    { property: "og:description", content: "Your saved sources and study topics, together in Memberry." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): Search => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    const sort = str(s.sort);
    const page = Number(s.page);
    return {
      q: str(s.q), category: str(s.category), tag: str(s.tag), format: str(s.format),
      sort: sort === "oldest" || sort === "title" ? sort : undefined,
      page: Number.isFinite(page) && page > 1 ? Math.floor(page) : undefined,
    };
  },
  component: Library,
});

type Row = {
  id: string; title: string | null; channel: string | null; video_id: string; created_at: string;
  question_count: number; category: string | null; classified_at: string | null; format: string;
};

async function loadSources(): Promise<Row[]> {
  const { data, error } = await supabase.from("videos")
    .select("id, title, channel, video_id, created_at, category, classified_at, questions(count)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id, title: r.title, channel: r.channel, video_id: r.video_id, created_at: r.created_at,
    question_count: Array.isArray(r.questions) ? Number(r.questions[0]?.count ?? 0) : 0,
    category: r.category ?? null, classified_at: r.classified_at ?? null, format: sourceType(r.video_id),
  }));
}

async function loadTaxonomy() {
  const [c, t, l] = await Promise.all([
    supabase.from("categories").select("id, label, sort_order").order("sort_order").order("label"),
    supabase.from("tags").select("id, label, category_id").order("label"),
    supabase.from("video_tags").select("tag_id, video_id"),
  ]);
  if (c.error) throw c.error;
  if (t.error) throw t.error;
  if (l.error) throw l.error;
  return { categories: c.data ?? [], tags: t.data ?? [], links: l.data ?? [] };
}

/** Video ids with at least one review item due now (real card data only). */
async function loadDue(): Promise<string[]> {
  const now = new Date().toISOString();
  const [q, f] = await Promise.all([
    supabase.from("cards").select("questions!inner(video_id)").lte("due_at", now),
    supabase.from("cards").select("flashcards!inner(flashcard_decks!inner(video_id))").lte("due_at", now),
  ]);
  const ids = new Set<string>();
  for (const r of (q.data ?? []) as any[]) if (r.questions?.video_id) ids.add(r.questions.video_id);
  for (const r of (f.data ?? []) as any[]) if (r.flashcards?.flashcard_decks?.video_id) ids.add(r.flashcards.flashcard_decks.video_id);
  return [...ids];
}

/** First lines of documents for text-only previews (no AI). */
async function loadExcerpts(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const { data } = await supabase.from("videos").select("id, summary, transcript").in("id", ids);
  const out: Record<string, string> = {};
  for (const r of data ?? []) {
    const raw = (r.transcript || r.summary || "").replace(/[#*_>`[\]]/g, "").replace(/\s+/g, " ").trim();
    if (raw) out[r.id] = raw.slice(0, 220);
  }
  return out;
}

const SORT_LABEL: Record<LibrarySort, string> = { recent: "Recently added", oldest: "Oldest added", title: "Title" };

function Library() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const sourcesQ = useQuery({ queryKey: ["library", "sources"], queryFn: loadSources });
  const taxQ = useQuery({ queryKey: ["library", "taxonomy"], queryFn: loadTaxonomy });
  const dueQ = useQuery({ queryKey: ["library", "due"], queryFn: loadDue });
  const sources = sourcesQ.data ?? [];
  const docIds = sources.filter((s) => s.format !== "video").map((s) => s.id);
  const excerptsQ = useQuery({ queryKey: ["library", "excerpts", docIds.join(",")], queryFn: () => loadExcerpts(docIds), enabled: docIds.length > 0 });
  const tax = taxQ.data ?? { categories: [], tags: [], links: [] };
  const due = useMemo(() => new Set(dueQ.data ?? []), [dueQ.data]);

  const [view, setView] = useState<LibraryView>("grid");
  useEffect(() => { setView(parseView(localStorage.getItem(VIEW_STORAGE_KEY))); }, []);
  const changeView = (v: LibraryView) => { setView(v); localStorage.setItem(VIEW_STORAGE_KEY, v); };
  const [manageOpen, setManageOpen] = useState(false);

  const cats = list(search.category);
  const tops = list(search.tag);
  const fmts = list(search.format);
  const sort = search.sort ?? "recent";
  const setFilter = (patch: Partial<Search>) => void navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }) });

  const tagLabel = useMemo(() => new Map(tax.tags.map((t) => [t.id, t.label])), [tax.tags]);
  const topicsByVideo = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const l of tax.links) { if (!m.has(l.video_id)) m.set(l.video_id, new Set()); m.get(l.video_id)!.add(l.tag_id); }
    return m;
  }, [tax.links]);

  const shown = useMemo(() => filterSources(sources, { q: search.q, categories: cats, topics: tops, formats: fmts, sort }, topicsByVideo),
    [sources, search.q, search.category, search.tag, search.format, sort, topicsByVideo]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(search.page ?? 1, pages);
  const visible = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Counts use the other active filters so numbers match what you'd get.
  const countBy = (exclude: "cat" | "topic" | "fmt") => filterSources(sources, {
    q: search.q, categories: exclude === "cat" ? [] : cats, topics: exclude === "topic" ? [] : tops, formats: exclude === "fmt" ? [] : fmts,
  }, topicsByVideo);
  const forCats = countBy("cat"), forTops = countBy("topic"), forFmts = countBy("fmt");
  const catOptions: FilterOption[] = [
    ...tax.categories.map((c) => ({ value: c.label, label: c.label, count: forCats.filter((s) => s.category === c.label).length }))
      .filter((o) => o.count > 0 || cats.includes(o.value)),
    { value: "none", label: "Uncategorized", count: forCats.filter((s) => !s.category).length },
  ].filter((o) => o.count > 0 || cats.includes(o.value));
  const topOptions: FilterOption[] = tax.tags.map((t) => ({ value: t.id, label: t.label, count: forTops.filter((s) => topicsByVideo.get(s.id)?.has(t.id)).length }))
    .filter((o) => o.count > 0 || tops.includes(o.value));
  const fmtOptions: FilterOption[] = (["video", "pdf", "markdown", "text"] as const)
    .map((f) => ({ value: f, label: SOURCE_TYPE_LABEL[f], count: forFmts.filter((s) => s.format === f).length }))
    .filter((o) => o.count > 0 || fmts.includes(o.value));
  const anyFilter = cats.length + tops.length + fmts.length > 0;

  const manageCats = tax.categories.map((c) => ({ id: c.id, label: c.label, count: sources.filter((s) => s.category === c.label).length }));
  const manageTops = tax.tags.map((t) => ({ id: t.id, label: t.label, category_id: t.category_id, count: tax.links.filter((l) => l.tag_id === t.id).length }));

  // Existing actions: delete, generate missing quiz, organize unclassified.
  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Row | null>(null);
  const [organizing, setOrganizing] = useState<{ done: number; total: number; failed: string[] } | null>(null);
  const [organizeResult, setOrganizeResult] = useState<string | null>(null);
  const unorganized = sources.filter((v) => !v.classified_at);

  const refresh = async () => {
    window.dispatchEvent(new Event("memberry:library-changed"));
    await qc.invalidateQueries({ queryKey: ["library"] });
  };
  const organizeExisting = async (ids?: string[]) => {
    const queue = ids ?? unorganized.map((v) => v.id);
    if (!queue.length) return;
    const failed: string[] = [];
    let uncertain = 0;
    setOrganizeResult(null);
    setOrganizing({ done: 0, total: queue.length, failed });
    for (let i = 0; i < queue.length; i += 3) {
      await Promise.all(queue.slice(i, i + 3).map(async (id) => {
        try { const r = await genT({ data: { video_id: id } }); if (r.uncertain) uncertain++; } catch { failed.push(id); }
        setOrganizing((o) => (o ? { ...o, done: o.done + 1 } : o));
      }));
    }
    await refresh();
    const ok = queue.length - failed.length - uncertain;
    setOrganizeResult(`Organized ${ok} of ${queue.length}.${uncertain ? ` ${uncertain} left uncategorized (not enough to go on).` : ""}${failed.length ? ` ${failed.length} couldn't be organized.` : ""}`);
    setOrganizing(failed.length ? { done: queue.length, total: queue.length, failed } : null);
  };
  const generateFor = async (id: string) => {
    setBusyId(id);
    try {
      await prep({ data: { video_id: id } });
      const count = await generateQuizFor(genQ, id);
      await genT({ data: { video_id: id } }).catch(() => {});
      toast.success(`Generated ${count} questions.`);
      await refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Generation failed"); } finally { setBusyId(null); }
  };
  const confirmDelete = async () => {
    const v = pendingDelete;
    setPendingDelete(null);
    if (!v) return;
    try { await removeVideo({ data: { video_id: v.id } }); toast.success("Source deleted"); await refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Delete failed"); }
  };

  const loading = sourcesQ.isPending || taxQ.isPending;
  const card = (v: Row) => ({
    v,
    topics: [...(topicsByVideo.get(v.id) ?? [])].map((id) => tagLabel.get(id)).filter(Boolean) as string[],
    due: due.has(v.id),
    excerpt: excerptsQ.data?.[v.id],
    busy: busyId === v.id,
    onGenerate: () => void generateFor(v.id),
    onDelete: () => setPendingDelete(v),
  });

  return (
    <div className="space-y-7 pb-20">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Your learning, all in one place.</h1>
          <p className="mt-1 text-muted-foreground">Find a source. Open your study pack. Keep making it stick.</p>
          {!loading && (
            <p className="mt-2 text-sm text-muted-foreground">
              {sources.length} source{sources.length === 1 ? "" : "s"} · {new Set(sources.map((s) => s.category).filter(Boolean)).size} categories · {tax.tags.length} topics
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unorganized.length > 0 && !organizing && (
            <Button variant="outline" size="sm" onClick={() => void organizeExisting()}><Sparkles className="h-4 w-4" />Organize existing ({unorganized.length})</Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setManageOpen(true)} disabled={taxQ.isPending}><Tag className="h-4 w-4" />Manage tags</Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <FilterMenu label="Category" plural="categories" options={catOptions} selected={cats} onChange={(n) => setFilter({ category: join(n) })} searchable />
        <FilterMenu label="Topic" plural="topics" options={topOptions} selected={tops} onChange={(n) => setFilter({ tag: join(n) })} searchable />
        <FilterMenu label="Format" plural="formats" options={fmtOptions} selected={fmts} onChange={(n) => setFilter({ format: join(n) })} />
        {anyFilter && <Button variant="link" size="sm" onClick={() => setFilter({ category: undefined, tag: undefined, format: undefined })}>Reset filters</Button>}
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 rounded-full bg-card" aria-label={`Sort: ${SORT_LABEL[sort]}`}><ArrowUpDown className="h-4 w-4" />{SORT_LABEL[sort]}</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup value={sort} onValueChange={(v) => setFilter({ sort: v === "recent" ? undefined : (v as LibrarySort) })}>
                {(Object.keys(SORT_LABEL) as LibrarySort[]).map((k) => <DropdownMenuRadioItem key={k} value={k}>{SORT_LABEL[k]}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <ToggleGroup type="single" value={view} onValueChange={(v) => v && changeView(v as LibraryView)} variant="outline" size="sm" aria-label="Layout">
            <ToggleGroupItem value="grid" aria-label="Grid view" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"><LayoutGrid className="h-4 w-4" /></ToggleGroupItem>
            <ToggleGroupItem value="list" aria-label="List view" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"><List className="h-4 w-4" /></ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {(organizing || organizeResult) && (
        <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-3 rounded-md bg-secondary/60 px-3 py-2 text-sm">
          {organizing && organizing.done < organizing.total && <span>Organizing {organizing.done} of {organizing.total}…</span>}
          {organizeResult && <span>{organizeResult}</span>}
          {organizing && organizing.done >= organizing.total && organizing.failed.length > 0 && <Button size="sm" variant="outline" onClick={() => void organizeExisting(organizing.failed)}>Retry failed</Button>}
          {organizeResult && <Button size="sm" variant="ghost" onClick={() => { setOrganizeResult(null); setOrganizing(null); }}>Dismiss</Button>}
        </div>
      )}

      {!loading && (search.q || anyFilter) && sources.length > 0 && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {shown.length} result{shown.length === 1 ? "" : "s"}{search.q ? ` for "${search.q}"` : ""}
          {search.q && <> · <Link to="/library" search={(prev) => ({ ...prev, q: undefined, page: undefined })} className="text-primary hover:underline">Clear search</Link></>}
        </p>
      )}

      {sourcesQ.isError ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Couldn't load your Library. <Button variant="link" onClick={() => void sourcesQ.refetch()}>Try again</Button></Card>
      ) : loading ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div>
      ) : sources.length === 0 ? (
        <Card className="p-10 text-center"><BookOpen className="mx-auto h-8 w-8 text-primary" /><p className="mt-3 font-medium">Your Library is empty</p><p className="mt-1 text-sm text-muted-foreground">Use Add source at the top to bring in a video, PDF, Markdown or text.</p></Card>
      ) : shown.length === 0 ? (
        <Card className="p-8 text-center"><p className="text-sm text-muted-foreground">No sources match these filters.</p><Button asChild variant="link"><Link to="/library" search={{}}>Clear search and filters</Link></Button></Card>
      ) : view === "grid" ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{visible.map((v) => <SourceCard key={v.id} {...card(v)} />)}</div>
      ) : (
        <Card className="divide-y divide-border overflow-hidden p-0">{visible.map((v) => <SourceRow key={v.id} {...card(v)} />)}</Card>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Pages">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => void navigate({ search: (p) => ({ ...p, page: page - 1 > 1 ? page - 1 : undefined }) })}>Previous</Button>
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => void navigate({ search: (p) => ({ ...p, page: page + 1 }) })}>Next</Button>
        </nav>
      )}

      <ManageTagsSheet open={manageOpen} onOpenChange={setManageOpen} categories={manageCats} topics={manageTops} />
      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{pendingDelete?.title ?? "this source"}"?</AlertDialogTitle>
            <AlertDialogDescription>This removes the source and its whole study pack: quiz, flashcards, workbook, notes and review history. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => void confirmDelete()}>Delete source</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type CardProps = { v: Row; topics: string[]; due: boolean; excerpt?: string; busy: boolean; onGenerate: () => void; onDelete: () => void };

function Thumb({ v, excerpt, small }: { v: Row; excerpt?: string; small?: boolean }) {
  if (v.format === "video") {
    return (
      <img src={youtubeThumbnail(v.video_id, small ? "mq" : "hq")} alt="" loading="lazy" className="h-full w-full object-cover"
        onError={(e) => { const img = e.currentTarget; if (!img.dataset.fallback) { img.dataset.fallback = "1"; img.src = `https://img.youtube.com/vi/${v.video_id}/mqdefault.jpg`; } }} />
    );
  }
  return (
    <div className="flex h-full w-full flex-col gap-1.5 bg-secondary/50 p-3 text-left">
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-primary"><FileText className="h-3 w-3" />{SOURCE_TYPE_LABEL[v.format as keyof typeof SOURCE_TYPE_LABEL]}</span>
      {!small && <p className="line-clamp-4 text-xs leading-relaxed text-muted-foreground">{excerpt ?? v.title ?? ""}</p>}
    </div>
  );
}

function Meta({ v, topics }: { v: Row; topics: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {v.category ? <Badge className="text-xs">{v.category}</Badge> : <Badge variant="outline" className="text-xs font-normal">Uncategorized</Badge>}
      {topics.slice(0, 2).map((t) => <Badge key={t} variant="secondary" className="max-w-36 truncate text-xs font-normal">{t}</Badge>)}
      {topics.length > 2 && <span className="text-xs text-muted-foreground" title={topics.slice(2).join(", ")}>+{topics.length - 2}</span>}
    </div>
  );
}

function Actions({ v, busy, onGenerate, onDelete, label }: CardProps & { label?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      {v.question_count === 0 ? (
        <Button size="sm" disabled={busy} onClick={onGenerate}><Sparkles className="h-4 w-4" />{busy ? "Generating…" : "Generate quiz"}</Button>
      ) : (
        <Button asChild size="sm"><Link to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }}>{label === false ? "Open" : "Open study pack"}</Link></Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`More actions for ${v.title ?? "source"}`}><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }}>Open study pack</Link></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive" onSelect={onDelete}>Delete…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const author = (v: Row) => v.channel ?? null;

function SourceCard(p: CardProps) {
  const { v, topics, due, excerpt } = p;
  return (
    <Card className="flex flex-col overflow-hidden rounded-2xl p-0 shadow-sm transition-shadow hover:shadow-md">
      <Link to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }} className="relative block aspect-video overflow-hidden bg-muted" tabIndex={-1} aria-hidden>
        <Thumb v={v} excerpt={excerpt} />
        <Badge variant="outline" className="absolute left-2 top-2 bg-background/90">{SOURCE_TYPE_LABEL[v.format as keyof typeof SOURCE_TYPE_LABEL]}</Badge>
        {due && <Badge className="absolute right-2 top-2 gap-1"><Clock className="h-3 w-3" />Due</Badge>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Link to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }} className="line-clamp-2 font-semibold leading-snug text-foreground hover:text-primary">{v.title ?? "Untitled"}</Link>
        <p className="truncate text-xs text-muted-foreground">{author(v) ? `${author(v)} · ` : ""}{new Date(v.created_at).toLocaleDateString()}</p>
        <Meta v={v} topics={topics} />
        <div className={cn("mt-auto flex items-center justify-between gap-2 pt-2")}>
          <span className="text-xs text-muted-foreground">{v.question_count ? `${v.question_count} questions` : "Awaiting quiz"}</span>
          <Actions {...p} />
        </div>
      </div>
    </Card>
  );
}

function SourceRow(p: CardProps) {
  const { v, topics, due, excerpt } = p;
  return (
    <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-muted sm:w-32"><Thumb v={v} excerpt={excerpt} small /></div>
        <div className="min-w-0 flex-1 space-y-1">
          <Link to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }} className="line-clamp-2 font-medium text-foreground hover:text-primary sm:line-clamp-1">{v.title ?? "Untitled"}</Link>
          <p className="truncate text-xs text-muted-foreground">{SOURCE_TYPE_LABEL[v.format as keyof typeof SOURCE_TYPE_LABEL]}{author(v) ? ` · ${author(v)}` : ""} · {new Date(v.created_at).toLocaleDateString()}{due ? " · Due for review" : ""}</p>
          <Meta v={v} topics={topics} />
        </div>
      </div>
      <div className="flex justify-end"><Actions {...p} /></div>
    </div>
  );
}
