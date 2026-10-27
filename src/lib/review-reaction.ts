export type ReviewReaction = "idle" | "correct" | "incorrect" | "self-rated" | "error";

/**
 * Character/feedback state for the Review mascot. Only a submitted, app-checked
 * answer can be correct/incorrect; selecting an option never changes it, and a
 * save error is never shown as an incorrect answer.
 */
export function reviewReaction(s: { revealed: boolean; correct: boolean | null; error: boolean }): ReviewReaction {
  if (s.error) return "error";
  if (!s.revealed) return "idle";
  if (s.correct === true) return "correct";
  if (s.correct === false) return "incorrect";
  return "self-rated";
}

export const REACTION_COPY: Record<ReviewReaction, { title: string; body: string }> = {
  idle: { title: "You're building lasting recall.", body: "Take a moment to remember before you answer." },
  correct: { title: "That's it! You're making it stick.", body: "Rate how easy that felt to set your next review." },
  incorrect: { title: "Not quite — let's work through it.", body: "Check the correct answer and explanation, then rate it." },
  "self-rated": { title: "How well did you remember it?", body: "Compare with the answer and rate your recall honestly." },
  error: { title: "Something went wrong saving that.", body: "Your answer wasn't recorded. Please try again." },
};

export function reactionImage(r: ReviewReaction): "idle" | "correct" | "incorrect" {
  return r === "correct" ? "correct" : r === "incorrect" ? "incorrect" : "idle";
}
