import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Brain, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { useTheme, type ThemePreference } from "@/components/theme-provider";
import { PERSONAL_TAGS, PROFESSIONAL_TAGS, slugify } from "@/lib/onboarding-tags";

export const Route = createFileRoute("/_authenticated/onboarding")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Welcome — Memberry" }] }),
  component: OnboardingPage,
});

const CADENCE = [
  { value: 1, label: "Every day", hint: "Build a daily habit." },
  { value: 3, label: "Every 3 days", hint: "Steady rhythm for busy weeks." },
  { value: 7, label: "Once a week", hint: "Low-pressure weekly check-in." },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const { preference, setPreference } = useTheme();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [cadence, setCadence] = useState(1);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderHour, setReminderHour] = useState(9);
  const [timezone, setTimezone] = useState<string>("UTC");
  const [themePref, setThemePref] = useState<ThemePreference>(preference);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState("");

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    setTimezone(tz);
  }, []);

  useEffect(() => setThemePref(preference), [preference]);

  const toggle = (label: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const addCustom = () => {
    const v = custom.trim();
    if (!v) return;
    setSelected((prev) => new Set(prev).add(v));
    setCustom("");
  };

  const finish = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    // Persist theme via provider (writes profile + local storage).
    if (themePref !== preference) setPreference(themePref);

    const { error } = await supabase.from("profiles").upsert(
      {
        user_id: user.id,
        review_cadence_days: cadence,
        reminder_enabled: reminderEnabled,
        reminder_hour: reminderHour,
        timezone,
        theme_preference: themePref,
        onboarded_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) { setSaving(false); toast.error(error.message); return; }

    if (selected.size > 0) {
      const rows = Array.from(selected).map((label) => ({
        user_id: user.id,
        label,
        slug: slugify(label),
      }));
      const { error: tErr } = await supabase
        .from("tags")
        .upsert(rows, { onConflict: "user_id,slug", ignoreDuplicates: true });
      if (tErr) {
        // Non-fatal — user can add tags later.
        console.warn("Tag seed failed:", tErr.message);
      }
    }

    setSaving(false);
    toast.success("You're all set!");
    navigate({ to: "/dashboard", replace: true });
  };

  const steps = ["Review cadence", "Email reminders", "Appearance", "Interests"];

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2 font-semibold">
          <Brain className="h-5 w-5 text-primary" /> Memberry
        </div>

        <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>Step {step + 1} of {steps.length} — {steps[step]}</span>
          <button
            type="button"
            className="underline hover:text-foreground"
            onClick={finish}
            disabled={saving}
          >
            Skip for now
          </button>
        </div>

        <Card className="space-y-5 p-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-semibold">How often do you want to review?</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Spaced repetition works best with a consistent rhythm. You can change this later.
                </p>
              </div>
              <RadioGroup
                value={String(cadence)}
                onValueChange={(v) => setCadence(Number(v))}
                className="gap-3"
              >
                {CADENCE.map((o) => (
                  <Label
                    key={o.value}
                    htmlFor={`c-${o.value}`}
                    className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:bg-accent"
                  >
                    <RadioGroupItem id={`c-${o.value}`} value={String(o.value)} className="mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{o.label}</p>
                      <p className="text-xs text-muted-foreground">{o.hint}</p>
                    </div>
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-semibold">Email reminders</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  We'll email you on review days when cards are waiting.
                </p>
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <span className="text-sm">Send review reminders</span>
                <Switch checked={reminderEnabled} onCheckedChange={setReminderEnabled} />
              </div>
              {reminderEnabled && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Send at</Label>
                    <Select value={String(reminderHour)} onValueChange={(v) => setReminderHour(Number(v))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 24 }, (_, h) => (
                          <SelectItem key={h} value={String(h)}>
                            {h.toString().padStart(2, "0")}:00
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Timezone</Label>
                    <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
                      {timezone}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-semibold">Appearance</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick a theme. "Match system" follows your device setting automatically.
                </p>
              </div>
              <RadioGroup
                value={themePref}
                onValueChange={(v) => setThemePref(v as ThemePreference)}
                className="gap-3"
              >
                {(["light", "dark", "system"] as ThemePreference[]).map((v) => (
                  <Label
                    key={v}
                    htmlFor={`t-${v}`}
                    className="flex cursor-pointer items-center gap-3 rounded-md border p-3 hover:bg-accent"
                  >
                    <RadioGroupItem id={`t-${v}`} value={v} />
                    <span className="text-sm font-medium capitalize">
                      {v === "system" ? "Match system" : v}
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-lg font-semibold">What are you learning?</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick a few topics so you can filter reviews later. Add more anytime from Tags.
                </p>
              </div>
              <TagGroup title="Personal" options={PERSONAL_TAGS} selected={selected} onToggle={toggle} />
              <TagGroup title="Professional" options={PROFESSIONAL_TAGS} selected={selected} onToggle={toggle} />
              <div className="space-y-1.5">
                <Label htmlFor="custom-tag">Add your own</Label>
                <div className="flex gap-2">
                  <Input
                    id="custom-tag"
                    placeholder="e.g. Investing"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
                    maxLength={40}
                  />
                  <Button type="button" variant="secondary" onClick={addCustom}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="mt-4 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || saving}
          >
            Back
          </Button>
          {step < steps.length - 1 ? (
            <Button type="button" onClick={() => setStep((s) => s + 1)}>Continue</Button>
          ) : (
            <Button type="button" onClick={finish} disabled={saving}>
              {saving ? "Saving…" : "Finish"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TagGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: readonly string[];
  selected: Set<string>;
  onToggle: (label: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = selected.has(o);
          return (
            <button key={o} type="button" onClick={() => onToggle(o)}>
              <Badge variant={on ? "default" : "outline"} className="gap-1">
                {on && <Check className="h-3 w-3" />}
                {o}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}