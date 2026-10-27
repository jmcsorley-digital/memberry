import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { PlayCircle, FileText, Sparkles, Trash2, Tag } from "lucide-react";
import { sourceType, SOURCE_TYPE_LABEL } from "@/lib/text-source";
import { youtubeThumbnail } from "@/lib/sm2";
import {
  deleteVideo,
  prepareExistingVideo,
  generateQuestions,
  generateTags,
} from "@/lib/quiz.functions";
import { CATEGORIES } from "@/lib/classification";

export const Route = createFileRoute("/_authenticated/library")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Library — Memberry" },
    { name: "description", content: "Browse your learning sources, filter by topic, and manage your tags in Memberry." },
    { property: "og:title", content: "Library — Memberry" },
    { property: "og:description", content: "Your saved sources and study topics, together in Memberry." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { q?: string; tag?: string; category?: string } => ({
    q: typeof s.q === "string" && s.q ? s.q : undefined,
    category: typeof s.category === "string" && s.category ? s.category : undefined,
    tag: typeof s.tag === "string" && s.tag ? s.tag : undefined,
  }),
  component: Library,
});

type VideoRow = {
  id: string;
  title: string | null;
  channel: string | null;
  youtube_url: string;
  video_id: string;
  created_at: string;
  question_count: number;
  category: string | null;
  classified_at: string | null;
};

async function loadLibrarySources(): Promise<VideoRow[]> {
  const { data, error } = await supabase
    .from("videos")
    .select("id, title, channel, youtube_url, video_id, created_at, category, classified_at, questions(count)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title,
    channel: row.channel,
    youtube_url: row.youtube_url,
    video_id: row.video_id,
    created_at: row.created_at,
    question_count: Array.isArray(row.questions) ? Number(row.questions[0]?.count ?? 0) : 0,
    category: row.category ?? null,
    classified_at: row.classified_at ?? null,
  }));
}

async function loadLibraryTags() {
  const [t, l] = await Promise.all([
    supabase.from("tags").select("id, label").order("label"),
    supabase.from("video_tags").select("tag_id, video_id"),
  ]);
  if (t.error) throw t.error;
  if (l.error) throw l.error;
  return { tags: t.data ?? [], links: l.data ?? [] };
}

function Library() {
  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const queryClient = useQueryClient();
  const sourcesQ = useQuery({ queryKey: ["library", "sources"], queryFn: loadLibrarySources });
  const tagsQ = useQuery({ queryKey: ["library", "tags"], queryFn: loadLibraryTags });
  const videos = sourcesQ.data ?? [];
  const tags = tagsQ.data?.tags ?? [];
  const tagLinks = tagsQ.data?.links ?? [];
  const loading = sourcesQ.isPending || tagsQ.isPending;
  const [busyId, setBusyId] = useState<string | null>(null);
  const { q, tag, category } = Route.useSearch();
  const navigate = Route.useNavigate();
  const needle = (q ?? "").toLowerCase();
  const taggedIds = tag ? new Set(tagLinks.filter((link) => link.tag_id === tag).map((link) => link.video_id)) : null;
  const matchCat = (v: VideoRow) => !category || (category === "none" ? !v.category : v.category === category);
  const shown = videos.filter((v) => (!needle || `${v.title ?? ""} ${v.channel ?? ""}`.toLowerCase().includes(needle)) && matchCat(v) && (!taggedIds || taggedIds.has(v.id)));
  const tagLabel = new Map(tags.map((t) => [t.id, t.label]));
  const tagsFor = (vid: string) => tagLinks.filter((l) => l.video_id === vid).map((l) => tagLabel.get(l.tag_id)).filter(Boolean) as string[];
  // Topic options follow the chosen category.
  const inCategory = new Set(videos.filter(matchCat).map((v) => v.id));
  const topicOptions = category ? tags.filter((t) => tagLinks.some((l) => l.tag_id === t.id && inCategory.has(l.video_id))) : tags;
  const usedCategories = CATEGORIES.filter((c) => videos.some((v) => v.category === c));
  const unorganized = videos.filter((v) => !v.classified_at);
  const classify = useServerFn(generateTags);
  const [organizing, setOrganizing] = useState<{ done: number; total: number; failed: string[] } | null>(null);
  const [organizeResult, setOrganizeResult] = useState<string | null>(null);

  const reloadTags = () => queryClient.invalidateQueries({ queryKey: ["library", "tags"] });

  const organizeExisting = async (ids?: string[]) => {
    const queue = ids ?? unorganized.map((v) => v.id);
    if (!queue.length) return;
    const failed: string[] = [];
    let uncertain = 0;
    setOrganizeResult(null);
    setOrganizing({ done: 0, total: queue.length, failed });
    // Bounded batches of 3 at a time; each source is independent.
    for (let i = 0; i < queue.length; i += 3) {
      await Promise.all(queue.slice(i, i + 3).map(async (id) => {
        try { const r = await classify({ data: { video_id: id } }); if (r.uncertain) uncertain++; }
        catch { failed.push(id); }
        setOrganizing((o) => (o ? { ...o, done: o.done + 1 } : o));
      }));
    }
    await Promise.all([refresh(), reloadTags()]);
    const ok = queue.length - failed.length - uncertain;
    setOrganizeResult(`Organized ${ok} of ${queue.length}.${uncertain ? ` ${uncertain} left uncategorized (not enough to go on).` : ""}${failed.length ? ` ${failed.length} couldn't be organized.` : ""}`);
    setOrganizing(failed.length ? { done: queue.length, total: queue.length, failed } : null);
  };

  // Signal every cached page (Home, collections, badge) — not just Library.
  const refresh = async () => { window.dispatchEvent(new Event("memberry:library-changed")); await queryClient.invalidateQueries({ queryKey: ["library", "sources"] }); };

  const generateFor = async (id: string) => {
    setBusyId(id);
    try {
      await prep({ data: { video_id: id } });
      const q = await genQ({ data: { video_id: id } });
      await genT({ data: { video_id: id } }).catch(() => {});
      toast.success(`Generated ${q.count} questions.`);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label htmlFor="library-category" className="text-sm text-muted-foreground">Category</label>
          <select id="library-category" value={category ?? ""} onChange={(e) => void navigate({ search: (prev) => ({ ...prev, category: e.target.value || undefined, tag: undefined }) })} className="h-9 min-w-0 max-w-56 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">All categories</option>
            {usedCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            <option value="none">Uncategorized</option>
          </select>
          <label htmlFor="library-topic" className="text-sm text-muted-foreground">Topic</label>
          <select id="library-topic" value={tag ?? ""} onChange={(e) => void navigate({ search: (prev) => ({ ...prev, tag: e.target.value || undefined }) })} className="h-9 min-w-0 max-w-56 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">All topics</option>
            {topicOptions.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {(category || tag) && <Button variant="ghost" size="sm" onClick={() => void navigate({ search: (prev) => ({ ...prev, category: undefined, tag: undefined }) })}>Clear filters</Button>}
        </div>
        <div className="flex items-center gap-2">
          {unorganized.length > 0 && !organizing && (
            <Button variant="outline" size="sm" onClick={() => void organizeExisting()}><Sparkles className="h-4 w-4" />Organize existing material ({unorganized.length})</Button>
          )}
        <Button asChild variant="outline" size="sm"><Link to="/tags"><Tag className="h-4 w-4" />Manage tags</Link></Button>
        </div>
      </div>
      {(organizing || organizeResult) && (
        <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-3 rounded-md bg-secondary/60 px-3 py-2 text-sm">
          {organizing && organizing.done < organizing.total && <span>Organizing {organizing.done} of {organizing.total}…</span>}
          {organizeResult && <span>{organizeResult}</span>}
          {organizing && organizing.done >= organizing.total && organizing.failed.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => void organizeExisting(organizing.failed)}>Retry failed</Button>
          )}
          {organizeResult && <Button size="sm" variant="ghost" onClick={() => { setOrganizeResult(null); setOrganizing(null); }}>Dismiss</Button>}
        </div>
      )}
      {q && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{shown.length} result{shown.length === 1 ? "" : "s"} for "{q}"</span>
          <Link to="/library" search={(prev) => ({ ...prev, q: undefined })} className="text-primary hover:underline">Clear search</Link>
        </div>
      )}
      {loading ? <p className="text-sm text-muted-foreground">Loading sources…</p> : shown.length === 0 && (q || tag) ? (
        <Card className="p-8 text-center"><p className="text-sm text-muted-foreground">No sources match these filters.</p><Button asChild variant="link"><Link to="/library" search={{}}>Clear filters</Link></Button></Card>
      ) : videos.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted-foreground">Nothing here yet. Use Add source to bring in a video, PDF, Markdown or text.</p>
        </Card>
      ) : (
        shown.map((v) => (
          <Link key={v.id} to="/videos/$id" params={{ id: v.id }} search={{ from: "library" }} className="block">
            <Card className="overflow-hidden p-0 transition-colors hover:bg-accent">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-muted sm:w-56">
                  {(sourceType(v.video_id) !== "video") && (
<div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground"><FileText className="h-10 w-10" /><span className="text-xs font-medium uppercase">{SOURCE_TYPE_LABEL[sourceType(v.video_id)]}</span></div>
)}
{v.video_id && !(sourceType(v.video_id) !== "video") && (
                    <img
                      src={youtubeThumbnail(v.video_id, "hq")}
                      alt={v.title ?? "Video thumbnail"}
                      loading="lazy"
                      className="pointer-events-none h-full w-full object-cover"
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
                    {!(sourceType(v.video_id) !== "video") && <PlayCircle className="h-10 w-10 text-on-media drop-shadow" />}
                  </div>
                  {" "}<Badge variant="outline" className="absolute left-2 top-2 bg-background/90">{SOURCE_TYPE_LABEL[sourceType(v.video_id)]}</Badge>
                </div>
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{v.title ?? "Untitled"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {v.channel ?? ((sourceType(v.video_id) !== "video") ? "Document" : "Unknown channel")} · {new Date(v.created_at).toLocaleDateString()}
                      {v.question_count === 0 && " · Added, awaiting quiz"}
                    </p>
                    {(v.category || tagsFor(v.id).length > 0) && (() => {
                      const ts = tagsFor(v.id);
                      return (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {v.category && <Badge className="text-xs">{v.category}</Badge>}
                          {ts.slice(0, 3).map((t) => <Badge key={t} variant="secondary" className="text-xs font-normal">{t}</Badge>)}
                          {ts.length > 3 && <span className="text-xs text-muted-foreground" title={ts.slice(3).join(", ")}>+{ts.length - 3} more</span>}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2">
                    {v.question_count === 0 && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        disabled={busyId === v.id}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          generateFor(v.id);
                        }}
                      >
                        <Sparkles className="h-4 w-4" />
                        {busyId === v.id ? "Generating…" : "Generate quiz"}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete source"
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!confirm(`Delete "${v.title ?? "this source"}" and all its questions?`)) return;
                        try {
                          await removeVideo({ data: { video_id: v.id } });
                          toast.success("Video deleted");
                          refresh();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Delete failed");
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">View →</span>
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        ))
      )}
    </div>
  );
}