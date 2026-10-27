# Phase 1: Calmer data refreshing

Goal: stop the app from re-asking the database for the same data on every click, focus change and every 30 seconds, without making the review badge feel stale.

## Changes

1. **App-wide cache defaults** (`src/router.tsx`)
   - Data counts as fresh for 60 seconds (`staleTime: 60_000`), kept in memory 5 minutes (`gcTime: 300_000`).
   - No refetch on window focus by default; refetch on reconnect stays on.
   - Retry failed reads once instead of three times.
   - QueryClient stays created inside `getRouter` (no shared cache between server requests); `defaultPreloadStaleTime: 0` is kept.

2. **Review badge** (`src/hooks/use-review-due-count.ts`)
   - Remove `staleTime: 0`, `gcTime: 0` and `refetchOnMount: "always"` so navigating between pages reuses the cached count.
   - Poll every 5 minutes instead of every 30 seconds, and only while the tab is visible.
   - Keep refetch on window focus (badge should be right when you come back), with a 30-second freshness window so quick tab switches don't trigger reads.
   - Keep the existing `yu:refresh` event so finishing reviews or adding a source still updates the badge instantly.
   - Show the last known count while refreshing in the background instead of hiding the badge (only hide when there is no data yet or on error).

## Not changing
- Pages still load with their current `useEffect` fetching; moving them onto the cache is Phase 2.
- No review scheduling, FSRS or badge counting logic changes.

## Verification
- Run existing review-due tests.
- Playwright: navigate Dashboard → Library → Review and confirm the badge request isn't repeated on each page, and that it updates after a `yu:refresh`.
