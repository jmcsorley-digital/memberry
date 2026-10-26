import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { ChatWindow } from "@/components/chat-window";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Tag as TagIcon, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { generateQuestions, generateTags } from "@/lib/quiz.functions";
import { indexVideo, backfillIndex } from "@/lib/embeddings.functions";

export const Route = createFileRoute("/_authenticated/agent/$threadId")({
  component: AgentThread,
});

type Vid = { id: string; title: string | null };

function AgentThread() {
  const { threadId } = Route.useParams();
  const [videos, setVideos] = useState<Vid[]>([]);
  const [target, setTarget] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);

  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const idx = useServerFn(indexVideo);
  const backfill = useServerFn(backfillIndex);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("videos")
      .select("id, title")
      .order("created_at", { ascending: false });
    setVideos((data ?? []) as Vid[]);
    if ((data ?? []).length > 0 && !target) setTarget(data![0].id);
  }, [target]);

  useEffect(() => { void load(); }, [load]);

  const run = async (kind: string, label: string, fn: () => Promise<unknown>) => {
    setBusy(kind);
    try {
      await fn();
      toast.success(label + " complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : label + " failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 h-full min-h-0">
      <div className="min-h-0 flex flex-col">
        <ChatWindow
          key={threadId}
          threadId={threadId}
          placeholder="Ask the agent to help manage your library…"
          emptyHint="Ask about a source, then approve any action from the Quick Actions panel."
        />
      </div>
      <div className="space-y-3 min-w-0">
        <Card className="p-3 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Quick Actions
          </p>
          <p className="text-xs text-muted-foreground">
            All actions require your approval. Pick a video, then click.
          </p>
          <select
            className="w-full rounded border bg-background px-2 py-1.5 text-sm"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            {videos.length === 0 && <option value="">No videos yet</option>}
            {videos.map((v) => (
              <option key={v.id} value={v.id}>{v.title ?? "Untitled"}</option>
            ))}
          </select>
          <div className="flex flex-col gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              className="justify-start gap-2"
              disabled={!target || busy !== null}
              onClick={() => run("questions", "Regenerated questions", () => genQ({ data: { video_id: target } }))}
            >
              <Sparkles className="h-4 w-4" />
              {busy === "questions" ? "Regenerating…" : "Regenerate questions"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="justify-start gap-2"
              disabled={!target || busy !== null}
              onClick={() => run("tags", "Re-tagged", () => genT({ data: { video_id: target } }))}
            >
              <TagIcon className="h-4 w-4" />
              {busy === "tags" ? "Re-tagging…" : "Re-tag source"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="justify-start gap-2"
              disabled={!target || busy !== null}
              onClick={() => run("index", "Re-indexed", () => idx({ data: { video_id: target } }))}
            >
              <RefreshCw className="h-4 w-4" />
              {busy === "index" ? "Indexing…" : "Re-index for chat"}
            </Button>
          </div>
          <div className="border-t pt-2 mt-2">
            <Button
              size="sm"
              variant="secondary"
              className="w-full justify-start gap-2"
              disabled={busy !== null}
              onClick={() =>
                run("backfill", "Backfill", async () => {
                  const r = await backfill();
                  toast.info(`Processed ${r.processed} of ${r.total} videos`);
                })
              }
            >
              <RefreshCw className="h-4 w-4" />
              Backfill embeddings for library
            </Button>
          </div>
          <Badge variant="secondary" className="text-[10px]">
            Actions run only when you click.
          </Badge>
        </Card>
      </div>
    </div>
  );
}