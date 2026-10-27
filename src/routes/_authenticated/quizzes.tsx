import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, CalendarCheck } from "lucide-react";
import {
  CardMenu, CategoryChip, CollectionControls, CollectionPage, EmptyCollection, NoResults, ReviewLink,
  loadSourceMeta, useAsyncLoad, useCollectionState,
} from "@/components/study-collection";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/quizzes")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({ q: typeof s.q === "string" && s.q ? s.q : undefined }),
  head: () => ({
    meta: [
      { title: "Quizzes — Memberry" },
      { name: "description", content: "Put your understanding to the test: pick a source and practice its quiz at your own pace." },
      { property: "og:title", content: "Quizzes — Memberry" },
      { property: "og:description", content: "Pick a source and practice its quiz at your own pace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuizzesPage,
});

type QuizItem = { id: string; title: string; category: string | null; topics: string[]; createdAt: string; count: number; inReview: number };

async function load(): Promise<QuizItem[]> {
  const [{ data, error }, { data: cards }] = await Promise.all([
    supabase.from("questions").select("id, video_id"),
    supabase.from("cards").select("question_id").not("question_id", "is", null),
  ]);
  if (error) throw error;
  const videoOf = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const q of data ?? []) { videoOf.set(q.id, q.video_id); counts.set(q.video_id, (counts.get(q.video_id) ?? 0) + 1); }
  const review = new Map<string, number>();
  for (const c of cards ?? []) { const v = c.question_id ? videoOf.get(c.question_id) : undefined; if (v) review.set(v, (review.get(v) ?? 0) + 1); }
  const meta = await loadSourceMeta([...counts.keys()]);
  return [...counts.entries()].filter(([id]) => meta.has(id)).map(([id, count]) => {
    const m = meta.get(id)!;
    return { id, title: m.title, category: m.category, topics: m.topics, createdAt: m.createdAt, count, inReview: review.get(id) ?? 0 };
  });
}

function ChecklistArt({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("grid shrink-0 gap-2 rounded-xl bg-secondary/60 p-3", className)}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-[4px] border-2 border-primary/50" />
          <span className="h-1 w-10 rounded-full bg-primary/25" />
        </div>
      ))}
    </div>
  );
}

function QuizzesPage() {
  const { q } = Route.useSearch();
  const { data, loading, error, retry } = useAsyncLoad("quizzes", load, [] as QuizItem[]);
  const st = useCollectionState(data, { storageKey: "memberry:quizzes:view", q });
  const total = data.reduce((n, i) => n + i.count, 0);
  return (
    <CollectionPage
      title="Put your understanding to the test."
      subtitle="Choose a source and practice at your own pace."
      countLine={`${data.length} quiz${data.length === 1 ? "" : "zes"} · ${total} question${total === 1 ? "" : "s"}`}
      reviewLink={<>Scheduled practice? <ReviewLink>Go to Review</ReviewLink></>}
      controls={<CollectionControls items={data} state={st} noun="quizzes" sortOptions={[{ value: "added", label: "Recently added" }, { value: "title", label: "Title A–Z" }]} />}
      sectionTitle="Your quizzes"
      loading={loading} error={error} onRetry={retry}
      empty={data.length === 0 ? <EmptyCollection title="No quizzes yet" body="Add a source to build a study pack, or open one from your Library." /> : null}
      noResults={st.filtered.length === 0 ? <NoResults noun="quizzes" onClear={st.clear} /> : null}
      footer={<p className="text-sm text-muted-foreground">Showing {st.filtered.length} of {data.length}</p>}
    >
      <div className={st.view === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
        {st.filtered.map((i) => {
          const start = (
            <Button asChild className={cn("gap-2 rounded-xl", st.view === "grid" && "w-full")}>
              <Link to="/videos/$id" params={{ id: i.id }} search={{ tab: "quiz", from: "quizzes" }} aria-label={`Start quiz: ${i.title}`}>Start quiz<ArrowRight className="h-4 w-4" /></Link>
            </Button>
          );
          const meta = (
            <>
              <p className="text-sm text-muted-foreground">{i.count} question{i.count === 1 ? "" : "s"}</p>
              {i.inReview > 0 && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarCheck className="h-4 w-4 text-primary" aria-hidden />{i.inReview} in your Review schedule</p>}
            </>
          );
          return st.view === "grid" ? (
            <Card key={i.id} className="flex flex-col gap-4 rounded-2xl p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2"><CategoryChip label={i.category} /><CardMenu label={i.title} sourceId={i.id} from="quizzes" /></div>
              <div className="flex flex-1 items-start gap-4">
                <div className="min-w-0 flex-1 space-y-1.5"><h3 className="text-lg font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{i.title}</h3>{meta}</div>
                <ChecklistArt />
              </div>
              {start}
            </Card>
          ) : (
            <Card key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
              <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{i.title}</h3><CategoryChip label={i.category} /></div>{meta}</div>
              <div className="hidden sm:block">{start}</div>
              <CardMenu label={i.title} sourceId={i.id} from="quizzes" />
              <div className="col-span-2 sm:hidden">{start}</div>
            </Card>
          );
        })}
      </div>
    </CollectionPage>
  );
}
