// Server-only YouTube transcript + metadata fetcher.
// Pure fetch + regex — safe for the Cloudflare Worker runtime.

export type YouTubeMeta = {
  transcript: string;
  title: string | null;
  channel: string | null;
};

type CaptionTrack = {
  baseUrl: string;
  languageCode?: string;
  kind?: string;
  name?: { simpleText?: string };
};

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function extractPlayerResponse(html: string): any | null {
  // ytInitialPlayerResponse = {...};
  const marker = "ytInitialPlayerResponse";
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const eq = html.indexOf("=", idx);
  if (eq === -1) return null;
  let i = eq + 1;
  while (i < html.length && html[i] !== "{") i++;
  if (i >= html.length) return null;
  let depth = 0;
  let inStr = false;
  let strCh = "";
  let escape = false;
  const start = i;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === strCh) inStr = false;
    } else {
      if (c === '"' || c === "'") {
        inStr = true;
        strCh = c;
      } else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          const json = html.slice(start, i + 1);
          try {
            return JSON.parse(json);
          } catch {
            return null;
          }
        }
      }
    }
  }
  return null;
}

function pickCaptionTrack(tracks: CaptionTrack[]): CaptionTrack | null {
  if (!tracks.length) return null;
  // Prefer manual English, then any English, then any manual, then anything.
  const en = tracks.filter((t) => (t.languageCode || "").toLowerCase().startsWith("en"));
  const enManual = en.find((t) => t.kind !== "asr");
  if (enManual) return enManual;
  if (en[0]) return en[0];
  const manual = tracks.find((t) => t.kind !== "asr");
  return manual ?? tracks[0];
}

function xmlToText(xml: string): string {
  const parts: string[] = [];
  // srv1 / classic format: <text ...>content</text>
  const textRe = /<text\b[^>]*>([\s\S]*?)<\/text>/g;
  let m: RegExpExecArray | null;
  while ((m = textRe.exec(xml)) !== null) {
    parts.push(decodeHtmlEntities(m[1].replace(/<[^>]+>/g, "")));
  }
  if (parts.length === 0) {
    // srv3 format: <p ...>[<s>word</s>...]</p>
    const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/g;
    while ((m = pRe.exec(xml)) !== null) {
      parts.push(decodeHtmlEntities(m[1].replace(/<[^>]+>/g, "")));
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export async function fetchYouTubeMeta(videoId: string): Promise<YouTubeMeta> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`;
  const res = await fetch(watchUrl, {
    headers: {
      // A desktop UA reliably returns the watch page with ytInitialPlayerResponse.
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) throw new Error(`Could not load the YouTube page (HTTP ${res.status}).`);
  const html = await res.text();
  const player = extractPlayerResponse(html);
  if (!player) throw new Error("Could not parse the YouTube page. Try again in a moment.");

  const details = player.videoDetails ?? {};
  const title: string | null = details.title ?? null;
  const channel: string | null = details.author ?? null;

  const tracks: CaptionTrack[] =
    player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  const track = pickCaptionTrack(tracks);
  if (!track?.baseUrl) {
    throw new Error(
      "This video has no captions available. The Chrome extension will handle these later.",
    );
  }

  // Force the classic srv1 XML (with <text> nodes); newer default is srv3 which
  // uses <p><s> tokens and yields nothing under the primary regex.
  const capUrl = track.baseUrl + (track.baseUrl.includes("fmt=") ? "" : "&fmt=srv1");
  const capRes = await fetch(capUrl);
  if (!capRes.ok) throw new Error(`Could not download captions (HTTP ${capRes.status}).`);
  const xml = await capRes.text();
  let transcript = xmlToText(xml);
  if (!transcript) {
    // Retry without fmt override in case srv1 returned empty on this track.
    const retry = await fetch(track.baseUrl);
    if (retry.ok) transcript = xmlToText(await retry.text());
  }
  if (!transcript) throw new Error("Captions were empty for this video.");
  return { transcript, title, channel };
}