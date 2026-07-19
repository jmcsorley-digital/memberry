/* ============================================================================
 *  YOUTUBE UNIVERSITY — BACKGROUND SERVICE WORKER
 *  ---------------------------------------------------------------------------
 *  The only place that talks to Supabase. Responsibilities:
 *    - own the Supabase client and the auth session
 *    - ask the content script to scrape the transcript
 *    - write the videos row, then hand off to the web app
 *
 *  The extension does NOT generate quizzes. It captures and stores; the web app
 *  picks the row up from there.
 *
 *  The popup is pure UI — it sends messages here and renders the result.
 * ==========================================================================*/

/* global supabase */
importScripts('/vendor/supabase.js', '/config.js');

const CFG = globalThis.YTU_CONFIG;

/* ============================================================================
 *  SUPABASE CLIENT
 *  MV3 service workers have no localStorage, so supabase-js gets a storage
 *  adapter backed by chrome.storage.local. That's also what lets the popup and
 *  the worker share one session, and what keeps the session alive across the
 *  service worker being torn down and restarted.
 * ==========================================================================*/

const chromeStorageAdapter = {
  getItem: async (key) => (await chrome.storage.local.get(key))[key] ?? null,
  setItem: async (key, value) => chrome.storage.local.set({ [key]: value }),
  removeItem: async (key) => chrome.storage.local.remove(key),
};

let client = null;

function getClient() {
  if (client) return client;

  if (!globalThis.YTU_IS_CONFIGURED()) {
    throw new AppError(
      'NOT_CONFIGURED',
      'Add your Supabase URL and anon key to config.js, then reload the extension.'
    );
  }

  client = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
    auth: {
      storage: chromeStorageAdapter,
      persistSession: true,
      autoRefreshToken: true,
      // No URL-based auth callbacks in an extension popup.
      detectSessionInUrl: false,
    },
  });
  return client;
}

/** Error with a code the popup can branch on. */
class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/* ============================================================================
 *  AUTH
 * ==========================================================================*/

async function getSession() {
  // getSession() refreshes an expired token automatically, which matters here
  // because the worker's refresh timer dies whenever MV3 suspends it.
  const { data, error } = await getClient().auth.getSession();
  if (error) throw new AppError('AUTH', error.message);
  return data.session ?? null;
}

async function signIn({ email, password }) {
  if (!email || !password) {
    throw new AppError('AUTH', 'Enter both an email and a password.');
  }
  const { data, error } = await getClient().auth.signInWithPassword({ email, password });
  if (error) throw new AppError('AUTH', error.message);
  return { email: data.user?.email ?? email };
}

async function signOut() {
  await getClient().auth.signOut();
  return {};
}

/* ============================================================================
 *  CONTENT SCRIPT BRIDGE
 * ==========================================================================*/

/**
 * Make sure the scraper is running in the target tab.
 *
 * The manifest registers it on /watch* — but YouTube is a single-page app, so
 * a user who navigated from the homepage to a video never triggered a page
 * load and therefore never got the content script. We ping first, and inject
 * on demand if there's no answer.
 */
async function ensureContentScript(tabId) {
  try {
    const pong = await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    if (pong?.ok) return;
  } catch {
    // No listener in that tab yet — fall through and inject.
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content/transcript.js'],
  });
}

/** Ask the content script to scrape, and normalise its reply into a result. */
async function scrapeTab(tabId) {
  await ensureContentScript(tabId);

  let response;
  try {
    response = await chrome.tabs.sendMessage(tabId, { type: 'SCRAPE_TRANSCRIPT' });
  } catch (err) {
    throw new AppError(
      'NO_CONTENT_SCRIPT',
      `Couldn't reach the page. Reload the YouTube tab and try again. (${err?.message || err})`
    );
  }

  if (!response) {
    throw new AppError('NO_CONTENT_SCRIPT', 'The page did not respond. Reload the tab and retry.');
  }
  if (!response.ok) {
    throw new AppError(response.error?.code || 'SCRAPE_FAILED', response.error?.message || 'Scrape failed.');
  }
  return response.data;
}

/* ============================================================================
 *  SUPABASE WRITES
 * ==========================================================================*/

/**
 * Insert (or update) the videos row for this user + video.
 *
 * We look the row up first instead of using upsert, because upsert needs a
 * unique constraint on (user_id, video_id) that your schema may not have.
 * Two round-trips, zero schema assumptions.
 */
async function saveVideo({ userId, videoId, title, channel, transcript }) {
  const db = getClient();
  const C = CFG.COLUMNS;

  const row = {
    [C.userId]: userId,
    [C.youtubeId]: videoId,
    [C.title]: title,
    [C.channel]: channel,
    [C.transcript]: transcript,
  };

  // This schema stores the full watch URL alongside the bare ID. Skipped
  // automatically if COLUMNS.youtubeUrl is unset.
  if (C.youtubeUrl) {
    row[C.youtubeUrl] = `https://www.youtube.com/watch?v=${videoId}`;
  }

  const { data: existing, error: lookupError } = await db
    .from(CFG.VIDEOS_TABLE)
    .select('id')
    .eq(C.userId, userId)
    .eq(C.youtubeId, videoId)
    .maybeSingle();

  if (lookupError) throw new AppError('DB', describePostgrestError(lookupError));

  if (existing?.id) {
    const { data, error } = await db
      .from(CFG.VIDEOS_TABLE)
      .update(row)
      .eq('id', existing.id)
      .select('id')
      .single();
    if (error) throw new AppError('DB', describePostgrestError(error));
    return data.id;
  }

  const { data, error } = await db.from(CFG.VIDEOS_TABLE).insert(row).select('id').single();
  if (error) throw new AppError('DB', describePostgrestError(error));
  return data.id;
}

/** Turn a PostgREST error into something a human can act on. */
function describePostgrestError(error) {
  const base = error.message || 'Database error.';
  if (error.code === '42P01') {
    return `${base} — table "${CFG.VIDEOS_TABLE}" not found. Check VIDEOS_TABLE in config.js.`;
  }
  if (error.code === '42703') {
    return `${base} — a column name doesn't match. Check COLUMNS in config.js.`;
  }
  if (error.code === '42501' || /row-level security/i.test(base)) {
    return `${base} — blocked by Row Level Security. Your policy must let a user insert rows where ${CFG.COLUMNS.userId} = auth.uid().`;
  }
  return base;
}

/* ============================================================================
 *  MAIN CAPTURE FLOW
 *  The extension's job ends once the row is written. Quiz generation is the
 *  web app's responsibility — the popup just hands the user a link to it.
 * ==========================================================================*/

async function capture({ tabId }) {
  const session = await getSession();
  if (!session) throw new AppError('NOT_AUTHENTICATED', 'Log in to capture videos.');

  // 1. Scrape the page.
  const scraped = await scrapeTab(tabId);
  const { videoId, title, channel, segmentCount } = scraped;

  // 2. Trim runaway transcripts before they hit the network.
  let transcript = scraped.transcript;
  let truncated = false;
  if (transcript.length > CFG.MAX_TRANSCRIPT_CHARS) {
    transcript = transcript.slice(0, CFG.MAX_TRANSCRIPT_CHARS);
    truncated = true;
  }

  // 3. Store the video. This is the last thing the extension does — the web app
  //    takes it from here.
  const rowId = await saveVideo({
    userId: session.user.id,
    videoId,
    title,
    channel,
    transcript,
  });

  return {
    videoId,
    rowId,
    title,
    channel,
    segmentCount,
    characters: transcript.length,
    truncated,
    appUrl: buildAppUrl({ rowId, videoId }),
  };
}

/**
 * Deep-link into the web app for the video just captured, so the user lands on
 * its quiz-progress screen. Falls back to the app root if VIDEO_ROUTE is unset.
 */
function buildAppUrl({ rowId, videoId }) {
  const root = (CFG.WEB_APP_URL || '').replace(/\/+$/, '');
  if (!CFG.VIDEO_ROUTE) return root;

  const path = CFG.VIDEO_ROUTE.replace('{id}', encodeURIComponent(rowId)).replace(
    '{youtubeId}',
    encodeURIComponent(videoId)
  );
  return root + (path.startsWith('/') ? path : `/${path}`);
}

/* ============================================================================
 *  MESSAGE ROUTER
 * ==========================================================================*/

const HANDLERS = {
  GET_STATE: async () => {
    if (!globalThis.YTU_IS_CONFIGURED()) {
      return { configured: false, email: null };
    }
    const session = await getSession();
    return { configured: true, email: session?.user?.email ?? null };
  },
  SIGN_IN: (payload) => signIn(payload),
  SIGN_OUT: () => signOut(),
  CAPTURE: (payload) => capture(payload),
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = HANDLERS[message?.type];
  if (!handler) return false;

  handler(message.payload || {})
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) =>
      sendResponse({
        ok: false,
        error: {
          code: err instanceof AppError ? err.code : 'UNKNOWN',
          message: err?.message || 'Something went wrong.',
        },
      })
    );

  return true; // async response
});
