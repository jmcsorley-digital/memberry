import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ChatScope = "learn" | "agent" | "video";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  sources?: { n: number; id: string; title: string }[];
  kind?: "action_result";
  action_key?: string;
};

export const createThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        scope: z.enum(["learn", "agent", "video"]),
        video_id: z.string().uuid().nullable().optional(),
        title: z.string().max(120).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("chat_threads")
      .insert({
        user_id: userId,
        scope: data.scope,
        video_id: data.video_id ?? null,
        title: data.title ?? "New conversation",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const listThreads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        scope: z.enum(["learn", "agent", "video"]),
        video_id: z.string().uuid().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("chat_threads")
      .select("id, title, scope, video_id, updated_at")
      .eq("user_id", userId)
      .eq("scope", data.scope)
      .order("updated_at", { ascending: false });
    if (data.video_id) q = q.eq("video_id", data.video_id);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const getThreadMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ thread_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: t } = await supabase
      .from("chat_threads")
      .select("id, user_id, title, scope, video_id")
      .eq("id", data.thread_id)
      .maybeSingle();
    if (!t || t.user_id !== userId) throw new Error("Thread not found");
    const { data: msgs } = await supabase
      .from("chat_messages")
      .select("id, role, parts, created_at")
      .eq("thread_id", data.thread_id)
      .order("created_at", { ascending: true });
    const messages: ChatMessage[] = (msgs ?? []).map((m) => {
      let content = "";
      const p = m.parts as unknown;
      if (typeof p === "string") content = p;
      else if (p && typeof p === "object" && "text" in (p as Record<string, unknown>))
        content = String((p as { text: unknown }).text ?? "");
      return {
        id: m.id,
        role: (m.role === "assistant" ? "assistant" : m.role === "system" ? "system" : "user"),
        content,
        created_at: m.created_at,
        ...(p && typeof p === "object" && !Array.isArray(p) ? {
          sources: Array.isArray((p as any).sources) ? ((p as any).sources as ChatMessage["sources"]) : undefined,
          kind: (p as any).kind === "action_result" ? ("action_result" as const) : undefined,
          action_key: typeof (p as any).action_key === "string" ? ((p as any).action_key as string) : undefined,
        } : {}),
      };
    });
    return { thread: t, messages };
  });

export const renameThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ thread_id: z.string().uuid(), title: z.string().min(1).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("chat_threads")
      .update({ title: data.title })
      .eq("id", data.thread_id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ thread_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("chat_messages").delete().eq("thread_id", data.thread_id);
    const { error } = await supabase
      .from("chat_threads")
      .delete()
      .eq("id", data.thread_id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });