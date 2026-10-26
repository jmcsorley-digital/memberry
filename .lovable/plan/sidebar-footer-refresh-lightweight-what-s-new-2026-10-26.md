# Sidebar footer refresh + lightweight "What's new"

No mockup image came with the brief, so the layout follows the written description and Memberry's existing style.

## Sidebar footer
- Remove the light/dark button from the sidebar. Theme stays available in Settings (already there: Light / Dark / Match system).
- The sidebar has no duplicate account block today; the account menu stays in the top bar.
- Bottom of sidebar: a full-width "Collapse sidebar" button (icon + label). When collapsed: icon only, labelled and with an "Expand sidebar" tooltip. Collapse memory keeps working as now.
- Navigation area scrolls on short screens; the footer stays pinned and never covers links.

## What's new card
- Shown above the collapse button only when an eligible update exists: pale lavender, rounded, sparkle icon + "What's new" label, short title, 1–2 line description, raspberry "See what's new" button, and a labelled dismiss (X) button.
- "See what's new" opens an accessible dialog with the longer details and, if set, a working link to the feature (closes the dialog when followed). Opening marks it read; dismissing also marks it read.
- After dismissing, no other announcement appears until the next page load.
- Nothing at all renders when there's no eligible update.
- Collapsed sidebar: card hidden; a small sparkle icon with an unread dot appears only when an update exists, opening the same dialog.
- Mobile drawer: the card sits at the bottom of the scrollable list, collapse control hidden there as today.
- No pop-ups, emails, polling, or changes to the notification bell.

## First announcement
Only for something that actually works: "Ask Memberry is here" — a study tutor that gives hints and cites your sources, linking to Ask Memberry. Dates: published today, expires in 60 days.

## Technical details
- `src/lib/announcements.ts`: typed list (id, title, summary, details, publishedAt, expiresAt?, active, link? { label, to }) and a pure `pickAnnouncement(list, readIds, now)` returning the newest active, published, unexpired, unread item.
- Read IDs stored in localStorage under a key scoped to the signed-in user id (no new backend tables).
- `src/components/whats-new.tsx`: card, collapsed icon, and dialog (existing shadcn Dialog for focus management).
- Edit `src/components/app-sidebar.tsx` footer accordingly.
- Tests in `src/lib/announcements.test.ts` covering active, future-dated, expired, inactive, already-read, newest-first, and empty cases.
- Playwright check (signed in): card visible, dialog opens and marks read, dismiss hides it, collapsed icon + dot, mobile drawer, Settings theme still changes theme, collapse still persists.
