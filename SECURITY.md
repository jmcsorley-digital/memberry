# Security Policy

## Reporting a vulnerability

Please report security vulnerabilities **privately** by emailing **security@memberry.co**.

Do **not** open a public GitHub issue or pull request for a suspected vulnerability.

Include as much detail as you can (steps to reproduce, affected route or file, and potential impact). We aim to respond within **7 days**.

## About the Supabase anon key

The Supabase anon (publishable) key referenced in `.env` and `extension/config.js` is public by design and is meant to be shipped to browsers. Access to user data is enforced by PostgreSQL Row-Level Security (RLS) policies and server-side authentication checks, so the presence of an anon key in the repository is not a vulnerability by itself.

Reports of actual RLS bypasses, cross-user data access, authentication flaws, or exposed server-side secrets are always welcome at **security@memberry.co**.