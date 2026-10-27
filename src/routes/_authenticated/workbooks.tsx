import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NotebookPen } from "lucide-react";
import {
  CollectionShell, EmptyCollection, MetaLine, loadSourceMeta, useAsyncLoad, useCollectionFilters,
  type CollectionSource,
} from "@/components/study-collection";

export const Route = createFileRoute("/_authenticated/workbooks")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Workbooks — Memberry" },
      { name: "description", content: "Reflect and apply what you learned with workbooks from your sources." },
      { property: "og:title", content: "Workbooks — Memberry" },
      { property: "og:description", content: "Reflect and apply what you learned with workbooks from your sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WorkbooksPage,
});

type WbItem = { id: string; title: string; source: CollectionSource; started: boolean };

async function load(): Promise<WbItem[]> {
  const { data, error } = await supabase
    .from("workbooks")
    .select("id, title, video_id, workbook_responses(value)")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const meta = await loadSourceMeta([...new Set((data ?? []).map((w) => w.video_id))]);
  return (data ?? [])
    .filter((w) => meta.has(w.video_id))
    .map((w: any) => ({
      id: w.id,
      title: w.title || meta.get(w.video_id)!.title,
      source: meta.get(w.video_id)!,
      started: (w.workbook_responses ?? []).some((r: any) => (r.value ?? "").trim() !== ""),
    }));
}

function WorkbooksPage() {
  const { data, loading, error, retry } = useAsyncLoad("workbooks", load, [] as WbItem[]);
  const { filtered, ui, hasFilter } = useCollectionFilters(data);
  return (
    <CollectionShell
      title="Workbooks"
      description="Write, reflect, and apply ideas from your sources. Your answers save automatically."
      loading={loading} error={error} onRetry={retry} filters={ui}
    >
      {data.length === 0 ? (
        <EmptyCollection title="No workbooks yet" body="Workbooks are built with each study pack. Add a source or open one from your Library." />
      ) : filtered.length === 0 && hasFilter ? (
        <p className="text-sm text-muted-foreground">No workbooks match your filters.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((w) => (
            <Link key={w.id} to="/workbook/$videoId" params={{ videoId: w.source.id }} className="block">
              <Card className="flex items-center gap-3 p-4 transition-colors hover:bg-accent">
                <NotebookPen className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{w.title}</p>
                  {w.title !== w.source.title && <p className="truncate text-xs text-muted-foreground">{w.source.title}</p>}
                  <MetaLine source={w.source} />
                </div>
                <Badge variant={w.started ? "default" : "secondary"}>{w.started ? "Started" : "Not started"}</Badge>
                <span className="hidden text-xs text-muted-foreground sm:inline">Open workbook →</span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </CollectionShell>
  );
}
