import * as React from 'react'
import { Body, Container, Head, Heading, Html, Img, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { getAdminNotificationEmail } from './admin-recipient'

interface Props { userEmail?: string }

const SignupNotificationEmail = ({ userEmail = '(unknown)' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>A new learner signed up for Memberry.</Preview>
    <Body style={main}>
      <Container style={outer}>
        <Section style={{ marginBottom: '20px' }}>
          <Img src="https://memberry.co/apple-touch-icon.png" width="40" height="40" alt="Memberry" style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '10px' }} />
          <Text style={wordmark}>Memberry</Text>
        </Section>
        <Section style={card}>
          <Text style={chip}>New signup</Text>
          <Heading style={heading}>A new learner joined</Heading>
          <Text style={body}>{userEmail}</Text>
          <Text style={muted}>Their account was created and an email confirmation was requested.</Text>
        </Section>
        <Text style={footer}>Memberry · Account notification</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SignupNotificationEmail,
  subject: '[Memberry] New signup',
  displayName: 'Admin signup notification',
  to: getAdminNotificationEmail,
  previewData: { userEmail: 'learner@example.com' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '"Plus Jakarta Sans", Arial, sans-serif', margin: 0, padding: '24px 0' }
const outer = { maxWidth: '560px', padding: '28px 24px', backgroundColor: '#FFFAF2', borderRadius: '24px' }
const wordmark = { display: 'inline-block', verticalAlign: 'middle', margin: '0 0 0 10px', fontSize: '20px', fontWeight: 800, color: '#30163B' }
const card = { backgroundColor: '#ffffff', border: '1px solid #EADFD7', borderRadius: '20px', padding: '26px' }
const chip = { display: 'inline-block', fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '5px 12px', margin: '0 0 14px', backgroundColor: '#FCE5EF', color: '#C40B61' }
const heading = { fontSize: '22px', fontWeight: 800, color: '#30163B', margin: '0 0 16px' }
const body = { fontSize: '16px', lineHeight: '1.6', color: '#30163B', overflowWrap: 'anywhere' as const }
const muted = { fontSize: '14px', lineHeight: '1.6', color: '#817487' }
const footer = { fontSize: '12px', color: '#817487', margin: '20px 0 0' }