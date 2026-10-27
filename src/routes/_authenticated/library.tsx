import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
  validateSearch: (s: Record<string, unknown>): { q?: string; tag?: string } => ({
    q: typeof s.q === "string" && s.q ? s.q : undefined,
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
};

function Library() {
  const removeVideo = useServerFn(deleteVideo);
  const prep = useServerFn(prepareExistingVideo);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tags, setTags] = useState<{ id: string; label: string }[]>([]);
  const [tagLinks, setTagLinks] = useState<{ tag_id: string; video_id: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const { q, tag } = Route.useSearch();
  const navigate = Route.useNavigate();
  const needle = (q ?? "").toLowerCase();
  const taggedIds = tag ? new Set(tagLinks.filter((link) => link.tag_id === tag).map((link) => link.video_id)) : null;
  const shown = videos.filter((v) => (!needle || `${v.title ?? ""} ${v.channel ?? ""}`.toLowerCase().includes(needle)) && (!taggedIds || taggedIds.has(v.id)));

  const refresh = async () => {
    const { data } = await supabase
      .from("videos")
      .select("id, title, channel, youtube_url, video_id, created_at, questions(count)")
      .order("created_at", { ascending: false });
    const rows: VideoRow[] = (data ?? []).map((row: any) => ({
      id: row.id,
      title: row.title,
      channel: row.channel,
      youtube_url: row.youtube_url,
      video_id: row.video_id,
      created_at: row.created_at,
      question_count: Array.isArray(row.questions) ? Number(row.questions[0]?.count ?? 0) : 0,
    }));
    setVideos(rows);
  };

  useEffect(() => {
    void Promise.all([
      refresh(),
      supabase.from("tags").select("id, label").order("label").then(({ data }) => setTags(data ?? [])),
      supabase.from("video_tags").select("tag_id, video_id").then(({ data }) => setTagLinks(data ?? [])),
    ]).finally(() => setLoading(false));
  }, []);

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
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor="library-topic" className="text-sm text-muted-foreground">Topic</label>
          <select id="library-topic" value={tag ?? ""} onChange={(e) => void navigate({ search: (prev) => ({ ...prev, tag: e.target.value || undefined }) })} className="h-9 min-w-0 max-w-56 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">All topics</option>
            {tags.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <Button asChild variant="outline" size="sm"><Link to="/tags"><Tag className="h-4 w-4" />Manage tags</Link></Button>
      </div>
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