import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chunkTranscript, embedTexts } from "@/lib/embeddings.server";
import { AI_MAX_EMBED_CHARS, capSourceText } from "@/lib/ai-limits";

// Index (or re-index) a single video's transcript into video_chunks.
export const indexVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ video_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: video } = await supabase
      .from("videos")
      .select("id, user_id, transcript")
      .eq("id", data.video_id)
      .maybeSingle();
    if (!video || video.user_id !== userId) throw new Error("Video not found");
    if (!video.transcript || video.transcript.trim().length < 20) {
      return { chunks: 0, skipped: true as const };
    }

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const chunks = chunkTranscript(capSourceText(video.transcript, AI_MAX_EMBED_CHARS));
    if (chunks.length === 0) return { chunks: 0, skipped: true as const };

    const { enforceAiRateLimit } = await import("@/lib/ai-rate-limit.server");
    await enforceAiRateLimit(userId, "indexVideo");

    // Batch embedding requests (<= 96 per call to stay safely under caps).
    const BATCH = 96;
    const vectors: number[][] = [];
    for (let i = 0; i < chunks.length; i += BATCH) {
      const slice = chunks.slice(i, i + BATCH);
      const v = await embedTexts(apiKey, slice);
      vectors.push(...v);
    }

    // Clear old chunks for this video, then insert fresh ones.
    await supabase.from("video_chunks").delete().eq("video_id", video.id);

    const rows = chunks.map((content, i) => ({
      user_id: userId,
      video_id: video.id,
      chunk_index: i,
      content,
      // pgvector accepts JSON-array-as-text
      embedding: JSON.stringify(vectors[i]),
      transcript_length: video.transcript!.length,
    }));
    const { error } = await supabase.from("video_chunks").insert(rows);
    if (error) throw new Error(error.message);
    return { chunks: rows.length, skipped: false as const };
  });

// Backfill: index every video the user owns that has no chunks yet.
export const backfillIndex = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: videos } = await supabase
      .from("videos")
      .select("id, transcript")
      .eq("user_id", userId);
    const targets = (videos ?? []).filter((v) => v.transcript && v.transcript.trim().length >= 20);
    if (targets.length === 0) return { processed: 0, total: 0 };

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    let processed = 0;
    for (const v of targets) {
      const { count } = await supabase
        .from("video_chunks")
        .select("id", { count: "exact", head: true })
        .eq("video_id", v.id);
      if ((count ?? 0) > 0) continue;

      const chunks = chunkTranscript(capSourceText(v.transcript!, AI_MAX_EMBED_CHARS));
      if (chunks.length === 0) continue;
      const { enforceAiRateLimit } = await import("@/lib/ai-rate-limit.server");
      await enforceAiRateLimit(userId, "backfillIndex");
      const BATCH = 96;
      const vectors: number[][] = [];
      for (let i = 0; i < chunks.length; i += BATCH) {
        const vs = await embedTexts(apiKey, chunks.slice(i, i + BATCH));
        vectors.push(...vs);
      }
      const rows = chunks.map((content, i) => ({
        user_id: userId,
        video_id: v.id,
        chunk_index: i,
        content,
        embedding: JSON.stringify(vectors[i]),
        transcript_length: v.transcript!.length,
      }));
      const { error } = await supabase.from("video_chunks").insert(rows);
      if (!error) processed += 1;
    }
    return { processed, total: targets.length };
  });