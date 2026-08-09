import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { estimateQuestionTarget } from "@/lib/sm2";

const deckSchema = z.object({
  cards: z.array(z.object({ front: z.string(), back: z.string() })),
});

type RawCard = { front: string; back: string };

function cleanCards(cards: RawCard[]): RawCard[] {
  const seen = new Set<string>();
  const out: RawCard[] = [];
  for (const c of cards) {
    const front = String(c.front ?? "").trim();
    const back = String(c.back ?? "").trim();
    if (front.length < 3 || back.length < 3) continue;
    const key = front.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ front, back });
  }
  return out.slice(0, 30);
}

// Generate (or regenerate) a flashcard deck for a video.
export const generateFlashcards = createServerFn({ method: "POST" })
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

    const sizing = estimateQuestionTarget(video.transcript);
    const target = Math.max(6, Math.min(30, sizing.target + 4));
    const speaker = video.channel?.trim() || "the host";

    const prompt = `You are writing two-sided study flashcards (cue cards) from the content below.

Write exactly ${target} cards.
- FRONT: a term, concept, framework name, question, or key number. Short — under 12 words.
- BACK: a concise, self-contained explanation in 1-2 sentences.
- Cover definitions, frameworks, key numbers, and cause-and-effect relationships.
- Never reference "the transcript", "this video", "the speaker", or "the clip". If attribution helps, name the host: "${speaker}".
- Each card must stand alone. No duplicates.

Content${video.title ? ` (title: ${video.title})` : ""}:
"""
${video.transcript.slice(0, 60000)}
"""`;

    let cards: RawCard[] = [];
    try {
      const result = await generateText({
        model,
        output: Output.object({ schema: deckSchema }),
        prompt,
      });
      cards = result.output.cards;
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error)) {
        try {
          const parsed = JSON.parse(error.text ?? "{}") as { cards?: RawCard[] };
          cards = Array.isArray(parsed) ? (parsed as RawCard[]) : (parsed.cards ?? []);
        } catch {
          throw new Error("The model returned an unusable response. Try again.");
        }
      } else {
        throw error;
      }
    }

    const cleaned = cleanCards(cards);
    if (cleaned.length === 0) throw new Error("Couldn't build flashcards from this video. Try again.");

    const { data: existing } = await supabase
      .from("flashcard_decks")
      .select("id")
      .eq("user_id", userId)
      .eq("video_id", data.video_id)
      .maybeSingle();

    let deckId = existing?.id ?? null;
    if (deckId) {
      await supabase.from("flashcards").delete().eq("deck_id", deckId);
    } else {
      const { data: deck, error } = await supabase
        .from("flashcard_decks")
        .insert({
          user_id: userId,
          video_id: data.video_id,
          title: video.title ? `${video.title} — flashcards` : "Flashcards",
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      deckId = deck.id;
    }

    const { error: insErr } = await supabase.from("flashcards").insert(
      cleaned.map((c, i) => ({
        deck_id: deckId!,
        user_id: userId,
        front: c.front,
        back: c.back,
        sort_order: i,
      })),
    );
    if (insErr) throw new Error(insErr.message);

    return { deck_id: deckId!, count: cleaned.length };
  });

export const upsertFlashcard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        deck_id: z.string().uuid(),
        front: z.string().min(1),
        back: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.id) {
      const { error } = await supabase
        .from("flashcards")
        .update({ front: data.front.trim(), back: data.back.trim() })
        .eq("id", data.id)
        .eq("user_id", userId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { count } = await supabase
      .from("flashcards")
      .select("id", { count: "exact", head: true })
      .eq("deck_id", data.deck_id);
    const { data: row, error } = await supabase
      .from("flashcards")
      .insert({
        deck_id: data.deck_id,
        user_id: userId,
        front: data.front.trim(),
        back: data.back.trim(),
        sort_order: count ?? 0,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const deleteFlashcard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: cards } = await supabase
      .from("cards")
      .select("id")
      .eq("flashcard_id", data.id)
      .eq("user_id", userId);
    const cardIds = (cards ?? []).map((c) => c.id);
    if (cardIds.length) {
      await supabase.from("reviews").delete().in("card_id", cardIds);
      await supabase.from("cards").delete().in("id", cardIds);
    }
    const { error } = await supabase
      .from("flashcards")
      .delete()
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// "Remember this" — put a flashcard into the spaced-repetition queue (or take it out).
export const toggleFlashcardRemembered = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ flashcard_id: z.string().uuid(), remember: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("cards")
      .select("id")
      .eq("user_id", userId)
      .eq("flashcard_id", data.flashcard_id)
      .maybeSingle();

    if (!data.remember) {
      if (existing) {
        await supabase.from("reviews").delete().eq("card_id", existing.id);
        await supabase.from("cards").delete().eq("id", existing.id);
      }
      return { card_id: null };
    }
    if (existing) return { card_id: existing.id };

    const { data: row, error } = await supabase
      .from("cards")
      .insert({
        user_id: userId,
        flashcard_id: data.flashcard_id,
        next_review_date: new Date().toISOString().slice(0, 10),
        status: "new",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { card_id: row.id };
  });
