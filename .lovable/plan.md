# Fix YouTube imports failing with HTTP 429

## What's happening
Server logs show 4 imports failed in the last hour with "Could not load the YouTube page (HTTP 429)". YouTube is rate-limiting our hosting servers' shared address. Right now the importer stops at that first error, so the existing mobile-app fallback never runs.

## What changes
1. **Keep going after a block.** A 429 (or any failed watch-page request) no longer ends the import right away. The importer moves on to the next methods.
2. **Title always available.** Video title and channel come from YouTube's public oEmbed endpoint, which is rarely blocked.
3. **Backup transcript service (Supadata).** If YouTube's own methods fail, we fetch the transcript from Supadata's YouTube transcript API. Order: watch page, then mobile clients, then Supadata.
4. **Clearer message.** If every method fails, the user sees "YouTube is temporarily blocking requests. Try again in a few minutes, or paste the transcript." The manual paste option stays.
5. **Short retry.** One quick retry with a pause before the next method, so a short spike doesn't cause a failure.

## What you'll need to do
Create a free account at supadata.ai and copy your API key. A secure form will ask for it as `SUPADATA_API_KEY`. The free tier covers light use; heavier use needs a paid plan.

## Technical details
- `src/lib/youtube-transcript.server.ts`: refactor `fetchYouTubeMeta` into an ordered list of methods that each return a result or nothing; record why each one failed for the logs; add `fetchViaOembed` and `fetchViaSupadata` (`GET https://api.supadata.ai/v1/youtube/transcript?videoId=…&text=true`, header `x-api-key`, read from `process.env` inside the handler; skip when the key is missing).
- Pull the method order into a pure function and add a unit test: on a 429 it moves to the next method, and when the backup succeeds the import succeeds.
- No database or interface changes beyond the error text.
