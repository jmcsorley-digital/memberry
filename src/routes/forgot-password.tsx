import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import panel from "@/assets/memberry-sign-in-panel.png.asset.json";

export const Route = createFileRoute("/forgot-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Forgot password — Memberry" },
      { name: "description", content: "Reset your Memberry password — we'll email you a secure link to choose a new one." },
      { property: "og:title", content: "Forgot password — Memberry" },
      { property: "og:description", content: "Reset your Memberry password — we'll email you a secure link to choose a new one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

const inputCls =
  "h-12 w-full rounded-xl border border-auth-line bg-white/70 pl-11 pr-4 text-base text-auth-ink placeholder:text-auth-muted/70 outline-none transition focus:border-auth-raspberry focus:ring-4 focus:ring-auth-raspberry/15";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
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

          {sent ? (
            <div className="text-center">
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Check your email.</h1>
              <p className="mt-3 text-lg text-auth-muted">
                If an account exists for <strong>{email}</strong>, we've sent a link to reset your password. It expires
                shortly, so use it soon.
              </p>
              <p className="mt-8 rounded-2xl bg-auth-blush/70 px-4 py-4 text-base">
                Didn't get it?{" "}
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="font-medium text-auth-raspberry underline underline-offset-4"
                >
                  Try another email
                </button>
              </p>
            </div>
          ) : (
            <>
              <h1 className="text-center text-4xl font-extrabold tracking-tight sm:text-5xl">Reset your password.</h1>
              <p className="mt-2 text-center text-lg text-auth-muted">
                Enter your email and we'll send you a secure link to choose a new password.
              </p>

              <form onSubmit={submit} className="mt-10 space-y-5" noValidate={false}>
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-semibold">Email</label>
                  <div className="relative">
                    <Mail aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-auth-muted" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="you@example.com"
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
                    <><Loader2 className="h-5 w-5 animate-spin" /> Sending link…</>
                  ) : (
                    <>Send reset link <ArrowRight className="h-5 w-5" /></>
                  )}
                </button>
              </form>

              <p className="mt-6 rounded-2xl bg-auth-blush/70 px-4 py-4 text-center">
                Remembered it?{" "}
                <Link to="/auth" search={{ mode: "login" }} className="font-medium text-auth-raspberry underline underline-offset-4">
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
