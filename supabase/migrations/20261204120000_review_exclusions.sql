-- Items a person removed from spaced repetition. Daily intake and auto-add skip them,
-- so a removed question or flashcard never comes back into review on its own.
CREATE TABLE public.review_exclusions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid REFERENCES public.questions(id) ON DELETE CASCADE,
  flashcard_id uuid REFERENCES public.flashcards(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((question_id IS NOT NULL) <> (flashcard_id IS NOT NULL))
);
CREATE UNIQUE INDEX review_exclusions_user_question_uniq ON public.review_exclusions (user_id, question_id) WHERE question_id IS NOT NULL;
CREATE UNIQUE INDEX review_exclusions_user_flashcard_uniq ON public.review_exclusions (user_id, flashcard_id) WHERE flashcard_id IS NOT NULL;
GRANT SELECT, INSERT, DELETE ON public.review_exclusions TO authenticated;
GRANT ALL ON public.review_exclusions TO service_role;
ALTER TABLE public.review_exclusions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own review exclusions" ON public.review_exclusions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
