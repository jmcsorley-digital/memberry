import { createFileRoute } from '@tanstack/react-router'
import { sendTemplateEmail } from '@/lib/email-templates/send-email'

// Hourly cron: emails users whose local hour matches their reminder_hour,
// whose cadence day has arrived, and who have cards due.

const REVIEW_URL = 'https://youtube-recall.lovable.app/review'

function currentHourInTZ(tz: string): number {
  try {
    const h = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      hour12: false,
    }).format(new Date())
    return Number(h) % 24
  } catch {
    return new Date().getUTCHours()
  }
}

function todayInTZ(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
    return parts // YYYY-MM-DD
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

function isDueDay(lastReviewedOn: string | null, cadenceDays: number, todayISO: string): boolean {
  if (!lastReviewedOn) return true
  const last = new Date(lastReviewedOn + 'T00:00:00Z').getTime()
  const today = new Date(todayISO + 'T00:00:00Z').getTime()
  const diffDays = Math.round((today - last) / 86_400_000)
  return diffDays >= cadenceDays
}

export const Route = createFileRoute('/api/public/hooks/review-reminders')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get('apikey') ?? request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
        if (!auth || auth !== process.env.SUPABASE_PUBLISHABLE_KEY) {
          return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')

        const { data: profiles, error } = await supabaseAdmin
          .from('profiles')
          .select('user_id, review_cadence_days, reminder_hour, timezone, last_reviewed_on')
          .eq('reminder_enabled', true)

        if (error) {
          console.error('review-reminders: profiles fetch failed', error)
          return new Response(JSON.stringify({ error: error.message }), { status: 500 })
        }

        let sent = 0
        let skipped = 0

        for (const p of profiles ?? []) {
          const tz = p.timezone || 'UTC'
          const hour = currentHourInTZ(tz)
          if (hour !== (p.reminder_hour ?? 9)) { skipped++; continue }

          const today = todayInTZ(tz)
          if (!isDueDay(p.last_reviewed_on, p.review_cadence_days ?? 1, today)) { skipped++; continue }

          // Count due cards for this user.
          const { count } = await supabaseAdmin
            .from('cards')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', p.user_id)
            .lte('next_review_date', today)

          if (!count || count === 0) { skipped++; continue }

          // Look up the user's email via auth admin.
          const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(p.user_id)
          const email = userRes?.user?.email
          if (!email) { skipped++; continue }

          try {
            await sendTemplateEmail('review-reminder', email, {
              templateData: { dueCount: count, reviewUrl: REVIEW_URL },
              idempotencyKey: `review-reminder-${p.user_id}-${today}`,
            })
            sent++
          } catch (err) {
            console.error('review-reminders: send failed', p.user_id, err)
          }
        }

        return new Response(JSON.stringify({ ok: true, sent, skipped }), {
          headers: { 'Content-Type': 'application/json' },
        })
      },
    },
  },
})