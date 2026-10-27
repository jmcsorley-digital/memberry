import { useAutosave } from "@/hooks/use-autosave";
import { SaveStatus } from "@/components/save-status";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { ArrowLeft, Download, RefreshCw, Sparkles } from "lucide-react";
import { generateWorkbook, saveWorkbookResponse, type WorkbookField } from "@/lib/workbook.functions";

export const Route = createFileRoute("/_authenticated/workbook/$videoId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Action workbook — Memberry" },
      {
        name: "description",
        content: "Turn what you're learning into concrete action steps and reflections you can fill in.",
      },
      { property: "og:title", content: "Action workbook — Memberry" },
      {
        property: "og:description",
        content: "Turn what you're learning into concrete action steps and reflections you can fill in.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WorkbookPage,
});

type Workbook = {
  id: string;
  title: string;
  intro: string | null;
  is_actionable: boolean;
  fields: WorkbookField[];
};

function WorkbookPage() {
  const { videoId } = Route.useParams();
  const genFn = useServerFn(generateWorkbook);
  const saveFn = useServerFn(saveWorkbookResponse);
  const [workbook, setWorkbook] = useState<Workbook | null>(null);
  const [videoTitle, setVideoTitle] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: v } = await supabase
      .from("videos")
      .select("title")
      .eq("id", videoId)
      .maybeSingle();
    setVideoTitle(v?.title ?? null);
    const { data: w } = await supabase
      .from("workbooks")
      .select("id, title, intro, is_actionable, fields")
      .eq("video_id", videoId)
      .maybeSingle();
    if (w) {
      setWorkbook({
        id: w.id,
        title: w.title,
        intro: w.intro,
        is_actionable: w.is_actionable,
        fields: (w.fields as unknown as WorkbookField[]) ?? [],
      });
      const { data: r } = await supabase
        .from("workbook_responses")
        .select("field_key, value")
        .eq("workbook_id", w.id);
      const map: Record<string, string> = {};
      (r ?? []).forEach((row) => (map[row.field_key] = row.value));
      setValues(map);
    } else {
      setWorkbook(null);
      setValues({});
    }
    setLoading(false);
  }, [videoId]);

  useEffect(() => { load(); }, [load]);

  const generate = async () => {
    setBusy(true);
    try {
      await genFn({ data: { video_id: videoId } });
      await load();
      toast.success("Workbook ready.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't build the workbook");
    } finally {
      setBusy(false);
    }
  };

  const workbookIdRef = useRef<string | null>(null);
  workbookIdRef.current = workbook?.id ?? null;
  const autosave = useAutosave(async (key, value) => {
    const wid = workbookIdRef.current;
    if (!wid) throw new Error("No workbook");
    await saveFn({ data: { workbook_id: wid, field_key: key, value } });
  });
  useBlocker({
    shouldBlockFn: () => autosave.hasUnsaved() && !window.confirm("Some answers haven't saved yet. Leave anyway?"),
    enableBeforeUnload: () => autosave.hasUnsaved(),
  });

  const setValue = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (!workbook) return;
    autosave.schedule(key, value);
  };

  const exportPdf = async () => {
    if (!workbook) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "letter" });
    const margin = 56;
    const width = 612 - margin * 2;
    let y = margin;
    const line = (text: string, size: number, bold = false, gap = 8) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(text, width) as string[];
      for (const l of lines) {
        if (y > 720) { doc.addPage(); y = margin; }
        doc.text(l, margin, y);
        y += size + 4;
      }
      y += gap;
    };
    line(workbook.title, 18, true, 4);
    if (videoTitle) line(videoTitle, 10, false, 12);
    if (workbook.intro) line(workbook.intro, 11, false, 16);
    for (const f of workbook.fields) {
      const prefix = f.kind === "checklist" ? "[  ]  " : "";
      line(prefix + f.title, 12, true, 2);
      if (f.why) line(f.why, 10, false, 4);
      if (f.kind !== "checklist") {
        const answer = values[f.key]?.trim();
        line(answer || "____________________________________________", 11, false, 10);
      } else {
        y += 6;
      }
    }
    doc.save(`${workbook.title.replace(/[^\w\s-]/g, "").slice(0, 60) || "workbook"}.pdf`);
  };

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/videos/$id" params={{ id: videoId }} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to video
      </Link>

      {!workbook ? (
        <Card className="p-8 text-center">
          <h1 className="text-xl font-semibold">Build an action workbook</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            We'll pull the concrete steps out of this video and turn them into a workbook you can fill
            in and export. If the content isn't action-oriented, you'll get reflection prompts instead.
          </p>
          <Button className="mt-4 gap-1.5" onClick={generate} disabled={busy}>
            <Sparkles className="h-4 w-4" />
            {busy ? "Building…" : "Create workbook"}
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">{workbook.title}</h1>
              {workbook.intro && (
                <p className="mt-1 text-sm text-muted-foreground">{workbook.intro}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-1.5" onClick={exportPdf}>
                <Download className="h-4 w-4" /> Export PDF
              </Button>
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={generate} disabled={busy}>
                <RefreshCw className="h-4 w-4" /> {busy ? "Rebuilding…" : "Rebuild"}
              </Button>
            </div>
          </div>

          {!workbook.is_actionable && (
            <Card className="bg-muted/50 p-4 text-sm text-muted-foreground">
              This one is more knowledge than to-do list, so the workbook leans on reflection.
            </Card>
          )}

          {workbook.fields
            .filter((f) => f.kind !== "checklist")
            .map((f) => (
              <Card key={f.key} className="space-y-2 p-4">
                <p className="font-medium">{f.title}</p>
                {f.why && <p className="text-xs text-muted-foreground">{f.why}</p>}
                <Textarea
                  className="min-h-24"
                  placeholder={f.placeholder}
                  value={values[f.key] ?? ""}
                  onChange={(e) => setValue(f.key, e.target.value)}
                />
              </Card>
            ))}

          {workbook.fields.some((f) => f.kind === "checklist") && (
            <Card className="space-y-3 p-4">
              <p className="font-medium">Checklist</p>
              {workbook.fields
                .filter((f) => f.kind === "checklist")
                .map((f) => (
                  <label key={f.key} className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={values[f.key] === "done"}
                      onCheckedChange={(c) => setValue(f.key, c ? "done" : "")}
                    />
                    <span className={values[f.key] === "done" ? "text-muted-foreground line-through" : ""}>
                      {f.title}
                    </span>
                  </label>
                ))}
            </Card>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Your answers save automatically.</p>
            <SaveStatus state={autosave.state} onRetry={autosave.retry} />
          </div>
        </>
      )}
    </div>
  );
}
