import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ThemePreference = "light" | "dark" | "system";
type Resolved = "light" | "dark";
const STORAGE_KEY = "yu:theme";

type Ctx = {
  theme: Resolved;
  preference: ThemePreference;
  toggle: () => void;
  setPreference: (t: ThemePreference) => void;
};
const ThemeContext = createContext<Ctx | null>(null);

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function resolve(pref: ThemePreference): Resolved {
  if (pref === "system") return systemPrefersDark() ? "dark" : "light";
  return pref;
}

function applyResolved(r: Resolved) {
  document.documentElement.classList.toggle("dark", r === "dark");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [theme, setThemeState] = useState<Resolved>("light");

  // Hydrate from localStorage first, then from profile (source of truth once available).
  useEffect(() => {
    let cancelled = false;
    const stored = (typeof localStorage !== "undefined"
      ? localStorage.getItem(STORAGE_KEY)
      : null) as ThemePreference | null;
    const initial: ThemePreference = stored ?? "system";
    setPreferenceState(initial);
    const r = resolve(initial);
    setThemeState(r);
    applyResolved(r);

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data } = await supabase
        .from("profiles")
        .select("theme_preference")
        .eq("user_id", user.id)
        .maybeSingle();
      const remote = (data?.theme_preference ?? null) as ThemePreference | null;
      if (!remote || cancelled) return;
      if (remote !== initial) {
        setPreferenceState(remote);
        const rr = resolve(remote);
        setThemeState(rr);
        applyResolved(rr);
        try { localStorage.setItem(STORAGE_KEY, remote); } catch { /* ignore */ }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Track OS changes when preference is "system".
  useEffect(() => {
    if (preference !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const r: Resolved = mq.matches ? "dark" : "light";
      setThemeState(r);
      applyResolved(r);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [preference]);

  const setPreference = (t: ThemePreference) => {
    setPreferenceState(t);
    const r = resolve(t);
    setThemeState(r);
    applyResolved(r);
    try { localStorage.setItem(STORAGE_KEY, t); } catch { /* ignore */ }
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase
        .from("profiles")
        .upsert({ user_id: user.id, theme_preference: t }, { onConflict: "user_id" });
    })();
  };

  const toggle = () => setPreference(theme === "dark" ? "light" : "dark");

  return (
    <ThemeContext.Provider value={{ theme, preference, toggle, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}