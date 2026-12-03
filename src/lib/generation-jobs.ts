// Pure state for study-pack generation jobs. Jobs run app-wide (see GenerationProvider),
// so the add-source window can close and several sources can build at once.
import { packOutcomeMessage } from "@/lib/study-pack";

export type JobStepKey = "fetch" | "questions" | "tags" | "summary" | "flashcards" | "workbook";
export type JobStepStatus = "pending" | "running" | "done" | "error";

export type JobLink = { to: string; params: Record<string, string>; label: string };

export type JobStep = {
  key: JobStepKey;
  label: string;
  status: JobStepStatus;
  detail?: string;
  error?: string;
  link?: JobLink;
};

export type JobOutcome = ReturnType<typeof packOutcomeMessage>;

export type Job = {
  id: string;
  title: string;
  videoId: string | null;
  steps: JobStep[];
  needsManualTranscript: boolean;
  outcome: JobOutcome | null;
  createdAt: number;
};

/** The parts whose success decides the final outcome (fetch must succeed to get this far). */
export const PACK_PARTS: JobStepKey[] = ["questions", "tags", "summary", "flashcards", "workbook"];

const PART_NAMES: Record<JobStepKey, string> = {
  fetch: "content",
  questions: "quiz",
  tags: "tags",
  summary: "summary",
  flashcards: "flashcards",
  workbook: "workbook",
};

export function initialSteps(): JobStep[] {
  return [
    { key: "fetch", label: "Reading content", status: "running" },
    { key: "questions", label: "Writing quiz", status: "pending" },
    { key: "tags", label: "Organizing (category & topics)", status: "pending" },
    { key: "summary", label: "Summarizing", status: "pending" },
    { key: "flashcards", label: "Making flashcards", status: "pending" },
    { key: "workbook", label: "Building workbook", status: "pending" },
  ];
}

export function patchStep(job: Job, key: JobStepKey, patch: Partial<JobStep>): Job {
  return { ...job, steps: job.steps.map((s) => (s.key === key ? { ...s, ...patch } : s)) };
}

export function isRunning(job: Job): boolean {
  return job.steps.some((s) => s.status === "running");
}

/** Outcome once every pack part has settled, otherwise null. */
export function settleOutcome(job: Job): JobOutcome | null {
  const parts = job.steps.filter((s) => PACK_PARTS.includes(s.key));
  if (parts.some((s) => s.status === "pending" || s.status === "running")) return null;
  return packOutcomeMessage(parts.map((s) => ({ name: PART_NAMES[s.key], ok: s.status === "done" })));
}

export type JobHeadline = { tone: "running" | "ready" | "attention"; text: string };

/** One-line status for compact lists like the topbar tray. */
export function jobHeadline(job: Job): JobHeadline {
  if (job.needsManualTranscript) return { tone: "attention", text: "Needs a transcript" };
  const fetch = job.steps.find((s) => s.key === "fetch");
  if (fetch?.status === "error") return { tone: "attention", text: fetch.error ?? "Couldn't read this content" };
  const running = job.steps.find((s) => s.status === "running");
  if (running) {
    const done = job.steps.filter((s) => PACK_PARTS.includes(s.key) && s.status === "done").length;
    return { tone: "running", text: `${running.label}… (${done} of ${PACK_PARTS.length} ready)` };
  }
  if (job.outcome) return { tone: job.outcome.tone === "success" ? "ready" : "attention", text: job.outcome.text };
  return { tone: "running", text: "Starting…" };
}
