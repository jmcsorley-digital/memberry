import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Heart, Loader2, PenLine, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { MOTIVATION_THEMES, reminderText, type Reminder } from "@/lib/motivation";
import { generateMotivationFromSource, saveMotivationDrafts } from "@/lib/motivation.functions";
import type { SourceOption } from "@/components/affirmations/affirmation-dialogs";
import { sourceType, SOURCE_TYPE_LABEL } from "@/lib/text-source";
import { cn } from "@/lib/utils";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const MAX = 220;

function DialogIcon({ children }: { children: React.ReactNode }) {
  return <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">{children}</div>;
}

/** Create a new reminder, or edit an existing one when `editing` is set. */
export function ReminderDialog({ open, onOpenChange, editing, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; editing: Reminder | null; onSaved: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [theme, setTheme] = useState("none");
  const [link, setLink] = useState("");
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setText(editing.takeaway ?? ""); setTheme(editing.tags[0] ?? "none"); setLink(editing.video_id ? "" : editing.url ?? ""); setFav(editing.is_favorite);
    }
  }, [open, editing]);

  const save = async () => {
    const t = text.trim();
    if (!t) { setError("Write a few words first."); return; }
    if (t.length > MAX) { setError(`Keep it under ${MAX} characters.`); return; }
    const l = link.trim();
    if (l && !/^https?:\/\//i.test(l)) { setError("Source links need to start with http:// or https://"); return; }
    if (busy) return;
    setBusy(true); setError(null);
    const tags = theme === "none" ? [] : [theme];
    let id: string | null = null;
    if (editing) {
      const restTags = editing.tags.slice(1);
      const patch: { takeaway: string; tags: string[]; url?: string } = { takeaway: t, tags: [...tags, ...restTags.filter((x) => !tags.includes(x))] };
      if (!editing.video_id) patch.url = l;
      const { error: e } = await supabase.from("motivation_clips").update(patch).eq("id", editing.id);
      if (!e) id = editing.id;
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error: e } = user
        ? await supabase.from("motivation_clips").insert({ user_id: user.id, takeaway: t, tags, url: l, platform: l ? "link" : "note", is_favorite: fav }).select("id").single()
        : { data: null, error: new Error("Sign in again") };
      if (!e && data) id = data.id;
    }
    setBusy(false);
    if (!id) { setError("Couldn't save your reminder. Your words are still here, so try again."); return; }
    if (!editing) { setText(""); setTheme("none"); setLink(""); setFav(false); }
    onSaved(id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
          <DialogIcon><PenLine className="h-5 w-5" /></DialogIcon>
          <div>
            <DialogTitle className="text-xl">{editing ? (editing.takeaway ? "Edit reminder" : "Add a takeaway") : "Write your own"}</DialogTitle>
            <DialogDescription>{editing && !editing.takeaway ? `What did ${editing.title ? `"${editing.title}"` : "this"} remind you to do?` : "A few words to help you take the next step."}</DialogDescription>
          </div>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="mot-text">Your reminder</Label>
            <Textarea id="mot-text" value={text} maxLength={MAX} rows={3} aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(null); }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mot-theme">Theme <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger id="mot-theme"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No theme</SelectItem>
                {Array.from(new Set([...MOTIVATION_THEMES, ...(editing?.tags[0] ? [editing.tags[0]] : [])])).map((c) => <SelectItem key={c} value={c}>{cap(c)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {!editing?.video_id && (
            <div className="space-y-1.5">
              <Label htmlFor="mot-link">Source link <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Input id="mot-link" type="url" inputMode="url" placeholder="https://" value={link} onChange={(e) => { setLink(e.target.value); setError(null); }} />
            </div>
          )}
          {!editing && (
            <div className="flex items-center gap-2">
              <Checkbox id="mot-fav" checked={fav} onCheckedChange={(v) => setFav(v === true)} />
              <Label htmlFor="mot-fav" className="flex items-center gap-1.5 font-normal"><Heart className="h-4 w-4" />Also save to favorites</Label>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 border-t border-border pt-4 sm:justify-between">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy || !text.trim()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save reminder</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Draft = { text: string; on: boolean };

export function MotivationFromSourceDialog({ open, onOpenChange, sources, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; sources: SourceOption[]; onSaved: (ids: string[]) => void;
}) {
  const generate = useServerFn(generateMotivationFromSource);
  const saveDrafts = useServerFn(saveMotivationDrafts);
  const [source, setSource] = useState<SourceOption | null>(null);
  const [picking, setPicking] = useState(true);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState<"gen" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = drafts.filter((d) => d.on && d.text.trim());
  const kind = (s: SourceOption) => SOURCE_TYPE_LABEL[sourceType(s.video_id)];

  const pick = (s: SourceOption) => { if (s.id !== source?.id) setDrafts([]); setSource(s); setPicking(false); setError(null); };
  const create = async () => {
    if (!source || busy) return;
    setBusy("gen"); setError(null);
    try { const r = await generate({ data: { video_id: source.id } }); setDrafts(r.drafts.map((text) => ({ text, on: true }))); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't create reminders. Try again."); }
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

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
          <DialogIcon><Sparkles className="h-5 w-5" /></DialogIcon>
          <div><DialogTitle className="text-xl">From something you learned</DialogTitle><DialogDescription>Turn a useful idea into a nudge to act.</DialogDescription></div>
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
            {busy === "gen" ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : <><Sparkles className="h-4 w-4" />Create reminders</>}
          </Button>
        )}

        {drafts.length > 0 && (
          <section className="space-y-3 border-t border-border pt-4">
            <div><h3 className="font-semibold">Choose what moves you</h3><p className="text-sm text-muted-foreground">Select the ones you want to keep. You can edit the wording.</p></div>
            {drafts.map((d, i) => (
              <div key={i} className={cn("flex items-center gap-3 rounded-lg border p-3", d.on ? "border-primary/50 bg-secondary/60" : "border-border bg-card")}>
                <Checkbox checked={d.on} aria-label={`Keep suggestion ${i + 1}`} onCheckedChange={(v) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, on: v === true } : x)))} />
                <Textarea value={d.text} maxLength={MAX} rows={2} aria-label={`Suggestion ${i + 1} wording`} className="min-h-0 resize-none border-0 bg-transparent px-1 py-1 shadow-none focus-visible:ring-1"
                  onChange={(e) => setDrafts((ds) => ds.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
              </div>
            ))}
            <div className="flex items-center gap-2">
              <Checkbox id="mot-src-fav" checked={fav} onCheckedChange={(v) => setFav(v === true)} />
              <Label htmlFor="mot-src-fav" className="font-normal">Also save selected to favorites</Label>
            </div>
          </section>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2 border-t border-border pt-4 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={!!busy}>Cancel</Button>
          {drafts.length > 0 && (
            <Button onClick={() => void save()} disabled={!!busy || !selected.length}>
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}Save {selected.length} reminder{selected.length === 1 ? "" : "s"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MotivationFavoritesSheet({ open, onOpenChange, items, onShow, onToggleFavorite }: {
  open: boolean; onOpenChange: (o: boolean) => void; items: Reminder[];
  onShow: (r: Reminder) => void; onToggleFavorite: (r: Reminder) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader><SheetTitle>Your favorites</SheetTitle><SheetDescription>Tap one to see it again.</SheetDescription></SheetHeader>
        <ul className="mt-2 flex-1 space-y-2 overflow-y-auto">
          {items.length === 0 && (
            <li className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No favorites yet. Tap the heart on a reminder to keep it here.</li>
          )}
          {items.map((r) => (
            <li key={r.id} className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
              <button type="button" className="flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { onShow(r); onOpenChange(false); }}>
                <p className="text-sm font-medium leading-snug text-foreground">{reminderText(r) ?? (r.title ? `${r.title} (no takeaway yet)` : "No takeaway yet")}</p>
                {r.tags[0] && <p className="mt-1 text-xs text-muted-foreground">{cap(r.tags[0])}</p>}
              </button>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Remove from favorites" aria-pressed={r.is_favorite} onClick={() => onToggleFavorite(r)}>
                <Heart className={cn("h-4 w-4", r.is_favorite && "fill-primary text-primary")} />
              </Button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
