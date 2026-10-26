import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import panel from "@/assets/memberry-sign-in-panel.png.asset.json";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Choose a new password — Memberry" },
      { name: "description", content: "Choose a new password for your Memberry account." },
      { property: "og:title", content: "Choose a new password — Memberry" },
      { property: "og:description", content: "Choose a new password for your Memberry account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

const inputCls =
  "h-12 w-full rounded-xl border border-auth-line bg-white/70 pl-11 pr-4 text-base text-auth-ink placeholder:text-auth-muted/70 outline-none transition focus:border-auth-raspberry focus:ring-4 focus:ring-auth-raspberry/15";

type Status = "checking" | "ready" | "invalid";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The recovery link signs the user in and lands here with
    // #...&type=recovery in the URL. The Supabase client consumes the hash,
    // so check both the hash and the resulting session.
    const hashRecovery = window.location.hash.includes("type=recovery");
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStatus("ready");
    });
    if (hashRecovery) {
      setStatus("ready");
    } else {
      supabase.auth.getSession().then(({ data }) => {
        setStatus(data.session ? "ready" : "invalid");
      });
    }
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Recovery sessions are exempt from current-password checks — do not
      // send current_password here.
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated. You're signed in.");
      navigate({ to: "/dashboard" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-auth-cream text-auth-ink lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-auth-lavender lg:block">
        <img
          src={panel.url}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-bottom"
        />
        <div className="relative z-10 px-[8%] pt-[7vh]">
          <Link to="/" className="inline-flex items-center gap-2 text-xl font-bold text-auth-raspberry">
            <BrandMark className="h-11 w-11" /> Memberry
          </Link>
          <h2 className="mt-[5vh] text-[clamp(2rem,3.4vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight">
            A little learning.
            <br />
            A{" "}
            <span className="relative inline-block">
              lasting
              <span aria-hidden="true" className="absolute -bottom-1 left-0 h-1.5 w-full rounded-full bg-auth-raspberry/70" />
            </span>{" "}
            difference.
          </h2>
          <p className="mt-4 text-[clamp(1rem,1.4vw,1.4rem)] text-auth-muted">Your study space is waiting for you.</p>
        </div>
      </aside>

      <main className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center">
        <div className="w-full max-w-[420px]">
          <Link to="/" className="mb-8 flex items-center justify-center gap-2 text-xl font-bold text-auth-raspberry lg:hidden">
            <BrandMark className="h-10 w-10" /> Memberry
          </Link>

          {status === "checking" && (
            <p className="text-center text-lg text-auth-muted">Checking your reset link…</p>
          )}

          {status === "invalid" && (
            <div className="text-center">
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Link expired.</h1>
              <p className="mt-3 text-lg text-auth-muted">
                This password reset link is invalid or has already been used. Request a fresh one and it'll land in your
                inbox right away.
              </p>
              <p className="mt-8 rounded-2xl bg-auth-blush/70 px-4 py-4 text-base">
                <Link to="/forgot-password" className="font-medium text-auth-raspberry underline underline-offset-4">
                  Request a new link
                </Link>
              </p>
            </div>
          )}

          {status === "ready" && (
            <>
              <h1 className="text-center text-4xl font-extrabold tracking-tight sm:text-5xl">Choose a new password.</h1>
              <p className="mt-2 text-center text-lg text-auth-muted">
                Pick something you'll remember — this replaces your old password.
              </p>

              <form onSubmit={submit} className="mt-10 space-y-5" noValidate={false}>
                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-semibold">New password</label>
                  <div className="relative">
                    <Lock aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-auth-muted" />
                    <input
                      id="password"
                      type={show ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      aria-invalid={!!error}
                      className={`${inputCls} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      aria-label={show ? "Hide password" : "Show password"}
                      aria-pressed={show}
                      className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-auth-muted outline-none hover:text-auth-ink focus-visible:ring-2 focus-visible:ring-auth-raspberry"
                    >
                      {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label htmlFor="confirm" className="text-sm font-semibold">Confirm new password</label>
                  <div className="relative">
                    <Lock aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-auth-muted" />
                    <input
                      id="confirm"
                      type={show ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Type it once more"
                      aria-invalid={!!error}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div aria-live="polite" className="min-h-0">
                  {error && (
                    <p role="alert" className="rounded-xl bg-auth-blush px-4 py-3 text-sm font-medium text-auth-raspberry">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-auth-raspberry text-lg font-semibold text-auth-cream shadow-sm outline-none transition hover:brightness-110 focus-visible:ring-4 focus-visible:ring-auth-raspberry/30 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <><Loader2 className="h-5 w-5 animate-spin" /> Updating…</>
                  ) : (
                    <>Update password <ArrowRight className="h-5 w-5" /></>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
