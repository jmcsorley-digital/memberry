import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteFlashcard,
  toggleFlashcardRemembered,
  upsertFlashcard,
} from "@/lib/flashcards.functions";
import { replenish } from "@/lib/review-intake";
import { cn } from "@/lib/utils";

export type FCard = { id: string; front: string; back: string };

export function FlashcardStudy({
  deckId,
  onDeckMeta,
  onChanged,
}: {
  deckId: string;
  onDeckMeta?: (meta: { title: string; videoId: string | null; count: number }) => void;
  onChanged?: () => void;
}) {
  const upsertFn = useServerFn(upsertFlashcard);
  const deleteFn = useServerFn(deleteFlashcard);
  const toggleFn = useServerFn(toggleFlashcardRemembered);

  const [cards, setCards] = useState<FCard[]>([]);
  const [remembered, setRemembered] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [addingAll, setAddingAll] = useState(false);

  const [dialogMode, setDialogMode] = useState<null | "add" | "edit">(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ front: "", back: "" });
  const [savingDraft, setSavingDraft] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<FCard | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [{ data: deck, error: dErr }, { data, error: cErr }, { data: inQueue }] = await Promise.all([
        supabase.from("flashcard_decks").select("title, video_id").eq("id", deckId).maybeSingle(),
        supabase.from("flashcards").select("id, front, back").eq("deck_id", deckId).order("sort_order"),
        supabase.from("cards").select("flashcard_id").not("flashcard_id", "is", null),
      ]);
      if (dErr) throw dErr;
      if (cErr) throw cErr;
      const rows = (data ?? []) as FCard[];
      setCards(rows);
      const map: Record<string, boolean> = {};
      (inQueue ?? []).forEach((c) => {
        if (c.flashcard_id) map[c.flashcard_id] = true;
      });
      setRemembered(map);
      setIndex((i) => Math.min(i, Math.max(0, rows.length - 1)));
      onDeckMeta?.({ title: deck?.title ?? "Flashcards", videoId: deck?.video_id ?? null, count: rows.length });
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Couldn't load flashcards.");
    } finally {
      setLoading(false);
    }
  }, [deckId, onDeckMeta]);

  useEffect(() => {
    setLoading(true);
    setIndex(0);
    setRevealed(false);
    void load();
  }, [load]);

  const current = cards[index];
  const pending = cards.filter((c) => !remembered[c.id]).length;
  const inReviewCount = cards.length - pending;

  const goTo = useCallback((nextIndex: number) => {
    setIndex(Math.max(0, Math.min(cards.length - 1, nextIndex)));
    setRevealed(false);
  }, [cards.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogMode || confirmDelete || !current) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        goTo(index - 1);
      } else if (e.key === "ArrowRight" && index < cards.length - 1) {
        e.preventDefault();
        goTo(index + 1);
      } else if (e.key === " ") {
        e.preventDefault();
        setRevealed((r) => !r);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards.length, confirmDelete, current, dialogMode, goTo, index]);

  const addAll = async () => {
    setAddingAll(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const r = await replenish(supabase, user.id, 0, { all: true, deckId });
      toast.success(r.added > 0 ? `Added ${r.added} card${r.added === 1 ? "" : "s"} to review` : "All cards are already in review");
      window.dispatchEvent(new CustomEvent("yu:refresh"));
      await load();
      onChanged?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add to review");
    } finally {
      setAddingAll(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setDraft({ front: "", back: "" });
    setDialogMode("add");
  };

  const openEdit = (card: FCard) => {
    setEditingId(card.id);
    setDraft({ front: card.front, back: card.back });
    setDialogMode("edit");
  };

  const saveDraft = async () => {
    if (!draft.front.trim() || !draft.back.trim()) {
      toast.error("Both sides need text.");
      return;
    }
    setSavingDraft(true);
    try {
      await upsertFn({
        data: { id: editingId, deck_id: deckId, front: draft.front.trim(), back: draft.back.trim() },
      });
      setDialogMode(null);
      setEditingId(null);
      setDraft({ front: "", back: "" });
      await load();
      onChanged?.();
      toast.success(editingId ? "Card updated" : "Card added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSavingDraft(false);
    }
  };

  const runDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteFn({ data: { id: confirmDelete.id } });
      setConfirmDelete(null);
      setRevealed(false);
      await load();
      onChanged?.();
      window.dispatchEvent(new CustomEvent("yu:refresh"));
      toast.success("Card deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete card");
    }
  };

  const toggleRemember = async (id: string, next: boolean) => {
    setRemembered((prev) => ({ ...prev, [id]: next }));
    try {
      await toggleFn({ data: { flashcard_id: id, remember: next } });
      window.dispatchEvent(new CustomEvent("yu:refresh"));
      onChanged?.();
    } catch (err) {
      setRemembered((prev) => ({ ...prev, [id]: !next }));
      toast.error(err instanceof Error ? err.message : "Couldn't update");
    }
  };

  if (loading) {
    return <Card className="mx-auto max-w-3xl rounded-3xl p-8 text-sm text-muted-foreground">Loading flashcards…</Card>;
  }

  if (loadError) {
    return (
      <Card className="mx-auto max-w-3xl space-y-3 rounded-3xl p-6">
        <p className="text-sm text-destructive">{loadError}</p>
        <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-foreground">
            {cards.length > 0 ? `Card ${index + 1} of ${cards.length}` : "0 cards"}
          </span>
          {cards.length > 0 && (
            <span className="text-muted-foreground">
              · {inReviewCount} of {cards.length} in review
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {cards.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-xl"
              disabled={addingAll || pending === 0}
              onClick={() => void addAll()}
            >
              <Check className="h-3.5 w-3.5" />
              {addingAll ? "Adding…" : pending === 0 ? "All in review" : `Add to review (${pending})`}
            </Button>
          )}
          <Button size="sm" variant="secondary" className="gap-1.5 rounded-xl" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add card
          </Button>
        </div>
      </div>

      {cards.length === 0 || !current ? (
        <Card className="rounded-3xl p-10 text-center">
          <p className="text-base font-semibold text-foreground">This deck has no cards yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add your own question and answer to start practicing.</p>
          <Button className="mt-4 gap-1.5 rounded-xl" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add first card
          </Button>
        </Card>
      ) : (
        <>
          {/* Layered stacked card deck */}
          <div className="relative pt-1 pb-3">
            {cards.length > 2 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 bottom-0 top-5 rounded-3xl border border-border/60 bg-card/60"
              />
            )}
            {cards.length > 1 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-1.5 top-3 rounded-3xl border border-border/80 bg-card/85 shadow-sm"
              />
            )}
            <Card
              className={cn(
                "relative flex min-h-72 flex-col justify-between rounded-3xl border-t-4 border-t-review-panel p-6 shadow-sm transition-colors sm:min-h-80 sm:p-8",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" className="rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wide">
                  {revealed ? "Answer" : "Question"}
                </Badge>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg"
                    aria-label="Edit card"
                    onClick={() => openEdit(current)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
                    aria-label="Delete card"
                    onClick={() => setConfirmDelete(current)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="my-6 space-y-4">
                <p className="text-xl font-bold leading-snug text-foreground sm:text-2xl">
                  {current.front}
                </p>
                {revealed && (
                  <div className="rounded-2xl border border-border bg-review-panel/50 p-4 sm:p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Answer</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-base leading-relaxed text-foreground sm:text-lg">
                      {current.back}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div className="flex items-center gap-2.5">
                  <Switch
                    id={`fc-rem-${current.id}`}
                    checked={!!remembered[current.id]}
                    onCheckedChange={(c) => void toggleRemember(current.id, c)}
                  />
                  <Label htmlFor={`fc-rem-${current.id}`} className="cursor-pointer text-sm">
                    {remembered[current.id] ? "In your reviews" : "Add to review"}
                  </Label>
                </div>
                <Button
                  variant={revealed ? "outline" : "default"}
                  className="gap-2 rounded-xl"
                  onClick={() => setRevealed((r) => !r)}
                >
                  {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {revealed ? "Hide answer" : "Reveal answer"}
                </Button>
              </div>
            </Card>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              className="gap-1.5 rounded-xl"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <span className="text-sm font-medium text-muted-foreground">
              {index + 1} / {cards.length}
            </span>
            <Button
              variant="outline"
              className="gap-1.5 rounded-xl"
              disabled={index >= cards.length - 1}
              onClick={() => goTo(index + 1)}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}

      <Dialog open={dialogMode !== null} onOpenChange={(o) => { if (!o) setDialogMode(null); }}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dialogMode === "edit" ? "Edit flashcard" : "Add a flashcard"}</DialogTitle>
            <DialogDescription>
              Write a clear question or prompt on the front and a concise answer on the back.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="fc-front">Front (question or concept)</Label>
              <Input
                id="fc-front"
                placeholder="Term, concept, or question"
                value={draft.front}
                onChange={(e) => setDraft((d) => ({ ...d, front: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fc-back">Back (answer)</Label>
              <Textarea
                id="fc-back"
                rows={4}
                placeholder="The explanation or answer"
                value={draft.back}
                onChange={(e) => setDraft((d) => ({ ...d, back: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogMode(null)} disabled={savingDraft}>Cancel</Button>
            <Button onClick={() => void saveDraft()} disabled={savingDraft}>
              {savingDraft ? "Saving…" : dialogMode === "edit" ? "Save changes" : "Add card"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete !== null} onOpenChange={(o) => { if (!o) setConfirmDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this flashcard?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the card from this deck and from your spaced review queue. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void runDelete()}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}