import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateText } from "ai";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

// Generate 3 first-person affirmations grounded in a video's lessons and save them.
export const generateAffirmationsFromVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ video_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: video } = await supabase
      .from("videos")
      .select("id, user_id, transcript, title, channel")
      .eq("id", data.video_id)
      .maybeSingle();
    if (!video || video.user_id !== userId) throw new Error("Video not found");
    if (!video.transcript) throw new Error("No transcript on file for this video.");

    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");
    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-3.5-flash");

    const prompt = `Read the lesson below and write exactly 3 short identity affirmations that help someone live out its main ideas.

Rules:
- First person, present tense ("I am...", "I choose...", "I do...").
- Under 18 words each. Specific to the lesson, not generic.
- Never mention a video, transcript, or speaker.
- Output only the 3 affirmations, one per line, no numbering or quotes.

Lesson${video.title ? ` (${video.title})` : ""}:
"""
${video.transcript.slice(0, 30000)}
"""`;

    const result = await generateText({ model, prompt });
    const lines = (result.text ?? "")
      .split("\n")
      .map((l) => l.replace(/^[\s\-*\d.)"“]+/, "").replace(/["”]+$/, "").trim())
      .filter((l) => l.length > 5 && l.length < 200)
      .slice(0, 3);
    if (!lines.length) throw new Error("Couldn't create affirmations from this video. Try again.");

    const { data: rows, error } = await supabase
      .from("affirmations")
      .insert(lines.map((text) => ({ user_id: userId, text, source: "ai", category: "growth", video_id: video.id })))
      .select("id, text");
    if (error) throw new Error(error.message);
    return { affirmations: rows ?? [] };
  });
