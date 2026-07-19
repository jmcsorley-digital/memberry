import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SuggestQuestionCard } from "@/components/suggest-question-card";

export const Route = createFileRoute("/_authenticated/suggest")({
  head: () => ({ meta: [{ title: "Suggest a question — YouTube University" }] }),
  component: SuggestPage,
});

type V = { id: string; title: string | null; channel: string | null };

function SuggestPage() {
  const [videos, setVideos] = useState<V[]>([]);
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("videos")
        .select("id, title, channel")
        .not("transcript", "is", null)
        .order("created_at", { ascending: false });
      const list = (data ?? []) as V[];
      setVideos(list);
      if (list[0]) setVideoId(list[0].id);
    })();
  }, []);

  if (videos.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Add a video first — you can suggest questions once we have a transcript on file.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <label className="text-sm font-medium">Pick a video</label>
        <Select value={videoId ?? undefined} onValueChange={(v) => setVideoId(v)}>
          <SelectTrigger className="mt-2">
            <SelectValue placeholder="Select a video" />
          </SelectTrigger>
          <SelectContent>
            {videos.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.title ?? "Untitled"} {v.channel ? `· ${v.channel}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>
      {videoId && <SuggestQuestionCard videoId={videoId} />}
    </div>
  );
}