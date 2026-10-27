import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ArrowRight, ExternalLink, Heart, MoreHorizontal, PenLine, Quote, Sparkles, Sprout } from "lucide-react";
import { toast } from "sonner";
import { dailyShuffle, localDayKey } from "@/lib/mindset";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { reminderLink, reminderText, type Reminder } from "@/lib/motivation";
import reading from "@/assets/memberry-reading.png.asset.json";
import type { SourceOption } from "@/components/affirmations/affirmation-dialogs";
import { MotivationFavoritesSheet, MotivationFromSourceDialog, ReminderDialog } from "@/components/motivation/motivation-dialogs";

export const Route = createFileRoute("/_authenticated/motivation")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Motivation — Memberry" },
      { name: "description", content: "A little spark: one motivational reminder at a time to help you take the next step." },
      { property: "og:title", content: "Motivation — Memberry" },
      { property: "og:description", content: "One motivational reminder at a time to help you take the next step." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MotivationPage,
});

const KEY = ["motivation", "list"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

async function loadReminders(): Promise<Reminder[]> {
  const { data, error } = await supabase.from("motivation_clips")
    .select("id, url, platform, title, creator, takeaway, tags, is_favorite, video_id").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Reminder[];
}
async function loadSources(): Promise<SourceOption[]> {
  const { data, error } = await supabase.from("videos").select("id, title, video_id").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function MotivationPage() {
  const qc = useQueryClient();
  const listQ = useQuery({ queryKey: KEY, queryFn: loadReminders });
  const sourcesQ = useQuery({ queryKey: ["motivation", "sources"], queryFn: loadSources });
  const items = listQ.data ?? [];
  const [seedUser, setSeedUser] = useState("");
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSeedUser(data.session?.user.id ?? "")); }, []);
  const [dayKey, setDayKey] = useState(() => localDayKey());
  useEffect(() => { const t = setInterval(() => setDayKey(localDayKey()), 60_000); return () => clearInterval(t); }, []);
  const ordered = useMemo(() => dailyShuffle(items, seedUser), [items, seedUser, dayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [favOpen, setFavOpen] = useState(false);
  const [writeOpen, setWriteOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingShow, setPendingShow] = useState<string | null>(null);
  const [favBusy, setFavBusy] = useState(false);

  useEffect(() => {
    if (!seedUser) return;
    if (pendingShow && items.some((r) => r.id === pendingShow)) { setCurrentId(pendingShow); setPendingShow(null); return; }
    if (items.length && (!currentId || !items.some((r) => r.id === currentId))) setCurrentId(ordered[0]?.id ?? null);
  }, [items, seedUser]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = items.find((r) => r.id === currentId) ?? null;
  const favorites = useMemo(() => items.filter((r) => r.is_favorite), [items]);
  const text = current ? reminderText(current) : null;
  const link = current ? reminderLink(current) : null;
  const sourceTitle = current?.video_id ? sourcesQ.data?.find((s) => s.id === current.video_id)?.title ?? current.title : null;
  const attribution = current ? (current.video_id ? `Inspired by ${sourceTitle ?? "one of your sources"}` : current.creator ? `Saved from ${current.creator}` : "From your saved reminders") : "";

  const next = () => {
    if (items.length < 2) return;
    const i = ordered.findIndex((r) => r.id === currentId);
    setCurrentId(ordered[(i + 1) % ordered.length].id);
  };

  const anyDialog = favOpen || writeOpen || sourceOpen || confirmDelete;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyDialog || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.closest("[role=dialog]"))) return;
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const patch = (id: string, change: Partial<Reminder> | null) =>
    qc.setQueryData<Reminder[]>(KEY, (old) => (old ?? []).flatMap((r) => (r.id !== id ? [r] : change ? [{ ...r, ...change }] : [])));

  const toggleFavorite = async (r: Reminder) => {
    if (favBusy) return;
    const to = !r.is_favorite;
    setFavBusy(true);
    patch(r.id, { is_favorite: to });
    const { error } = await supabase.from("motivation_clips").update({ is_favorite: to }).eq("id", r.id);
    setFavBusy(false);
    if (error) { patch(r.id, { is_favorite: !to }); toast.error("Couldn't update favorites. Try again."); return; }
    if (to) playSound("favorite", `motivation-favorite:${r.id}:${Date.now()}`);
  };
  const remove = async (r: Reminder) => {
    const { error } = await supabase.from("motivation_clips").delete().eq("id", r.id);
    if (error) { toast.error("Couldn't delete it. Try again."); return; }
    patch(r.id, null);
  };
  const savedNew = async (ids: string[]) => { setPendingShow(ids[0] ?? null); await qc.invalidateQueries({ queryKey: KEY }); };
  const openWrite = (r: Reminder | null) => { setEditing(r); setWriteOpen(true); };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">A little spark. A fresh start.</h1>
          <p className="mt-2 text-lg text-muted-foreground sm:text-2xl">A few words to help you take the next step.</p>
        </div>
        <Button variant="outline" className="h-11 gap-2 rounded-2xl bg-card px-4 shadow-sm" onClick={() => setFavOpen(true)}>
          <Heart className="h-5 w-5" />Your favorites
          <span className="rounded-md bg-secondary px-1.5 text-sm font-semibold text-primary">{favorites.length}</span>
        </Button>
      </header>

      <section aria-live="polite" className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-secondary/70 via-card to-accent/40 px-6 py-12 shadow-sm sm:px-12 sm:py-16">
        <div aria-hidden className="pointer-events-none absolute -left-16 bottom-0 hidden h-64 w-64 rounded-full bg-primary/5 blur-2xl sm:block" />
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 hidden h-56 w-56 rounded-full bg-accent/40 blur-2xl sm:block" />
        <img src={reading.url} alt="" aria-hidden className="pointer-events-none absolute bottom-6 right-6 hidden h-32 w-auto opacity-90 md:block xl:h-48" />
        {current && (
          <div className="absolute right-4 top-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-10 w-10 rounded-xl bg-card" aria-label="Reminder actions"><MoreHorizontal className="h-5 w-5" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openWrite(current)}>{text ? "Edit reminder" : "Add a takeaway"}</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onSelect={() => setConfirmDelete(true)}>Delete…</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        {listQ.isPending ? (
          <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="mx-auto h-8 w-28 rounded-full" /><Skeleton className="h-24 w-full" /></div>
        ) : listQ.isError ? (
          <p className="text-center text-muted-foreground">Couldn't load your reminders. <Button variant="link" onClick={() => void listQ.refetch()}>Try again</Button></p>
        ) : !current ? (
          <div className="relative mx-auto max-w-xl space-y-4 text-center">
            <p className="text-xl font-semibold text-foreground">No reminders yet.</p>
            <p className="text-muted-foreground">Write something that gets you moving, or draw a few from a source you've studied.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => openWrite(null)}><PenLine className="h-4 w-4" />Write your own</Button>
              <Button variant="outline" className="bg-card" onClick={() => setSourceOpen(true)}><Sparkles className="h-4 w-4" />From a source</Button>
            </div>
          </div>
        ) : (
          <div key={current.id} className="relative mx-auto flex max-w-2xl flex-col items-center gap-5 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
            {current.tags[0] && <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-primary"><Sprout className="h-4 w-4" aria-hidden />{cap(current.tags[0])}</span>}
            <Quote className="h-8 w-8 text-primary" aria-hidden />
            {text ? (
              <blockquote className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">{text}</blockquote>
            ) : (
              <div className="space-y-3">
                <p className="text-2xl font-bold text-foreground">{current.title ?? "A saved clip"}</p>
                <p className="text-muted-foreground">This one doesn't have a takeaway yet.</p>
                <Button variant="outline" className="bg-card" onClick={() => openWrite(current)}><PenLine className="h-4 w-4" />Add a takeaway</Button>
              </div>
            )}
            <p className="text-sm text-muted-foreground">{attribution}</p>
            {link?.kind === "internal" && <Link to="/videos/$id" params={{ id: link.id }} className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">View source</Link>}
            {link?.kind === "external" && (
              <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
                View source<ExternalLink className="h-3.5 w-3.5" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Button variant="outline" size="lg" className="h-12 gap-2 rounded-xl bg-card px-6" aria-pressed={current.is_favorite} disabled={favBusy} onClick={() => void toggleFavorite(current)}>
                <Heart className={cn("h-5 w-5", current.is_favorite && "fill-primary text-primary")} />{current.is_favorite ? "Saved" : "Save to favorites"}
              </Button>
              <Button size="lg" className="h-12 gap-2 rounded-xl px-6" onClick={next} disabled={items.length < 2}>Next reminder<ArrowRight className="h-5 w-5" /></Button>
            </div>
          </div>
        )}
      </section>

      {current && (
        <div className="space-y-3 text-center">
          <p className="text-sm text-muted-foreground">Keep what moves you.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-6">
            <Button variant="ghost" className="gap-2 text-base" onClick={() => openWrite(null)}><PenLine className="h-5 w-5" />Write your own</Button>
            <span aria-hidden className="hidden h-6 w-px bg-border sm:block" />
            <Button variant="ghost" className="gap-2 text-base" onClick={() => setSourceOpen(true)}><Sparkles className="h-5 w-5" />From a source</Button>
          </div>
        </div>
      )}

      <MotivationFavoritesSheet open={favOpen} onOpenChange={setFavOpen} items={favorites} onShow={(r) => setCurrentId(r.id)} onToggleFavorite={(r) => void toggleFavorite(r)} />
      <ReminderDialog open={writeOpen} onOpenChange={setWriteOpen} editing={editing} onSaved={(id) => void savedNew([id])} />
      <MotivationFromSourceDialog open={sourceOpen} onOpenChange={setSourceOpen} sources={sourcesQ.data ?? []} onSaved={(ids) => void savedNew(ids)} />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this reminder?</AlertDialogTitle><AlertDialogDescription>It will be removed from your Motivation collection. This can't be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (current) void remove(current); }}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
