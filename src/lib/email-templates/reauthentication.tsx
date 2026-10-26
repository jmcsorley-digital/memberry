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

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your verification code</Preview>
    <Body style={main}>
      <Container style={outer}>
        <Section style={brandRow}>
          <Img src={`https://memberry.co/apple-touch-icon.png`} width="40" height="40" alt="Memberry" style={logo} />
          <Text style={wordmark}>Memberry</Text>
        </Section>

        <Section style={card}>
          <Text style={chip}>Verify it's you</Text>
          <Heading style={h1}>Your verification code</Heading>
          <Text style={text}>Use the code below to confirm your identity:</Text>
          <Section style={codeBox}>
            <Text style={codeStyle}>{token}</Text>
          </Section>
          <Text style={footer}>
            This code will expire shortly. If you didn't request this, you can
            safely ignore this email.
          </Text>
        </Section>

        <Text style={footerTag}>Memberry · Turn what you're learning into what you remember.</Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

const font = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const main = { backgroundColor: '#ffffff', fontFamily: font, margin: 0, padding: '24px 0' }
const outer = { maxWidth: '560px', padding: '28px 24px', backgroundColor: '#FFFAF2', borderRadius: '24px' }
const brandRow = { marginBottom: '20px' }
const logo = { display: 'inline-block', verticalAlign: 'middle', borderRadius: '10px' }
const wordmark = { display: 'inline-block', verticalAlign: 'middle', margin: '0 0 0 10px', fontSize: '20px', fontWeight: 800, color: '#30163B', letterSpacing: '-0.02em' }
const card = { backgroundColor: '#FFFFFF', border: '1px solid #EADFD7', borderRadius: '20px', padding: '28px 26px' }
const chip = { display: 'inline-block', fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '5px 12px', margin: '0 0 14px', backgroundColor: '#FCE5EF', color: '#C40B61' }
const h1 = { fontSize: '24px', lineHeight: '1.25', fontWeight: 800, color: '#30163B', margin: '0 0 12px', letterSpacing: '-0.02em' }
const text = { fontSize: '15px', lineHeight: '1.6', color: '#30163B', margin: '0 0 16px' }
const codeBox = { backgroundColor: '#FFFAF2', border: '1px solid #EADFD7', borderRadius: '12px', padding: '16px 20px', margin: '0 0 16px', textAlign: 'center' as const }
const codeStyle = {
  fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  fontSize: '28px',
  fontWeight: 800 as const,
  color: '#30163B',
  letterSpacing: '0.12em',
  margin: 0,
}
const footer = { fontSize: '12px', lineHeight: '1.5', color: '#817487', margin: '0' }
const footerTag = { fontSize: '12px', color: '#817487', margin: '20px 0 0' }
