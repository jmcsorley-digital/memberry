import { describe, it, expect } from "vitest";
import { runTranscriptChain } from "./transcript-chain";

describe("runTranscriptChain", () => {
  it("moves past an HTTP 429 and succeeds with the backup", async () => {
    const r = await runTranscriptChain([
      { name: "watch", run: async () => { throw new Error("HTTP 429"); } },
      { name: "mobile", run: async () => null },
      { name: "supadata", run: async () => "transcript" },
    ]);
    expect(r).toEqual({ ok: true, value: "transcript", method: "supadata" });
  });
  it("reports every failure when all methods fail", async () => {
    const r = await runTranscriptChain([
      { name: "a", run: async () => { throw new Error("HTTP 429"); } },
      { name: "b", run: async () => null },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.failures).toHaveLength(2);
  });
});
