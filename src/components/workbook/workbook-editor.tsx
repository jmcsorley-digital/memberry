import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAutosave } from "@/hooks/use-autosave";
import { SaveStatus } from "@/components/save-status";
import { workbookProgress } from "@/lib/study-collection";
import { generateWorkbook, saveWorkbookResponse, type WorkbookField } from "@/lib/workbook.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Download, RefreshCw, Sparkles } from "lucide-react";
import readingMascot from "@/assets/memberry-reading.png.asset.json";
import { cn } from "@/lib/utils";

type Workbook = {
  id: string;
  title: string;
  intro: string | null;
  is_actionable: boolean;
  fields: WorkbookField[];
};

type OutlineStep =
  | { id: string; kind: "field"; field: WorkbookField; label: string }
  | { id: string; kind: "checklist"; fields: WorkbookField[]; label: string };

export function WorkbookEditor({
  videoId,
  sourceSummary,
  hasTranscript = true,
  embedded = false,
  onChanged,
}: {
  videoId: string;
  sourceSummary?: string | null;
  hasTranscript?: boolean;
  embedded?: boolean;
  onChanged?: () => void;
}) {
  const genFn = useServerFn(generateWorkbook);
  const saveFn = useServerFn(saveWorkbookResponse);

  const [workbook, setWorkbook] = useState<Workbook | null>(null);
  const [videoTitle, setVideoTitle] = useState<string | null>(null);
  const [loadedSummary, setLoadedSummary] = useState<string | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [savedValues, setSavedValues] = useState<Record<string, string>>({});
  const [stepIdx, setStepIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [refOpen, setRefOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [{ data: v, error: vErr }, { data: w, error: wErr }] = await Promise.all([
        supabase.from("videos").select("title, summary").eq("id", videoId).maybeSingle(),
        supabase.from("workbooks").select("id, title, intro, is_actionable, fields").eq("video_id", videoId).maybeSingle(),
      ]);
      if (vErr) throw vErr;
      if (wErr) throw wErr;
      setVideoTitle(v?.title ?? null);
      setLoadedSummary(v?.summary ?? null);
      if (w) {
        const parsed: Workbook = {
          id: w.id,
          title: w.title,
          intro: w.intro,
          is_actionable: w.is_actionable,
          fields: (w.fields as unknown as WorkbookField[]) ?? [],
        };
        setWorkbook(parsed);
        const { data: r, error: rErr } = await supabase
          .from("workbook_responses")
          .select("field_key, value")
          .eq("workbook_id", w.id);
        if (rErr) throw rErr;
        const map: Record<string, string> = {};
        (r ?? []).forEach((row) => { map[row.field_key] = row.value; });
        setDraftValues(map);
        setSavedValues(map);
      } else {
        setWorkbook(null);
        setDraftValues({});
        setSavedValues({});
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Couldn't load this workbook.");
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => { void load(); }, [load]);

  const workbookIdRef = useRef<string | null>(null);
  workbookIdRef.current = workbook?.id ?? null;

  const autosave = useAutosave(async (key, value) => {
    const wid = workbookIdRef.current;
    if (!wid) throw new Error("No workbook");
    await saveFn({ data: { workbook_id: wid, field_key: key, value } });
    setSavedValues((prev) => ({ ...prev, [key]: value }));
    onChanged?.();
  });

  useBlocker({
    shouldBlockFn: () => autosave.hasUnsaved() && !window.confirm("Some answers haven't saved yet. Leave anyway?"),
    enableBeforeUnload: () => autosave.hasUnsaved(),
  });

  const setValue = (key: string, value: string) => {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
    if (!workbook) return;
    autosave.schedule(key, value);
  };

  const generate = async () => {
    setBusy(true);
    setGenError(null);
    try {
      await genFn({ data: { video_id: videoId } });
      await load();
      setStepIdx(0);
      onChanged?.();
      toast.success("Workbook ready.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't build the workbook";
      setGenError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const steps: OutlineStep[] = useMemo(() => {
    if (!workbook) return [];
    const promptFields = workbook.fields.filter((f) => f.kind !== "checklist");
    const checklistFields = workbook.fields.filter((f) => f.kind === "checklist");
    const out: OutlineStep[] = promptFields.map((f) => ({
      id: f.key,
      kind: "field",
      field: f,
      label: f.title,
    }));
    if (checklistFields.length > 0) {
      out.push({ id: "__checklist__", kind: "checklist", fields: checklistFields, label: `Checklist (${checklistFields.length} item${checklistFields.length === 1 ? "" : "s"})` });
    }
    return out;
  }, [workbook]);

  const safeIdx = Math.max(0, Math.min(stepIdx, Math.max(0, steps.length - 1)));
  const current = steps[safeIdx];

  const progress = useMemo(
    () => workbookProgress(workbook?.fields ?? [], savedValues),
    [workbook?.fields, savedValues],
  );
  const pct = progress.total ? Math.round((progress.answered / progress.total) * 100) : 0;

  const isStepAnswered = (step: OutlineStep) => {
    if (step.kind === "field") return (savedValues[step.field.key] ?? "").trim().length > 0;
    return step.fields.some((f) => savedValues[f.key] === "done");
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
      const prefix = f.kind === "checklist" ? (draftValues[f.key] === "done" ? "[x]  " : "[  ]  ") : "";
      line(prefix + f.title, 12, true, 2);
      if (f.why) line(f.why, 10, false, 4);
      if (f.kind !== "checklist" && f.placeholder) line(f.placeholder, 10, false, 4);
      if (f.kind !== "checklist") {
        const answer = (draftValues[f.key] ?? "").trim();
        line(answer || "____________________________________________", 11, false, 10);
      } else {
        y += 6;
      }
    }
    doc.save(`${workbook.title.replace(/[^\w\s-]/g, "").slice(0, 60) || "workbook"}.pdf`);
  };

  if (loading) {
    return <Card className="rounded-3xl p-8 text-sm text-muted-foreground">Loading workbook…</Card>;
  }

  if (loadError) {
    return (
      <Card className="space-y-3 rounded-3xl p-6">
        <p className="text-sm text-destructive">{loadError}</p>
        <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
      </Card>
    );
  }

  if (!workbook) {
    return (
      <Card className="mx-auto max-w-2xl rounded-3xl p-8 text-center">
        <h2 className="text-xl font-bold text-foreground">Build an action workbook</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {hasTranscript
            ? "Turn the key takeaways from this source into concrete prompts you can fill in and export."
            : "This source has no text yet, so a workbook can't be made."}
        </p>
        {genError && <p className="mt-2 text-sm text-destructive">{genError}</p>}
        {hasTranscript && (
          <Button className="mt-5 gap-1.5 rounded-xl" onClick={() => void generate()} disabled={busy}>
            <Sparkles className="h-4 w-4" />
            {busy ? "Building…" : genError ? "Retry" : "Create workbook"}
          </Button>
        )}
      </Card>
    );
  }

  const refText = sourceSummary ?? loadedSummary;

  return (
    <div className="space-y-7">
      <Card className="flex flex-col gap-3 rounded-2xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-foreground">
            {embedded ? "Put it into practice" : workbook.title}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {workbook.intro || "Turn a useful idea into a next step."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => void exportPdf()}>
            <Download className="h-4 w-4" /> Export PDF
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl" onClick={() => void generate()} disabled={busy}>
            <RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} /> {busy ? "Rebuilding…" : "Rebuild"}
          </Button>
        </div>
      </Card>

      {steps.length === 0 ? (
        <Card className="rounded-3xl p-8 text-center text-sm text-muted-foreground">
          This workbook has no prompts yet. Try rebuilding it above.
        </Card>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
          {/* Mobile section selector */}
          <div className="space-y-2 lg:hidden">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Your workbook</span>
              <span>{progress.answered} of {progress.total} answered</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Workbook progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.answered}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
            <Select value={String(safeIdx)} onValueChange={(v) => setStepIdx(Number(v))}>
              <SelectTrigger aria-label="Choose workbook prompt" className="rounded-xl bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {steps.map((s, i) => (
                  <SelectItem key={s.id} value={String(i)}>
                    {i + 1}. {s.label} {isStepAnswered(s) ? "✓" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Desktop outline sidebar */}
          <Card className="hidden flex-col justify-between rounded-3xl p-5 lg:flex">
            <div>
              <p className="text-base font-bold text-foreground">Your workbook</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {progress.answered} of {progress.total} prompt{progress.total === 1 ? "" : "s"} answered
              </p>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Workbook progress" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.answered}>
                <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
              <nav aria-label="Workbook sections" className="mt-4 space-y-1.5">
                {steps.map((s, i) => {
                  const active = i === safeIdx;
                  const done = isStepAnswered(s);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStepIdx(i)}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/30 bg-auth-blush font-semibold text-foreground"
                          : "border-border/70 bg-card text-foreground hover:bg-accent/50",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                          done
                            ? "bg-emerald-600 text-white dark:bg-emerald-500"
                            : active
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span className="line-clamp-2 min-w-0 flex-1">{s.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <img
              src={readingMascot.url}
              alt=""
              aria-hidden="true"
              className="mx-auto mt-6 h-28 w-28 object-contain"
            />
          </Card>

          {/* Writing panel */}
          {current && (
            <Card className="flex flex-col justify-between rounded-3xl border-t-4 border-t-review-panel p-5 sm:p-7">
              <div className="space-y-4">
                <Badge variant="secondary" className="w-fit rounded-lg bg-auth-lavender px-3 py-1 text-xs font-bold uppercase tracking-wide text-foreground">
                  {current.kind === "checklist"
                    ? current.label
                    : `Section ${safeIdx + 1} of ${steps.length}`}
                </Badge>

                {current.kind === "field" ? (
                  <>
                    <div>
                      <h3 className="text-xl font-bold leading-snug text-foreground sm:text-2xl">
                        {current.field.title}
                      </h3>
                      {current.field.why && (
                        <p className="mt-1.5 text-sm text-muted-foreground">{current.field.why}</p>
                      )}
                      {/* The prompt stays visible above the box so it can be reread while typing. */}
                      {current.field.placeholder && (
                        <p className="mt-3 text-base leading-relaxed text-foreground">{current.field.placeholder}</p>
                      )}
                    </div>
                    <Textarea
                      key={current.field.key}
                      className="min-h-48 rounded-2xl bg-background/60 p-4 text-base leading-relaxed"
                      placeholder="Write your response here…"
                      aria-label={current.field.title}
                      value={draftValues[current.field.key] ?? ""}
                      onChange={(e) => setValue(current.field.key, e.target.value)}
                    />
                  </>
                ) : (
                  <>
                    <div>
                      <h3 className="text-xl font-bold text-foreground sm:text-2xl">Action checklist</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Check off steps as you complete them.</p>
                    </div>
                    <div className="space-y-3 rounded-2xl border border-border bg-background/60 p-4">
                      {current.fields.map((f) => (
                        <label key={f.key} className="flex cursor-pointer items-start gap-3 text-base">
                          <Checkbox
                            className="mt-1"
                            checked={draftValues[f.key] === "done"}
                            onCheckedChange={(c) => setValue(f.key, c ? "done" : "")}
                          />
                          <span className={draftValues[f.key] === "done" ? "text-muted-foreground line-through" : "text-foreground"}>
                            {f.title}
                          </span>
                        </label>
                      ))}
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Your reflection — there is no scored answer.</span>
                  <SaveStatus state={autosave.state} onRetry={autosave.retry} />
                </div>

                {refText && (
                  <Collapsible open={refOpen} onOpenChange={setRefOpen}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent/50"
                      >
                        <span className="flex items-center gap-2">
                          <BookOpen className="h-4 w-4 text-muted-foreground" />
                          Revisit the source
                        </span>
                        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", refOpen && "rotate-180")} />
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
                        {refText}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
                <Button
                  variant="outline"
                  className="gap-1.5 rounded-xl"
                  disabled={safeIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft className="h-4 w-4" /> Previous
                </Button>
                <Button
                  className="gap-1.5 rounded-xl"
                  disabled={safeIdx >= steps.length - 1}
                  onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                >
                  Next prompt <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}