import { createFileRoute } from "@tanstack/react-router";
import { streamText, type ModelMessage } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { chunkTranscript, embedQuery } from "@/lib/embeddings.server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { parseWireContext, buildTutorContextBlock, TUTOR_SYSTEM } from "@/lib/tutor-context";
import { ACTIONS_PROMPT, type CitedSource } from "@/lib/tutor-actions";
import { AI_MAX_CHAT_HISTORY_MESSAGES, validateChatMessage } from "@/lib/ai-limits";
import { consumeAiQuota } from "@/lib/ai-rate-limit.server";

type Body = {
  thread_id: string;
  message: string;
  context?: unknown;
};

const TUTOR_HISTORY = 12;

const MODEL = "google/gemini-3.5-flash";
const RETRIEVAL_K = 6;

export const Route = createFileRoute("/api/chat")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        // AuthN: bearer token from client attacher
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        if (!token) return new Response("Unauthorized", { status: 401 });

        const supabaseUrl = process.env.SUPABASE_URL;
        const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
        const apiKey = process.env.LOVABLE_API_KEY;
        if (!supabaseUrl || !publishable || !apiKey) {
          return new Response("Server not configured", { status: 500 });
        }

        // Per-user Supabase client (RLS as caller)
        const userClient = createClient<Database>(supabaseUrl, publishable, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: `Bearer ${token}` } },
        });
        const { data: userRes } = await userClient.auth.getUser(token);
        const user = userRes.user;
        if (!user) return new Response("Unauthorized", { status: 401 });

        const body = (await request.json()) as Body;
        if (!body?.thread_id || !body?.message?.trim()) {
          return new Response("Bad request", { status: 400 });
        }
        const msgError = validateChatMessage(body.message);
        if (msgError) {
          return new Response(msgError, { status: 400 });
        }

        // Load thread + verify ownership
        const { data: thread } = await userClient
          .from("chat_threads")
          .select("id, user_id, scope, video_id, title")
          .eq("id", body.thread_id)
          .maybeSingle();
        if (!thread || thread.user_id !== user.id) {
          return new Response("Thread not found", { status: 404 });
        }

        const quota = await consumeAiQuota(user.id, `chat:${thread.scope}`);
        if (!quota.allowed) {
          return new Response(quota.message, { status: 429 });
        }

        // Load prior messages
        const { data: prior } = await userClient
          .from("chat_messages")
          .select("role, parts")
          .eq("thread_id", body.thread_id)
          .order("created_at", { ascending: true });

        const history: ModelMessage[] = (prior ?? []).map((m) => {
          const p = m.parts as unknown;
          const text =
            typeof p === "string"
              ? p
              : p && typeof p === "object" && "text" in (p as Record<string, unknown>)
                ? String((p as { text: unknown }).text ?? "")
                : "";
          const role = m.role === "assistant" ? "assistant" : "user";
          return { role, content: text } as ModelMessage;
        });

        const isTutor = thread.scope === "agent";
        // Retry support: if the last stored message is this exact user message, don't store it twice.
        const last = history[history.length - 1];
        const isRetry = !!last && last.role === "user" && last.content === body.message;
        if (isRetry) history.pop();
        const boundedHistory = history.slice(-(isTutor ? TUTOR_HISTORY : AI_MAX_CHAT_HISTORY_MESSAGES));

        // Tutor: verify the client-supplied source belongs to the caller before reading it.
        const tutorCtx = isTutor ? parseWireContext(body.context) : null;
        let tutorSource: { id: string; title: string | null; kind: string | null } | null = null;
        if (tutorCtx?.source_id) {
          const { data: src } = await userClient
            .from("videos")
            .select("id, title, kind, user_id")
            .eq("id", tutorCtx.source_id)
            .eq("user_id", user.id)
            .maybeSingle();
          if (src) tutorSource = { id: src.id, title: src.title, kind: src.kind };
        }
        const retrievalVideoId = isTutor ? tutorSource?.id ?? null : thread.video_id;

        // Tutor: list the learner's sources (ids the tutor may target in proposals).
        let library: { id: string; title: string | null }[] = [];
        if (isTutor) {
          const { data: lib } = await userClient
            .from("videos").select("id, title").eq("user_id", user.id)
            .order("created_at", { ascending: false }).limit(40);
          library = lib ?? [];
        }
        const titleOf = new Map(library.map((s) => [s.id, s.title ?? "Untitled"]));
        if (tutorSource) titleOf.set(tutorSource.id, tutorSource.title ?? "Untitled");

        // Retrieval: one source when known; the tutor otherwise searches the whole library.
        let retrievedContext = "";
        let sourceLabel = "";
        let excerpts: string[] = [];
        let cited: CitedSource[] = [];
        if (retrievalVideoId || isTutor) {
          try {
            const query = isTutor && tutorCtx?.question_text ? `${body.message}\n${tutorCtx.question_text}` : body.message;
            const qvec = await embedQuery(apiKey, query);
            const { data: chunks } = await userClient.rpc("match_video_chunks", {
              p_user_id: user.id,
              p_video_id: retrievalVideoId as string,
              query_embedding: JSON.stringify(qvec),
              match_count: RETRIEVAL_K,
            });
            if (chunks && chunks.length > 0) {
              excerpts = chunks.map((c) => {
                const t = titleOf.get(c.video_id);
                return isTutor && !retrievalVideoId && t ? `(from "${t}") ${c.content}` : c.content;
              });
              cited = chunks.map((c, i) => ({ n: i + 1, id: c.video_id, title: titleOf.get(c.video_id) ?? "Source" }));
              retrievedContext = chunks
                .map((c, i) => `[chunk ${i + 1}] ${c.content}`)
                .join("\n\n");
              sourceLabel = "from the video transcript";
            } else if (retrievalVideoId) {
              // Fallback: if not indexed yet, embed on-the-fly from transcript
              const { data: v } = await userClient
                .from("videos")
                .select("transcript")
                .eq("id", retrievalVideoId)
                .maybeSingle();
              if (v?.transcript) {
                const parts = chunkTranscript(v.transcript).slice(0, RETRIEVAL_K);
                excerpts = parts;
                cited = parts.map((_, i) => ({ n: i + 1, id: retrievalVideoId, title: titleOf.get(retrievalVideoId) ?? "Source" }));
                retrievedContext = parts.map((c, i) => `[chunk ${i + 1}] ${c}`).join("\n\n");
                sourceLabel = "from the video transcript (unindexed)";
              }
            }
          } catch (err) {
            console.warn("[chat] retrieval failed", err);
          }
        }

        // System prompt per scope
        const scopeSystem =
          thread.scope === "video"
            ? "You are the Learn assistant. Help the user reinforce and explore what they watched. Answer plainly, use the retrieved transcript excerpts as primary source, and clearly label when you're going beyond them."
            : thread.scope === "agent"
              ? "You are the Video Agent assistant. Help the user manage their video library: propose retagging, additional questions, or re-processing. IMPORTANT: never claim to have taken any action yourself — describe what you'd do and tell the user to click the matching Quick Action button to approve it."
              : "You are the Learn assistant for Memberry. Help the user reinforce and explore what they've been learning. Be concise. If you use information outside their library, say so.";

        const contextBlock = retrievedContext
          ? `\n\nRetrieved context ${sourceLabel}:\n"""\n${retrievedContext}\n"""\n\nWhen you use these excerpts, cite as "(from transcript)". When you go beyond them, cite as "(from general knowledge)".`
          : "";

        const system = isTutor
          ? TUTOR_SYSTEM.replace("you cannot take actions in the app (no tagging, regenerating, scheduling, or saving). Never claim to have done anything.", "you cannot take actions yourself; you may only propose them (see Actions). Never claim to have done anything.") +
            buildTutorContextBlock(tutorCtx, tutorSource, excerpts) +
            ACTIONS_PROMPT +
            `\n\nYour library (id: title):\n${library.map((s) => `${s.id}: ${s.title ?? "Untitled"}`).join("\n") || "(empty)"}`
          : scopeSystem + contextBlock;

        const gateway = createLovableAiGatewayProvider(apiKey);
        const model = gateway(MODEL);

        // Persist the user message NOW (so refresh shows it even if stream fails)
        if (!isRetry) await userClient.from("chat_messages").insert({
          thread_id: thread.id,
          user_id: user.id,
          role: "user",
          parts: { text: body.message } as unknown as never,
        });

        const messages: ModelMessage[] = [
          ...boundedHistory,
          { role: "user", content: body.message },
        ];

        const result = streamText({ model, instructions: system, messages, abortSignal: request.signal });

        // Persist the assistant reply on finish (background, using admin client
        // scoped to this thread to avoid token/refresh races)
        void (async () => {
          try {
            const text = await result.text;
            await supabaseAdmin.from("chat_messages").insert({
              thread_id: thread.id,
              user_id: user.id,
              role: "assistant",
              parts: (isTutor ? { text, sources: cited } : { text }) as unknown as never,
            });
            await supabaseAdmin
              .from("chat_threads")
              .update({ updated_at: new Date().toISOString() })
              .eq("id", thread.id);
            // If the thread still has default title, generate one from the first message
            if (thread.title === "New conversation") {
              const title = body.message.trim().slice(0, 60);
              await supabaseAdmin.from("chat_threads").update({ title }).eq("id", thread.id);
            }
          } catch (err) {
            console.error("[chat] persist assistant failed", err);
          }
        })();

        const headers: Record<string, string> = {};
        if (isTutor && cited.length) headers["X-Memberry-Sources"] = encodeURIComponent(JSON.stringify(cited));
        if (isTutor && !cited.length) headers["X-Memberry-Grounded"] = "none";
        return result.toTextStreamResponse({ headers });
      },
    },
  },
});