/* ============================================================================
 *  YOUTUBE UNIVERSITY — CONFIGURATION
 *  ---------------------------------------------------------------------------
 *  >>> THIS IS THE ONLY FILE YOU NEED TO EDIT TO CONNECT YOUR BACKEND. <<<
 *
 *  No credentials appear anywhere else in this extension. If you find a
 *  Supabase URL or key in another file, that's a bug.
 *
 *  NOTE ON THE ANON KEY: it is safe to ship in a browser extension — that's
 *  what it's designed for. It is NOT a secret. Your data is protected by
 *  Row Level Security, so make sure RLS is enabled on your `videos` table.
 *  Never put a service_role key in here.
 * ==========================================================================*/

const YTU_CONFIG = {
  // --- REQUIRED: paste your Supabase project values here ---------------------
  SUPABASE_URL: 'https://xjtseosehasxdfxjjynr.supabase.co',
  SUPABASE_ANON_KEY:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhqdHNlb3NlaGFzeGRmeGpqeW5yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ0NjQxMjMsImV4cCI6MjEwMDA0MDEyM30.FqNKXod1roLlMJiWPjPyqzVr3vN8ViL2NqsHzyFXIas',

  // --- Where the popup's button sends you ------------------------------------
  // The extension does NOT generate quizzes. It captures the transcript, writes
  // the row, and hands off to the web app — which generates the quiz and shows
  // progress. These two values control where the hand-off button points.
  //
  // VIDEO_ROUTE deep-links to the specific captured video so the user lands on
  // its progress screen rather than the app home page.
  //   {id}        -> the videos.id UUID of the row just written
  //   {youtubeId} -> the raw YouTube ID, e.g. "dQw4w9WgXcQ"
  // Set VIDEO_ROUTE to null to just open WEB_APP_URL.
  WEB_APP_URL: 'https://id-preview--6ce0e6ea-136a-479c-9475-c45ed0a83e5d.lovable.app',
  VIDEO_ROUTE: '/videos/{id}',

  // --- Backend names ---------------------------------------------------------
  VIDEOS_TABLE: 'videos',

  // --- Column mapping for the videos table -----------------------------------
  // Verified against the live schema on 2026-07-19:
  //   videos(id uuid, user_id uuid, video_id text, youtube_url text,
  //          title text, channel text, transcript text, created_at timestamptz)
  //
  // WATCH OUT for the naming collision in this schema:
  //   videos.video_id    is TEXT — the 11-char YouTube ID ("dQw4w9WgXcQ")
  //   questions.video_id is a UUID foreign key to videos.id
  // Same name, different things. Don't "fix" one to match the other.
  //
  // Set youtubeUrl to null if you ever drop that column.
  COLUMNS: {
    userId: 'user_id',
    youtubeId: 'video_id',
    youtubeUrl: 'youtube_url',
    title: 'title',
    channel: 'channel',
    transcript: 'transcript',
  },

  // --- Safety valve ----------------------------------------------------------
  // Long videos produce enormous transcripts. Anything past this many
  // characters is trimmed before being sent, to avoid blowing up the edge
  // function's request size or the model's context. ~100k chars ≈ 25k tokens.
  MAX_TRANSCRIPT_CHARS: 100000,
};

// Make available to the service worker (importScripts) and popup (<script>).
globalThis.YTU_CONFIG = YTU_CONFIG;

/** True once the placeholders above have actually been replaced. */
globalThis.YTU_IS_CONFIGURED = function () {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = YTU_CONFIG;
  return (
    typeof SUPABASE_URL === 'string' &&
    typeof SUPABASE_ANON_KEY === 'string' &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR-PROJECT-REF') &&
    !SUPABASE_ANON_KEY.includes('YOUR-ANON')
  );
};
