import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { FlashcardStudy } from "@/components/flashcards/flashcard-study";

export const Route = createFileRoute("/_authenticated/flashcards/$deckId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Study flashcards — Memberry" },
      { name: "description", content: "Flip through your cue cards and send the tricky ones to spaced repetition." },
      { property: "og:title", content: "Study flashcards — Memberry" },
      { property: "og:description", content: "Flip through your cue cards and send the tricky ones to spaced repetition." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeckPage,
});

function DeckPage() {
  const { deckId } = Route.useParams();
  const [meta, setMeta] = useState<{ title: string; videoId: string | null }>({ title: "Flashcards", videoId: null });
  const onDeckMeta = useCallback((m: { title: string; videoId: string | null }) => {
    setMeta({ title: m.title, videoId: m.videoId });
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link to="/flashcards" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to Flashcards
        </Link>
        {meta.videoId && (
          <Link to="/videos/$id" params={{ id: meta.videoId }} search={{ tab: "flashcards", from: "flashcards" }} className="text-sm text-muted-foreground hover:text-foreground">
            Open study pack →
          </Link>
        )}
      </div>

      <h1 className="text-2xl font-bold tracking-tight [overflow-wrap:anywhere]">{meta.title}</h1>
      <FlashcardStudy deckId={deckId} onDeckMeta={onDeckMeta} />
    </div>
  );
}
