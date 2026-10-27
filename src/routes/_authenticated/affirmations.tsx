import { playSound } from "@/lib/sound";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ArrowRight, Heart, PenLine, Quote, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { STARTER_AFFIRMATIONS, dailyShuffle, localDayKey } from "@/lib/mindset";
import { cn } from "@/lib/utils";
import reading from "@/assets/memberry-reading.png.asset.json";
import { FavoritesSheet, FromSourceDialog, WriteOwnDialog, type Affirmation, type SourceOption } from "@/components/affirmations/affirmation-dialogs";

export const Route = createFileRoute("/_authenticated/affirmations")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Affirmations — Memberry" },
      { name: "description", content: "A moment for yourself: one affirmation at a time, grounded in what you learn." },
      { property: "og:title", content: "Affirmations — Memberry" },
      { property: "og:description", content: "One affirmation at a time, grounded in what you learn." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AffirmationsPage,
});

const KEY = ["affirmations", "list"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

async function loadAffirmations(): Promise<Affirmation[]> {
  const { data, error } = await supabase.from("affirmations").select("id, text, category, source, is_favorite, video_id").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Affirmation[];
}
async function loadSources(): Promise<SourceOption[]> {
  const { data, error } = await supabase.from("videos").select("id, title, video_id").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function AffirmationsPage() {
  const qc = useQueryClient();
  const listQ = useQuery({ queryKey: KEY, queryFn: loadAffirmations });
  const sourcesQ = useQuery({ queryKey: ["affirmations", "sources"], queryFn: loadSources });
  const items = listQ.data ?? [];
  const [seedUser, setSeedUser] = useState("");
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSeedUser(data.session?.user.id ?? "")); }, []);
  const [dayKey, setDayKey] = useState(() => localDayKey());
  useEffect(() => { const t = setInterval(() => setDayKey(localDayKey()), 60_000); return () => clearInterval(t); }, []);
  const ordered = useMemo(() => dailyShuffle(items, seedUser), [items, seedUser, dayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [favOpen, setFavOpen] = useState(false);
  const [writeOpen, setWriteOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [pendingShow, setPendingShow] = useState<string | null>(null);
  const [addingStarter, setAddingStarter] = useState(false);

  useEffect(() => {
    if (!seedUser) return;
    if (pendingShow && items.some((a) => a.id === pendingShow)) { show(pendingShow); setPendingShow(null); return; }
    if (items.length && (!currentId || !items.some((a) => a.id === currentId))) setCurrentId(ordered[0]?.id ?? null);
  }, [items, seedUser]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = items.find((a) => a.id === currentId) ?? null;
  const favorites = useMemo(() => items.filter((a) => a.is_favorite), [items]);
  const sourceTitle = current?.video_id ? sourcesQ.data?.find((s) => s.id === current.video_id)?.title : null;
  const attribution = current ? (sourceTitle ? `Inspired by ${sourceTitle}` : current.source === "starter" ? "Starter collection" : "From your collection") : "";

  const show = (id: string) => { if (currentId) setHistory((h) => [...h.slice(-20), currentId]); setCurrentId(id); };
  const next = () => {
    if (items.length < 2) return;
    const i = ordered.findIndex((a) => a.id === currentId);
    show(ordered[(i + 1) % ordered.length].id);
  };
  const prev = () => {
    const h = [...history];
    let id = h.pop();
    while (id && !items.some((a) => a.id === id)) id = h.pop();
    setHistory(h);
    if (id) setCurrentId(id);
  };

  // Arrow keys, but never while typing or inside a dialog.
  const anyDialog = favOpen || writeOpen || sourceOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyDialog || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.closest("[role=dialog]"))) return;
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const patch = (id: string, change: Partial<Affirmation> | null) =>
    qc.setQueryData<Affirmation[]>(KEY, (old) => (old ?? []).flatMap((a) => (a.id !== id ? [a] : change ? [{ ...a, ...change }] : [])));

  const toggleFavorite = async (a: Affirmation) => {
    const to = !a.is_favorite;
    patch(a.id, { is_favorite: to });
    const { error } = await supabase.from("affirmations").update({ is_favorite: to }).eq("id", a.id);
    if (error) { patch(a.id, { is_favorite: !to }); toast.error("Couldn't update favorites. Try again."); return; }
    if (to) playSound("favorite", `favorite:${a.id}:${Date.now()}`);
  };
  const editText = async (a: Affirmation, text: string) => {
    const { error } = await supabase.from("affirmations").update({ text }).eq("id", a.id);
    if (error) { toast.error("Couldn't save the new wording."); return false; }
    patch(a.id, { text });
    return true;
  };
  const remove = async (a: Affirmation) => {
    const { error } = await supabase.from("affirmations").delete().eq("id", a.id);
    if (error) { toast.error("Couldn't delete it. Try again."); return; }
    patch(a.id, null);
  };
  const addStarter = async () => {
    setAddingStarter(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = user ? await supabase.from("affirmations").insert(STARTER_AFFIRMATIONS.map((a) => ({ ...a, user_id: user.id, source: "starter" }))) : { error: true };
    setAddingStarter(false);
    if (error) { toast.error("Couldn't add the starter pack."); return; }
    await qc.invalidateQueries({ queryKey: KEY });
  };
  const savedNew = async (ids: string[]) => {
    setPendingShow(ids[0] ?? null);
    await qc.invalidateQueries({ queryKey: KEY });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">A moment for yourself.</h1>
          <p className="mt-2 text-lg text-muted-foreground sm:text-2xl">Pause. Take it in. Carry it with you.</p>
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
        {listQ.isPending ? (
          <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="mx-auto h-8 w-28 rounded-full" /><Skeleton className="h-24 w-full" /></div>
        ) : listQ.isError ? (
          <p className="text-center text-muted-foreground">Couldn't load your affirmations. <Button variant="link" onClick={() => void listQ.refetch()}>Try again</Button></p>
        ) : !current ? (
          <div className="relative mx-auto max-w-xl space-y-4 text-center">
            <p className="text-xl font-semibold text-foreground">Your collection is empty.</p>
            <p className="text-muted-foreground">Start with a few kind words, or add our starter pack.</p>
            <Button onClick={() => void addStarter()} disabled={addingStarter}>{addingStarter ? "Adding…" : "Add starter pack"}</Button>
          </div>
        ) : (
          <div key={current.id} className="relative mx-auto flex max-w-2xl flex-col items-center gap-5 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
            <span className="rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-primary">{cap(current.category)}</span>
            <Quote className="h-8 w-8 text-primary" aria-hidden />
            <blockquote className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl">{current.text}</blockquote>
            <p className="text-sm text-muted-foreground">{attribution}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Button variant="outline" size="lg" className="h-12 gap-2 rounded-xl bg-card px-6" aria-pressed={current.is_favorite} onClick={() => void toggleFavorite(current)}>
                <Heart className={cn("h-5 w-5", current.is_favorite && "fill-primary text-primary")} />{current.is_favorite ? "Saved" : "Save to favorites"}
              </Button>
              <Button size="lg" className="h-12 gap-2 rounded-xl px-6" onClick={next} disabled={items.length < 2}>Next affirmation<ArrowRight className="h-5 w-5" /></Button>
            </div>
          </div>
        )}
      </section>

      <div className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">Make it personal</p>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-6">
          <Button variant="ghost" className="gap-2 text-base" onClick={() => setWriteOpen(true)}><PenLine className="h-5 w-5" />Write your own</Button>
          <span aria-hidden className="hidden h-6 w-px bg-border sm:block" />
          <Button variant="ghost" className="gap-2 text-base" onClick={() => setSourceOpen(true)}><Sparkles className="h-5 w-5" />From a source</Button>
        </div>
        {items.length > 1 && (
          <div className="flex items-center justify-center gap-4 pt-2 text-sm">
            <Button variant="link" size="sm" className="text-muted-foreground" onClick={prev} disabled={!history.length}><ArrowLeft className="h-4 w-4" />Previous</Button>
            <Button variant="link" size="sm" className="text-muted-foreground" onClick={next}>Next<ArrowRight className="h-4 w-4" /></Button>
          </div>
        )}
      </div>

      <FavoritesSheet open={favOpen} onOpenChange={setFavOpen} items={favorites} onShow={(a) => show(a.id)} onToggleFavorite={(a) => void toggleFavorite(a)} onEdit={editText} onDelete={(a) => void remove(a)} />
      <WriteOwnDialog open={writeOpen} onOpenChange={setWriteOpen} onSaved={(id) => void savedNew([id])} />
      <FromSourceDialog open={sourceOpen} onOpenChange={setSourceOpen} sources={sourcesQ.data ?? []} onSaved={(ids) => void savedNew(ids)} />
    </div>
  );
}
