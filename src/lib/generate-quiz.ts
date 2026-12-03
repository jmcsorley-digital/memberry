import { supabase } from "@/integrations/supabase/client";
import { generateQuizResilient } from "@/lib/quiz-generation-client";

type GenerateQuestionsFn = (opts: { data: { video_id: string } }) => Promise<unknown>;

/** Generates a source's quiz and returns how many questions were saved. */
export function generateQuizFor(genQ: GenerateQuestionsFn, videoId: string): Promise<number> {
  return generateQuizResilient(
    () => genQ({ data: { video_id: videoId } }),
    async (since) => {
      const { count, error } = await supabase
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("video_id", videoId)
        .gte("created_at", since);
      if (error) throw error;
      return count ?? 0;
    },
  );
}
