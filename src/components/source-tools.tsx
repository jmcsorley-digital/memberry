import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sparkles, Tag as TagIcon, RefreshCw, Wrench } from "lucide-react";
import { toast } from "sonner";
import { generateQuestions, generateTags } from "@/lib/quiz.functions";
import { indexVideo, backfillIndex } from "@/lib/embeddings.functions";

type Src = { id: string; title: string | null; kind: string | null; hasText: boolean };

/** Click-driven library maintenance. Never triggered by the tutor. */
export function SourceTools() {
  const [sources, setSources] = useState<Src[]>([]);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const idx = useServerFn(indexVideo);
  const backfill = useServerFn(backfillIndex);

  const load = useCallback(async () => {
    const { data } = await supabase.from("videos").select("id, title, kind, transcript").order("created_at", { ascending: false });
    const rows = (data ?? []).map((v) => ({ id: v.id, title: v.title, kind: v.kind, hasText: !!v.transcript?.trim() }));
    setSources(rows);
    setTarget((t) => t || rows[0]?.id || "");
  }, []);
  useEffect(() => { void load(); }, [load]);

  const sel = sources.find((s) => s.id === target);
  const noText = !!sel && !sel.hasText;
  const reason = noText ? "This source has no extracted text yet, so these tools can't run on it." : null;

  const run = async (kind: string, label: string, fn: () => Promise<unknown>) => {
    setBusy(kind);
    try { await fn(); toast.success(label + " complete"); }
    catch (err) { toast.error(err instanceof Error ? err.message : label + " failed"); }
    finally { setBusy(null); }
  };

  return (
    <Card className="space-y-2 p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Wrench className="h-3.5 w-3.5" /> Source tools
      </p>
      <p className="text-xs text-muted-foreground">Maintenance actions. They run only when you click — Memberry the tutor never runs them.</p>
      <label className="sr-only" htmlFor="tools-source">Source</label>
      <select id="tools-source" className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
        {sources.length === 0 && <option value="">No sources yet</option>}
        {sources.map((s) => <option key={s.id} value={s.id}>{s.title ?? "Untitled"}{s.kind ? ` (${s.kind})` : ""}</option>)}
      </select>
      {reason && <p className="text-xs text-destructive">{reason}</p>}
      <div className="flex flex-col gap-2 pt-1">
        <Button size="sm" variant="outline" className="justify-start gap-2" disabled={!target || noText || busy !== null} onClick={() => setConfirmRegen(true)}>
          <Sparkles className="h-4 w-4" /> {busy === "questions" ? "Regenerating…" : "Regenerate questions"}
        </Button>
        <Button size="sm" variant="outline" className="justify-start gap-2" disabled={!target || noText || busy !== null} onClick={() => run("tags", "Re-tag", () => genT({ data: { video_id: target } }))}>
          <TagIcon className="h-4 w-4" /> {busy === "tags" ? "Re-tagging…" : "Re-tag source"}
        </Button>
        <Button size="sm" variant="outline" className="justify-start gap-2" disabled={!target || noText || busy !== null} onClick={() => run("index", "Re-index", () => idx({ data: { video_id: target } }))}>
          <RefreshCw className="h-4 w-4" /> {busy === "index" ? "Indexing…" : "Re-index for chat"}
        </Button>
      </div>
      <div className="mt-2 border-t border-border pt-2">
        <Button size="sm" variant="secondary" className="w-full justify-start gap-2" disabled={busy !== null}
          onClick={() => run("backfill", "Backfill", async () => {
            const r = await backfill();
            toast.info(`Processed ${r.processed} of ${r.total} sources`);
          })}>
          <RefreshCw className="h-4 w-4" /> {busy === "backfill" ? "Backfilling…" : "Backfill embeddings for library"}
        </Button>
      </div>
      <AlertDialog open={confirmRegen} onOpenChange={setConfirmRegen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Regenerate questions?</AlertDialogTitle>
            <AlertDialogDescription>
              This replaces the quiz questions for "{sel?.title ?? "this source"}". Review items you already saved stay in your review queue,
              but they won't be linked to the new questions — new questions need to be added to review separately. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => run("questions", "Regenerate questions", () => genQ({ data: { video_id: target } }))}>
              Regenerate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
