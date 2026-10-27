import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Heart, Loader2, MoreHorizontal, PenLine, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { AFFIRMATION_CATEGORIES } from "@/lib/mindset";
import { generateAffirmationsFromVideo, saveAffirmationDrafts } from "@/lib/affirmations.functions";
import { sourceType, SOURCE_TYPE_LABEL } from "@/lib/text-source";
import { cn } from "@/lib/utils";

export type Affirmation = { id: string; text: string; category: string; source: string; is_favorite: boolean; video_id: string | null };
export type SourceOption = { id: string; title: string | null; video_id: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function DialogIcon({ children }: { children: React.ReactNode }) {
  return <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">{children}</div>;
}

export function WriteOwnDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: (id: string) => void }) {
  const [text, setText] = useState("");
  const [theme, setTheme] = useState("none");
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const t = text.trim();
    if (!t) { setError("Write a few words first."); return; }
    if (t.length > 200) { setError("Keep it under 200 characters."); return; }
    if (busy) return;
    setBusy(true); setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error: e } = user
      ? await supabase.from("affirmations").insert({ user_id: user.id, text: t, category: theme === "none" ? "general" : theme, source: "custom", is_favorite: fav }).select("id").single()
      : { data: null, error: new Error("Sign in again") };
    setBusy(false);
    if (e || !data) { setError("Couldn't save your affirmation. Your words are still here, so try again."); return; }
    setText(""); setTheme("none"); setFav(false);
    onSaved(data.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
          <DialogIcon><PenLine className="h-5 w-5" /></DialogIcon>
          <div><DialogTitle className="text-xl">Write your own</DialogTitle><DialogDescription>A few words you want to carry with you.</DialogDescription></div>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="aff-text">Your affirmation</Label>
            <Textarea id="aff-text" value={text} maxLength={200} rows={3} aria-describedby="aff-help" aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(null); }} />
            <p id="aff-help" className="text-sm text-muted-foreground">Start with "I" and keep it kind and believable.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="aff-theme">Theme <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger id="aff-theme"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No theme</SelectItem>
                {AFFIRMATION_CATEGORIES.filter((c) => c !== "general").map((c) => <SelectItem key={c} value={c}>{cap(c)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="aff-fav" checked={fav} onCheckedChange={(v) => setFav(v === true)} />
            <Label htmlFor="aff-fav" className="flex items-center gap-1.5 font-normal"><Heart className="h-4 w-4" />Also save to favorites</Label>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 border-t border-border pt-4 sm:justify-between">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy || !text.trim()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save affirmation</Button>
          </DialogFooter>
          <p className="text-center text-xs text-muted-foreground">Saved to your collection. Only you can see it.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Draft = { text: string; on: boolean };

export function FromSourceDialog({ open, onOpenChange, sources, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; sources: SourceOption[]; onSaved: (ids: string[]) => void;
}) {
  const generate = useServerFn(generateAffirmationsFromVideo);
  const saveDrafts = useServerFn(saveAffirmationDrafts);
  const [source, setSource] = useState<SourceOption | null>(null);
  const [picking, setPicking] = useState(true);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState<"gen" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = drafts.filter((d) => d.on && d.text.trim());

  const pick = (s: SourceOption) => {
    if (s.id !== source?.id) setDrafts([]);
    setSource(s); setPicking(false); setError(null);
  };
  const create = async () => {
    if (!source || busy) return;
    setBusy("gen"); setError(null);
    try {
      const r = await generate({ data: { video_id: source.id } });
      setDrafts(r.drafts.map((text) => ({ text, on: true })));
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't create affirmations. Try again."); }
    finally { setBusy(null); }
  };
  const save = async () => {
    if (!source || busy || !selected.length) return;
    setBusy("save"); setError(null);
    try {
      const r = await saveDrafts({ data: { video_id: source.id, texts: selected.map((d) => d.text.trim()), favorite: fav } });
      onSaved(r.ids);
      setDrafts([]); setSource(null); setPicking(true); setFav(false);
      onOpenChange(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't save. Try again."); }
    finally { setBusy(null); }
  };
  const kind = (s: SourceOption) => SOURCE_TYPE_LABEL[sourceType(s.video_id)];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
          <DialogIcon><Sparkles className="h-5 w-5" /></DialogIcon>
          <div><DialogTitle className="text-xl">From something you learned</DialogTitle><DialogDescription>Turn a useful idea into words that encourage you.</DialogDescription></div>
        </DialogHeader>
        <section className="space-y-2">
          <h3 className="font-semibold">Your source</h3>
          {picking || !source ? (
            <Command className="rounded-lg border border-border">
              <CommandInput placeholder="Search your sources…" aria-label="Search your sources" />
              <CommandList className="max-h-56">
                <CommandEmpty>{sources.length ? "No sources match." : "Add a source to your Library first."}</CommandEmpty>
                <CommandGroup>
                  {sources.map((s) => (
                    <CommandItem key={s.id} value={`${s.title ?? "Untitled"} ${s.id}`} onSelect={() => pick(s)}>
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{s.title ?? "Untitled"}</span>
                      <span className="text-xs text-muted-foreground">{kind(s)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted"><FileText className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{source.title ?? "Untitled"}</p><p className="text-xs text-muted-foreground">{kind(source)} · From your library</p></div>
              <Button variant="link" size="sm" onClick={() => setPicking(true)} disabled={!!busy}>Change</Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground">Inspired by your source, not a direct quotation.</p>
        </section>

        {source && !picking && drafts.length === 0 && (
          <Button onClick={() => void create()} disabled={!!busy} className="w-full">
            {busy === "gen" ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : <><Sparkles className="h-4 w-4" />Create affirmations</>}
          </Button>
        )}

        {drafts.length > 0 && (
          <section className="space-y-3 border-t border-border pt-4">
            <div><h3 className="font-semibold">Choose what feels like you</h3><p className="text-sm text-muted-foreground">Select the ones you want to keep. You can edit the wording.</p></div>
            {drafts.map((d, i) => (
              <div key={i} className={cn("flex items-center gap-3 rounded-lg border p-3", d.on ? "border-primary/50 bg-secondary/60" : "border-border bg-card")}>
                <Checkbox checked={d.on} aria-label={`Keep suggestion ${i + 1}`} onCheckedChange={(v) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, on: v === true } : x)))} />
                <Textarea value={d.text} maxLength={200} rows={2} aria-label={`Suggestion ${i + 1} wording`} className="min-h-0 resize-none border-0 bg-transparent px-1 py-1 shadow-none focus-visible:ring-1"
                  onChange={(e) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                <PenLine className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <Checkbox id="src-fav" checked={fav} onCheckedChange={(v) => setFav(v === true)} />
              <Label htmlFor="src-fav" className="font-normal">Also save selected to favorites</Label>
            </div>
          </section>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2 border-t border-border pt-4 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={!!busy}>Cancel</Button>
          {drafts.length > 0 && (
            <Button onClick={() => void save()} disabled={!!busy || !selected.length}>
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}Save {selected.length} affirmation{selected.length === 1 ? "" : "s"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function FavoritesSheet({ open, onOpenChange, items, onShow, onToggleFavorite, onEdit, onDelete }: {
  open: boolean; onOpenChange: (o: boolean) => void; items: Affirmation[];
  onShow: (a: Affirmation) => void; onToggleFavorite: (a: Affirmation) => void;
  onEdit: (a: Affirmation, text: string) => Promise<boolean>; onDelete: (a: Affirmation) => void;
}) {
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [confirm, setConfirm] = useState<Affirmation | null>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader><SheetTitle>Your favorites</SheetTitle><SheetDescription>Tap one to see it again.</SheetDescription></SheetHeader>
        <ul className="mt-2 flex-1 space-y-2 overflow-y-auto">
          {items.length === 0 && (
            <li className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No favorites yet. Tap the heart on an affirmation to keep it here.</li>
          )}
          {items.map((a) => (
            <li key={a.id} className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
              {editing?.id === a.id ? (
                <form className="flex-1 space-y-2" onSubmit={async (e) => { e.preventDefault(); if (editing.text.trim() && await onEdit(a, editing.text.trim())) setEditing(null); }}>
                  <Textarea autoFocus aria-label="Edit wording" maxLength={200} value={editing.text} onChange={(e) => setEditing({ id: a.id, text: e.target.value })} />
                  <div className="flex gap-2"><Button size="sm" type="submit" disabled={!editing.text.trim()}>Save</Button><Button size="sm" variant="ghost" type="button" onClick={() => setEditing(null)}>Cancel</Button></div>
                </form>
              ) : (
                <button type="button" className="flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { onShow(a); onOpenChange(false); }}>
                  <p className="text-sm font-medium leading-snug text-foreground">{a.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{cap(a.category)}</p>
                </button>
              )}
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={a.is_favorite ? "Remove from favorites" : "Save to favorites"} aria-pressed={a.is_favorite} onClick={() => onToggleFavorite(a)}>
                <Heart className={cn("h-4 w-4", a.is_favorite && "fill-primary text-primary")} />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="More actions"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setEditing({ id: a.id, text: a.text })}>Edit wording</DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onSelect={() => setConfirm(a)}>Delete…</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
        <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Delete this affirmation?</AlertDialogTitle><AlertDialogDescription>"{confirm?.text}" will be removed from your collection.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (confirm) onDelete(confirm); setConfirm(null); }}>Delete</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
