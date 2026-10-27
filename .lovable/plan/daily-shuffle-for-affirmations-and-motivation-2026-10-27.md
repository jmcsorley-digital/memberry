# Daily shuffle for Affirmations and Motivation

## What you'll see
- Each day, both pages put your collection in a fresh shuffled order. The first card you see is that day's pick.
- **Next** walks through that day's order, so you see every one before any repeats. After the last card it starts over from the top.
- The order stays the same all day, even if you refresh or come back later. It changes at local midnight.
- Each person gets a different order.
- **New items:** a reminder or affirmation you add shows up straight away and is slotted into the order. Favorites, editing and deleting work the same as before.
- No notifications, emails or sounds are added.

## Technical details
- Add `dailyShuffle(items, seed, date)` to `src/lib/mindset.ts`.
  - It runs a seeded Fisher–Yates shuffle (mulberry32), seeded from the local date (YYYY-MM-DD) plus the user ID.
  - Items are sorted by ID first, so the same set always gives the same order.
- Both pages compute `ordered = dailyShuffle(items, userId)`.
  - The starting card is `ordered[0]`; Next moves to the next item in `ordered`, wrapping around.
  - Affirmations' Previous and arrow keys keep using its history.
  - This replaces `pickDaily`/`nextIndex` on those pages.
- The user ID is read once from the existing auth session.
- Tests:
  - The same date and user always give the same order.
  - A different date gives a different order.
  - Every item appears exactly once.
  - Next never repeats a card until the whole list has been seen.
- Quick browser check on both pages.
