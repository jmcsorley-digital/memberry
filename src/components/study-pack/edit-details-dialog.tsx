import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SourceCategory } from "@/components/source-category";
import { slugify } from "@/lib/onboarding-tags";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import type { StudyTag, StudyVideo } from "./types";

export function EditDetailsDialog({
  open,
  onOpenChange,
  video,
  tags,
  allTags,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  video: StudyVideo;
  tags: StudyTag[];
  allTags: StudyTag[];
  onSaved: () => Promise<void> | void;
}) {
  const [title, setTitle] = useState(video.title ?? "");
  const [channel, setChannel] = useState(video.channel ?? "");
  const [tagQuery, setTagQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(video.title ?? "");
      setChannel(video.channel ?? "");
      setTagQuery("");
    }
  }, [open, video.title, video.channel]);

  const saveMeta = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("videos")
        .update({ title: title.trim() || null, channel: channel.trim() || null })
        .eq("id", video.id);
      if (error) throw error;
      window.dispatchEvent(new Event("memberry:library-changed"));
      await onSaved();
      onOpenChange(false);
      toast.success("Details saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save details");
    } finally {
      setSaving(false);
    }
  };

  const detachTag = async (tagId: string) => {
    const { error } = await supabase.from("video_tags").delete().eq("video_id", video.id).eq("tag_id", tagId);
    if (error) { toast.error(error.message); return; }
    window.dispatchEvent(new Event("memberry:library-changed"));
    await onSaved();
  };

  const attachTag = async (tagId: string) => {
    const { error } = await supabase.from("video_tags").insert({ video_id: video.id, tag_id: tagId });
    if (error && !error.message.toLowerCase().includes("duplicate")) {
      toast.error(error.message);
      return;
    }
    window.dispatchEvent(new Event("memberry:library-changed"));
    await onSaved();
  };

  const createAndAttachTag = async (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const slug = slugify(clean);
    const { error: upErr } = await supabase
      .from("tags")
      .upsert({ user_id: u.user.id, label: clean, slug }, { onConflict: "user_id,slug", ignoreDuplicates: false });
    if (upErr) { toast.error(upErr.message); return; }
    const { data: tagRow } = await supabase
      .from("tags")
      .select("id, slug, label")
      .eq("user_id", u.user.id)
      .eq("slug", slug)
      .maybeSingle();
    if (!tagRow) return;
    await attachTag(tagRow.id);
    setTagQuery("");
  };

  const attachedIds = new Set(tags.map((t) => t.id));
  const q = tagQuery.trim().toLowerCase();
  const available = allTags
    .filter((t) => !attachedIds.has(t.id))
    .filter((t) => !q || t.label.toLowerCase().includes(q))
    .slice(0, 8);
  const exactExists = allTags.some((t) => t.label.toLowerCase() === q);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit study pack details</DialogTitle>
          <DialogDescription>
            Update the title, creator, category, or topics for this source.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sp-title">Title</Label>
            <Input id="sp-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="Untitled" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-creator">Creator or author</Label>
            <Input id="sp-creator" value={channel} onChange={(e) => setChannel(e.target.value)} maxLength={200} placeholder="Optional creator or channel name" />
          </div>
          <div className="border-t border-border pt-3">
            <SourceCategory sourceId={video.id} onChanged={() => void onSaved()} />
          </div>
          <div className="space-y-2 border-t border-border pt-3">
            <Label htmlFor="sp-tag-input">Topics</Label>
            <div className="flex flex-wrap gap-1.5">
              {tags.length === 0 ? (
                <span className="text-xs text-muted-foreground">No topics assigned yet.</span>
              ) : (
                tags.map((t) => (
                  <Badge key={t.id} variant="secondary" className="gap-1 rounded-full bg-auth-blush pr-1 text-foreground">
                    {t.label}
                    <button
                      type="button"
                      onClick={() => void detachTag(t.id)}
                      aria-label={`Remove ${t.label}`}
                      className="rounded-full p-0.5 hover:bg-background/60"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))
              )}
            </div>
            <Input
              id="sp-tag-input"
              placeholder="Search or create a topic…"
              value={tagQuery}
              onChange={(e) => setTagQuery(e.target.value)}
              maxLength={40}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const clean = tagQuery.trim();
                  if (!clean) return;
                  const match = allTags.find((t) => t.label.toLowerCase() === clean.toLowerCase());
                  if (match && !attachedIds.has(match.id)) {
                    void attachTag(match.id);
                    setTagQuery("");
                  } else if (!match) {
                    void createAndAttachTag(clean);
                  }
                }
              }}
            />
            {(available.length > 0 || (q && !exactExists)) && (
              <div className="flex flex-wrap gap-1.5">
                {available.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { void attachTag(t.id); setTagQuery(""); }}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs hover:bg-accent"
                  >
                    <Plus className="h-3 w-3" /> {t.label}
                  </button>
                ))}
                {q && !exactExists && (
                  <button
                    type="button"
                    onClick={() => void createAndAttachTag(tagQuery)}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                  >
                    <Plus className="h-3 w-3" /> Create "{tagQuery.trim()}"
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={() => void saveMeta()} disabled={saving}>
            {saving ? "Saving…" : "Save details"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}