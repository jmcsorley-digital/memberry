import { describe, expect, it } from "vitest";
import { salvageQuestions } from "./quiz-salvage";

const q = {
  question_text: "Why does compound interest grow faster over time?",
  choices: ["a", "b", "c", "d"],
  correct_index: 2,
  distractor_kind: "plausible",
  answer: "Because interest is earned on past interest.",
  talking_point: "compound interest growth",
};

describe("salvageQuestions", () => {
  it("reads a single question object", () => {
    expect(salvageQuestions(JSON.stringify(q))).toEqual([q]);
  });

  it("reads a { questions: [...] } wrapper", () => {
    expect(salvageQuestions(JSON.stringify({ questions: [q, q] }))).toHaveLength(2);
  });

  it("reads a bare array, as when a hint asks for several questions", () => {
    expect(salvageQuestions(JSON.stringify([q, { ...q, question_text: "What else?" }]))[1].question_text).toBe("What else?");
  });

  it("strips a markdown code fence and surrounding prose", () => {
    const text = "Here you go:\n```json\n" + JSON.stringify(q) + "\n```\nHope that helps!";
    expect(salvageQuestions(text)).toEqual([q]);
  });

  it("finds JSON surrounded by prose without a fence", () => {
    expect(salvageQuestions("Sure! " + JSON.stringify(q) + " Done.")).toEqual([q]);
  });

  it("accepts a 'question' alias and fills missing fields", () => {
    const [r] = salvageQuestions(JSON.stringify({ question: "What is X?", choices: [1, 2, 3, 4] }));
    expect(r.question_text).toBe("What is X?");
    expect(r.choices).toEqual(["1", "2", "3", "4"]);
    expect(r.distractor_kind).toBe("easy");
  });

  it("returns nothing for unusable text", () => {
    expect(salvageQuestions(undefined)).toEqual([]);
    expect(salvageQuestions("not json at all")).toEqual([]);
    expect(salvageQuestions(JSON.stringify({ foo: "bar" }))).toEqual([]);
  });
});
