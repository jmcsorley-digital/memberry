# Improve email inbox placement

## What I found
- Sending setup is healthy: the sender domain is active, and the last 14 days show only successful sends, with no bounces, spam complaints or blocks.
- The main problem: emails say "Memberry" but come from `noreply@notify.mail.joshuamcsorley.com`, while links point to memberry.co. When the sender name, sending domain and link domain don't match, spam filters trust the email less, and readers recognise it less.
- The sending domain is new, with low volume, so it has little sending reputation yet.

## Plan
1. You set up a new sender domain on memberry.co (for example `notify.memberry.co`) from the email setup dialog. Memberry.co is already your custom domain, so this may finish without manual DNS steps.
2. Once it's verified, I switch every app email and sign-in email to send from `noreply@memberry.co`, sent through `notify.memberry.co`.
3. Content changes that reduce spam scores:
   - Make sure every email has a readable plain-text version and a clear reason line, such as "You're getting this because you set a daily review reminder."
   - Use one link domain throughout (memberry.co), and avoid wording that reads as marketing in reminder subject lines.
   - Leave "noreply" as is, or switch to a monitored reply address such as `hello@memberry.co` if you have one. Replies help reputation.
4. Tell testers to mark the email "Not spam" and add the sender to contacts. This helps Gmail and Outlook learn faster.

## Technical details
- Change `SENDER_DOMAIN`/`FROM_DOMAIN` in `src/lib/email-templates/send-email.ts` and `src/routes/lovable/email/auth/webhook.ts` by re-scaffolding after the new domain is verified.
- Keep the old domain delegated until the switch has shipped, so nothing in flight breaks.
- No queues or tables; managed sending is unchanged.
