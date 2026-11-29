import { describe, expect, it } from "vitest";
import {
  AI_DAILY_LIMIT,
  AI_HOURLY_LIMIT,
  AI_MAX_CHAT_MESSAGE_CHARS,
  AI_MAX_SOURCE_CHARS,
  AI_RATE_LIMIT_DAILY_MSG,
  AI_RATE_LIMIT_HOURLY_MSG,
  capSourceText,
  rateLimitMessage,
  validateChatMessage,
} from "./ai-limits";

describe("AI abuse limits", () => {
  it("enforces 30 per hour and 200 per day limits", () => {
    expect(AI_HOURLY_LIMIT).toBe(30);
    expect(AI_DAILY_LIMIT).toBe(200);
  });

  it("caps source text sent to models", () => {
    const huge = "a".repeat(AI_MAX_SOURCE_CHARS + 5000);
    expect(capSourceText(huge).length).toBe(AI_MAX_SOURCE_CHARS);
    expect(capSourceText("short")).toBe("short");
  });

  it("rejects empty and oversized chat messages", () => {
    expect(validateChatMessage("   ")).not.toBeNull();
    expect(validateChatMessage("hello")).toBeNull();
    expect(validateChatMessage("x".repeat(AI_MAX_CHAT_MESSAGE_CHARS))).toBeNull();
    expect(validateChatMessage("x".repeat(AI_MAX_CHAT_MESSAGE_CHARS + 1))).not.toBeNull();
  });

  it("returns friendly rate-limit messages", () => {
    expect(rateLimitMessage("hourly")).toBe(AI_RATE_LIMIT_HOURLY_MSG);
    expect(rateLimitMessage("daily")).toBe(AI_RATE_LIMIT_DAILY_MSG);
  });
});