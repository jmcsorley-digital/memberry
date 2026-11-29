import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendTemplateEmail } from "@/lib/email-templates/send-email";
import { getAdminNotificationEmail } from "@/lib/email-templates/admin-recipient";

export const submitFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        page_path: z.string().min(1).max(500),
        message: z.string().trim().min(3).max(4000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const userEmail =
      (claims as { email?: string } | null)?.email ?? null;

    const { data: row, error } = await supabase
      .from("feedback")
      .insert({
        user_id: userId,
        user_email: userEmail,
        page_path: data.page_path.slice(0, 500),
        message: data.message.trim(),
      })
      .select("id, created_at")
      .single();
    if (error) throw new Error(error.message);

    // Notify — never block the user's submission on email delivery.
    try {
      const adminEmail = getAdminNotificationEmail();
      if (!adminEmail) {
        console.warn("[submitFeedback] ADMIN_NOTIFICATION_EMAIL is not configured; skipping feedback alert.");
      } else {
        await sendTemplateEmail("feedback-notification", adminEmail, {
          idempotencyKey: `feedback-${row.id}`,
          templateData: {
            userEmail: userEmail ?? "(unknown)",
            pagePath: data.page_path,
            message: data.message.trim(),
            submittedAt: row.created_at,
          },
          replyTo: userEmail ?? undefined,
        });
      }
    } catch (err) {
      console.error("[submitFeedback] email failed:", err instanceof Error ? err.message : err);
    }

    return { ok: true as const };
  });