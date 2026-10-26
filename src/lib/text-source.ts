// Shared (browser + server) rules for pasted text, Markdown and TXT sources.
export const TEXT_LIMITS = {
  maxFileBytes: 2 * 1024 * 1024,
  maxChars: 100_000,
  minChars: 20,
};

export type TextKind = "text" | "markdown";
export const TEXT_EXTENSIONS: Record<string, TextKind> = { ".md": "markdown", ".markdown": "markdown", ".txt": "text" };

export function fileKind(name: string): "pdf" | TextKind | null {
  const n = name.toLowerCase();
  if (n.endsWith(".pdf")) return "pdf";
  for (const [ext, k] of Object.entries(TEXT_EXTENSIONS)) if (n.endsWith(ext)) return k;
  return null;
}

/** Decode bytes as strict UTF-8. Returns null for binary / non-UTF-8 data. */
export function decodeUtf8Text(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) return null;
  try {
    const s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return s.replace(/^\uFEFF/, "");
  } catch {
    return null;
  }
}

/** Returns an error message, or null when the text is acceptable. Never truncates. */
export function validateText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "This is empty. Add some text to study.";
  if (trimmed.length < TEXT_LIMITS.minChars) return "That's too short to study. Add a few sentences.";
  if (text.length > TEXT_LIMITS.maxChars)
    return `This is ${text.length.toLocaleString("en-US")} characters; the limit is ${TEXT_LIMITS.maxChars.toLocaleString("en-US")}. Split it into smaller parts.`;
  return null;
}

export function validateSourceUrl(url: string | undefined | null): string | null {
  if (!url?.trim()) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return "Source link must start with http:// or https://";
    return null;
  } catch {
    return "That source link doesn't look like a web address.";
  }
}

export function titleFromContent(text: string, filename?: string): string {
  if (filename) {
    const base = filename.replace(/\.(md|markdown|txt)$/i, "").trim();
    if (base) return base.slice(0, 200);
  }
  const heading = text.match(/^\s{0,3}#{1,6}\s+(.+)$/m)?.[1];
  const first = (heading ?? text.split("\n").find((l) => l.trim()) ?? "Untitled notes").trim();
  return first.replace(/[#*_`>]/g, "").slice(0, 80) || "Untitled notes";
}

export function sourceType(videoId: string | null | undefined): "video" | "pdf" | "text" | "markdown" {
  if (!videoId) return "video";
  if (videoId.startsWith("pdf:")) return "pdf";
  if (videoId.startsWith("md:")) return "markdown";
  if (videoId.startsWith("text:")) return "text";
  return "video";
}

export const SOURCE_TYPE_LABEL = { video: "Video", pdf: "PDF", text: "Text", markdown: "Markdown" } as const;
