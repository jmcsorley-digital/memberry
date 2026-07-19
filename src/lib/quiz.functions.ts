import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  video_id: z.string().uuid(),
  transcript: z.string().min(1).optional(),
});

// generate_quiz: called by the web app and (later) the Chrome extension.
// Verifies the video belongs to the caller, then creates question rows.
export const generateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: video, error: vErr } = await supabase
      .from("videos")
      .select("id, user_id, title")
      .eq("id", data.video_id)
      .maybeSingle();
    if (vErr) throw new Error(vErr.message);
    if (!video || video.user_id !== userId) throw new Error("Video not found");

    if (data.transcript) {
      await supabase.from("videos").update({ transcript: data.transcript }).eq("id", video.id);
    }

    // TODO: Replace this stub with a real AI call (e.g. Lovable AI Gateway)
    // that reads the transcript and returns structured questions.
    const placeholders = [1, 2, 3].map((n) => ({
      video_id: video.id,
      question_text: `Placeholder question ${n}: What is a key point from this video?`,
      answer: `Placeholder answer ${n}. Replace with AI-generated content.`,
      talking_point: `Talking point ${n}`,
    }));

    const { data: inserted, error: qErr } = await supabase
      .from("questions")
      .insert(placeholders)
      .select("id");
    if (qErr) throw new Error(qErr.message);

    return { ok: true, count: inserted?.length ?? 0 };
  });
