import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, MessageSquareText } from "lucide-react";
import {
  CategoryChip, CollectionControls, CollectionPage, EmptyCollection, NoResults, ResumePanel,
  loadSourceMeta, useAsyncLoad, useCollectionState,
} from "@/components/study-collection";
import { practicedSections } from "@/lib/teach";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/teach/")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({ q: typeof s.q === "string" && s.q ? s.q : undefined }),
  head: () => ({
    meta: [
      { title: "Teach — Memberry" },
      { name: "description", content: "Explain ideas from your sources in your own words and get feedback grounded in the material." },
      { property: "og:title", content: "Teach — Memberry" },
      { property: "og:description", content: "Explain an idea in your own words. Find the gaps. Try again." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeachPage,
});

type TeachItem = {
  id: string; title: string; category: string | null; topics: string[]; createdAt: string;
  sections: number; practiced: number; hasDraft: boolean; lastActivity: string | null;
};

async function load(): Promise<TeachItem[]> {
  const [{ data: vids, error }, { data: secs }, { data: atts }] = await Promise.all([
    supabase.from("videos").select("id").not("transcript", "is", null).neq("transcript", ""),
    supabase.from("teach_sections").select("id, video_id, content_version, created_at").order("created_at", { ascending: false }),
    supabase.from("teach_attempts").select("section_id, video_id, status, feedback, answer, updated_at"),
  ]);
  if (error) throw error;
  // Use the newest section set per source.
  const version = new Map<string, string>();
  const secCount = new Map<string, Set<string>>();
  for (const s of secs ?? []) {
    if (!version.has(s.video_id)) version.set(s.video_id, s.content_version);
    if (version.get(s.video_id) === s.content_version) {
      secCount.set(s.video_id, (secCount.get(s.video_id) ?? new Set()).add(s.id));
    }
  }
  const meta = await loadSourceMeta((vids ?? []).map((v) => v.id));
  return [...meta.values()].map((m) => {
    const ids = secCount.get(m.id) ?? new Set<string>();
    const mine = (atts ?? []).filter((a) => ids.has(a.section_id));
    const last = mine.reduce<string | null>((acc, a) => (!acc || a.updated_at > acc ? a.updated_at : acc), null);
    return {
      ...m, sections: ids.size, practiced: practicedSections(mine).size,
      hasDraft: mine.some((a) => a.status === "draft" && a.answer.trim()), lastActivity: last,
    };
  });
}

function TeachPage() {
  const { q } = Route.useSearch();
  const { data, loading, error, retry } = useAsyncLoad("teach", load, [] as TeachItem[]);
  const st = useCollectionState(data, { storageKey: "memberry:teach:view", q });
  const resume = data
    .filter((i) => i.lastActivity && i.practiced < i.sections)
    .sort((a, b) => (b.lastActivity! > a.lastActivity! ? 1 : -1))[0];
  return (
    <CollectionPage
      title="Make it stick by explaining it."
      subtitle="Explain an idea in your own words. Find the gaps. Try again."
      countLine={`${data.length} source${data.length === 1 ? "" : "s"} ready to teach`}
      sectionTitle="Your sources"
      loading={loading} error={error} onRetry={retry}
      resume={resume ? (
        <ResumePanel
          icon={<MessageSquareText className="h-7 w-7" />}
          title={resume.title}
          detail={`${resume.practiced} of ${resume.sections} sections practiced`}
          progress={Math.round((resume.practiced / resume.sections) * 100)}
          action={<Button asChild className="gap-2 rounded-xl"><Link to="/teach/$videoId" params={{ videoId: resume.id }}>Continue teaching<ArrowRight className="h-4 w-4" /></Link></Button>}
        />
      ) : null}
      controls={<CollectionControls items={data} state={st} noun="sources" sortOptions={[{ value: "added", label: "Recently added" }, { value: "title", label: "Title A–Z" }]} />}
      empty={data.length === 0 ? <EmptyCollection title="Nothing to teach yet" body="Add a source with readable text — a YouTube video, PDF or pasted text — and it will show up here." /> : null}
      noResults={st.filtered.length === 0 ? <NoResults noun="sources" onClear={st.clear} /> : null}
      footer={<p className="text-sm text-muted-foreground">Showing {st.filtered.length} of {data.length}</p>}
    >
      <div className={st.view === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
        {st.filtered.map((i) => {
          const started = i.sections > 0 && (i.practiced > 0 || i.hasDraft);
          const action = (
            <Button asChild className={cn("gap-2 rounded-xl", st.view === "grid" && "w-full")}>
              <Link to="/teach/$videoId" params={{ videoId: i.id }} search={i.sections ? {} : { start: true }} aria-label={`${started ? "Continue" : "Start"} teaching: ${i.title}`}>
                {started ? "Continue teaching" : "Start teaching"}<ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          );
          const meta = (
            <p className="text-sm text-muted-foreground">
              {i.sections > 0 ? `${i.sections} sections · ${i.practiced} practiced` : "Sections are created when you start"}
            </p>
          );
          return st.view === "grid" ? (
            <Card key={i.id} className="flex flex-col gap-4 rounded-2xl p-5 shadow-sm">
              <CategoryChip label={i.category} />
              <div className="flex-1 space-y-1.5"><h3 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{i.title}</h3>{meta}</div>
              {action}
            </Card>
          ) : (
            <Card key={i.id} className="grid gap-3 rounded-2xl p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold [overflow-wrap:anywhere]">{i.title}</h3><CategoryChip label={i.category} /></div>{meta}</div>
              {action}
            </Card>
          );
        })}
      </div>
    </CollectionPage>
  );
}
