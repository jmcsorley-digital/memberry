import { describe, expect, it } from "vitest";
import { decodeUtf8Text, fileKind, sourceType, TEXT_LIMITS, titleFromContent, validateSourceUrl, validateText } from "./text-source";

describe("text sources", () => {
  it("rejects empty text", () => expect(validateText("   \n ")).toMatch(/empty/));
  it("rejects over 100,000 characters without truncating", () => {
    expect(TEXT_LIMITS.maxChars).toBe(100_000);
    expect(validateText("a".repeat(100_001))).toMatch(/100,001 characters; the limit is 100,000/);
    expect(validateText("word ".repeat(20_000))).toBeNull();
  });
  it("caps text files at 2 MB", () => expect(TEXT_LIMITS.maxFileBytes).toBe(2 * 1024 * 1024));
  it("treats NUL bytes and invalid UTF-8 as binary", () => {
    expect(decodeUtf8Text(new Uint8Array([72, 0, 105]))).toBeNull();
    expect(decodeUtf8Text(new Uint8Array([0xff, 0xfe, 0x41]))).toBeNull();
    expect(decodeUtf8Text(new TextEncoder().encode("héllo"))).toBe("héllo");
  });
  it("accepts only pdf, md, markdown, txt", () => {
    expect(fileKind("a.MD")).toBe("markdown");
    expect(fileKind("a.markdown")).toBe("markdown");
    expect(fileKind("a.txt")).toBe("text");
    expect(fileKind("a.pdf")).toBe("pdf");
    expect(fileKind("a.docx")).toBeNull();
  });
  it("source link must be http(s)", () => {
    expect(validateSourceUrl("javascript:alert(1)")).not.toBeNull();
    expect(validateSourceUrl("https://example.com/a")).toBeNull();
    expect(validateSourceUrl("")).toBeNull();
  });
  it("titles fall back to filename, then first heading", () => {
    expect(titleFromContent("# Hi", "notes.md")).toBe("notes");
    expect(titleFromContent("intro\n## Big Idea\n")).toBe("Big Idea");
  });
  it("detects source types", () => {
    expect(sourceType("md:1")).toBe("markdown");
    expect(sourceType("text:1")).toBe("text");
    expect(sourceType("dQw4w9WgXcQ")).toBe("video");
  });
});
