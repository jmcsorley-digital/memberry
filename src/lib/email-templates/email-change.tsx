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

interface EmailChangeEmailProps {
  siteName: string
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Confirm your email change for {siteName}</Preview>
    <Body style={main}>
      <Container style={outer}>
        <Section style={brandRow}>
          <Img src={`https://memberry.co/apple-touch-icon.png`} width="40" height="40" alt={siteName} style={logo} />
          <Text style={wordmark}>{siteName}</Text>
        </Section>

        <Section style={card}>
          <Text style={chip}>Email change</Text>
          <Heading style={h1}>Confirm your new email</Heading>
          <Text style={text}>
            You requested to change your email address for {siteName} from{' '}
            <Link href={`mailto:${oldEmail}`} style={link}>
              {oldEmail}
            </Link>{' '}
            to{' '}
            <Link href={`mailto:${newEmail}`} style={link}>
              {newEmail}
            </Link>
            .
          </Text>
          <Text style={text}>Click the button below to confirm this change:</Text>
          <Section style={{ margin: '28px 0 8px' }}>
            <Button className="dm-btn" style={button} href={confirmationUrl}>
              Confirm Email Change
            </Button>
          </Section>
          <Text style={footer}>
            If you didn't request this change, please secure your account
            immediately.
          </Text>
        </Section>

        <Text style={footerTag}>{siteName} · Turn what you're learning into what you remember.</Text>
      </Container>
    </Body>
  </Html>
)

export default EmailChangeEmail

const font = '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const main = { backgroundColor: '#ffffff', fontFamily: font, margin: 0, padding: '24px 0' }
const outer = { maxWidth: '560px', padding: '28px 24px', backgroundColor: '#FFFAF2', borderRadius: '24px' }
const brandRow = { marginBottom: '20px' }
const logo = { display: 'inline-block', verticalAlign: 'middle', borderRadius: '10px' }
const wordmark = { display: 'inline-block', verticalAlign: 'middle', margin: '0 0 0 10px', fontSize: '20px', fontWeight: 800, color: '#30163B', letterSpacing: '-0.02em' }
const card = { backgroundColor: '#FFFFFF', border: '1px solid #EADFD7', borderRadius: '20px', padding: '28px 26px' }
const chip = { display: 'inline-block', fontSize: '12px', fontWeight: 700, borderRadius: '999px', padding: '5px 12px', margin: '0 0 14px', backgroundColor: '#F1E3F8', color: '#30163B' }
const h1 = { fontSize: '24px', lineHeight: '1.25', fontWeight: 800, color: '#30163B', margin: '0 0 12px', letterSpacing: '-0.02em' }
const text = { fontSize: '15px', lineHeight: '1.6', color: '#30163B', margin: '0 0 12px' }
const link = { color: '#C40B61', textDecoration: 'underline' }
const button = { backgroundColor: '#C40B61', color: '#FFFFFF', padding: '13px 24px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const footer = { fontSize: '12px', lineHeight: '1.5', color: '#817487', margin: '22px 0 0' }
const footerTag = { fontSize: '12px', color: '#817487', margin: '20px 0 0' }
// Rendered as a text child, which React may HTML-escape: keep this CSS free of >, &, and quotes.
const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #ffffff !important; color: #C40B61 !important; }
  }
  [data-ogsc] .dm-btn { background-color: #ffffff !important; color: #C40B61 !important; }
  [data-ogsb] .dm-btn { background-color: #ffffff !important; color: #C40B61 !important; }
`
