import { createFileRoute } from '@tanstack/react-router'
import { sendTemplateEmail } from '@/lib/email-templates/send-email'
import { replenish, loadCandidates } from '@/lib/review-intake'
import { evaluateReminder, normalizeDailyGoal } from '@/lib/review-session'

// Hourly cron: emails users whose local hour matches their reminder_hour,
// whose cadence day has arrived, and who have cards due.

const REVIEW_URL = 'https://memberry.co/review'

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

export const Route = createFileRoute('/api/public/hooks/review-reminders')({
  staticData: { sitemap: false },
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
          .select('user_id, review_cadence_days, reminder_hour, timezone, last_reviewed_on, new_cards_per_day, last_nudge_at, daily_goal, session_done_on, last_reminder_on')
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
          if (p.session_done_on === today || p.last_reminder_on === today) { skipped++; continue }

          const dailyGoal = normalizeDailyGoal(p.daily_goal)
          const nowIso = new Date().toISOString()
          const { count: initialDue } = await supabaseAdmin
            .from('cards')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', p.user_id)
            .lte('due_at', nowIso)

          let added = 0
          try {
            const res = await replenish(supabaseAdmin, p.user_id, p.new_cards_per_day ?? 10, {
              dailyGoal,
              dueCount: initialDue ?? 0,
            })
            added = res.added
          } catch (e) { console.error('replenish', e) }

          const dueCount = (initialDue ?? 0) + added
          const decision = evaluateReminder({
            today,
            lastReviewedOn: p.last_reviewed_on,
            lastReminderOn: p.last_reminder_on,
            sessionDoneOn: p.session_done_on,
            cadenceDays: p.review_cadence_days ?? 1,
            dailyGoal,
            dueCount,
          })

          if (!decision.send) { skipped++; continue }

          let nudge = false
          let unreviewed = 0
          if (decision.reason === 'nudge') {
            // At most one "nothing due" nudge per week.
            const lastNudge = p.last_nudge_at ? new Date(p.last_nudge_at).getTime() : 0
            if (Date.now() - lastNudge < 7 * 86_400_000) { skipped++; continue }
            unreviewed = (await loadCandidates(supabaseAdmin, p.user_id)).length
            nudge = true
          }

          const { data: userRes } = await supabaseAdmin.auth.admin.getUserById(p.user_id)
          const email = userRes?.user?.email
          if (!email) { skipped++; continue }

          try {
            await sendTemplateEmail('review-reminder', email, {
              templateData: nudge
                ? { nudge: true, unreviewed, reviewUrl: REVIEW_URL }
                : { sessionCards: decision.sessionCards, dueCount: decision.sessionCards, reviewUrl: REVIEW_URL },
              idempotencyKey: `review-reminder-${nudge ? 'nudge-' : ''}${p.user_id}-${today}`,
            })
            const profilePatch = nudge
              ? { last_reminder_on: today, last_nudge_at: new Date().toISOString() }
              : { last_reminder_on: today }
            await supabaseAdmin.from('profiles').update(profilePatch).eq('user_id', p.user_id)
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