# Memberry sound effects

## What you'll get
- **Settings → Sound effects**: off by default, described as "Gentle sounds for answers, milestones, and saved favorites." It has a volume slider and a Preview button that plays the correct-answer sound.
- **Mute/unmute button** in the Review header and on the source page's Quiz tab. It stays in sync with Settings and is remembered on this device.
- **When each sound plays**, once per event:
  - Correct: after you press Check and the answer is right. It plays alongside the happy mascot, never just for selecting an option.
  - Try again: the soft tap, after a checked answer is wrong. It does not play for network errors or for flashcards you rate yourself.
  - Review complete: when a Review or Quiz session actually reaches its summary. If your final answer finishes the session, you hear only this sound. It does not play for leaving early, an empty queue, or reopening an old summary.
  - Favorite: only when an affirmation is successfully saved to favorites. Removing a favorite or a failed save stays silent.
  - Study pack ready: once, when a study pack you just started finishes successfully. Failed or partial builds, old packs and page loads stay silent.
- **Never** while the tab is in the background (missed sounds are not saved for later), on navigation, browsing affirmations, flipping cards or typing. No looping and no music.
- All the existing visual feedback and on-screen messages stay as they are. Sound is only an extra.

## Technical details
- Upload the 5 MP3s as Lovable Assets in `src/assets/sounds/`. The "sound-preview" file isn't needed, because the brief says Preview uses the correct-answer sound.
- `src/lib/sound.ts` is one shared helper:
  - Settings (`enabled`, `volume`, default 0.6, never above 1) are stored in localStorage under `memberry:sound` and kept in sync between pages with a small subscribe/notify plus the `storage` event. There's no suitable preference column, so nothing new goes in the database.
  - `useSoundPrefs()` hook for Settings and the mute buttons.
  - Sounds are preloaded only after you turn sound on.
  - `play(name, eventKey)` does nothing when sound is off or the tab is hidden. It also skips any `eventKey` it has already played (for example `answer:<cardId>:<attempt>`, `complete:<sessionId>`, `pack:<videoId>`), stops any sound that's currently playing, and quietly ignores playback errors.
  - Muting stops the current sound immediately.
  - A pure `shouldPlay` rule covers the on/hidden/repeat logic, with tests.
- Where the sounds are triggered (only from your actions, never from rendering):
  - `review.tsx`: in the Check handler and the transition to the session summary. The final correct/incorrect sound is replaced by the completion sound.
  - The quiz on `videos.$id.tsx`: in the same check and completion handlers.
  - `affirmations.tsx` `toggleFavorite`: after a successful save that turns a favorite on.
  - `add-video-flow.tsx`: when the overall result is success for the pack you started.
- `SoundToggle` component (accessible button with `aria-pressed`) placed in the Review header and the Quiz tab controls. A new Sound effects card in Settings.
- Verify with tests for `shouldPlay`, plus a Playwright check of the Settings toggle and volume, mute persistence across reload, and Check-triggered plays, by watching `HTMLMediaElement.play` calls.
