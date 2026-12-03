// Runs quiz generation from the browser and survives a lost or garbled response.
// Long sources can take long enough that the connection drops after the server has
// already saved the questions, so a missing result is checked against the database
// before it is reported as a failure.

export const LOST_RESPONSE_MESSAGE =
  "Writing the quiz took longer than expected and the connection dropped. Try again.";

// Allows for clock drift between the browser and the database.
const CLOCK_MARGIN_MS = 60_000;

export async function generateQuizResilient(
  call: () => Promise<unknown>,
  countSavedSince: (sinceIso: string) => Promise<number>,
  now: () => number = Date.now,
): Promise<number> {
  const since = new Date(now() - CLOCK_MARGIN_MS).toISOString();
  const result = await call();
  const count = (result as { count?: unknown } | null | undefined)?.count;
  if (typeof count === "number") return count;
  console.error("[generateQuiz] unexpected response", result);
  const saved = await countSavedSince(since).catch(() => 0);
  if (saved > 0) return saved;
  throw new Error(LOST_RESPONSE_MESSAGE);
}
