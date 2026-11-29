import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, BookOpen, Check, Circle, Lightbulb, Loader2, MessageSquareText, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SaveStatus } from "@/components/save-status";
import { useAutosave } from "@/hooks/use-autosave";
import { saveTeachDraft, startTeaching, submitTeachExplanation } from "@/lib/teach.functions";
import { TEACH_ANSWER_MAX, practicedSections, validateAnswer, type TeachFeedback, type TeachPassage } from "@/lib/teach";
import { cn } from "@/lib/utils";
import celebrating from "@/assets/memberry-celebrating.png.asset.json";

export const Route = createFileRoute("/_authenticated/teach/$videoId")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { start?: boolean } => ({ start: s.start === true || s.start === "true" ? true : undefined }),
  head: () => ({
    meta: [
      { title: "Teaching session — Memberry" },
      { name: "description", content: "Explain each idea from your source in your own words and get grounded feedback." },
      { property: "og:title", content: "Teaching session — Memberry" },
      { property: "og:description", content: "Explain it in your own words, find the gaps, try again." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeachSession,
});

type Section = { id: string; position: number; title: string; prompt: string; hint: string; passages: TeachPassage[]; content_version: string };
type Attempt = { id: string; section_id: string; status: string; answer: string; feedback: TeachFeedback | null; used_hint: boolean; used_source: boolean; updated_at: string };

async function loadSession(videoId: string) {
  const [{ data: video }, { data: secs }, { data: atts }] = await Promise.all([
    supabase.from("videos").select("id, title, kind, transcript").eq("id", videoId).maybeSingle(),
    supabase.from("teach_sections").select("id, position, title, prompt, hint, passages, content_version, created_at").eq("video_id", videoId).order("created_at", { ascending: false }),
    supabase.from("teach_attempts").select("id, section_id, status, answer, feedback, used_hint, used_source, updated_at").eq("video_id", videoId).order("created_at"),
  ]);
  const version = secs?.[0]?.content_version;
  const sections = ((secs ?? []).filter((s) => s.content_version === version) as unknown as Section[]).sort((a, b) => a.position - b.position);
  return {
    video: video ? { id: video.id, title: video.title ?? "Untitled source", hasText: !!video.transcript?.trim() } : null,
    sections,
    attempts: (atts ?? []) as unknown as Attempt[],
  };
}

const KIND_LABEL: Record<string, string> = { missing: "Missing", contradicts: "Doesn't match the source", unclear_in_source: "Not established by the source" };

function TeachSession() {
  const { videoId } = Route.useParams();
  const { start } = Route.useSearch();
  const qc = useQueryClient();
  const key = ["teach-session", videoId];
  const { data, isPending, isError, refetch } = useQuery({ queryKey: key, queryFn: () => loadSession(videoId) });
  const startFn = useServerFn(startTeaching);
  const saveFn = useServerFn(saveTeachDraft);
  const submitFn = useServerFn(submitTeachExplanation);

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const autoStarted = useRef(false);

  const runStart = async () => {
    if (starting) return;
    setStarting(true); setStartError(null);
    try { await startFn({ data: { video_id: videoId } }); await refetch(); void qc.invalidateQueries({ queryKey: ["collection", "teach"] }); }
    catch (e) { setStartError(e instanceof Error ? e.message : "Couldn't create sections."); }
    finally { setStarting(false); }
  };
  useEffect(() => {
    if (start && data && data.video?.hasText && data.sections.length === 0 && !autoStarted.current) { autoStarted.current = true; void runStart(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, data]);

  const sections = data?.sections ?? [];
  const attempts = data?.attempts ?? [];
  const practiced = useMemo(() => practicedSections(attempts), [attempts]);
  const [idx, setIdx] = useState<number | null>(null);
  useEffect(() => {
    if (idx === null && sections.length) {
      const first = sections.findIndex((s) => !practiced.has(s.id));
      setIdx(first === -1 ? 0 : first);
    }
  }, [sections, practiced, idx]);
  const [showSummary, setShowSummary] = useState(false);

  // Local drafts keyed by section, seeded from saved drafts.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const a of attempts) if (a.status === "draft" && next[a.section_id] === undefined) next[a.section_id] = a.answer;
      return next;
    });
  }, [attempts]);
  const assist = useRef<Record<string, { hint?: boolean; source?: boolean }>>({});
  const autosave = useAutosave(async (sectionId, value) => {
    const a = assist.current[sectionId] ?? {};
    await saveFn({ data: { section_id: sectionId, answer: value, used_hint: a.hint, used_source: a.source } });
  });

  const [showHint, setShowHint] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  useEffect(() => { setShowHint(false); setShowSource(false); setSubmitError(null); }, [idx]);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (autosave.hasUnsaved()) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [autosave]);

  if (isPending) return <div className="mx-auto max-w-5xl p-6" role="status"><Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" aria-label="Loading" /></div>;
  if (isError || !data?.video) {
    return (
      <Card className="mx-auto max-w-xl p-6 text-center">
        <p className="font-semibold">{isError ? "Couldn't load this session." : "This source isn't available."}</p>
        <div className="mt-3 flex justify-center gap-2">
          {isError && <Button variant="outline" onClick={() => refetch()}>Try again</Button>}
          <Button asChild variant="ghost"><Link to="/teach">Back to Teach</Link></Button>
        </div>
      </Card>
    );
  }
  const { video } = data;

  const header = (
    <div className="space-y-1">
      <Link to="/teach" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Teach</Link>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl [overflow-wrap:anywhere]">{video.title}</h1>
      <Link to="/videos/$id" params={{ id: video.id }} search={{ from: "teach" }} className="text-sm font-medium text-primary hover:underline">Open study pack</Link>
    </div>
  );

  if (sections.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 pb-20">
        {header}
        <Card className="space-y-3 rounded-2xl p-6">
          {!video.hasText ? (
            <p className="text-muted-foreground">This source has no readable text yet, so it can't be used for Teach.</p>
          ) : (
            <>
              <p className="text-lg font-semibold">Teach this source</p>
              <p className="text-muted-foreground">Memberry will split it into a few key ideas. You'll explain each one in your own words and get feedback based on the source.</p>
              {startError && <p className="text-sm text-destructive" role="alert">{startError}</p>}
              <Button onClick={runStart} disabled={starting} className="gap-2 rounded-xl">
                {starting ? <><Loader2 className="h-4 w-4 animate-spin" />Preparing sections…</> : startError ? <><RotateCcw className="h-4 w-4" />Try again</> : <>Start teaching<ArrowRight className="h-4 w-4" /></>}
              </Button>
            </>
          )}
        </Card>
      </div>
    );
  }

  const cur = sections[idx ?? 0];
  const history = attempts.filter((a) => a.section_id === cur.id && a.status === "submitted" && a.feedback);
  const draft = drafts[cur.id] ?? "";
  const draftCount = sections.filter((s) => !practiced.has(s.id) && (drafts[s.id] ?? "").trim()).length;

  const markAssist = (k: "hint" | "source") => {
    assist.current[cur.id] = { ...assist.current[cur.id], [k]: true };
    autosave.schedule(cur.id, draft);
  };
  const submit = async () => {
    const err = validateAnswer(draft);
    if (err) { setSubmitError(err); return; }
    if (submitting) return;
    setSubmitting(true); setSubmitError(null);
    try {
      await submitFn({ data: { section_id: cur.id, answer: draft.trim() } });
      setDrafts((d) => ({ ...d, [cur.id]: "" }));
      await refetch();
      void qc.invalidateQueries({ queryKey: ["collection", "teach"] });
    } catch (e) { setSubmitError(e instanceof Error ? e.message : "Feedback isn't available right now. Your text is kept."); }
    finally { setSubmitting(false); }
  };
  const revise = () => {
    const last = history[history.length - 1];
    if (last) { setDrafts((d) => ({ ...d, [cur.id]: last.answer })); autosave.schedule(cur.id, last.answer); }
  };
  const allDone = practiced.size === sections.length;
  const hasOpenDraft = draft.trim().length > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24">
      {header}
      <p className="text-sm text-muted-foreground" aria-live="polite">
        <span className="font-semibold text-foreground">{practiced.size} of {sections.length} sections practiced</span>
        {draftCount > 0 && <> · {draftCount} draft{draftCount === 1 ? "" : "s"} in progress</>}
      </p>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Sections" className="space-y-1">
          {sections.map((s, i) => {
            const done = practiced.has(s.id);
            const active = !showSummary && i === idx;
            return (
              <button key={s.id} type="button" onClick={() => { setShowSummary(false); setIdx(i); }} aria-current={active ? "step" : undefined}
                className={cn("flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors", active ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground hover:bg-muted")}>
                {done ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-label="Practiced" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0" aria-label={(drafts[s.id] ?? "").trim() ? "Draft" : "Not yet practiced"} />}
                <span className="[overflow-wrap:anywhere]">{s.title}{!done && (drafts[s.id] ?? "").trim() ? <span className="ml-1 text-xs font-normal">(draft)</span> : null}</span>
              </button>
            );
          })}
          {practiced.size > 0 && (
            <button type="button" onClick={() => setShowSummary(true)} className={cn("mt-2 w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-primary hover:bg-muted", showSummary && "bg-secondary")}>
              {allDone ? "Session summary" : "Summary so far"}
            </button>
          )}
        </nav>

        {showSummary ? (
          <Card className="space-y-5 rounded-2xl p-6">
            <div className="flex items-center gap-4">
              {allDone && <img src={celebrating.url} alt="" className="h-20 w-20 object-contain" />}
              <div>
                <h2 className="text-xl font-bold">{allDone ? "You taught every section" : "Your progress so far"}</h2>
                <p className="text-sm text-muted-foreground">{practiced.size} of {sections.length} sections practiced. You can return to any section.</p>
              </div>
            </div>
            {sections.filter((s) => practiced.has(s.id)).map((s) => {
              const last = attempts.filter((a) => a.section_id === s.id && a.feedback).at(-1)?.feedback;
              return (
                <div key={s.id} className="space-y-1 border-t pt-3">
                  <p className="font-semibold">{s.title}</p>
                  {last && last.revisit.length > 0
                    ? <ul className="list-disc pl-5 text-sm text-muted-foreground">{last.revisit.map((r, i) => <li key={i}>{r.point}</li>)}</ul>
                    : <p className="text-sm text-muted-foreground">Nothing specific to revisit.</p>}
                </div>
              );
            })}
          </Card>
        ) : (
          <div className="space-y-5">
            <Card className="space-y-4 rounded-2xl p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">Section {(idx ?? 0) + 1} of {sections.length}</p>
              <h2 className="text-xl font-bold leading-snug">{cur.prompt}</h2>
              <p className="text-sm text-muted-foreground">Try explaining from memory first. Clear ideas matter more than polished writing.</p>
              <label htmlFor="teach-answer" className="sr-only">Your explanation</label>
              <Textarea id="teach-answer" value={draft} rows={10} maxLength={TEACH_ANSWER_MAX}
                onChange={(e) => { const v = e.target.value; setDrafts((d) => ({ ...d, [cur.id]: v })); autosave.schedule(cur.id, v); }}
                placeholder="Explain it as if teaching a friend…" className="min-h-56 text-base" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <SaveStatus state={autosave.state} onRetry={autosave.retry} />
                <span>{draft.length.toLocaleString()} / {TEACH_ANSWER_MAX.toLocaleString()}</span>
              </div>
              {submitError && <p className="text-sm text-destructive" role="alert">{submitError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button onClick={submit} disabled={submitting || !draft.trim()} className="gap-2 rounded-xl">
                  {submitting ? <><Loader2 className="h-4 w-4 animate-spin" />Reading your explanation…</> : <><MessageSquareText className="h-4 w-4" />{submitError ? "Try again" : "Get feedback"}</>}
                </Button>
                <Button variant="outline" className="gap-1.5 rounded-xl" aria-expanded={showHint} onClick={() => { if (!showHint) markAssist("hint"); setShowHint((v) => !v); }}><Lightbulb className="h-4 w-4" />Hint</Button>
                <Button variant="outline" className="gap-1.5 rounded-xl" aria-expanded={showSource} onClick={() => { if (!showSource) markAssist("source"); setShowSource((v) => !v); }}><BookOpen className="h-4 w-4" />View source</Button>
              </div>
              {showHint && <p className="rounded-xl bg-secondary/60 p-3 text-sm">{cur.hint || "Think about what the idea means, why it matters, and one example."}</p>}
              {showSource && (
                <div className="space-y-2 rounded-xl border p-3">
                  {cur.passages.map((p) => <p key={p.n} className="whitespace-pre-wrap text-sm"><span className="mr-1 font-semibold text-primary">Passage {p.n}.</span>{p.text}</p>)}
                </div>
              )}
            </Card>

            {history.slice().reverse().map((a, i) => (
              <FeedbackCard key={a.id} attempt={a} passages={cur.passages} latest={i === 0} onRevise={i === 0 && !hasOpenDraft ? revise : undefined} />
            ))}

            <div className="flex justify-between gap-2">
              <Button variant="ghost" disabled={(idx ?? 0) === 0} onClick={() => setIdx((idx ?? 0) - 1)} className="gap-1.5"><ArrowLeft className="h-4 w-4" />Previous</Button>
              {(idx ?? 0) < sections.length - 1
                ? <Button variant="ghost" onClick={() => setIdx((idx ?? 0) + 1)} className="gap-1.5">Next<ArrowRight className="h-4 w-4" /></Button>
                : practiced.size > 0 && <Button variant="ghost" onClick={() => setShowSummary(true)} className="gap-1.5">See summary<ArrowRight className="h-4 w-4" /></Button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function FeedbackCard({ attempt, passages, latest, onRevise }: { attempt: Attempt; passages: TeachPassage[]; latest: boolean; onRevise?: () => void }) {
  const f = attempt.feedback!;
  const [open, setOpen] = useState<number | null>(null);
  const byN = new Map(passages.map((p) => [p.n, p]));
  return (
    <Card className={cn("space-y-4 rounded-2xl p-5", !latest && "opacity-80")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{latest ? "Latest feedback" : "Earlier attempt"} · {new Date(attempt.updated_at).toLocaleString()}</p>
        {onRevise && <Button size="sm" variant="outline" onClick={onRevise} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />Revise this answer</Button>}
      </div>
      <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Your explanation</summary><p className="mt-2 whitespace-pre-wrap">{attempt.answer}</p></details>
      {f.well.length > 0 && (
        <div><h3 className="font-semibold">What you explained well</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{f.well.map((w, i) => <li key={i}>{w}</li>)}</ul></div>
      )}
      <div>
        <h3 className="font-semibold">What to revisit</h3>
        {f.revisit.length === 0 ? <p className="text-sm text-muted-foreground">Nothing important missing from this section.</p> : (
          <ul className="mt-1 space-y-2 text-sm">
            {f.revisit.map((r, i) => (
              <li key={i} className="rounded-xl bg-muted/50 p-3">
                <span className="mr-1 text-xs font-semibold text-primary">{KIND_LABEL[r.kind] ?? "Revisit"}:</span>{r.point}
                {r.passages.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {r.passages.map((n) => (
                      <button key={n} type="button" onClick={() => setOpen(open === n ? null : n)} aria-expanded={open === n} className="text-xs font-medium text-primary underline-offset-2 hover:underline">Passage {n}</button>
                    ))}
                  </span>
                )}
                {open != null && r.passages.includes(open) && byN.get(open) && <p className="mt-2 whitespace-pre-wrap border-l-2 border-primary/40 pl-3 text-muted-foreground">{byN.get(open)!.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {f.follow_up && <div><h3 className="font-semibold">A question to think about</h3><p className="text-sm">{f.follow_up}</p></div>}
    </Card>
  );
}
