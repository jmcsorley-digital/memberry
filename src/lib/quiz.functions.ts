import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const schema = z.object({
  video_id: z.string().uuid(),
  transcript: z.string().min(1).optional(),
});

// Structured-output schemas stay flat + constraint-free per AI SDK rules.
// All limits are stated in the prompt and clamped in code.
const questionsSchema = z.object({
  questions: z.array(
    z.object({
      question_text: z.string(),
      choices: z.array(z.string()),
      correct_index: z.number(),
      distractor_kind: z.string(), // "easy" or "plausible"
      answer: z.string(),
      talking_point: z.string(),
    }),
  ),
});

const tagsSchema = z.object({
  tags: z.array(z.object({ slug: z.string(), label: z.string() })),
});

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// generate_quiz: called by the web app and (later) the Chrome extension.
// Verifies the video belongs to the caller, then generates real MCQ questions
// and topic tags from the transcript via Lovable AI Gateway.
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

    if (!data.transcript) {
      throw new Error("A transcript is required to generate questions.");
    }
    await supabase.from("videos").update({ transcript: data.transcript }).eq("id", video.id);

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-3.5-flash");

    // --- Call A: MCQ questions -------------------------------------------------
    const questionsPrompt = `You are a rigorous quiz author for a spaced-repetition learning app.

Read the transcript below and identify the 5 to 8 most important talking points. For each talking point, write ONE multiple-choice question.

Rules for each question:
- Exactly 4 answer choices. Exactly one is correct.
- Two distractors must be clearly wrong to anyone who watched — surface-level, off-topic, or directly contradicted by the transcript.
- For roughly HALF of the questions (not all of them), make the third distractor a "plausible half-truth": close to correct, easy to fall for. For the rest, all three distractors should be the easy kind.
- Set "distractor_kind" to "plausible" when a plausible half-truth distractor is included, otherwise "easy".
- "correct_index" is the 0-based index (0-3) of the correct choice in "choices".
- "answer" is a 1-2 sentence canonical explanation shown after the user picks.
- "talking_point" is a short phrase (3-6 words) naming the concept tested.
- Do not repeat the question text inside "answer".
- Vary the position of the correct answer across questions.

Return between 3 and 8 questions.

Transcript:
"""
${data.transcript.slice(0, 20000)}
"""`;

    let mcqs: z.infer<typeof questionsSchema>["questions"] = [];
    try {
      const { output } = await generateText({
        model,
        output: Output.object({ schema: questionsSchema }),
        prompt: questionsPrompt,
      });
      mcqs = output.questions;
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error)) {
        try {
          const parsed = JSON.parse(error.text ?? "{}");
          mcqs = questionsSchema.parse(parsed).questions;
        } catch {
          throw new Error("The model returned an unusable response. Try again.");
        }
      } else {
        throw error;
      }
    }

    // Clamp + normalize in code (schema is constraint-free).
    mcqs = mcqs
      .filter((q) => Array.isArray(q.choices) && q.choices.length === 4)
      .map((q) => ({
        ...q,
        correct_index: Math.max(0, Math.min(3, Math.trunc(q.correct_index))),
        distractor_kind: q.distractor_kind === "plausible" ? "plausible" : "easy",
      }))
      .slice(0, 8);

    if (mcqs.length === 0) {
      throw new Error("No questions could be generated from that transcript.");
    }

    const { data: insertedQs, error: qErr } = await supabase
      .from("questions")
      .insert(
        mcqs.map((q) => ({
          video_id: video.id,
          question_text: q.question_text,
          answer: q.answer,
          talking_point: q.talking_point,
          choices: q.choices,
          correct_index: q.correct_index,
          distractor_kind: q.distractor_kind,
        })),
      )
      .select("id");
    if (qErr) throw new Error(qErr.message);

    // --- Call B: Tags (auto-categorization) -----------------------------------
    const tagList: { slug: string; label: string }[] = [];
    try {
      const { data: existing } = await supabase
        .from("tags")
        .select("slug, label")
        .eq("user_id", userId);
      const existingList = (existing ?? [])
        .map((t) => `- ${t.label} (${t.slug})`)
        .join("\n") || "(none yet)";

      const tagsPrompt = `Categorize this video's transcript into 1 to 4 short topic tags.

The user's existing tags:
${existingList}

Rules:
- Strongly prefer reusing an existing tag when it fits. Match by meaning, not just exact wording.
- Only invent a new tag for a genuinely new theme the existing tags don't cover.
- Tags should be broad themes a person would want to filter by later (e.g. "business", "health", "spiritual", "personal-growth", "technology", "history").
- "slug" is lowercase kebab-case, 1-3 words.
- "label" is a short human title (Title Case, 1-3 words).
- Return 1 to 4 tags.

Transcript:
"""
${data.transcript.slice(0, 12000)}
"""`;

      const { output } = await generateText({
        model,
        output: Output.object({ schema: tagsSchema }),
        prompt: tagsPrompt,
      });
      const cleaned = (output.tags ?? [])
        .map((t) => ({ slug: slugify(t.slug || t.label), label: t.label.trim() }))
        .filter((t) => t.slug && t.label)
        .slice(0, 4);
      tagList.push(...cleaned);
    } catch {
      // Tagging is best-effort — don't fail the whole generation.
    }

    if (tagList.length > 0) {
      const rows = tagList.map((t) => ({ user_id: userId, slug: t.slug, label: t.label }));
      // Upsert to preserve stable ids across videos.
      const { data: upserted } = await supabase
        .from("tags")
        .upsert(rows, { onConflict: "user_id,slug" })
        .select("id, slug");
      const linkRows = (upserted ?? []).map((t) => ({ video_id: video.id, tag_id: t.id }));
      if (linkRows.length > 0) {
        await supabase.from("video_tags").upsert(linkRows, { onConflict: "video_id,tag_id" });
      }
    }

    return {
      ok: true,
      count: insertedQs?.length ?? 0,
      tags: tagList,
    };
  });
