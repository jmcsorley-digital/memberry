import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'
import { getAdminNotificationEmail } from './admin-recipient'

interface Props {
  userEmail?: string
  pagePath?: string
  message?: string
  submittedAt?: string
}

const SITE = 'https://memberry.co'

const FeedbackNotificationEmail = ({
  userEmail = '(unknown)',
  pagePath = '/',
  message = '',
  submittedAt,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`New feedback from ${userEmail} on ${pagePath}`}</Preview>
    <Body style={main}>
      <Container style={outer}>
        <Section style={{ marginBottom: '20px' }}>
          <Img src={`${SITE}/apple-touch-icon.png`} width="40" height="40" alt="Memberry" style={logo} />
          <Text style={wordmark}>Memberry</Text>
        </Section>
        <Section style={card}>
          <Text style={chip}>New feedback</Text>
          <Heading style={h1}>Someone left feedback</Heading>
          <Text style={meta}><span style={label}>From</span> {userEmail}</Text>
          <Text style={meta}><span style={label}>Page</span> {pagePath}</Text>
          {submittedAt && <Text style={meta}><span style={label}>At</span> {submittedAt}</Text>}
          <Section style={quote}>
            <Text style={body}>{message || '(no message)'}</Text>
          </Section>
        </Section>
        <Text style={footer}>Memberry · Feedback from the Leave Feedback page.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: FeedbackNotificationEmail,
  subject: (data: Record<string, any>) =>
    `[Memberry] Feedback from ${data?.userEmail ?? 'user'}`,
  displayName: 'Feedback notification',
  to: getAdminNotificationEmail,
  previewData: {
    userEmail: 'user@example.com',
    pagePath: '/dashboard',
    message: 'This is really helpful, but the questions are sometimes blank.',
    submittedAt: new Date().toISOString(),
  },
} satisfies TemplateEntry

const font = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const main = { backgroundColor: '#ffffff', fontFamily: font, margin: 0, padding: '24px 0' }
const outer = { maxWidth: '560px', padding: '28px 24px', backgroundColor: '#FFFAF2', borderRadius: '24px' }
const logo = { display: 'inline-block', verticalAlign: 'middle', borderRadius: '10px' }
const wordmark = { display: 'inline-block', verticalAlign: 'middle', margin: '0 0 0 10px', fontSize: '20px', fontWeight: 800, color: '#30163B' }
const card = { backgroundColor: '#FFFFFF', border: '1px solid #EADFD7', borderRadius: '20px', padding: '26px' }
const chip = { display: 'inline-block', fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '5px 12px', margin: '0 0 14px', backgroundColor: '#FCE5EF', color: '#C40B61' }
const h1 = { fontSize: '22px', fontWeight: 800, color: '#30163B', margin: '0 0 16px' }
const meta = { fontSize: '14px', color: '#30163B', margin: '0 0 6px' }
const label = { display: 'inline-block', minWidth: '48px', color: '#817487', fontWeight: 700 }
const quote = { backgroundColor: '#FFFAF2', border: '1px solid #EADFD7', borderLeft: '4px solid #C40B61', borderRadius: '12px', padding: '14px 16px', marginTop: '16px' }
const body = { fontSize: '15px', lineHeight: '1.6', color: '#30163B', whiteSpace: 'pre-wrap' as const, margin: 0 }
const footer = { fontSize: '12px', color: '#817487', margin: '20px 0 0' }
