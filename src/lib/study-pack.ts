// Runs the independent Study Pack extras (summary, flashcards, workbook) side by side.
// One failing step never stops the others.
export type PackTask<T = unknown> = { key: string; run: () => Promise<T> };
export type PackResult = { key: string; ok: boolean; value?: unknown; error?: string };

export async function runPackTasks(
  tasks: PackTask[],
  onSettled?: (r: PackResult) => void,
): Promise<PackResult[]> {
  return Promise.all(
    tasks.map(async (t) => {
      let r: PackResult;
      try {
        r = { key: t.key, ok: true, value: await t.run() };
      } catch (e) {
        r = { key: t.key, ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
      }
      onSettled?.(r);
      return r;
    }),
  );
}

/** Honest end-of-run wording: never says "ready" for parts that failed. */
export function packOutcomeMessage(outcomes: { name: string; ok: boolean }[]): { tone: "success" | "partial" | "error"; text: string } {
  const ok = outcomes.filter((o) => o.ok).map((o) => o.name);
  const bad = outcomes.filter((o) => !o.ok).map((o) => o.name);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (!bad.length) return { tone: "success", text: "Your study pack is ready." };
  if (!ok.length) return { tone: "error", text: "We couldn't build your study pack. Try again." };
  return {
    tone: "partial",
    text: `${cap(list(ok.map((n) => `your ${n}`)))} ${ok.length > 1 ? "are" : "is"} ready. The ${list(bad)} ${bad.length > 1 ? "need" : "needs"} another try.`,
  };
}
