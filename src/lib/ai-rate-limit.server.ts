import { setResponseStatus } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { AI_DAILY_LIMIT, AI_HOURLY_LIMIT, rateLimitMessage } from "@/lib/ai-limits";

export type QuotaResult =
  | { allowed: true; hourlyCount: number; dailyCount: number }
  | { allowed: false; reason: "hourly" | "daily"; message: string; hourlyCount: number; dailyCount: number };

/** Atomically checks and consumes 1 AI generation unit for the user. */
export async function consumeAiQuota(userId: string, endpoint: string): Promise<QuotaResult> {
  const { data, error } = await supabaseAdmin.rpc("consume_ai_quota", {
    p_user_id: userId,
    p_endpoint: endpoint,
    p_hourly_limit: AI_HOURLY_LIMIT,
    p_daily_limit: AI_DAILY_LIMIT,
  });
  if (error || !data || typeof data !== "object") {
    console.error("[ai-rate-limit] consume_ai_quota failed:", error?.message ?? data);
    throw new Error("Couldn't verify AI usage limits right now. Try again.");
  }
  const res = data as {
    allowed?: boolean;
    reason?: "hourly" | "daily" | null;
    hourly_count?: number;
    daily_count?: number;
  };
  if (!res.allowed) {
    const reason = res.reason === "daily" ? "daily" : "hourly";
    return {
      allowed: false,
      reason,
      message: rateLimitMessage(reason),
      hourlyCount: res.hourly_count ?? 0,
      dailyCount: res.daily_count ?? 0,
    };
  }
  return {
    allowed: true,
    hourlyCount: res.hourly_count ?? 0,
    dailyCount: res.daily_count ?? 0,
  };
}

/** Enforces per-user AI rate limits inside a createServerFn handler (sets HTTP 429 on rejection). */
export async function enforceAiRateLimit(userId: string, endpoint: string): Promise<void> {
  const quota = await consumeAiQuota(userId, endpoint);
  if (!quota.allowed) {
    try {
      setResponseStatus(429);
    } catch {
      // Outside an active HTTP request context (e.g. unit tests)
    }
    throw new Error(quota.message);
  }
}