import { z } from 'zod'
import { getAdminNotificationEmail } from './email-templates/admin-recipient'
import { sendTemplateEmail } from './email-templates/send-email'

const signupEvent = z.object({
  data: z.object({ action_type: z.literal('signup'), email: z.string().email() }),
})

// The managed auth handler must verify the request and send the user's email
// before we inspect its payload. This is not a standalone public send endpoint.
export async function handleAuthWithAdminNotification(
  request: Request,
  authHandler: (request: Request) => Promise<Response>,
): Promise<Response> {
  const notificationRequest = request.clone()
  const response = await authHandler(request)
  if (!response.ok) return response

  try {
    const parsed = signupEvent.safeParse(await notificationRequest.json())
    if (!parsed.success) return response
    const adminEmail = getAdminNotificationEmail()
    if (!adminEmail) {
      console.warn('[admin-signup] ADMIN_NOTIFICATION_EMAIL is not configured; skipping signup alert.')
      return response
    }
    const email = parsed.data.data.email.trim().toLowerCase()
    // Never put email addresses or confirmation tokens in deduplication keys.
    // Confirmation resends should not produce a second signup alert.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email))
    const emailKey = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
    await sendTemplateEmail('signup-notification', adminEmail, {
      idempotencyKey: `admin-signup-${emailKey}`,
      templateData: { userEmail: email },
    })
  } catch {
    // Admin delivery must never break a learner's signup or confirmation email.
    console.error('[admin-signup] Notification could not be sent; check email activity.')
  }
  return response
}