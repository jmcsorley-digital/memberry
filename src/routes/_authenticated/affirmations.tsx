import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Heart, Shuffle, Trash2, Sparkles, Plus, Quote } from "lucide-react";
import { toast } from "sonner";
import { AFFIRMATION_CATEGORIES, STARTER_AFFIRMATIONS, pickDaily } from "@/lib/mindset";
import { generateAffirmationsFromVideo } from "@/lib/affirmations.functions";

export const Route = createFileRoute("/_authenticated/affirmations")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Affirmations — Memberry" },
      { name: "description", content: "Daily affirmations grounded in what you learn." },
      { property: "og:title", content: "Affirmations — Memberry" },
      { property: "og:description", content: "Daily affirmations grounded in what you learn." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AffirmationsPage,
});

type Affirmation = { id: string; text: string; category: string; source: string; is_favorite: boolean };

function AffirmationsPage() {
  const [items, setItems] = useState<Affirmation[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState<Affirmation | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [text, setText] = useState("");
  const [category, setCategory] = useState("general");
  const [videos, setVideos] = useState<{ id: string; title: string | null }[]>([]);
  const [videoId, setVideoId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("affirmations")
      .select("id, text, category, source, is_favorite")
      .order("created_at", { ascending: false });
    setItems((data ?? []) as Affirmation[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    supabase.from("videos").select("id, title").order("created_at", { ascending: false })
      .then(({ data }) => setVideos(data ?? []));
  }, [load]);

  useEffect(() => {
    if (!current && items.length) setCurrent(pickDaily(items));
  }, [items, current]);

  const visible = useMemo(
    () => items.filter((a) => filter === "all" || (filter === "favorites" ? a.is_favorite : a.category === filter)),
    [items, filter],
  );

  const userId = async () => (await supabase.auth.getUser()).data.user?.id;

  const addStarter = async () => {
    const uid = await userId(); if (!uid) return;
    const { error } = await supabase.from("affirmations").insert(
      STARTER_AFFIRMATIONS.map((a) => ({ ...a, user_id: uid, source: "starter" })),
    );
    if (error) return toast.error(error.message);
    toast.success("Starter pack added");
    load();
  };

  const add = async () => {
    const t = text.trim(); if (!t) return;
    const uid = await userId(); if (!uid) return;
    const { error } = await supabase.from("affirmations").insert({ user_id: uid, text: t, category });
    if (error) return toast.error(error.message);
    setText("");
    load();
  };

  const toggleFav = async (a: Affirmation) => {
    setItems((xs) => xs.map((x) => (x.id === a.id ? { ...x, is_favorite: !x.is_favorite } : x)));
    if (current?.id === a.id) setCurrent({ ...a, is_favorite: !a.is_favorite });
    await supabase.from("affirmations").update({ is_favorite: !a.is_favorite }).eq("id", a.id);
  };

  const remove = async (id: string) => {
    await supabase.from("affirmations").delete().eq("id", id);
    if (current?.id === id) setCurrent(null);
    load();
  };

  const shuffle = () => {
    const pool = items.filter((a) => a.id !== current?.id);
    if (pool.length) setCurrent(pool[Math.floor(Math.random() * pool.length)]);
  };

  const fromVideo = async () => {
    if (!videoId) return;
    setBusy(true);
    try {
      const res = await generateAffirmationsFromVideo({ data: { video_id: videoId } });
      toast.success(`Added ${res.affirmations.length} affirmations`);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-accent p-10 text-center">
        <Quote className="mx-auto mb-4 h-8 w-8 text-primary/60" />
        {current ? (
          <>
            <p className="mx-auto max-w-2xl text-2xl font-medium leading-snug sm:text-3xl">{current.text}</p>
            <div className="mt-6 flex justify-center gap-2">
              <Button variant="outline" onClick={() => toggleFav(current)} className="gap-2">
                <Heart className={current.is_favorite ? "h-4 w-4 fill-primary text-primary" : "h-4 w-4"} />
                {current.is_favorite ? "Favorited" : "Favorite"}
              </Button>
              <Button variant="outline" onClick={shuffle} className="gap-2" disabled={items.length < 2}>
                <Shuffle className="h-4 w-4" /> Another
              </Button>
            </div>
          </>
        ) : loaded ? (
          <div className="space-y-4">
            <p className="text-lg text-muted-foreground">No affirmations yet.</p>
            <Button onClick={addStarter} className="gap-2"><Plus className="h-4 w-4" /> Add starter pack</Button>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Write your own</h2>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="I am..." rows={2} />
          <div className="flex gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-40" aria-label="Affirmation category"><SelectValue /></SelectTrigger>
              <SelectContent>
                {AFFIRMATION_CATEGORIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={add} disabled={!text.trim()}>Add</Button>
          </div>
        </Card>
        <Card className="space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary" /> From something you learned</h2>
          <p className="text-sm text-muted-foreground">Turn a lesson into 3 personal affirmations.</p>
          <div className="flex gap-2">
            <Select value={videoId} onValueChange={setVideoId}>
              <SelectTrigger className="flex-1" aria-label="Source to turn into affirmations"><SelectValue placeholder="Pick a source" /></SelectTrigger>
              <SelectContent>
                {videos.map((v) => <SelectItem key={v.id} value={v.id}>{v.title ?? "Untitled"}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={fromVideo} disabled={!videoId || busy}>{busy ? "Creating…" : "Create"}</Button>
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {["all", "favorites", ...AFFIRMATION_CATEGORIES].map((c) => (
            <Button key={c} size="sm" variant={filter === c ? "default" : "outline"} onClick={() => setFilter(c)} className="capitalize">
              {c}
            </Button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((a) => (
            <Card key={a.id} className="flex flex-col justify-between gap-3 p-4">
              <p className="text-sm leading-relaxed">{a.text}</p>
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <Badge variant="secondary" className="capitalize">{a.category}</Badge>
                  {a.source === "ai" && <Badge variant="outline">From your library</Badge>}
                </div>
                <div className="flex">
                  <Button size="icon" variant="ghost" onClick={() => toggleFav(a)} aria-label="Favorite">
                    <Heart className={a.is_favorite ? "h-4 w-4 fill-primary text-primary" : "h-4 w-4"} />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(a.id)} aria-label="Delete">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
