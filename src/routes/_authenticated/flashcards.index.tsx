import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Layers } from "lucide-react";

export const Route = createFileRoute("/_authenticated/flashcards/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Flashcards — Memberry" },
      { name: "description", content: "Study two-sided cue cards built from what you've watched and read." },
      { property: "og:title", content: "Flashcards — Memberry" },
      { property: "og:description", content: "Study two-sided cue cards built from what you've watched and read." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FlashcardsIndex,
});

type Deck = { id: string; title: string; video_id: string | null; count: number };

function FlashcardsIndex() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("flashcard_decks")
        .select("id, title, video_id, flashcards(count)")
        .order("created_at", { ascending: false });
      setDecks(
        (data ?? []).map((d: any) => ({
          id: d.id,
          title: d.title,
          video_id: d.video_id,
          count: Array.isArray(d.flashcards) ? Number(d.flashcards[0]?.count ?? 0) : 0,
        })),
      );
      setLoading(false);
    })();
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-3">
      {decks.length === 0 ? (
        <Card className="p-8 text-center">
          <h2 className="text-lg font-semibold">No flashcard decks yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Open any source and choose "Make flashcards" to build a deck from it.
          </p>
        </Card>
      ) : (
        decks.map((d) => (
          <Link key={d.id} to="/flashcards/$deckId" params={{ deckId: d.id }} className="block">
            <Card className="flex items-center gap-3 p-4 transition-colors hover:bg-accent">
              <Layers className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{d.title}</p>
                <p className="text-xs text-muted-foreground">{d.count} card{d.count === 1 ? "" : "s"}</p>
              </div>
              <span className="text-xs text-muted-foreground">Study →</span>
            </Card>
          </Link>
        ))
      )}
    </div>
  );
}
