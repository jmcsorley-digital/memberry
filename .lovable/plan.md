## Goal
Sidebar "Leave Feedback" currently points at `/suggest`, which still renders the old "Suggest a question" page. Turn that route into a real Leave Feedback page and retire the floating widget so there's one clear feedback surface.

## Changes

1. **`src/routes/_authenticated/suggest.tsx`** — replace contents with a Leave Feedback page:
   - Title/head: "Leave feedback — YouTube University".
   - Textarea + Send button that calls the existing `submitFeedback` server fn from `@/lib/feedback.functions`, passing `page_path: "/suggest"` (or the last visited path if easy — otherwise just current path).
   - Reuse the same validation/toast pattern as `FeedbackWidget`.

2. **`src/components/app-topbar.tsx`** — update the `/suggest` title/subtitle to "Leave feedback" / short helper copy (e.g. "Bugs, ideas, missing questions — goes straight to Josh").

3. **`src/routes/_authenticated/route.tsx`** — remove the `<FeedbackWidget />` render and its import (page replaces the widget).

4. **Delete unused files:**
   - `src/components/feedback-widget.tsx` (no other consumers).
   - Leave `src/components/suggest-question-card.tsx` and the `suggestQuestion` / `addSuggestedQuestion` server fns alone — `videos.$id.tsx` still uses the suggest-a-question flow inline on each video page.

## Not changing
- Sidebar entry (already says "Leave Feedback" → `/suggest`).
- `submitFeedback` server fn, `public.feedback` table, or email delivery.
- Per-video "Suggest a question" card on `videos/$id`.

## Verification
- Navigate to `/suggest`: shows Leave feedback form, submitting sends via `submitFeedback` and toasts success.
- Floating bottom-right Feedback button no longer appears on any authenticated page.
