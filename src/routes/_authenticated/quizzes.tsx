import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { ListChecks } from "lucide-react";
import {
  CollectionShell, EmptyCollection, MetaLine, loadSourceMeta, useAsyncLoad, useCollectionFilters,
  type CollectionSource,
} from "@/components/study-collection";

export const Route = createFileRoute("/_authenticated/quizzes")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Quizzes — Memberry" },
      { name: "description", content: "Pick any source and practice its quiz right now." },
      { property: "og:title", content: "Quizzes — Memberry" },
      { property: "og:description", content: "Pick any source and practice its quiz right now." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizzesPage,
});

type QuizItem = { source: CollectionSource; count: number };

async function load(): Promise<QuizItem[]> {
  const { data, error } = await supabase.from("questions").select("video_id");
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const q of data ?? []) counts.set(q.video_id, (counts.get(q.video_id) ?? 0) + 1);
  const meta = await loadSourceMeta([...counts.keys()]);
  return [...counts.entries()]
    .filter(([id]) => meta.has(id))
    .map(([id, count]) => ({ source: meta.get(id)!, count }))
    .sort((a, b) => a.source.title.localeCompare(b.source.title));
}

function QuizzesPage() {
  const { data, loading, error, retry } = useAsyncLoad("quizzes", load, [] as QuizItem[]);
  const { filtered, ui, hasFilter } = useCollectionFilters(data);
  return (
    <CollectionShell
      title="Quizzes"
      description={<>Choose material and practice now. For scheduled practice across everything you've saved, use <Link to="/review" className="underline">Review</Link>.</>}
      loading={loading} error={error} onRetry={retry} filters={ui}
    >
      {data.length === 0 ? (
        <EmptyCollection title="No quizzes yet" body="Add a source to build a study pack, or open one from your Library." />
      ) : filtered.length === 0 && hasFilter ? (
        <p className="text-sm text-muted-foreground">No quizzes match your filters.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((i) => (
            <Link key={i.source.id} to="/videos/$id" params={{ id: i.source.id }} search={{ tab: "quiz", from: "quizzes" }} className="block">
              <Card className="flex items-center gap-3 p-4 transition-colors hover:bg-accent">
                <ListChecks className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.source.title}</p>
                  <MetaLine source={i.source} />
                  <p className="text-xs text-muted-foreground">{i.count} question{i.count === 1 ? "" : "s"}</p>
                </div>
                <span className="text-xs text-muted-foreground">Start quiz →</span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </CollectionShell>
  );
}
