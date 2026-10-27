import { useSyncExternalStore } from "react";
import correctAsset from "@/assets/sounds/correct.mp3.asset.json";
import tryAgainAsset from "@/assets/sounds/try-again.mp3.asset.json";
import completeAsset from "@/assets/sounds/review-complete.mp3.asset.json";
import favoriteAsset from "@/assets/sounds/favorite.mp3.asset.json";
import packAsset from "@/assets/sounds/study-pack-ready.mp3.asset.json";

export type SoundName = "correct" | "tryAgain" | "complete" | "favorite" | "packReady";
const URLS: Record<SoundName, string> = {
  correct: correctAsset.url, tryAgain: tryAgainAsset.url, complete: completeAsset.url,
  favorite: favoriteAsset.url, packReady: packAsset.url,
};

export type SoundPrefs = { enabled: boolean; volume: number };
export const DEFAULT_PREFS: SoundPrefs = { enabled: false, volume: 0.6 };
const KEY = "memberry:sound";

export function clampVolume(v: number) { return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_PREFS.volume; }

/** Pure rule: play only when on, visible, and this event hasn't played before. */
export function shouldPlay(prefs: SoundPrefs, hidden: boolean, played: Set<string>, eventKey: string) {
  return prefs.enabled && prefs.volume > 0 && !hidden && !played.has(eventKey);
}

let prefs: SoundPrefs = DEFAULT_PREFS;
let loaded = false;
const listeners = new Set<() => void>();
const played = new Set<string>();
const cache = new Map<SoundName, HTMLAudioElement>();
let current: HTMLAudioElement | null = null;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw) prefs = { enabled: !!raw.enabled, volume: clampVolume(Number(raw.volume)) };
  } catch { /* ignore */ }
  window.addEventListener("storage", (e) => { if (e.key === KEY) { loaded = false; load(); notify(); } });
  if (prefs.enabled) preload();
}
function notify() { listeners.forEach((l) => l()); }
function preload() {
  (Object.keys(URLS) as SoundName[]).forEach((n) => {
    if (cache.has(n)) return;
    const a = new Audio(URLS[n]); a.preload = "auto"; cache.set(n, a);
  });
}
export function stopSound() { if (current) { try { current.pause(); current.currentTime = 0; } catch { /* ignore */ } current = null; } }

export function getSoundPrefs(): SoundPrefs { load(); return prefs; }
export function setSoundPrefs(patch: Partial<SoundPrefs>) {
  load();
  prefs = { enabled: patch.enabled ?? prefs.enabled, volume: clampVolume(patch.volume ?? prefs.volume) };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  if (prefs.enabled) preload(); else stopSound();
  if (current) current.volume = prefs.volume;
  notify();
}

/** Play once per eventKey. Never throws; never blocks. */
export function playSound(name: SoundName, eventKey: string, opts?: { force?: boolean }) {
  if (typeof window === "undefined") return;
  load();
  const hidden = document.visibilityState === "hidden";
  if (!opts?.force && !shouldPlay(prefs, hidden, played, eventKey)) return;
  if (opts?.force && hidden) return;
  played.add(eventKey);
  try {
    stopSound();
    let a = cache.get(name);
    if (!a) { a = new Audio(URLS[name]); cache.set(name, a); }
    a.volume = prefs.volume;
    a.currentTime = 0;
    current = a;
    void a.play().catch(() => {});
  } catch { /* ignore */ }
}

const SERVER = DEFAULT_PREFS;
export function useSoundPrefs(): SoundPrefs {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    getSoundPrefs,
    () => SERVER,
  );
}
