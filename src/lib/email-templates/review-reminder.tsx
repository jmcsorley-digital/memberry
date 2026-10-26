import * as React from 'react'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  dueCount?: number
  reviewUrl?: string
  /** Nothing due: nudge to add cards (unreviewed > 0) or new content. */
  nudge?: boolean
  unreviewed?: number
}

const ReviewReminderEmail = ({ dueCount = 5, reviewUrl = 'https://youtube-recall.lovable.app/review', nudge = false, unreviewed = 0 }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{nudge ? 'Nothing due today — keep your memory growing.' : `${dueCount} card${dueCount === 1 ? '' : 's'} waiting — a quick review keeps it in memory.`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{nudge ? 'All caught up 🫐' : 'Time to review 🧠'}</Heading>
        {nudge ? (
          <Text style={text}>
            Nothing is due today on Memberry.{' '}
            {unreviewed > 0
              ? `You have ${unreviewed} item${unreviewed === 1 ? '' : 's'} in your library that aren't in review yet — add a few fresh cards.`
              : 'Your whole library is in review. Add a new source to keep learning.'}
          </Text>
        ) : (
          <Text style={text}>
            You have <strong>{dueCount} card{dueCount === 1 ? '' : 's'}</strong> due today on
            Memberry. A few minutes of active recall now locks in what you learned.
          </Text>
        )}
        <Section style={{ textAlign: 'center', margin: '28px 0' }}>
          <Button href={reviewUrl} style={button}>
            {nudge ? (unreviewed > 0 ? 'Add fresh cards' : 'Add new content') : 'Start review'}
          </Button>
        </Section>
        <Hr style={hr} />
        <Text style={muted}>
          You're getting this because email reminders are on. You can change your cadence or
          turn reminders off in Settings.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ReviewReminderEmail,
  subject: (data: Record<string, any>) => {
    if (data?.nudge) return 'Nothing due today — add a few fresh cards?'
    const n = Number(data?.dueCount ?? 0)
    return n > 0 ? `${n} card${n === 1 ? '' : 's'} ready for review` : 'Time to review'
  },
  displayName: 'Review reminder',
  previewData: { dueCount: 7, reviewUrl: 'https://youtube-recall.lovable.app/review' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 28px', maxWidth: '520px' }
const h1 = { fontSize: '22px', fontWeight: 600, color: '#0f172a', margin: '0 0 12px' }
const text = { fontSize: '15px', lineHeight: '1.6', color: '#1e293b', margin: '0 0 12px' }
const muted = { fontSize: '12px', color: '#64748b', margin: '12px 0 0' }
const hr = { borderColor: '#e2e8f0', margin: '24px 0' }
const button = {
  backgroundColor: '#0f172a',
  color: '#ffffff',
  padding: '12px 22px',
  borderRadius: '8px',
  fontSize: '14px',
  fontWeight: 600,
  textDecoration: 'none',
  display: 'inline-block',
}