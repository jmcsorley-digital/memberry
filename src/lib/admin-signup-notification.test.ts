import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleAuthWithAdminNotification } from './admin-signup-notification.server'
import { TEMPLATES } from './email-templates/registry'

const { send } = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('./email-templates/send-email', () => ({ sendTemplateEmail: send }))

const request = (action_type = 'signup', email = 'learner@example.com') => new Request('https://memberry.co/lovable/email/auth/webhook', {
  method: 'POST', body: JSON.stringify({ data: { action_type, email, token: 'private-token' } }),
})

describe('admin notifications', () => {
  beforeEach(() => { send.mockReset(); send.mockResolvedValue({ sent: true }) })

  it('sends signup alerts to the requested admin after successful auth handling', async () => {
    const response = await handleAuthWithAdminNotification(request(), async () => Response.json({ sent: true }))
    expect(response.status).toBe(200)
    expect(send).toHaveBeenCalledWith('signup-notification', 'josh@mymaverickmarketer.com', expect.objectContaining({ templateData: { userEmail: 'learner@example.com' } }))
    expect(JSON.stringify(send.mock.calls)).not.toContain('private-token')
  })

  it('fixes feedback alerts to the requested admin address', () => {
    expect(TEMPLATES['feedback-notification'].to).toBe('josh@mymaverickmarketer.com')
  })

  it('fixes signup alerts to the requested admin address', () => {
    expect(TEMPLATES['signup-notification'].to).toBe('josh@mymaverickmarketer.com')
  })

  it('does not send admin mail when auth verification fails', async () => {
    await handleAuthWithAdminNotification(request(), async () => new Response(null, { status: 401 }))
    expect(send).not.toHaveBeenCalled()
  })

  it.each(['magiclink', 'recovery', 'email_change', 'invite', 'reauthentication'])('does not mistake %s for a new signup', async (action) => {
    await handleAuthWithAdminNotification(request(action), async () => Response.json({ sent: true }))
    expect(send).not.toHaveBeenCalled()
  })

  it('uses the same idempotency key for confirmation resends', async () => {
    await handleAuthWithAdminNotification(request(), async () => Response.json({ sent: true }))
    await handleAuthWithAdminNotification(request('signup', 'LEARNER@example.com'), async () => Response.json({ sent: true }))
    expect(send.mock.calls[0][2].idempotencyKey).toBe(send.mock.calls[1][2].idempotencyKey)
  })

  it('does not break signup when admin delivery fails', async () => {
    send.mockRejectedValueOnce(new Error('email unavailable'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await handleAuthWithAdminNotification(request(), async () => Response.json({ sent: true }))
    expect(response.status).toBe(200)
    log.mockRestore()
  })
})