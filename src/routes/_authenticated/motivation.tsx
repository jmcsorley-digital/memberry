import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Flame, Heart, Trash2, ExternalLink, Plus, Play } from "lucide-react";
import { toast } from "sonner";
import { clipEmbedUrl, detectPlatform } from "@/lib/mindset";

export const Route = createFileRoute("/_authenticated/motivation")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Motivation — Memberry" },
      { name: "description", content: "Save the clips and reels that fire you up." },
      { property: "og:title", content: "Motivation — Memberry" },
      { property: "og:description", content: "Save the clips and reels that fire you up." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MotivationPage,
});

type Clip = {
  id: string; url: string; platform: string; title: string | null; creator: string | null;
  takeaway: string | null; tags: string[]; is_favorite: boolean;
};

function MotivationPage() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [open, setOpen] = useState<Clip | null>(null);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ url: "", title: "", creator: "", takeaway: "", tags: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("motivation_clips")
      .select("id, url, platform, title, creator, takeaway, tags, is_favorite")
      .order("created_at", { ascending: false });
    setClips((data ?? []) as Clip[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const allTags = useMemo(() => Array.from(new Set(clips.flatMap((c) => c.tags))).sort(), [clips]);
  const visible = clips.filter((c) =>
    filter === "all" ? true : filter === "favorites" ? c.is_favorite : c.tags.includes(filter),
  );

  const save = async () => {
    const url = form.url.trim();
    if (!/^https?:\/\//i.test(url)) return toast.error("Paste a full link starting with https://");
    setSaving(true);
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) { setSaving(false); return; }
    const { error } = await supabase.from("motivation_clips").insert({
      user_id: uid,
      url,
      platform: detectPlatform(url),
      title: form.title.trim() || null,
      creator: form.creator.trim() || null,
      takeaway: form.takeaway.trim() || null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    setForm({ url: "", title: "", creator: "", takeaway: "", tags: "" });
    toast.success("Saved to your vault");
    load();
  };

  const toggleFav = async (c: Clip) => {
    setClips((xs) => xs.map((x) => (x.id === c.id ? { ...x, is_favorite: !x.is_favorite } : x)));
    await supabase.from("motivation_clips").update({ is_favorite: !c.is_favorite }).eq("id", c.id);
  };
  const remove = async (id: string) => {
    await supabase.from("motivation_clips").delete().eq("id", id);
    load();
  };

  const embed = open ? clipEmbedUrl(open.url) : null;

  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Save a clip</h2>
        <Input placeholder="Instagram, TikTok, or YouTube Shorts link" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Title (optional)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input placeholder="Creator (optional)" value={form.creator} onChange={(e) => setForm({ ...form, creator: e.target.value })} />
        </div>
        <Textarea rows={2} placeholder="The line that hit you — your takeaway" value={form.takeaway} onChange={(e) => setForm({ ...form, takeaway: e.target.value })} />
        <div className="flex gap-2">
          <Input placeholder="Tags, comma separated (e.g. discipline, mornings)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
          <Button onClick={save} disabled={saving || !form.url.trim()}>{saving ? "Saving…" : "Save"}</Button>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {["all", "favorites", ...allTags].map((t) => (
          <Button key={t} size="sm" variant={filter === t ? "default" : "outline"} onClick={() => setFilter(t)} className="capitalize">{t}</Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          <Flame className="mx-auto mb-3 h-8 w-8" />
          Nothing here yet. Save a reel or short that fires you up.
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <Card key={c.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.title ?? "Untitled clip"}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.creator ?? c.platform}</p>
                </div>
                <Badge variant="secondary" className="capitalize">{c.platform}</Badge>
              </div>
              {c.takeaway && <blockquote className="border-l-2 border-primary pl-3 text-sm italic">{c.takeaway}</blockquote>}
              {c.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}</div>
              )}
              <div className="mt-auto flex items-center justify-between">
                <Button size="sm" variant="outline" className="gap-1" onClick={() => setOpen(c)}><Play className="h-3.5 w-3.5" /> Watch</Button>
                <div className="flex">
                  <Button size="icon" variant="ghost" onClick={() => toggleFav(c)} aria-label="Favorite">
                    <Heart className={c.is_favorite ? "h-4 w-4 fill-primary text-primary" : "h-4 w-4"} />
                  </Button>
                  <Button size="icon" variant="ghost" asChild aria-label="Open original">
                    <a href={c.url} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(c.id)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{open?.title ?? "Clip"}</DialogTitle></DialogHeader>
          {embed ? (
            <iframe src={embed} className="h-[600px] w-full rounded-md border-0" allow="autoplay; encrypted-media" allowFullScreen title="Clip" />
          ) : (
            <a href={open?.url} target="_blank" rel="noreferrer" className="text-primary underline">Open the original post</a>
          )}
          {open?.takeaway && <p className="text-sm italic">{open.takeaway}</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
