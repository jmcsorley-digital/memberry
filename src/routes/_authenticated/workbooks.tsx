import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, NotebookPen } from "lucide-react";
import {
  CardMenu, CategoryChip, CollectionControls, CollectionPage, EmptyCollection, NoResults, ResumePanel,
  loadSourceMeta, useAsyncLoad, useCollectionState,
} from "@/components/study-collection";
import { workbookProgress, type WorkbookProgress } from "@/lib/study-collection";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/workbooks")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({ q: typeof s.q === "string" && s.q ? s.q : undefined }),
  head: () => ({
    meta: [
      { title: "Workbooks — Memberry" },
      { name: "description", content: "Put what you learn into practice: reflect, plan and take a useful next step." },
      { property: "og:title", content: "Workbooks — Memberry" },
      { property: "og:description", content: "Reflect on an idea, make a plan and take a useful next step." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WorkbooksPage,
});

type WbItem = { id: string; sourceId: string; title: string; category: string | null; topics: string[]; createdAt: string; editedAt: string | null; progress: WorkbookProgress };

async function load(): Promise<WbItem[]> {
  const { data, error } = await supabase.from("workbooks").select("id, video_id, created_at, fields, workbook_responses(field_key, value, updated_at)");
  if (error) throw error;
  const meta = await loadSourceMeta([...new Set((data ?? []).map((w) => w.video_id))]);
  return (data ?? []).filter((w) => meta.has(w.video_id)).map((w) => {
    const m = meta.get(w.video_id)!;
    const fields = (Array.isArray(w.fields) ? w.fields : []) as { key: string; title: string }[];
    const responses: Record<string, string> = {};
    let edited: string | null = null;
    for (const r of w.workbook_responses ?? []) {
      responses[r.field_key] = r.value;
      if (r.value.trim() && (!edited || r.updated_at > edited)) edited = r.updated_at;
    }
    return { id: w.id, sourceId: w.video_id, title: m.title, category: m.category, topics: m.topics, createdAt: w.created_at, editedAt: edited, progress: workbookProgress(fields, responses) };
  });
}

const STATUS = {
  "not-started": { label: "Not started", cls: "bg-muted text-muted-foreground" },
  "in-progress": { label: "In progress", cls: "bg-accent text-accent-foreground" },
  completed: { label: "Completed", cls: "bg-primary/10 text-primary" },
} as const;

function lastEdited(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0 && new Date().toDateString() === d.toDateString()) return "Last edited today";
  if (days <= 1) return "Last edited yesterday";
  if (days < 7) return `Last edited ${days} days ago`;
  return `Last edited ${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

function actionLabel(p: WorkbookProgress) {
  return p.status === "not-started" ? "Start workbook" : p.status === "in-progress" ? "Continue writing" : "Open workbook";
}

function Notebook({ p }: { p: WorkbookProgress }) {
  const prompt = p.status === "in-progress" ? p.nextPrompt : p.firstPrompt;
  const label = p.status === "in-progress" ? "Next prompt" : "First prompt";
  return (
    <div aria-hidden className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-4 overflow-hidden rounded-xl bg-accent/40 p-4 pl-3">
      <div className="flex flex-col gap-2 pt-1">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="h-1.5 w-3 rounded-full bg-primary/15" />)}</div>
      <div className="min-w-0 border-l border-primary/15 pl-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{prompt ? label : "Prompts"}</p>
        <p className="mt-1 line-clamp-2 font-medium text-foreground">{prompt ?? "This workbook has no prompts yet."}</p>
        <div className="mt-3 space-y-5">
          <div className="border-b border-primary/15 pb-1 text-sm italic text-muted-foreground">{p.status === "completed" ? "All prompts answered" : "Your ideas start here…"}</div>
          <div className="border-b border-primary/15" />
        </div>
      </div>
    </div>
  );
}

function WorkbooksPage() {
  const { q } = Route.useSearch();
  const { data, loading, error, retry } = useAsyncLoad("workbooks", load, [] as WbItem[]);
  const st = useCollectionState(data, { storageKey: "memberry:workbooks:view", q, defaultSort: "edited" });
  const resume = [...data].filter((w) => w.progress.status === "in-progress" && w.editedAt).sort((a, b) => (a.editedAt! < b.editedAt! ? 1 : -1))[0];
  const pct = (p: WorkbookProgress) => (p.total ? Math.round((p.answered / p.total) * 100) : 0);
  return (
    <CollectionPage
      title="Put what you learn into practice."
      subtitle="Reflect on an idea. Make a plan. Take a useful next step."
      countLine={`${data.length} workbook${data.length === 1 ? "" : "s"}`}
      resume={resume ? (
        <ResumePanel icon={<NotebookPen className="h-7 w-7" />} title={resume.title}
          detail={`${resume.progress.answered} of ${resume.progress.total} prompts answered`} progress={pct(resume.progress)}
          hint={resume.progress.nextPrompt ? `Next: ${resume.progress.nextPrompt}` : undefined}
          action={<Button asChild className="gap-2 rounded-xl"><Link to="/workbook/$videoId" params={{ videoId: resume.sourceId }}>Continue writing<ArrowRight className="h-4 w-4" /></Link></Button>} />
      ) : null}
      controls={<CollectionControls items={data} state={st} noun="workbooks" sortOptions={[{ value: "edited", label: "Recently edited" }, { value: "added", label: "Recently added" }, { value: "title", label: "Title A–Z" }]} />}
      sectionTitle="Your workbooks"
      loading={loading} error={error} onRetry={retry}
      empty={data.length === 0 ? <EmptyCollection title="No workbooks yet" body="Workbooks are built with each study pack. Add a source or open one from your Library." /> : null}
      noResults={st.filtered.length === 0 ? <NoResults noun="workbooks" onClear={st.clear} /> : null}
    >
      <div className={st.view === "grid" ? "grid gap-4 lg:grid-cols-2" : "space-y-3"}>
        {st.filtered.map((w) => {
          const s = STATUS[w.progress.status];
          const edited = lastEdited(w.editedAt);
          const body = (
            <>
              <div className="flex items-start justify-between gap-2"><h3 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{w.title}</h3><CardMenu label={w.title} sourceId={w.sourceId} from="workbooks" /></div>
              <div className="flex flex-wrap items-center gap-2"><CategoryChip label={w.category} /><span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", s.cls)}>{s.label}</span></div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm text-muted-foreground"><span>{w.progress.answered} of {w.progress.total} prompts answered</span><span>{pct(w.progress)}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${w.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(w.progress)}><div className="h-full rounded-full bg-primary" style={{ width: `${pct(w.progress)}%` }} /></div>
                {edited && <p className="text-sm text-muted-foreground">{edited}</p>}
              </div>
              <Button asChild variant="secondary" className="w-full gap-2 rounded-xl text-primary">
                <Link to="/workbook/$videoId" params={{ videoId: w.sourceId }} aria-label={`${actionLabel(w.progress)}: ${w.title}`}>{actionLabel(w.progress)}<ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </>
          );
          return st.view === "grid" ? (
            <Card key={w.id} className="flex flex-col gap-4 rounded-2xl p-4 shadow-sm"><Notebook p={w.progress} />{body}</Card>
          ) : (
            <Card key={w.id} className="flex flex-col gap-3 rounded-2xl p-4">
              {body}
            </Card>
          );
        })}
      </div>
    </CollectionPage>
  );
}
