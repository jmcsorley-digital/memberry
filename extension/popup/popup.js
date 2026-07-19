/* ============================================================================
 *  YOUTUBE UNIVERSITY — POPUP
 *  ---------------------------------------------------------------------------
 *  Pure UI. Every network call and every DOM scrape happens elsewhere; this
 *  file only sends messages to the service worker and renders what comes back.
 * ==========================================================================*/

'use strict';

const $ = (id) => document.getElementById(id);

const views = {
  unconfigured: $('view-unconfigured'),
  auth: $('view-auth'),
  capture: $('view-capture'),
};

/** Show exactly one top-level view. */
function showView(name) {
  for (const [key, el] of Object.entries(views)) {
    el.hidden = key !== name;
  }
}

/** Send a message to the service worker and unwrap the {ok, data|error} reply. */
async function send(type, payload = {}) {
  const response = await chrome.runtime.sendMessage({ type, payload });
  if (!response) throw new Error('No response from the extension background.');
  if (!response.ok) {
    const err = new Error(response.error?.message || 'Something went wrong.');
    err.code = response.error?.code;
    throw err;
  }
  return response.data;
}

function setStatus(el, text, kind = 'idle') {
  el.hidden = false;
  el.textContent = text;
  el.className = `msg msg-${kind}`;
}

/* ============================================================================
 *  BOOT
 * ==========================================================================*/

async function refresh() {
  try {
    const state = await send('GET_STATE');
    if (!state.configured) return showView('unconfigured');
    if (!state.email) return showView('auth');

    $('account-email').textContent = state.email;
    showView('capture');
  } catch (err) {
    // GET_STATE failing usually means config.js is wrong or the worker crashed.
    showView('auth');
    setStatus($('auth-status'), err.message, 'error');
  }
}

/* ============================================================================
 *  LOGIN
 * ==========================================================================*/

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = $('login-btn');
  const status = $('auth-status');
  button.disabled = true;
  setStatus(status, 'Logging in…', 'busy');

  try {
    await send('SIGN_IN', {
      email: $('email').value.trim(),
      password: $('password').value,
    });
    $('password').value = '';
    status.hidden = true;
    await refresh();
  } catch (err) {
    setStatus(status, err.message, 'error');
  } finally {
    button.disabled = false;
  }
});

$('logout-btn').addEventListener('click', async () => {
  await send('SIGN_OUT').catch(() => {});
  await refresh();
});

/* ============================================================================
 *  CAPTURE
 * ==========================================================================*/

/**
 * Friendlier copy for the failure modes the user can act on.
 *
 * SELECTOR_MISS and PANEL_TIMEOUT deliberately pass the scraper's own message
 * through verbatim — it names the exact selector to fix, which is far more
 * useful than anything generic written here.
 */
function explain(err) {
  switch (err.code) {
    case 'NO_TRANSCRIPT':
      return 'No transcript available — this video has no captions.';
    case 'NOT_A_WATCH_PAGE':
      return 'Open a YouTube video page, then try again.';
    case 'NOT_AUTHENTICATED':
      return 'Your session expired. Log in again.';
    default:
      return err.message;
  }
}

$('capture-btn').addEventListener('click', async () => {
  const button = $('capture-btn');
  const status = $('status');
  const result = $('result');

  button.disabled = true;
  result.hidden = true;
  setStatus(status, 'Opening transcript and capturing…', 'busy');

  try {
    // activeTab gives us access to whatever the user is looking at right now.
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab.');
    if (!/^https:\/\/(www\.)?youtube\.com\/watch/.test(tab.url || '')) {
      throw Object.assign(new Error('Open a YouTube video page, then try again.'), {
        code: 'NOT_A_WATCH_PAGE',
      });
    }

    setStatus(status, 'Scraping transcript…', 'busy');
    const data = await send('CAPTURE', { tabId: tab.id });

    const detail = [
      `${data.segmentCount} lines`,
      `${data.characters.toLocaleString()} characters`,
      data.truncated ? 'trimmed to fit' : null,
    ]
      .filter(Boolean)
      .join(' · ');

    // The extension's job is done here. The quiz gets built by the web app, so
    // the copy promises a hand-off, not a finished quiz.
    setStatus(status, 'Transcript sent to YouTube University.', 'ok');
    $('result-title').textContent = data.title;
    $('result-meta').textContent = `${data.channel} — ${detail}`;
    $('app-link').href = data.appUrl;
    result.hidden = false;
  } catch (err) {
    setStatus(status, explain(err), 'error');
    if (err.code === 'NOT_AUTHENTICATED') await refresh();
  } finally {
    button.disabled = false;
  }
});

refresh();
