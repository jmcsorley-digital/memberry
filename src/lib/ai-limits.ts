export const AI_HOURLY_LIMIT = 30;
export const AI_DAILY_LIMIT = 200;

export const AI_MAX_SOURCE_CHARS = 60_000;
export const AI_MAX_EMBED_CHARS = 100_000;
export const AI_MAX_PDF_EXTRACT_CHARS = 200_000;
export const AI_MAX_CHAT_MESSAGE_CHARS = 4_000;
export const AI_MAX_CHAT_HISTORY_MESSAGES = 20;

export const AI_RATE_LIMIT_HOURLY_MSG =
  "You've hit the hourly AI limit — try again in a bit.";
export const AI_RATE_LIMIT_DAILY_MSG =
  "You've hit the daily AI limit — try again tomorrow.";

export function capSourceText(text: string, maxChars = AI_MAX_SOURCE_CHARS): string {
  return text.length > maxChars ? text.slice(0, maxChars) : text;
}

export function validateChatMessage(message: string): string | null {
  const trimmed = message.trim();
  if (!trimmed) return "Message cannot be empty.";
  if (trimmed.length > AI_MAX_CHAT_MESSAGE_CHARS) {
    return `Message is too long (maximum ${AI_MAX_CHAT_MESSAGE_CHARS.toLocaleString()} characters).`;
  }
  return null;
}

export function rateLimitMessage(reason: "hourly" | "daily" | string | null | undefined): string {
  return reason === "daily" ? AI_RATE_LIMIT_DAILY_MSG : AI_RATE_LIMIT_HOURLY_MSG;
}