/* ============================================================================
 *  YOUTUBE UNIVERSITY — TRANSCRIPT SCRAPER (content script)
 *  ---------------------------------------------------------------------------
 *  Runs on https://www.youtube.com/watch* pages. Its only job:
 *    1. open YouTube's transcript panel,
 *    2. read the transcript segments out of the DOM,
 *    3. hand back plain text + basic video metadata.
 *
 *  Text only. No audio or video is touched.
 *
 *  >>> WHEN CAPTURE BREAKS, LOOK AT SECTION 1 FIRST. <<<
 *  Every YouTube selector in this extension lives in SECTION 1 below.
 *  Nothing else in this file — or any other file — hardcodes a selector.
 *
 *  Design notes:
 *  - YouTube is React-rendered and hydrates asynchronously, so we never assume
 *    an element exists. Everything goes through waitFor(), which combines a
 *    MutationObserver with a polling backstop.
 *  - Every selector is a LIST of candidates tried in order, newest markup
 *    first. When YouTube ships new markup you can prepend a selector without
 *    removing the old one, so the extension keeps working on both.
 * ==========================================================================*/

(() => {
  'use strict';

  // Guard against double-injection (the manifest registers this file AND the
  // service worker may inject it programmatically after SPA navigation).
  if (globalThis.__YTU_CONTENT_LOADED__) return;
  globalThis.__YTU_CONTENT_LOADED__ = true;

  /* ==========================================================================
   *  SECTION 1 — DOM SELECTORS
   *  *** THIS IS THE PART YOU EDIT WHEN YOUTUBE CHANGES ITS MARKUP ***
   *
   *  Each entry is an ordered list. The first selector that matches a visible
   *  element wins. Put the most current markup first.
   * ========================================================================*/
  const SELECTORS = {
    // The "...more" button that expands the video description. The transcript
    // button usually lives inside the expanded description.
    descriptionExpand: [
      'ytd-text-inline-expander#description-inline-expander tp-yt-paper-button#expand',
      '#description-inline-expander #expand',
      'ytd-watch-metadata tp-yt-paper-button#expand',
      'tp-yt-paper-button#expand',
    ],

    // The "Show transcript" button itself.
    // The first two are the dedicated description section (most reliable).
    // The aria-label entries are a language-dependent fallback — see
    // TRANSCRIPT_BUTTON_TEXT below for the text-matching fallback.
    showTranscript: [
      'ytd-video-description-transcript-section-renderer button',
      'ytd-video-description-transcript-section-renderer yt-button-shape button',
      'button[aria-label="Show transcript"]',
      'ytd-button-renderer[button-renderer] button[aria-label*="transcript" i]',
    ],

    // The engagement panel that holds the transcript once it's open.
    transcriptPanel: [
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]',
      'ytd-transcript-renderer',
    ],

    // Individual transcript lines inside the panel.
    transcriptSegment: [
      'ytd-transcript-segment-renderer',
      'ytd-transcript-segment-list-renderer .segment',
      '[class*="transcript-segment-renderer"]',
    ],

    // The spoken text inside one segment (excludes the timestamp).
    segmentText: [
      '.segment-text',
      'yt-formatted-string.segment-text',
      '[class*="segment-text"]',
    ],

    // The timestamp inside one segment — we read this only to remove it.
    segmentTimestamp: ['.segment-timestamp', '[class*="segment-timestamp"]'],

    // The CC / subtitles button in the player controls. Never clicked — read
    // only to tell "this video genuinely has no captions" apart from "our
    // selectors broke". YouTube disables this button when captions don't exist.
    playerSubtitlesButton: ['.ytp-subtitles-button', 'button.ytp-subtitles-button'],

    // Shown inside the panel when a transcript genuinely isn't available.
    panelEmptyMessage: [
      'ytd-transcript-renderer #message',
      'ytd-transcript-search-panel-renderer #message',
      'ytd-engagement-panel-section-list-renderer #message',
    ],

    // Video title.
    videoTitle: [
      'h1.ytd-watch-metadata yt-formatted-string',
      'ytd-watch-metadata h1',
      '#title h1 yt-formatted-string',
      'h1.title yt-formatted-string',
    ],

    // Channel name.
    channelName: [
      'ytd-video-owner-renderer ytd-channel-name a',
      '#owner #channel-name a',
      'ytd-channel-name#channel-name a',
      '#upload-info #channel-name a',
    ],
  };

  // Text matched against button labels when the selectors above all miss.
  // Add your UI language here if you don't use English YouTube.
  const TRANSCRIPT_BUTTON_TEXT = [
    'show transcript',
    'transcript',
    'transcripción',
    'transcription',
    'transkript',
    'trascrizione',
  ];

  // Text that indicates the panel opened but there's nothing in it.
  const NO_TRANSCRIPT_TEXT = [
    'no transcript',
    'transcript is not available',
    'transcripts are not available',
    "isn't available",
  ];

  /* ==========================================================================
   *  SECTION 2 — TIMING
   * ========================================================================*/
  const TIMING = {
    elementTimeoutMs: 10000, // how long to wait for any single element
    segmentTimeoutMs: 12000, // how long to wait for transcript lines to appear
    stabilizeMs: 600, // segment count must hold steady this long
    pollMs: 250, // backstop poll interval for waitFor()
  };

  /* ==========================================================================
   *  SECTION 3 — SMALL DOM HELPERS
   * ========================================================================*/

  /** Is the element actually rendered and clickable? */
  const isVisible = (el) =>
    !!el && (el.offsetParent !== null || el.getClientRects().length > 0);

  /**
   * Try each selector in `list` and return the first VISIBLE match.
   * Returns null if nothing matches.
   */
  function queryFirst(list, root = document) {
    for (const selector of list) {
      let matches;
      try {
        matches = root.querySelectorAll(selector);
      } catch {
        continue; // a malformed selector shouldn't kill the whole run
      }
      for (const el of matches) {
        if (isVisible(el)) return el;
      }
    }
    return null;
  }

  /** Like queryFirst but returns every match for the first selector that hits. */
  function queryAll(list, root = document) {
    for (const selector of list) {
      let matches;
      try {
        matches = root.querySelectorAll(selector);
      } catch {
        continue;
      }
      if (matches.length) return Array.from(matches);
    }
    return [];
  }

  /** Trimmed, whitespace-collapsed text of an element. */
  const textOf = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();

  /**
   * Wait until `check()` returns something truthy, then resolve with it.
   *
   * Uses a MutationObserver (fast reaction to React re-renders) AND an
   * interval (catches changes the observer misses, e.g. some attribute-only
   * updates inside shadow roots). Whichever fires first wins.
   */
  function waitFor(check, { timeout = TIMING.elementTimeoutMs, label = 'element' } = {}) {
    return new Promise((resolve, reject) => {
      let done = false;

      const attempt = () => {
        if (done) return false;
        let result;
        try {
          result = check();
        } catch {
          return false;
        }
        if (result) {
          done = true;
          cleanup();
          resolve(result);
          return true;
        }
        return false;
      };

      const observer = new MutationObserver(attempt);
      const interval = setInterval(attempt, TIMING.pollMs);
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new ScrapeError('TIMEOUT', `Timed out waiting for ${label}.`));
      }, timeout);

      function cleanup() {
        observer.disconnect();
        clearInterval(interval);
        clearTimeout(timer);
      }

      // Check once synchronously before waiting on anything.
      if (attempt()) return;

      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
      });
    });
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * Click an element the way a user would. Some YouTube controls are custom
   * elements that ignore a bare .click(), so we send the full pointer sequence.
   */
  function robustClick(el) {
    if (!el) return false;
    const opts = { bubbles: true, cancelable: true, view: window };
    try {
      el.scrollIntoView({ block: 'center' });
    } catch {
      /* not fatal */
    }
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      try {
        const Ctor = type.startsWith('pointer') && window.PointerEvent ? PointerEvent : MouseEvent;
        el.dispatchEvent(new Ctor(type, opts));
      } catch {
        /* keep going */
      }
    }
    try {
      el.click();
    } catch {
      /* already dispatched a synthetic click above */
    }
    return true;
  }

  /** Typed error so the popup can show a useful message per failure mode. */
  class ScrapeError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }

  /* ==========================================================================
   *  SECTION 4 — METADATA
   * ========================================================================*/

  /** Pull the video ID out of the URL. Handles /watch?v= and /shorts/<id>. */
  function getVideoId() {
    try {
      const url = new URL(location.href);
      const v = url.searchParams.get('v');
      if (v) return v;
      const shorts = url.pathname.match(/^\/shorts\/([\w-]{6,})/);
      if (shorts) return shorts[1];
    } catch {
      /* fall through */
    }
    return null;
  }

  function getTitle() {
    const el = queryFirst(SELECTORS.videoTitle);
    if (el) {
      const t = textOf(el);
      if (t) return t;
    }
    // Fallbacks that don't depend on YouTube's component markup.
    const meta = document.querySelector('meta[name="title"]')?.content;
    if (meta) return meta.trim();
    return document.title.replace(/\s*-\s*YouTube\s*$/, '').trim() || 'Untitled video';
  }

  function getChannel() {
    const el = queryFirst(SELECTORS.channelName);
    if (el) {
      const t = textOf(el);
      if (t) return t;
    }
    const link = document.querySelector('link[itemprop="name"]')?.getAttribute('content');
    return link?.trim() || 'Unknown channel';
  }

  /* ==========================================================================
   *  SECTION 5 — OPENING THE TRANSCRIPT PANEL
   * ========================================================================*/

  /** Are there transcript segments on the page right now? */
  const findSegments = () => {
    const segs = queryAll(SELECTORS.transcriptSegment);
    return segs.length ? segs : null;
  };

  /**
   * Best-effort: does this video have captions at all?
   * Reads the player's CC button, which YouTube disables when there are none.
   *   true  -> captions exist
   *   false -> no captions
   *   null  -> can't tell (button not found; probably a selector change too)
   */
  function videoHasCaptions() {
    const button = queryFirst(SELECTORS.playerSubtitlesButton);
    if (!button) return null;
    const disabled =
      button.getAttribute('aria-disabled') === 'true' || button.disabled === true;
    return !disabled;
  }

  /** Does the panel currently show a "no transcript" message? */
  function panelSaysUnavailable() {
    for (const el of queryAll(SELECTORS.panelEmptyMessage)) {
      const msg = textOf(el).toLowerCase();
      if (msg && NO_TRANSCRIPT_TEXT.some((phrase) => msg.includes(phrase))) return msg;
    }
    return null;
  }

  /**
   * Last-resort search: scan every button on the page for one whose label or
   * text looks like a transcript trigger. Slower and fuzzier than the
   * selectors in SECTION 1, which is why it runs last.
   */
  function findTranscriptButtonByLabel() {
    const candidates = document.querySelectorAll('button, a[role="button"], tp-yt-paper-button');
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const label = `${el.getAttribute('aria-label') || ''} ${el.textContent || ''}`
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
      if (!label) continue;
      // Skip the panel's own close/back controls.
      if (label.includes('close') || label.includes('back')) continue;
      if (TRANSCRIPT_BUTTON_TEXT.some((phrase) => label.includes(phrase))) return el;
    }
    return null;
  }

  /**
   * Get the transcript panel open and populated.
   *
   * Strategy, in order:
   *   0. Already open with segments? Done.
   *   1. Click the "Show transcript" button if it's already reachable.
   *   2. Expand the description ("...more"), then retry step 1.
   *   3. Fuzzy label scan across all buttons.
   * If none of that produces a button, the video almost certainly has no
   * captions — report NO_TRANSCRIPT rather than hanging.
   */
  async function openTranscriptPanel() {
    // 0. Already open?
    if (findSegments()) return;

    // 1. Direct hit.
    let button = queryFirst(SELECTORS.showTranscript);

    // 2. Expand the description and look again.
    if (!button) {
      const expand = queryFirst(SELECTORS.descriptionExpand);
      if (expand) {
        robustClick(expand);
        // Give the description a moment to render its transcript section.
        try {
          button = await waitFor(() => queryFirst(SELECTORS.showTranscript), {
            timeout: 3000,
            label: 'the "Show transcript" button',
          });
        } catch {
          button = null;
        }
      }
    }

    // 3. Fuzzy scan.
    if (!button) button = findTranscriptButtonByLabel();

    if (!button) {
      // Critical distinction. "Button not found" has two very different causes,
      // and reporting the wrong one sends you hunting in the wrong place:
      //   - the video genuinely has no captions        -> nothing to fix
      //   - YouTube changed its markup                 -> update SECTION 1
      // The player's CC button tells them apart.
      const captions = videoHasCaptions();

      if (captions === false) {
        throw new ScrapeError(
          'NO_TRANSCRIPT',
          'This video has no captions, so there is no transcript to capture.'
        );
      }

      throw new ScrapeError(
        'SELECTOR_MISS',
        captions === true
          ? 'This video HAS captions, but the "Show transcript" control was not found — ' +
            'YouTube changed its markup. Update SELECTORS.showTranscript in ' +
            'content/transcript.js (SECTION 1).'
          : 'Could not find the "Show transcript" control, and could not tell whether this ' +
            'video has captions. If it does, YouTube changed its markup — update ' +
            'SELECTORS.showTranscript in content/transcript.js (SECTION 1).'
      );
    }

    robustClick(button);

    // Wait for either segments or an explicit "unavailable" message.
    let outcome;
    try {
      outcome = await waitFor(
        () => {
          if (findSegments()) return 'segments';
          if (panelSaysUnavailable()) return 'unavailable';
          return null;
        },
        { timeout: TIMING.segmentTimeoutMs, label: 'the transcript panel to load' }
      );
    } catch {
      // Panel never populated. Distinguish "no captions" from "YouTube changed".
      if (panelSaysUnavailable()) {
        throw new ScrapeError('NO_TRANSCRIPT', 'No transcript is available for this video.');
      }
      throw new ScrapeError(
        'PANEL_TIMEOUT',
        'Opened the transcript panel but no lines appeared. YouTube may have changed its markup — see SECTION 1 of content/transcript.js.'
      );
    }

    if (outcome === 'unavailable') {
      throw new ScrapeError('NO_TRANSCRIPT', 'No transcript is available for this video.');
    }
  }

  /* ==========================================================================
   *  SECTION 6 — READING THE SEGMENTS
   * ========================================================================*/

  /**
   * Long videos render their transcript lines progressively. Wait until the
   * segment count stops growing so we don't capture a partial transcript.
   */
  async function waitForStableSegmentCount() {
    let previous = -1;
    const deadline = Date.now() + TIMING.segmentTimeoutMs;

    while (Date.now() < deadline) {
      const count = findSegments()?.length ?? 0;
      if (count > 0 && count === previous) return; // held steady across two checks
      previous = count;
      await sleep(TIMING.stabilizeMs);
    }
    // Fell through on timeout — extract whatever we have rather than failing.
  }

  /**
   * Read one segment's spoken text, stripping the timestamp.
   *
   * Preferred path: read the dedicated .segment-text element.
   * Fallback: take the whole segment's text and remove a leading timestamp
   * with a regex, so a markup change doesn't leave timestamps in the output.
   */
  function extractSegmentText(segment) {
    const textEl = queryFirst(SELECTORS.segmentText, segment);
    if (textEl) return textOf(textEl);

    let raw = textOf(segment);
    const stampEl = queryFirst(SELECTORS.segmentTimestamp, segment);
    const stamp = textOf(stampEl);
    if (stamp && raw.startsWith(stamp)) raw = raw.slice(stamp.length);

    // Belt and braces: strip a leading "1:23" / "01:02:03" if one survived.
    return raw.replace(/^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}\s*/, '').trim();
  }

  /** Concatenate all segments into one plain-text transcript. */
  function extractTranscript() {
    const segments = findSegments() || [];
    const lines = [];

    for (const segment of segments) {
      const text = extractSegmentText(segment);
      if (!text) continue;
      // Auto-captions often repeat the previous line as they scroll; collapse
      // consecutive duplicates.
      if (lines.length && lines[lines.length - 1] === text) continue;
      lines.push(text);
    }

    return lines.join(' ').replace(/\s+/g, ' ').trim();
  }

  /* ==========================================================================
   *  SECTION 7 — ORCHESTRATION
   * ========================================================================*/

  async function capture() {
    if (!location.pathname.startsWith('/watch')) {
      throw new ScrapeError('NOT_A_WATCH_PAGE', 'Open a YouTube video page first.');
    }

    const videoId = getVideoId();
    if (!videoId) {
      throw new ScrapeError('NOT_A_WATCH_PAGE', "Couldn't read a video ID from this URL.");
    }

    // Wait for the page to hydrate — the title showing up is a good signal.
    try {
      await waitFor(() => queryFirst(SELECTORS.videoTitle), {
        timeout: TIMING.elementTimeoutMs,
        label: 'the video page to finish loading',
      });
    } catch {
      // Non-fatal: getTitle() has non-markup fallbacks.
    }

    await openTranscriptPanel();
    await waitForStableSegmentCount();

    const transcript = extractTranscript();
    if (!transcript) {
      throw new ScrapeError(
        'NO_TRANSCRIPT',
        'The transcript panel opened but contained no readable text.'
      );
    }

    return {
      videoId,
      title: getTitle(),
      channel: getChannel(),
      transcript,
      segmentCount: findSegments()?.length ?? 0,
    };
  }

  /* ==========================================================================
   *  SECTION 8 — MESSAGE BRIDGE
   *  The service worker talks to this script; it never touches the DOM itself.
   * ========================================================================*/
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'PING') {
      sendResponse({ ok: true });
      return false;
    }

    if (message?.type === 'SCRAPE_TRANSCRIPT') {
      capture()
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: {
              code: err instanceof ScrapeError ? err.code : 'UNKNOWN',
              message: err?.message || 'Transcript capture failed.',
            },
          })
        );
      return true; // keep the message channel open for the async reply
    }

    return false;
  });
})();
