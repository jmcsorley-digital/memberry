import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteFlashcard,
  toggleFlashcardRemembered,
  upsertFlashcard,
} from "@/lib/flashcards.functions";
import { replenish } from "@/lib/review-intake";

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

type FCard = { id: string; front: string; back: string };

function DeckPage() {
  const { deckId } = Route.useParams();
  const upsertFn = useServerFn(upsertFlashcard);
  const deleteFn = useServerFn(deleteFlashcard);
  const toggleFn = useServerFn(toggleFlashcardRemembered);

  const [title, setTitle] = useState("");
  const [videoId, setVideoId] = useState<string | null>(null);
  const [cards, setCards] = useState<FCard[]>([]);
  const [remembered, setRemembered] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FCard | null>(null);
  const [draft, setDraft] = useState({ front: "", back: "" });

  const load = useCallback(async () => {
    const { data: deck } = await supabase
      .from("flashcard_decks")
      .select("title, video_id")
      .eq("id", deckId)
      .maybeSingle();
    setTitle(deck?.title ?? "Flashcards");
    setVideoId(deck?.video_id ?? null);
    const { data } = await supabase
      .from("flashcards")
      .select("id, front, back")
      .eq("deck_id", deckId)
      .order("sort_order");
    const rows = (data ?? []) as FCard[];
    setCards(rows);
    const { data: inQueue } = await supabase
      .from("cards")
      .select("flashcard_id")
      .not("flashcard_id", "is", null);
    const map: Record<string, boolean> = {};
    (inQueue ?? []).forEach((c) => {
      if (c.flashcard_id) map[c.flashcard_id] = true;
    });
    setRemembered(map);
    setIndex((i) => Math.min(i, Math.max(0, rows.length - 1)));
    setLoading(false);
  }, [deckId]);

  useEffect(() => { load(); }, [load]);

  const current = cards[index];
  const pending = cards.filter((c) => !remembered[c.id]).length;
  const [addingAll, setAddingAll] = useState(false);
  const addAll = async () => {
    setAddingAll(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const r = await replenish(supabase, user.id, 0, { all: true, deckId });
      toast.success(`Added ${r.added} card${r.added === 1 ? "" : "s"} to review`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add to review");
    } finally {
      setAddingAll(false);
    }
  };

  const saveDraft = async () => {
    if (!draft.front.trim() || !draft.back.trim()) return toast.error("Both sides need text.");
    try {
      await upsertFn({
        data: { id: editing?.id ?? null, deck_id: deckId, front: draft.front, back: draft.back },
      });
      setEditing(null);
      setDraft({ front: "", back: "" });
      await load();
      toast.success("Saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    }
  };

  const removeCard = async (id: string) => {
    if (!confirm("Delete this card?")) return;
    await deleteFn({ data: { id } }).catch(() => {});
    await load();
  };

  const toggleRemember = async (id: string, next: boolean) => {
    setRemembered((prev) => ({ ...prev, [id]: next }));
    try {
      await toggleFn({ data: { flashcard_id: id, remember: next } });
    } catch (err) {
      setRemembered((prev) => ({ ...prev, [id]: !next }));
      toast.error(err instanceof Error ? err.message : "Couldn't update");
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link to="/flashcards" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All decks
        </Link>
        {videoId && (
          <Link to="/videos/$id" params={{ id: videoId }} className="text-sm text-muted-foreground hover:text-foreground">
            View source video →
          </Link>
        )}
      </div>

      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>

      {cards.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          This deck is empty. Add a card below.
        </Card>
      ) : (
        <>
          <Card
            className="flex min-h-56 cursor-pointer flex-col items-center justify-center p-8 text-center"
            onClick={() => setFlipped((f) => !f)}
          >
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {flipped ? "Back" : "Front"}
            </p>
            <p className="mt-3 text-lg font-medium">{flipped ? current.back : current.front}</p>
            <p className="mt-4 text-xs text-muted-foreground">Click the card to flip</p>
          </Card>

          <Button variant="outline" size="sm" className="w-full" disabled={addingAll || pending === 0} onClick={addAll}>
            {addingAll ? "Adding…" : pending === 0 ? "All in review" : `Add all to review (${pending})`}
          </Button>

          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={index === 0}
              onClick={() => { setIndex((i) => i - 1); setFlipped(false); }}
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </Button>
            <span className="text-sm text-muted-foreground">{index + 1} / {cards.length}</span>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={index >= cards.length - 1}
              onClick={() => { setIndex((i) => i + 1); setFlipped(false); }}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2">
              <Switch
                id="remember"
                checked={!!remembered[current.id]}
                onCheckedChange={(c) => toggleRemember(current.id, c)}
              />
              <Label htmlFor="remember" className="text-sm">Remember this (adds to review queue)</Label>
            </div>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Edit card"
                onClick={() => { setEditing(current); setDraft({ front: current.front, back: current.back }); }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Delete card" onClick={() => removeCard(current.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </>
      )}

      <Card className="space-y-3 p-4">
        <p className="text-sm font-medium">{editing ? "Edit card" : "Add a card"}</p>
        <Input
          placeholder="Front — term, concept or question"
          value={draft.front}
          onChange={(e) => setDraft((d) => ({ ...d, front: e.target.value }))}
        />
        <Textarea
          placeholder="Back — the explanation"
          value={draft.back}
          onChange={(e) => setDraft((d) => ({ ...d, back: e.target.value }))}
        />
        <div className="flex gap-2">
          <Button size="sm" className="gap-1.5" onClick={saveDraft}>
            <Plus className="h-4 w-4" /> {editing ? "Save changes" : "Add card"}
          </Button>
          {editing && (
            <Button variant="ghost" size="sm" onClick={() => { setEditing(null); setDraft({ front: "", back: "" }); }}>
              Cancel
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
