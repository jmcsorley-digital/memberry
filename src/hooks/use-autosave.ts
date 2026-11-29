import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Debounced per-field autosave. Saves for one field run one at a time and only
 * the newest value counts as saved, so an older request can never overwrite newer text.
 */
export function useAutosave(save: (key: string, value: string) => Promise<void>, delay = 600) {
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef(new Map<string, string>()); // latest unsaved value per field
  const failed = useRef(new Set<string>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const chains = useRef(new Map<string, Promise<void>>());
  const saveRef = useRef(save);
  saveRef.current = save;

  const recompute = useCallback(() => {
    if (failed.current.size) setState("error");
    else if (pending.current.size) setState("saving");
    else setState("saved");
  }, []);

  const flushKey = useCallback((key: string) => {
    timers.current.delete(key);
    const prev = chains.current.get(key) ?? Promise.resolve();
    const next = prev.then(async () => {
      if (!pending.current.has(key)) return;
      const value = pending.current.get(key)!;
      try {
        await saveRef.current(key, value);
        // Only clear if nothing newer arrived while this request was in flight.
        if (pending.current.get(key) === value) pending.current.delete(key);
        failed.current.delete(key);
      } catch {
        failed.current.add(key);
      }
      recompute();
    });
    chains.current.set(key, next);
    return next;
  }, [recompute]);

  const schedule = useCallback((key: string, value: string) => {
    pending.current.set(key, value);
    failed.current.delete(key);
    setState("saving");
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(() => void flushKey(key), delay));
  }, [delay, flushKey]);

  const retry = useCallback(() => {
    const keys = [...failed.current];
    failed.current.clear();
    setState("saving");
    keys.forEach((k) => void flushKey(k));
  }, [flushKey]);

  const hasUnsaved = useCallback(() => pending.current.size > 0, []);

  const flushAll = useCallback(() => {
    const keys = [...timers.current.keys()];
    for (const k of keys) {
      clearTimeout(timers.current.get(k));
      void flushKey(k);
    }
  }, [flushKey]);

  useEffect(() => () => {
    for (const [k, t] of timers.current.entries()) {
      clearTimeout(t);
      void flushKey(k);
    }
  }, [flushKey]);

  return { state, schedule, retry, hasUnsaved, flushAll };
}
