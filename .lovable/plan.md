# New public homepage for Memberry

Rebuild the homepage (`/`) to follow your brief and reference mockup, keeping the existing sign-in redirect (signed-in visitors still go to their dashboard).

## Honest-claims adjustments
- **Supported sources:** YouTube links, PDFs, pasted text, Markdown (.md) and plain-text (.txt) files. Hero eyebrow reads "Videos, PDFs & notes".
- **Free:** "Completely free. No credit card required." (matches current product).
- **Flashcard export doesn't exist yet**, so the feature row says "Build decks from your sources" with no export claim. The FAQ answers "Can I export flashcards?" with: "Not yet — you can study them in Memberry and add them to your reviews." Workbooks *do* export to PDF, so that's mentioned there.
- **AI help** is shown as "Ask Memberry" (now working), with a short conversation preview citing a source excerpt.
- **Privacy/Terms pages don't exist**, so the footer shows logo, How it works, Features, FAQ, Sign in. No legal claims in the FAQ; the material-use answer describes only what happens (your sources stay private to your account and are used to make your quizzes, cards and answers).
- Review Room preview shows the question with a "Reveal answer" button only — no grade buttons before reveal.

## Page sections
1. **Nav:** logo; anchors How it works / Features / FAQ; Sign in; "Start learning free". Mobile: logo + Sign in + primary button, anchors hidden.
2. **Hero:** headline, copy, two actions, reassurance. Right side built in real HTML: YouTube / PDF / Notes tiles, quiz card with selected answer, "Saved for review" chip, flashcard mascot peeking at the edge. Stacks below text on mobile.
3. **How it works** ("From saved to remembered."): three numbered step cards with simple icon compositions (lucide), arrows between on desktop.
4. **Review Room spotlight** (lavender panel): copy + CTA left; HTML preview right with progress "3 of 10", question, Reveal answer.
5. **More ways to make it stick:** varied 2x2 grid — Flashcards (mini card stack), Action workbooks (worksheet excerpt), Ask Memberry (mini chat with citation), Learning Map (connected topic bubbles).
6. **Habit support** (quiet, compact): reading mascot + a sample weekly activity strip labelled "Example", mentioning reminders, progress, motivation and affirmations.
7. **FAQ:** accordion with the five questions.
8. **Final invitation** (blush panel): "Make your next study session stick." + "Create a free account", celebrating mascot on one side.
9. **Footer.**

## Images
Reuse only existing approved art: flashcard pose (hero), reading pose (habit — will be uploaded from saved Files), celebrating (final panel). No new images generated. Below-the-fold images lazy-loaded with fixed dimensions.

## Technical details
- Rewrite `src/routes/index.tsx`, splitting sections into `src/components/home/*`. Keep head() metadata, refreshed copy.
- Brief colors already match the existing theme tokens; use semantic tokens only, add any missing blush/lavender tokens in `src/styles.css`.
- Anchors `#how-it-works`, `#features`, `#faq`; CTAs link to `/auth`.
- Accessibility: one h1, h2 per section, visible focus, 44px targets, reduced-motion respected, decorative art `alt=""`.
- Verify with Playwright at 1440, 820 and 390 widths for overflow/clipping.

## Suggested future assets (not made now)
- A matching mascot pose holding a calendar for the "Keep it fresh" step.
