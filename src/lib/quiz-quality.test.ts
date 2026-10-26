import { describe, it, expect } from "vitest";
import { isQualityQuestion } from "./quiz.functions";

const base = { answer: "Because it builds conflict.", choices: ["a", "b", "c", "d"], correct_index: 0 };

describe("quiz quality check", () => {
  it("accepts author attribution used for text and PDF sources", () => {
    expect(isQualityQuestion({ ...base, question_text: 'According to the author of "Storytelling", why avoid "and then"?' })).toBe(true);
  });
  it("still rejects references to the transcript or video", () => {
    expect(isQualityQuestion({ ...base, question_text: "According to the transcript, why avoid this?" })).toBe(false);
    expect(isQualityQuestion({ ...base, question_text: "In this video, what is the main rule?" })).toBe(false);
  });
});

import { estimateQuestionTarget, estimatePdfQuestionTarget } from "./sm2";
describe("minimum quiz size", () => {
  it("asks for at least 5 questions even for very short sources", () => {
    expect(estimateQuestionTarget("word ".repeat(50)).target).toBe(5);
    expect(estimatePdfQuestionTarget("word ".repeat(50)).target).toBe(5);
  });
});
