// Runs transcript methods in order; a failure (e.g. HTTP 429) moves to the next one.
export type ChainResult<T> = { ok: true; value: T; method: string } | { ok: false; failures: string[] };

export async function runTranscriptChain<T>(
  methods: { name: string; run: () => Promise<T | null> }[],
): Promise<ChainResult<T>> {
  const failures: string[] = [];
  for (const m of methods) {
    try {
      const v = await m.run();
      if (v) return { ok: true, value: v, method: m.name };
      failures.push(`${m.name}: no result`);
    } catch (e) {
      failures.push(`${m.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { ok: false, failures };
}

export const BLOCKED_MESSAGE =
  "YouTube is temporarily blocking requests. Try again in a few minutes, or paste the transcript.";
