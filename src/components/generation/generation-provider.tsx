import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ingestPdf, ingestText } from "@/lib/sources.functions";
import { generateQuestions, generateTags, startGeneration, submitManualTranscript } from "@/lib/quiz.functions";
import { generateFlashcards } from "@/lib/flashcards.functions";
import { generateWorkbook } from "@/lib/workbook.functions";
import { summarizeTranscript } from "@/lib/summary.functions";
import { indexVideo } from "@/lib/embeddings.functions";
import { rebuildLearningMap } from "@/lib/learning-map.functions";
import { generateQuizFor } from "@/lib/generate-quiz";
import { playSound } from "@/lib/sound";
import type { TextKind } from "@/lib/text-source";
import {
  initialSteps,
  isRunning,
  patchStep,
  settleOutcome,
  type Job,
  type JobStep,
  type JobStepKey,
} from "@/lib/generation-jobs";

// Study packs build here, in the signed-in layout, instead of inside the add-source window.
// Closing the window or moving between pages keeps them going; only closing the tab stops them.

type TextInput = { kind: TextKind; content: string; title?: string; source_url?: string; filename?: string };
type JobInput = { kind: "youtube"; url: string } | { kind: "text"; input: TextInput } | { kind: "pdf"; file: File };

type GenerationContextValue = {
  jobs: Job[];
  startYoutube: (url: string) => string;
  startText: (input: TextInput) => string;
  startPdf: (file: File) => string;
  submitTranscript: (jobId: string, transcript: string) => Promise<void>;
  retryStep: (jobId: string, key: JobStepKey) => void;
  dismiss: (jobId: string) => void;
};

const GenerationContext = createContext<GenerationContextValue | null>(null);

export function useGeneration(): GenerationContextValue {
  const ctx = useContext(GenerationContext);
  if (!ctx) throw new Error("useGeneration must be used inside GenerationProvider");
  return ctx;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

export function GenerationProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const start = useServerFn(startGeneration);
  const genQ = useServerFn(generateQuestions);
  const genT = useServerFn(generateTags);
  const genS = useServerFn(summarizeTranscript);
  const genF = useServerFn(generateFlashcards);
  const genW = useServerFn(generateWorkbook);
  const submitManual = useServerFn(submitManualTranscript);
  const ingestTextFn = useServerFn(ingestText);
  const ingestPdfFn = useServerFn(ingestPdf);
  const idx = useServerFn(indexVideo);
  const rebuildMap = useServerFn(rebuildLearningMap);

  const [jobs, setJobs] = useState<Job[]>([]);
  // Async steps read the latest job state through this ref rather than a stale closure.
  const jobsRef = useRef<Job[]>([]);
  const inputsRef = useRef<Record<string, JobInput>>({});

  const update = useCallback((id: string, fn: (j: Job) => Job) => {
    jobsRef.current = jobsRef.current.map((j) => (j.id === id ? fn(j) : j));
    setJobs(jobsRef.current);
  }, []);
  const setStep = useCallback(
    (id: string, key: JobStepKey, patch: Partial<JobStep>) => update(id, (j) => patchStep(j, key, patch)),
    [update],
  );
  const getJob = (id: string) => jobsRef.current.find((j) => j.id === id);

  // Announce the result once every part has settled.
  const finish = (id: string) => {
    const job = getJob(id);
    if (!job || job.outcome) return;
    const outcome = settleOutcome(job);
    if (!outcome) return;
    update(id, (j) => ({ ...j, outcome }));
    const open = job.videoId
      ? { action: { label: "Open", onClick: () => navigate({ to: "/videos/$id", params: { id: job.videoId! } }) } }
      : {};
    const name = `"${job.title}"`;
    if (outcome.tone === "success") {
      playSound("packReady", `pack:${job.videoId ?? id}`);
      toast.success(`${name} is ready to study.`, open);
    } else {
      toast.error(`${name}: ${outcome.text}`, open);
    }
  };

  const steps: Record<Exclude<JobStepKey, "fetch">, (id: string, videoId: string) => Promise<void>> = {
    questions: async (id, videoId) => {
      setStep(id, "questions", { status: "running", error: undefined });
      try {
        const count = await generateQuizFor(genQ, videoId);
        setStep(id, "questions", {
          status: "done",
          detail: `${count} questions ready`,
          link: { to: "/videos/$id", params: { id: videoId }, label: "Start quiz" },
        });
        window.dispatchEvent(new CustomEvent("yu:refresh"));
      } catch (e) {
        setStep(id, "questions", { status: "error", error: errorText(e) });
      }
    },
    tags: async (id, videoId) => {
      setStep(id, "tags", { status: "running", error: undefined });
      try {
        const r = await genT({ data: { video_id: videoId } });
        setStep(id, "tags", {
          status: "done",
          detail: r.uncertain
            ? "Not sure how to organize this one yet. You can retry later from the source page."
            : `${r.category} · ${r.tags.map((t) => t.label).join(", ")}`,
        });
        window.dispatchEvent(new Event("memberry:library-changed"));
      } catch (e) {
        setStep(id, "tags", { status: "error", error: errorText(e) });
      }
    },
    summary: async (id, videoId) => {
      setStep(id, "summary", { status: "running", error: undefined });
      try {
        await genS({ data: { video_id: videoId, if_missing: true } });
        setStep(id, "summary", { status: "done", link: { to: "/videos/$id", params: { id: videoId }, label: "Read summary" } });
      } catch (e) {
        setStep(id, "summary", { status: "error", error: errorText(e) });
      }
    },
    flashcards: async (id, videoId) => {
      setStep(id, "flashcards", { status: "running", error: undefined });
      try {
        const r = await genF({ data: { video_id: videoId, if_missing: true } });
        setStep(id, "flashcards", {
          status: "done",
          detail: `${r.count} cards`,
          link: { to: "/flashcards/$deckId", params: { deckId: r.deck_id }, label: "Open flashcards" },
        });
      } catch (e) {
        setStep(id, "flashcards", { status: "error", error: errorText(e) });
      }
    },
    workbook: async (id, videoId) => {
      setStep(id, "workbook", { status: "running", error: undefined });
      try {
        await genW({ data: { video_id: videoId, if_missing: true } });
        setStep(id, "workbook", { status: "done", link: { to: "/workbook/$videoId", params: { videoId }, label: "Open workbook" } });
      } catch (e) {
        setStep(id, "workbook", { status: "error", error: errorText(e) });
      }
    },
  };

  // Everything after the content is saved. Extras only need the content, so they run
  // alongside the quiz; tags wait for the quiz as before.
  const runPack = async (id: string, videoId: string) => {
    update(id, (j) => ({ ...j, videoId, outcome: null, needsManualTranscript: false }));
    window.dispatchEvent(new Event("memberry:library-changed"));
    const extras = Promise.all([steps.summary(id, videoId), steps.flashcards(id, videoId), steps.workbook(id, videoId)]);
    await steps.questions(id, videoId);
    await steps.tags(id, videoId);
    void idx({ data: { video_id: videoId } }).catch(() => {});
    void rebuildMap({ data: { video_id: videoId } }).catch(() => {});
    await extras;
    finish(id);
  };

  const failFetch = (id: string, e: unknown) => setStep(id, "fetch", { status: "error", error: errorText(e) });

  const runFetch = async (id: string) => {
    const input = inputsRef.current[id];
    if (!input) return;
    update(id, (j) => ({ ...j, steps: initialSteps(), outcome: null, needsManualTranscript: false }));
    try {
      if (input.kind === "youtube") {
        const s1 = await start({ data: { url: input.url } });
        update(id, (j) => ({ ...j, videoId: s1.video_id, title: s1.title ?? j.title }));
        if (s1.transcript_status === "failed") {
          setStep(id, "fetch", {
            status: "error",
            error: s1.transcript_error ?? "We couldn't pull the transcript automatically. Paste it to continue.",
          });
          update(id, (j) => ({ ...j, needsManualTranscript: true }));
          return;
        }
        setStep(id, "fetch", { status: "done", detail: `${s1.title ?? "Video"} · ${s1.transcript_length.toLocaleString()} chars` });
        await runPack(id, s1.video_id);
      } else if (input.kind === "text") {
        const res = await ingestTextFn({ data: input.input });
        update(id, (j) => ({ ...j, title: res.title }));
        setStep(id, "fetch", { status: "done", detail: `${res.title} · ${res.length.toLocaleString()} characters` });
        await runPack(id, res.video_id);
      } else {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Please sign in again.");
        const path = `${user.id}/${crypto.randomUUID()}.pdf`;
        const { error: upErr } = await supabase.storage.from("sources").upload(path, input.file, { contentType: "application/pdf" });
        if (upErr) throw new Error(upErr.message);
        const res = await ingestPdfFn({ data: { storage_path: path, filename: input.file.name } });
        update(id, (j) => ({ ...j, title: res.title }));
        setStep(id, "fetch", { status: "done", detail: `${res.title} · ${res.pages} pages` });
        await runPack(id, res.video_id);
      }
    } catch (e) {
      failFetch(id, e);
      toast.error(errorText(e));
    }
  };

  const enqueue = (title: string, input: JobInput) => {
    const id = crypto.randomUUID();
    inputsRef.current[id] = input;
    const job: Job = { id, title, videoId: null, steps: initialSteps(), needsManualTranscript: false, outcome: null, createdAt: Date.now() };
    jobsRef.current = [job, ...jobsRef.current];
    setJobs(jobsRef.current);
    void runFetch(id);
    return id;
  };

  const value: GenerationContextValue = {
    jobs,
    startYoutube: (url) => enqueue(url, { kind: "youtube", url }),
    startText: (input) => enqueue(input.title || input.filename || "Pasted text", { kind: "text", input }),
    startPdf: (file) => enqueue(file.name, { kind: "pdf", file }),
    submitTranscript: async (id, transcript) => {
      const job = getJob(id);
      if (!job?.videoId) return;
      await submitManual({ data: { video_id: job.videoId, transcript } });
      update(id, (j) => ({ ...j, needsManualTranscript: false }));
      setStep(id, "fetch", { status: "done", error: undefined, detail: `Manual transcript · ${transcript.length.toLocaleString()} chars` });
      await runPack(id, job.videoId);
    },
    retryStep: (id, key) => {
      const job = getJob(id);
      if (!job) return;
      if (key === "fetch" || !job.videoId) {
        void runFetch(id);
        return;
      }
      update(id, (j) => ({ ...j, outcome: null }));
      void steps[key](id, job.videoId).then(() => finish(id));
    },
    dismiss: (id) => {
      delete inputsRef.current[id];
      jobsRef.current = jobsRef.current.filter((j) => j.id !== id);
      setJobs(jobsRef.current);
    },
  };

  // Closing the tab is the one thing that stops a build, so warn before it happens.
  const anyRunning = useMemo(() => jobs.some(isRunning), [jobs]);
  useEffect(() => {
    if (!anyRunning) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyRunning]);

  return <GenerationContext.Provider value={value}>{children}</GenerationContext.Provider>;
}
