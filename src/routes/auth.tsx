import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { POLICIES_PUBLISHED, acceptanceMetadata, canSubmitSignup } from "@/lib/legal/config";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import panel from "@/assets/memberry-sign-in-panel.png.asset.json";
import envelope from "@/assets/memberry-envelope.png.asset.json";

const searchSchema = z.object({
  mode: z.enum(["login", "signup"]).catch("login").default("login"),
});

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Sign in — Memberry" },
      { name: "description", content: "Sign in to Memberry and pick up your study space where you left off." },
      { property: "og:title", content: "Sign in — Memberry" },
      { property: "og:description", content: "Sign in to Memberry and pick up your study space where you left off." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const inputCls =
  "h-12 w-full rounded-xl border border-auth-line bg-white/70 pl-11 pr-4 text-base text-auth-ink placeholder:text-auth-muted/70 outline-none transition focus:border-auth-raspberry focus:ring-4 focus:ring-auth-raspberry/15";

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resend, setResend] = useState<"idle" | "sending" | "sent">("idle");
  const signup = mode === "signup";

  const resendEmail = async () => {
    if (!sentTo || resend === "sending") return;
    setResend("sending");
    const { error } = await supabase.auth.resend({ type: "signup", email: sentTo, options: { emailRedirectTo: window.location.origin } });
    if (error) {
      toast.error(error.message);
      setResend("idle");
      return;
    }
    setResend("sent");
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  useEffect(() => {
    setError(null);
    setSentTo(null);
    setResend("idle");
  }, [mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      if (signup) {
        if (POLICIES_PUBLISHED && !eligible) {
          throw new Error("Memberry is currently available only to adults 18 or older located in the United States.");
        }
        if (!canSubmitSignup(agreed, POLICIES_PUBLISHED, eligible)) {
          throw new Error("Please agree to the Terms of Use and acknowledge the Privacy Policy to continue.");
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: acceptanceMetadata(agreed, POLICIES_PUBLISHED, eligible) },
        });
        if (error) throw error;
        // Try immediate login (works when email confirmation disabled)
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) {
          // Email confirmation is on: keep a persistent "check your inbox" screen up instead of a toast.
          setSentTo(email);
          return;
        }
        navigate({ to: "/onboarding" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard" });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-auth-cream text-auth-ink lg:grid-cols-2">
      {/* Illustration panel (decorative) */}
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

      {/* Form */}
      <main className="flex items-start justify-center px-5 py-10 sm:px-8 lg:items-center">
        <div className="w-full max-w-[420px]">
          <Link to="/" className="mb-8 flex items-center justify-center gap-2 text-xl font-bold text-auth-raspberry lg:hidden">
            <BrandMark className="h-10 w-10" /> Memberry
          </Link>
          {sentTo ? (
            <div className="text-center" aria-live="polite">
              <img src={envelope.url} alt="" aria-hidden="true" className="mx-auto h-36 w-36 object-contain" />
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Check your inbox.</h1>
              <p className="mt-4 text-lg text-auth-ink">
                We sent a confirmation link to <span className="font-semibold">{sentTo}</span>. Click it to finish creating your account, then sign in.
              </p>
              <p className="mt-4 rounded-2xl bg-auth-blush/70 px-4 py-3 text-sm text-auth-ink">
                Don't see it after a minute? Check your spam or promotions folder.
              </p>
              <button
                type="button"
                onClick={resendEmail}
                disabled={resend !== "idle"}
                className="mt-6 text-sm font-medium text-auth-raspberry underline underline-offset-4 disabled:no-underline disabled:opacity-70"
              >
                {resend === "sending" ? "Sending…" : resend === "sent" ? "Sent again. Check your inbox." : "Resend the email"}
              </button>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-auth-raspberry text-lg font-semibold text-auth-cream shadow-sm outline-none transition hover:brightness-110 focus-visible:ring-4 focus-visible:ring-auth-raspberry/30"
              >
                Go to sign in <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          ) : (
          <>
          <h1 className="text-center text-4xl font-extrabold tracking-tight sm:text-5xl">
            {signup ? "Create your account." : "Welcome back."}
          </h1>
          <p className="mt-2 text-center text-lg text-auth-muted">
            {signup ? "Start remembering what you learn." : "Let's pick up where you left off."}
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
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-semibold">Password</label>
              <div className="relative">
                <Lock aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-auth-muted" />
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={signup ? "At least 6 characters" : "Enter your password"}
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
            {!signup && (
              <p className="-mt-2 text-right">
                <Link to="/forgot-password" className="text-sm font-medium text-auth-raspberry underline underline-offset-4">
                  Forgot password?
                </Link>
              </p>
            )}

            {signup && POLICIES_PUBLISHED && (
              <label htmlFor="eligible" className="flex items-start gap-3 text-sm">
                <input
                  id="eligible"
                  type="checkbox"
                  required
                  checked={eligible}
                  onChange={(e) => setEligible(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-auth-raspberry"
                />
                <span>I confirm I am at least 18 years old and located in the United States.</span>
              </label>
            )}
            {signup && POLICIES_PUBLISHED && (
              <label htmlFor="agree" className="flex items-start gap-3 text-sm">
                <input
                  id="agree"
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-auth-raspberry"
                />
                <span>
                  I agree to the{" "}
                  <a href="/terms" target="_blank" rel="noreferrer" className="font-medium text-auth-raspberry underline underline-offset-4">Terms of Use</a>{" "}
                  and acknowledge the{" "}
                  <a href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-auth-raspberry underline underline-offset-4">Privacy Policy</a>.
                </span>
              </label>
            )}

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
                <><Loader2 className="h-5 w-5 animate-spin" /> {signup ? "Creating account…" : "Signing in…"}</>
              ) : (
                <>{signup ? "Create account" : "Sign in"} <ArrowRight className="h-5 w-5" /></>
              )}
            </button>
          </form>

          <p className="mt-6 rounded-2xl bg-auth-blush/70 px-4 py-4 text-center">
            {signup ? (
              <>
                Already have an account?{" "}
                <Link to="/auth" search={{ mode: "login" }} className="font-medium text-auth-raspberry underline underline-offset-4">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to Memberry?{" "}
                <Link to="/auth" search={{ mode: "signup" }} className="font-medium text-auth-raspberry underline underline-offset-4">
                  Create an account
                </Link>
              </>
            )}
          </p>
          </>
          )}
        </div>
      </main>
    </div>
  );
}
