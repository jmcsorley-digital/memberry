import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  userEmail?: string
  pagePath?: string
  message?: string
  submittedAt?: string
}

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
      <Container style={container}>
        <Heading style={h1}>New feedback 💬</Heading>
        <Text style={meta}><strong>From:</strong> {userEmail}</Text>
        <Text style={meta}><strong>Page:</strong> {pagePath}</Text>
        {submittedAt && <Text style={meta}><strong>At:</strong> {submittedAt}</Text>}
        <Hr style={hr} />
        <Text style={body}>{message}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: FeedbackNotificationEmail,
  subject: (data: Record<string, any>) =>
    `[YouTube University] Feedback from ${data?.userEmail ?? 'user'}`,
  displayName: 'Feedback notification',
  to: 'josh@mymaverickmarketer.com',
  previewData: {
    userEmail: 'user@example.com',
    pagePath: '/dashboard',
    message: 'This is really helpful, but the questions are sometimes blank.',
    submittedAt: new Date().toISOString(),
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }
const container = { padding: '32px 28px', maxWidth: '560px' }
const h1 = { fontSize: '20px', fontWeight: 600, color: '#0f172a', margin: '0 0 16px' }
const meta = { fontSize: '14px', color: '#475569', margin: '0 0 6px' }
const hr = { borderColor: '#e2e8f0', margin: '18px 0' }
const body = { fontSize: '15px', lineHeight: '1.6', color: '#1e293b', whiteSpace: 'pre-wrap' as const }