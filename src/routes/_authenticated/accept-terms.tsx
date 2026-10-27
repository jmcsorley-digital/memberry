import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { PRIVACY_EMAIL, PRIVACY_VERSION, SUPPORT_EMAIL, TERMS_VERSION } from "@/lib/legal/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/accept-terms")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Review our updated Terms — Memberry" },
      { name: "description", content: "Confirm eligibility and accept Memberry's Terms of Use and Privacy Policy to continue." },
      { property: "og:title", content: "Review our updated Terms — Memberry" },
      { property: "og:description", content: "Confirm eligibility and accept Memberry's Terms and Privacy Policy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AcceptTerms,
});

function AcceptTerms() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [eligible, setEligible] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ineligible, setIneligible] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const accept = async () => {
    setBusy(true); setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBusy(false); return; }
    const now = new Date().toISOString();
    const { error } = await supabase.from("profiles").update({
      terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION,
      terms_accepted_at: now, eligibility_confirmed_at: now,
    }).eq("user_id", user.id);
    setBusy(false);
    if (error) { setError("We couldn't save that. Please try again."); return; }
    window.location.assign("/dashboard");
  };

  const remove = async () => {
    setBusy(true); setError(null);
    try {
      await deleteMyAccount();
      qc.clear();
      await supabase.auth.signOut();
      navigate({ to: "/", replace: true });
    } catch {
      setBusy(false);
      setError(`Deletion failed. Email ${PRIVACY_EMAIL} and we'll delete your account.`);
    }
  };

  const signOut = async () => { qc.clear(); await supabase.auth.signOut(); navigate({ to: "/auth", replace: true }); };

  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Please review our Terms</h1>
      <p className="mt-3 text-muted-foreground">
        Memberry has published its Terms of Use and Privacy Policy. During early access, Memberry is available to adults 18 or older located in the United States.
      </p>
      {!ineligible ? (
        <div className="mt-8 space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={eligible} onChange={(e) => setEligible(e.target.checked)} className="mt-0.5 h-5 w-5 accent-primary" />
            <span>I confirm I am at least 18 years old and located in the United States.</span>
          </label>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 accent-primary" />
            <span>I agree to the <a href="/terms" target="_blank" rel="noreferrer" className="font-medium text-primary underline">Terms of Use</a> and acknowledge the <a href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-primary underline">Privacy Policy</a>.</span>
          </label>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={accept} disabled={!eligible || !agreed || busy}>Accept and continue</Button>
            <Button variant="ghost" onClick={() => setIneligible(true)}>I'm not eligible</Button>
            <Button variant="ghost" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-4 rounded-2xl border p-5">
          <p className="text-sm">You can delete your account and its study material now, or email <a className="text-primary underline" href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> to request deletion. Questions: <a className="text-primary underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
          <label className="block text-sm" htmlFor="confirm-delete">Type DELETE to permanently delete your account</label>
          <Input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button variant="destructive" disabled={confirmText !== "DELETE" || busy} onClick={remove}>Delete my account</Button>
            <Button variant="ghost" onClick={() => setIneligible(false)}>Back</Button>
            <Button variant="ghost" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      )}
    </div>
  );
}
