import { describe, expect, it } from "vitest";
import { initialSteps, isRunning, jobHeadline, patchStep, settleOutcome, type Job } from "./generation-jobs";

const job = (over: Partial<Job> = {}): Job => ({
  id: "j1",
  title: "Algebra basics",
  videoId: null,
  steps: initialSteps(),
  needsManualTranscript: false,
  outcome: null,
  createdAt: 0,
  ...over,
});

const allDone = (j: Job) =>
  (["fetch", "questions", "tags", "summary", "flashcards", "workbook"] as const).reduce((acc, k) => patchStep(acc, k, { status: "done" }), j);

describe("generation jobs", () => {
  it("starts with content reading in progress", () => {
    const j = job();
    expect(j.steps[0]).toMatchObject({ key: "fetch", status: "running" });
    expect(isRunning(j)).toBe(true);
    expect(jobHeadline(j)).toEqual({ tone: "running", text: "Reading content… (0 of 5 ready)" });
  });

  it("patches one step without touching others", () => {
    const j = patchStep(job(), "questions", { status: "done", detail: "8 questions ready" });
    expect(j.steps.find((s) => s.key === "questions")).toMatchObject({ status: "done", detail: "8 questions ready" });
    expect(j.steps.find((s) => s.key === "summary")?.status).toBe("pending");
  });

  it("has no outcome while parts are still pending or running", () => {
    const j = patchStep(patchStep(job(), "fetch", { status: "done" }), "questions", { status: "running" });
    expect(settleOutcome(j)).toBeNull();
  });

  it("reports success when every part is done", () => {
    const j = allDone(job());
    expect(settleOutcome(j)).toEqual({ tone: "success", text: "Your study pack is ready." });
    expect(isRunning(j)).toBe(false);
  });

  it("names the parts that failed", () => {
    const j = patchStep(allDone(job()), "workbook", { status: "error", error: "Timed out" });
    expect(settleOutcome(j)?.tone).toBe("partial");
    expect(settleOutcome(j)?.text).toContain("workbook needs another try");
  });

  it("counts finished parts in the running headline", () => {
    let j = patchStep(job(), "fetch", { status: "done" });
    j = patchStep(patchStep(j, "summary", { status: "done" }), "questions", { status: "running" });
    expect(jobHeadline(j).text).toBe("Writing quiz… (1 of 5 ready)");
  });

  it("flags a failed content read or missing transcript for attention", () => {
    expect(jobHeadline(patchStep(job(), "fetch", { status: "error", error: "Bad link" }))).toEqual({ tone: "attention", text: "Bad link" });
    expect(jobHeadline(job({ needsManualTranscript: true })).tone).toBe("attention");
  });

  it("uses the settled outcome once finished", () => {
    const j = allDone(job());
    expect(jobHeadline({ ...j, outcome: settleOutcome(j) })).toEqual({ tone: "ready", text: "Your study pack is ready." });
  });
});
