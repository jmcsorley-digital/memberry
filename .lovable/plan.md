## Layout overhaul + streak gamification

Restructure the authenticated shell into a sidebar + top bar, add a "Library" hub, and introduce a review-streak feature.

### 1. New authenticated shell (`src/routes/_authenticated/route.tsx`)

Replace the current single header with a two-part chrome using shadcn `Sidebar`:

```text
┌─────────────┬─────────────────────────────────────────────┐
│             │  Dashboard                     [+ Add video]│
│  Sidebar    │  Turn what you watch into what you remember │
│             │  [🔔] [🔥 9] [Avatar ▾]                     │
│             ├─────────────────────────────────────────────┤
│             │  <Outlet />                                 │
└─────────────┴─────────────────────────────────────────────┘
```

**Left sidebar** (`src/components/app-sidebar.tsx`, new):
- Group "Learn": Dashboard, Library, Review, Tags
- Group "Tools": Suggest a question, Chrome extension
- Group "Account": Settings
- Collapsible to icon-only via `SidebarTrigger` in the top bar
- Active-route highlighting via `useRouterState`

**Top bar** (`src/components/app-topbar.tsx`, new):
- Left: `SidebarTrigger` + dynamic H1 + supporting text (per-route, via a small `usePageHeader` map keyed by pathname; falls back to route title)
- Right cluster:
  - "Add YouTube video" button — opens a dialog wrapping the existing paste-URL + progress flow currently inline on the dashboard. The dashboard keeps the flow too but the button is available from any page.
  - Streak pill: 🔥 + current streak number (grayed at 0). Tooltip shows "N-day review streak".
  - Notification bell: placeholder with unread dot; opens a popover listing "N cards due today" and "Next review: …". No new backend now.
  - User avatar dropdown (`DropdownMenu`): shows name/email, links to Account, Reminders, Tags, and Sign out.

### 2. New routes

- **`/library`** (`src/routes/_authenticated/library.tsx`) — becomes the home for the video list currently on the dashboard. Same cards, delete, thumbnails, "Generate quiz" for captured videos.
- **`/tags`** (`src/routes/_authenticated/tags.tsx`) — lists all tags for the user with video counts and a link to filter review by tag.
- **`/suggest`** (`src/routes/_authenticated/suggest.tsx`) — pick a video, then the existing "Suggest a question" card (extracted from `videos.$id.tsx` into a reusable component). The card also stays on the per-video page.
- **`/extension`** (`src/routes/_authenticated/extension.tsx`) — install instructions + download button (moved out of the dashboard tip line).

Dashboard becomes a focused overview: greeting + streak, "Due today" card with Start review, weekly activity (small), and shortcuts. The video list moves to `/library`.

### 3. Streak / gamification

**Migration** (add to `public.profiles`):
- `current_streak int not null default 0`
- `longest_streak int not null default 0`
- `streak_last_day date` (last day counted toward the streak)

**Logic** (in `src/routes/_authenticated/review.tsx` on session complete):
- If `streak_last_day` is today → no change.
- Else if `streak_last_day` is yesterday → `current_streak += 1`.
- Else → `current_streak = 1`.
- `longest_streak = max(longest_streak, current_streak)`, set `streak_last_day = today`.

**UI**:
- Streak pill in the top bar (🔥 + number, muted when 0; "on fire" style at ≥7).
- Dashboard streak card: current streak, longest, and 7-day dot row (green if reviewed that day, gray if not — derived from `reviews.reviewed_at`).
- Small toast on session complete: "🔥 3-day streak!" when it increments.

Milestones (visual only, no new table): 3, 7, 14, 30, 100. At each milestone the pill briefly animates and the toast text upgrades ("One week strong!").

### 4. Small cleanup

- Remove the header currently in `_authenticated/route.tsx` and the "Chrome extension" tip block from `dashboard.tsx` (moved to `/extension`).
- Keep `FeedbackWidget` mounted at the shell level (unchanged).
- Suggest-a-question card stays on the video page; the `/suggest` route reuses the same component for cross-video access.

### Out of scope

- Real notifications backend (bell is a placeholder reading from existing `cards`).
- Badges/achievements beyond streak milestones.
- Reordering/customizing sidebar.

### Technical notes

- Uses shadcn `Sidebar`, `DropdownMenu`, `Dialog`, `Popover`, `Tooltip` — all already in the project.
- Streak read: single `profiles` fetch already happening in dashboard; extend the selected columns.
- The "Add YouTube video" dialog wraps the existing `startGeneration` + `GenerationProgress` flow — no changes to `quiz.functions.ts`.
- Migration includes the 3 new columns plus a backfill of `current_streak = 0`. No new tables.
