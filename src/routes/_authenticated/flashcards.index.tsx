import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import {
  CardMenu, CategoryChip, CollectionControls, CollectionPage, EmptyCollection, NoResults, ReviewLink,
  loadSourceMeta, useAsyncLoad, useCollectionState,
} from "@/components/study-collection";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { displayTitle } from "@/lib/study-collection";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/flashcards/")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { q?: string } => ({ q: typeof s.q === "string" && s.q ? s.q : undefined }),
  head: () => ({
    meta: [
      { title: "Flashcards — Memberry" },
      { name: "description", content: "Build recall one card at a time with decks made from what you've watched and read." },
      { property: "og:title", content: "Flashcards — Memberry" },
      { property: "og:description", content: "Build recall one card at a time with decks from your sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FlashcardsIndex,
});

type FC = { id: string; front: string; back: string };
type Deck = { id: string; title: string; sourceId: string | null; category: string | null; topics: string[]; createdAt: string; cards: FC[] };

async function load(): Promise<Deck[]> {
  const { data, error } = await supabase.from("flashcard_decks")
    .select("id, title, video_id, created_at, flashcards(id, front, back, sort_order)");
  if (error) throw error;
  const meta = await loadSourceMeta([...new Set((data ?? []).map((d) => d.video_id).filter(Boolean) as string[])]);
  return (data ?? []).map((d) => {
    const m = d.video_id ? meta.get(d.video_id) : undefined;
    const cards = [...(d.flashcards ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((c) => ({ id: c.id, front: c.front, back: c.back }));
    return { id: d.id, title: displayTitle(d.title || m?.title || "Untitled deck"), sourceId: m ? d.video_id : null, category: m?.category ?? null, topics: m?.topics ?? [], createdAt: d.created_at, cards };
  });
}

function DeckStack({ front }: { front: string | null }) {
  return (
    <div aria-hidden className="relative grid h-44 place-items-center overflow-hidden rounded-xl bg-accent/40 px-6">
      <div className="absolute h-28 w-3/5 -translate-x-4 translate-y-2 -rotate-6 rounded-xl border border-border bg-card/70" />
      <div className="absolute h-28 w-3/5 -translate-x-2 translate-y-1 -rotate-3 rounded-xl border border-border bg-card/85" />
      <div className="relative grid h-28 w-3/5 place-items-center rounded-xl border border-border bg-card p-3 text-center shadow-sm">
        <p className="line-clamp-3 text-sm font-medium text-foreground">{front ?? "No cards yet"}</p>
      </div>
    </div>
  );
}

function PreviewDialog({ deck, onOpenChange }: { deck: Deck | null; onOpenChange: (o: boolean) => void }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const cards = deck?.cards ?? [];
  const c = cards[Math.min(i, Math.max(0, cards.length - 1))];
  const go = (d: number) => { setI((x) => (x + d + cards.length) % cards.length); setShown(false); };
  return (
    <Dialog open={!!deck} onOpenChange={(o) => { if (!o) { setI(0); setShown(false); } onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg" onKeyDown={(e) => { if (cards.length < 2) return; if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        <DialogHeader>
          <DialogTitle className="[overflow-wrap:anywhere]">{deck?.title}</DialogTitle>
          <DialogDescription>Browse this deck. Previewing doesn't change your review schedule.</DialogDescription>
        </DialogHeader>
        {c ? (
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground" aria-live="polite">Card {i + 1} of {cards.length}</p>
            <div className="min-h-40 space-y-3 rounded-xl border border-border bg-card p-5">
              <p className="font-semibold text-foreground">{c.front}</p>
              {shown ? <p className="border-t border-border pt-3 text-foreground">{c.back}</p> : null}
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="icon" onClick={() => go(-1)} disabled={cards.length < 2} aria-label="Previous card"><ArrowLeft className="h-4 w-4" /></Button>
              <Button variant="secondary" onClick={() => setShown((s) => !s)} aria-pressed={shown}>{shown ? "Hide answer" : "Show answer"}</Button>
              <Button variant="outline" size="icon" onClick={() => go(1)} disabled={cards.length < 2} aria-label="Next card"><ArrowRight className="h-4 w-4" /></Button>
            </div>
          </div>
        ) : <p className="text-sm text-muted-foreground">This deck has no cards yet.</p>}
      </DialogContent>
    </Dialog>
  );
}

function FlashcardsIndex() {
  const { q } = Route.useSearch();
  const { data, loading, error, retry } = useAsyncLoad("flashcards", load, [] as Deck[]);
  const st = useCollectionState(data, { storageKey: "memberry:flashcards:view", q });
  const [preview, setPreview] = useState<Deck | null>(null);
  const total = data.reduce((n, d) => n + d.cards.length, 0);
  return (
    <CollectionPage
      title="Build recall, one card at a time."
      subtitle="Explore a deck, test your memory, and make the ideas stick."
      countLine={`${data.length} deck${data.length === 1 ? "" : "s"} · ${total} card${total === 1 ? "" : "s"}`}
      reviewLink={<ReviewLink>For scheduled practice, open Review</ReviewLink>}
      controls={<CollectionControls items={data} state={st} noun="decks" sortOptions={[{ value: "added", label: "Recently added" }, { value: "title", label: "Title A–Z" }]} />}
      sectionTitle="Your decks"
      loading={loading} error={error} onRetry={retry}
      empty={data.length === 0 ? <EmptyCollection title="No flashcard decks yet" body="Decks are built with each study pack. Add a source or open one from your Library." /> : null}
      noResults={st.filtered.length === 0 ? <NoResults noun="decks" onClear={st.clear} /> : null}
      footer={<p className="flex items-center gap-2 text-sm text-muted-foreground"><BookOpen className="h-4 w-4" aria-hidden />Your source material stays one click away in each deck's menu.</p>}
    >
      <div className={st.view === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
        {st.filtered.map((d) => {
          const actions = (
            <div className={cn("flex flex-wrap items-center gap-3", st.view === "grid" && "justify-between")}>
              <Button asChild className="gap-2 rounded-xl"><Link to="/flashcards/$deckId" params={{ deckId: d.id }} aria-label={`Study deck: ${d.title}`}>Study deck<ArrowRight className="h-4 w-4" /></Link></Button>
              <Button variant="link" className="px-0" onClick={() => setPreview(d)} disabled={!d.cards.length}>Preview deck</Button>
            </div>
          );
          const menu = <CardMenu label={d.title} sourceId={d.sourceId} from="flashcards" extra={<DropdownMenuItem asChild><Link to="/flashcards/$deckId" params={{ deckId: d.id }}>Open deck</Link></DropdownMenuItem>} />;
          const info = (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><CategoryChip label={d.category} /><span>{d.cards.length} card{d.cards.length === 1 ? "" : "s"}</span></div>
          );
          return st.view === "grid" ? (
            <Card key={d.id} className="flex flex-col gap-4 rounded-2xl p-3 shadow-sm">
              <DeckStack front={d.cards[0]?.front ?? null} />
              <div className="flex flex-1 flex-col gap-3 px-2 pb-2">
                <div className="flex items-start justify-between gap-2"><h3 className="text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{d.title}</h3>{menu}</div>
                {info}
                <div className="mt-auto">{actions}</div>
              </div>
            </Card>
          ) : (
            <Card key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-4">
              <div className="min-w-0 space-y-1.5"><h3 className="font-semibold leading-snug [overflow-wrap:anywhere]">{d.title}</h3>{info}{d.cards[0] && <p className="truncate text-sm text-muted-foreground">First card: {d.cards[0].front}</p>}</div>
              {menu}
              <div className="col-span-2">{actions}</div>
            </Card>
          );
        })}
      </div>
      <PreviewDialog deck={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </CollectionPage>
  );
}
