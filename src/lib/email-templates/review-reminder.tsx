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
}

const ReviewReminderEmail = ({ dueCount = 5, reviewUrl = 'https://youtube-recall.lovable.app/review' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      {dueCount} card{dueCount === 1 ? '' : 's'} waiting — a quick review keeps it in memory.
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Time to review 🧠</Heading>
        <Text style={text}>
          You have <strong>{dueCount} card{dueCount === 1 ? '' : 's'}</strong> due today on
          YouTube University. A few minutes of active recall now locks in what you learned.
        </Text>
        <Section style={{ textAlign: 'center', margin: '28px 0' }}>
          <Button href={reviewUrl} style={button}>
            Start review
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