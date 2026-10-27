import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Check, X, Loader2, RotateCcw, Sparkles, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { describeAction, needsApproval, type TutorAction, type CitedSource } from "@/lib/tutor-actions";
import { runTutorAction, getTutorQuiz, checkTutorQuizAnswer } from "@/lib/tutor-actions.functions";

export function CitationChips({ sources, text }: { sources: CitedSource[]; text: string }) {
  // Only show excerpts the reply actually cited.
  const used = new Set([...text.matchAll(/Source excerpt (\d+)/gi)].map((m) => Number(m[1])));
  sources = sources.filter((s) => used.has(s.n));
  const seen = new Map<string, { title: string; ns: number[] }>();
  for (const s of sources) {
    const e = seen.get(s.id) ?? { title: s.title, ns: [] };
    e.ns.push(s.n);
    seen.set(s.id, e);
  }
  if (!seen.size) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
      <span>Sources used:</span>
      {[...seen.entries()].map(([id, e]) => (
        <Link key={id} to="/videos/$id" params={{ id }} className="rounded-full border border-border bg-card px-2 py-0.5 hover:bg-accent">
          {e.title} <span className="text-muted-foreground">({e.ns.map((n) => `#${n}`).join(", ")})</span>
        </Link>
      ))}
    </div>
  );
}

type Props = {
  action: TutorAction;
  threadId: string | null;
  titles: Map<string, string>;
  resolved?: string | null; // summary if it already ran
  onResult: (summary: string) => void;
  onHint: (questionText: string, sourceId: string, sourceTitle: string | null) => void;
};

export function ActionCard({ action, threadId, titles, resolved, onResult, onHint }: Props) {
  const run = useServerFn(runTutorAction);
  const [state, setState] = useState<"idle" | "running" | "done" | "dismissed" | "error" | "quiz">(resolved ? "done" : "idle");
  const [msg, setMsg] = useState<string | null>(resolved ?? null);
  const effective = resolved && state !== "done" ? "done" : state;
  const shownMsg = msg ?? resolved ?? null;
  const title = "source_id" in action && action.source_id ? titles.get(action.source_id) ?? null : null;
  const label = describeAction(action, title);

  if (state === "quiz" && action.type === "quiz") return <QuizCard action={action} onHint={onHint} />;

  const approve = async () => {
    if (!needsApproval(action)) { setState("quiz"); return; }
    if (!threadId) return;
    setState("running");
    try {
      const r = await run({ data: { thread_id: threadId, action } });
      setMsg(r.summary); setState("done"); onResult(r.summary);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't work."); setState("error");
    }
  };

  return (
    <div className="mt-2 rounded-xl border border-border bg-muted/40 p-3 text-sm">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{label}</p>
          {needsApproval(action) && effective === "idle" && (
            <p className="text-xs text-muted-foreground">This changes your library. Nothing happens until you approve.</p>
          )}
          {shownMsg && (
            <p className={cn("mt-1 text-xs", effective === "error" ? "text-destructive" : "text-muted-foreground")} role="status">{shownMsg}</p>
          )}
          {effective === "dismissed" && <p className="mt-1 text-xs text-muted-foreground">Skipped.</p>}
        </div>
      </div>
      {(effective === "idle" || effective === "error" || effective === "running") && (
        <div className="mt-2 flex gap-2">
          <Button size="sm" className="h-7 gap-1 text-xs" disabled={effective === "running" || (needsApproval(action) && !threadId)} onClick={() => void approve()}>
            {effective === "running" ? <Loader2 className="h-3 w-3 motion-safe:animate-spin" /> : effective === "error" ? <RotateCcw className="h-3 w-3" /> : <Check className="h-3 w-3" />}
            {effective === "error" ? "Try again" : needsApproval(action) ? "Approve" : "Start quiz"}
          </Button>
          {effective !== "running" && (
            <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => setState("dismissed")}>
              <X className="h-3 w-3" /> Not now
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

type QuizQ = { id: string; question_text: string; choices: string[]; source_id: string; source_title: string | null };

function QuizCard({ action, onHint }: { action: Extract<TutorAction, { type: "quiz" }>; onHint: Props["onHint"] }) {
  const load = useServerFn(getTutorQuiz);
  const check = useServerFn(checkTutorQuizAnswer);
  const [qs, setQs] = useState<QuizQ[] | null>(null);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<{ pick: number; correct: boolean; correct_index: number; explanation: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    load({ data: { source_id: action.source_id ?? null, count: action.count } })
      .then((r) => live && setQs(r.questions))
      .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't load questions"));
    return () => { live = false; };
  }, [load, action.source_id, action.count]);
  if (err) return <p className="mt-2 text-xs text-destructive">{err}</p>;
  if (!qs) return <p className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 motion-safe:animate-spin" /> Loading questions…</p>;
  if (!qs.length) return <p className="mt-2 text-xs text-muted-foreground">No saved quiz questions yet. Add a source to get some.</p>;
  if (i >= qs.length) return <p className="mt-2 rounded-xl border border-border bg-muted/40 p-3 text-sm font-medium">Practice done: {score} of {qs.length} correct. This didn't change your review schedule.</p>;

  const q = qs[i];
  const pick = async (idx: number) => {
    if (result || busy) return;
    setBusy(true);
    try {
      const r = await check({ data: { question_id: q.id, choice: idx } });
      setResult({ pick: idx, ...r });
      if (r.correct) setScore((s) => s + 1);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't check that"); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-2 rounded-xl border border-border bg-muted/40 p-3 text-sm">
      <p className="text-xs text-muted-foreground">Question {i + 1} of {qs.length}{q.source_title ? ` · ${q.source_title}` : ""}</p>
      <p className="mt-1 font-medium">{q.question_text}</p>
      <div className="mt-2 grid gap-1.5">
        {q.choices.map((c, idx) => (
          <button
            key={idx}
            type="button"
            disabled={!!result || busy}
            onClick={() => void pick(idx)}
            className={cn(
              "rounded-lg border border-border bg-card px-3 py-1.5 text-left text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              result && idx === result.correct_index && "border-primary bg-primary/10",
              result && idx === result.pick && !result.correct && "border-destructive",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      {result ? (
        <div className="mt-2 space-y-2">
          <p className="text-xs" role="status"><strong>{result.correct ? "Correct!" : "Not quite."}</strong> {result.explanation}</p>
          <Button size="sm" className="h-7 text-xs" onClick={() => { setResult(null); setI(i + 1); }}>
            {i + 1 < qs.length ? "Next question" : "Finish"}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="ghost" className="mt-2 h-7 gap-1 text-xs" onClick={() => onHint(q.question_text, q.source_id, q.source_title)}>
          <Lightbulb className="h-3 w-3" /> Hint
        </Button>
      )}
    </div>
  );
}
