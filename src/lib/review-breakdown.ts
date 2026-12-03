// Explains what an "Add to review (N)" button will add, since N covers quiz questions
// and flashcards together and otherwise doesn't match the quiz length.
export function reviewBreakdown(total: number, pendingQuiz: number): string | null {
  const quiz = Math.max(0, Math.min(total, pendingQuiz));
  const cards = total - quiz;
  if (total <= 0 || cards === 0) return null;
  const q = `${quiz} quiz question${quiz === 1 ? "" : "s"}`;
  const c = `${cards} flashcard${cards === 1 ? "" : "s"}`;
  return quiz === 0 ? `Includes ${c} from this source` : `Includes ${q} + ${c} from this source`;
}
