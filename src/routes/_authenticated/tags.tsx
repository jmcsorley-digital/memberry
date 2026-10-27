import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tag as TagIcon, Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { PERSONAL_TAGS, PROFESSIONAL_TAGS, slugify } from "@/lib/onboarding-tags";

export const Route = createFileRoute("/_authenticated/tags")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Manage tags — Memberry" }, { name: "description", content: "Organize your Memberry library with study topic tags." },
    { property: "og:title", content: "Manage tags — Memberry" }, { property: "og:description", content: "Manage the topic tags for your learning sources." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: TagsPage,
});

type TagWithVideos = {
  id: string;
  label: string;
  slug: string;
  videos: { id: string; title: string | null }[];
};

function TagsPage() {
  const [tags, setTags] = useState<TagWithVideos[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");

  const load = useCallback(async () => {
    const { data: tRows } = await supabase.from("tags").select("id, label, slug").order("label");
    const list: TagWithVideos[] = [];
    for (const t of tRows ?? []) {
      const { data: vt } = await supabase
        .from("video_tags")
        .select("videos(id, title)")
        .eq("tag_id", t.id);
      list.push({
        id: t.id,
        label: t.label,
        slug: t.slug,
        videos: ((vt ?? []) as { videos: { id: string; title: string | null } }[])
          .map((r) => r.videos)
          .filter(Boolean),
      });
    }
    setTags(list);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const addTag = async (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setBusy(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(false); return; }
    const { error } = await supabase
      .from("tags")
      .upsert(
        { user_id: user.id, label: clean, slug: slugify(clean) },
        { onConflict: "user_id,slug", ignoreDuplicates: true },
      );
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setNewLabel("");
    await load();
  };

  const renameTag = async (id: string) => {
    const clean = editingLabel.trim();
    if (!clean) { setEditingId(null); return; }
    const { error } = await supabase
      .from("tags")
      .update({ label: clean, slug: slugify(clean) })
      .eq("id", id);
    if (error) { toast.error(error.message); return; }
    setEditingId(null);
    await load();
  };

  const deleteTag = async (id: string, label: string) => {
    if (!confirm(`Delete tag "${label}"? Videos will keep their other tags.`)) return;
    // Remove links first (no cascade guarantee).
    await supabase.from("video_tags").delete().eq("tag_id", id);
    const { error } = await supabase.from("tags").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    if (active === id) setActive(null);
    await load();
  };

  const existingLabels = new Set(tags.map((t) => t.label.toLowerCase()));
  const suggestions = [...PERSONAL_TAGS, ...PROFESSIONAL_TAGS].filter(
    (s) => !existingLabels.has(s.toLowerCase()),
  );

  const shown = active ? tags.filter((t) => t.id === active) : tags;

  return (
    <div className="space-y-6">
      <Button asChild variant="link" className="px-0"><Link to="/library">← Back to Library</Link></Button>
      <Card className="space-y-4 p-5">
        <div>
          <h2 className="text-base font-semibold">Add a tag</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Group videos by subject so you can review by category later.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="new-tag" className="sr-only">New tag</Label>
            <Input
              id="new-tag"
              placeholder="e.g. Investing"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addTag(newLabel); } }}
              maxLength={40}
            />
          </div>
          <Button type="button" onClick={() => void addTag(newLabel)} disabled={busy || !newLabel.trim()}>
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        </div>
        {suggestions.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Suggested
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => void addTag(s)}>
                  <Badge variant="outline" className="gap-1 hover:bg-accent">
                    <Plus className="h-3 w-3" /> {s}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {tags.length === 0 ? (
        <Card className="p-8 text-center">
          <TagIcon className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">
            No tags yet. Add one above or pick a suggestion.
          </p>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setActive(null)}>
              <Badge variant={active === null ? "default" : "outline"}>All</Badge>
            </button>
            {tags.map((t) => (
              <button key={t.id} type="button" onClick={() => setActive(t.id)}>
                <Badge variant={active === t.id ? "default" : "outline"}>
                  {t.label} · {t.videos.length}
                </Badge>
              </button>
            ))}
          </div>
          <div className="space-y-4">
            {shown.map((t) => (
              <Card key={t.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  {editingId === t.id ? (
                    <div className="flex flex-1 gap-2">
                      <Input
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); void renameTag(t.id); }
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        maxLength={40}
                        autoFocus
                      />
                      <Button size="icon" variant="ghost" onClick={() => void renameTag(t.id)}>
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setEditingId(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <h3 className="font-semibold">{t.label}</h3>
                  )}
                  {editingId !== t.id && (
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => { setEditingId(t.id); setEditingLabel(t.label); }}
                        aria-label="Rename tag"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void deleteTag(t.id, t.label)}
                        aria-label="Delete tag"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
                {t.videos.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No videos yet.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {t.videos.map((v) => (
                      <li key={v.id}>
                        <Link to="/videos/$id" params={{ id: v.id }} className="text-primary hover:underline">
                          {v.title ?? "Untitled"}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}