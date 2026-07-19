import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tag as TagIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/tags")({
  head: () => ({ meta: [{ title: "Tags — YouTube University" }] }),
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

  useEffect(() => {
    (async () => {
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
    })();
  }, []);

  if (tags.length === 0) {
    return (
      <Card className="p-8 text-center">
        <TagIcon className="mx-auto h-6 w-6 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          Tags appear once you've added a few videos.
        </p>
      </Card>
    );
  }

  const shown = active ? tags.filter((t) => t.id === active) : tags;

  return (
    <div className="space-y-6">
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
            <h3 className="font-semibold">{t.label}</h3>
            {t.videos.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">No videos yet.</p>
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
    </div>
  );
}