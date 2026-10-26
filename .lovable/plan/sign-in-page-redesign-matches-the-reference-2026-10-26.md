# Sign-in page redesign (matches the reference)

## What you'll see
**Desktop (wide screens)**: split into two halves.
- **Left:** your lavender illustration (mascot on books with flashcards), used as supplied and not redrawn. Over its empty top area: the Memberry logo, then "A little learning. A lasting difference." in large dark-plum type with a small raspberry underline under "lasting", then "Your study space is waiting for you." The picture keeps its proportions and stays anchored to the bottom so the mascot and books always show. Any leftover space is filled with the same pale lavender.
- **Right:** warm cream background with a centered form about 420px wide and no heavy card:
  - "Welcome back." / "Let's pick up where you left off."
  - Email field and password field, with labels that stay visible, small icons and a show/hide-password eye button.
  - A full-width raspberry "Sign in →" button. It shows a spinner while working and can't be double-clicked.
  - A soft blush strip: "New to Memberry? Create an account."
- The create-account view uses the same layout, with the heading "Create your account" and a link back to sign in.

**Phones / small screens:** the illustration is hidden. The logo sits above the form, the controls stretch full width, and the page scrolls normally.

**Errors:** a wrong password or other problem shows a message right under the form, not just a pop-up. What you typed stays filled in.

## What stays exactly as it is
Email and password sign-in, account creation, the automatic redirect if you're already signed in, and the move to onboarding after signing up.

## Left out on purpose (the reference shows them, but the app doesn't have them yet)
- **"Continue with Google"**: not set up in your app, so no button that does nothing.
- **"Forgot password?"**: the sign-in page has no reset flow today. (Settings only has "change password" for people already signed in.)
- **Terms / Privacy line**: no such pages exist, so nothing is linked.

Any of these can be added as a follow-up if you want them.

## Technical details
- Upload the illustration with `lovable-assets` as `src/assets/memberry-sign-in-panel.png.asset.json`. Show it as a decorative `<img alt="">` with `object-contain object-bottom` inside a `bg-[lavender token]` panel, hidden below `lg`.
- Add tokens to `src/styles.css`: `--auth-cream #FFFAF2`, `--auth-lavender` (sampled from the image), and a blush tone. Use the existing primary/foreground for raspberry and plum. No hardcoded color classes.
- Only `src/routes/auth.tsx` is rewritten: same `submit` logic, plus an inline `error` state, `aria-live`, controls 44px+ tall, `rounded-xl`, visible focus rings, and the existing `autoComplete` values. Add full head() meta.
- Verify with Playwright at 1440x900, 1280x800 and 390x844: layout, keyboard tab order, an invalid-login error and a successful sign-in.
