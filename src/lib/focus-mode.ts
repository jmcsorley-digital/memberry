import { useSyncExternalStore } from "react";

// Session-only focus mode flag shared by the Review page and the signed-in layout.
let focused = false;
const listeners = new Set<() => void>();

export function setFocusMode(v: boolean) {
  if (focused === v) return;
  focused = v;
  listeners.forEach((l) => l());
}

export function useFocusMode(): boolean {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => focused,
    () => false,
  );
}
