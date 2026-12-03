import * as React from 'react'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'
import { estimateSessionMinutes } from '../review-session'

interface Props {
  sessionCards?: number
  dueCount?: number
  reviewUrl?: string
  /** Nothing due: nudge to add cards (unreviewed > 0) or new content. */
  nudge?: boolean
  unreviewed?: number
}

const SITE = 'https://memberry.co'

const ReviewReminderEmail = ({ sessionCards, dueCount = 10, reviewUrl = `${SITE}/review`, nudge = false, unreviewed = 0 }: Props) => {
  const cards = sessionCards ?? dueCount
  const mins = estimateSessionMinutes(cards)
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
  const ctaUrl = nudge && unreviewed === 0 ? `${SITE}/library` : reviewUrl
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        {nudge
          ? 'Nothing due today — keep your memory growing.'
          : `Your ${mins} review is ready — ${plural(cards, 'card')}.`}
      </Preview>
      <Body style={main}>
        <Container style={outer}>
          <Section style={brandRow}>
            <Img src={`${SITE}/apple-touch-icon.png`} width="40" height="40" alt="Memberry" style={logo} />
            <Text style={wordmark}>Memberry</Text>
          </Section>

          <Section style={card}>
            <Text style={nudge ? chipLavender : chipBlush}>
              {nudge ? 'All caught up' : `${mins} session`}
            </Text>
            <Heading style={h1}>
              {nudge ? 'Your queue is clear today' : `Your ${mins} review is ready`}
            </Heading>
            {nudge ? (
              <Text style={text}>
                Nothing is due today.{' '}
                {unreviewed > 0
                  ? `You have ${plural(unreviewed, 'item')} in your library that aren't in review yet — add a few fresh cards to keep learning.`
                  : 'Your whole library is in review. Add a new source to keep growing.'}
              </Text>
            ) : (
              <Text style={text}>
                <strong>{plural(cards, 'card')}</strong> ready for today's session. A couple of minutes of
                active recall locks in what you learned — right before you'd forget it.
              </Text>
            )}
            <Section style={{ margin: '28px 0 8px' }}>
              <Button href={ctaUrl} style={button}>
                {nudge ? (unreviewed > 0 ? 'Add fresh cards' : 'Add new content') : 'Start review'}
              </Button>
            </Section>
          </Section>

          {!nudge && (
            <Section style={tip}>
              <Text style={tipText}>
                <strong>Tip:</strong> short daily sessions beat long cram sessions. Finish today's{' '}
                {plural(cards, 'card')} to keep your streak going.
              </Text>
            </Section>
          )}

          <Text style={footer}>
            You're receiving this because review reminders are turned on for your Memberry account. Update your cadence or turn them off in{' '}
            <Link href={`${SITE}/settings`} style={footerLink}>Settings</Link>.
          </Text>
          <Text style={footerTag}>Memberry · Turn what you’re learning into what you remember.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: ReviewReminderEmail,
  subject: (data: Record<string, any>) => {
    if (data?.nudge) return 'Nothing due today — add a few fresh cards?'
    const n = Number(data?.sessionCards ?? data?.dueCount ?? 0)
    if (n > 0) return `Your ${estimateSessionMinutes(n)} review is ready — ${n} card${n === 1 ? '' : 's'}`
    return 'Time for a quick review'
  },
  displayName: 'Review reminder',
  previewData: { sessionCards: 10, reviewUrl: `${SITE}/review` },
} satisfies TemplateEntry

const font = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const main = { backgroundColor: '#ffffff', fontFamily: font, margin: 0, padding: '24px 0' }
const outer = { maxWidth: '560px', padding: '28px 24px', backgroundColor: '#FFFAF2', borderRadius: '24px' }
const brandRow = { marginBottom: '20px' }
const logo = { display: 'inline-block', verticalAlign: 'middle', borderRadius: '10px' }
const wordmark = { display: 'inline-block', verticalAlign: 'middle', margin: '0 0 0 10px', fontSize: '20px', fontWeight: 800, color: '#30163B', letterSpacing: '-0.02em' }
const card = { backgroundColor: '#FFFFFF', border: '1px solid #EADFD7', borderRadius: '20px', padding: '28px 26px' }
const chipBase = { display: 'inline-block', fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '5px 12px', margin: '0 0 14px' }
const chipBlush = { ...chipBase, backgroundColor: '#FCE5EF', color: '#C40B61' }
const chipLavender = { ...chipBase, backgroundColor: '#F1E3F8', color: '#30163B' }
const h1 = { fontSize: '24px', lineHeight: '1.25', fontWeight: 800, color: '#30163B', margin: '0 0 12px', letterSpacing: '-0.02em' }
const text = { fontSize: '15px', lineHeight: '1.6', color: '#30163B', margin: '0' }
const button = { backgroundColor: '#C40B61', color: '#FFFFFF', padding: '13px 24px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const tip = { backgroundColor: '#F1E3F8', borderRadius: '16px', padding: '14px 18px', marginTop: '16px' }
const tipText = { fontSize: '13px', lineHeight: '1.5', color: '#30163B', margin: 0 }
const footer = { fontSize: '12px', lineHeight: '1.5', color: '#817487', margin: '22px 0 4px' }
const footerLink = { color: '#C40B61', textDecoration: 'underline' }
const footerTag = { fontSize: '12px', color: '#817487', margin: 0 }
