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
