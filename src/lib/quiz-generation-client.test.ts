import { describe, expect, it, vi } from "vitest";
import { generateQuizResilient, LOST_RESPONSE_MESSAGE } from "./quiz-generation-client";

const now = () => Date.parse("2026-12-03T12:00:00Z");

describe("generateQuizResilient", () => {
  it("returns the count from a normal response without checking the database", async () => {
    const countSaved = vi.fn();
    await expect(generateQuizResilient(async () => ({ count: 8 }), countSaved, now)).resolves.toBe(8);
    expect(countSaved).not.toHaveBeenCalled();
  });

  it("recovers the saved count when the response is missing", async () => {
    const countSaved = vi.fn(async () => 12);
    await expect(generateQuizResilient(async () => undefined, countSaved, now)).resolves.toBe(12);
    expect(countSaved).toHaveBeenCalledWith("2026-12-03T11:59:00.000Z");
  });

  it("recovers when the response is an unexpected shape", async () => {
    await expect(generateQuizResilient(async () => ({ error: "Bad gateway" }), async () => 5, now)).resolves.toBe(5);
  });

  it("fails with a clear message when nothing was saved", async () => {
    await expect(generateQuizResilient(async () => null, async () => 0, now)).rejects.toThrow(LOST_RESPONSE_MESSAGE);
  });

  it("fails with the clear message when the database check also fails", async () => {
    const countSaved = async () => { throw new Error("offline"); };
    await expect(generateQuizResilient(async () => undefined, countSaved, now)).rejects.toThrow(LOST_RESPONSE_MESSAGE);
  });

  it("passes real server errors through unchanged", async () => {
    const call = async () => { throw new Error("You've hit the hourly AI limit."); };
    await expect(generateQuizResilient(call, async () => 3, now)).rejects.toThrow("You've hit the hourly AI limit.");
  });
});
