import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Info,
  Mail,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useTheme, type ThemePreference } from "@/components/theme-provider";
import { PERSONAL_TAGS, PROFESSIONAL_TAGS, slugify } from "@/lib/onboarding-tags";
import markAsset from "@/assets/memberry-mark.png.asset.json";
import calendarAsset from "@/assets/memberry-rhythm-calendar.png.asset.json";
import envelopeAsset from "@/assets/memberry-envelope.png.asset.json";
import sunMoonAsset from "@/assets/memberry-reading-sun-moon.png.asset.json";
import topicsAsset from "@/assets/memberry-reading-topics.png.asset.json";

export const Route = createFileRoute("/_authenticated/onboarding")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Welcome — Memberry" }, { name: "robots", content: "noindex" }] }),
  component: OnboardingPage,
});

const CADENCE = [
  { value: 1, label: "Every day", hint: "A small daily check-in." },
  { value: 3, label: "Every 3 days", hint: "A little more breathing room." },
  { value: 7, label: "Once a week", hint: "A weekly moment to reconnect." },
];

const STEPS = ["Your rhythm", "Reminders", "Appearance", "Interests"] as const;

const ART = [
  { src: calendarAsset.url, caption: "A little practice adds up." },
  { src: envelopeAsset.url, caption: "Encouragement, on your terms." },
  { src: sunMoonAsset.url, caption: "Your space. Your style." },
  { src: topicsAsset.url, caption: "Follow your curiosity." },
];

function formatHour(h: number) {
  const suffix = h < 12 ? "AM" : "PM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${suffix}`;
}

function OnboardingPage() {
  const navigate = useNavigate();
  const { preference, setPreference } = useTheme();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const [cadence, setCadence] = useState(1);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [savedReminder, setSavedReminder] = useState(false);
  const [reminderHour, setReminderHour] = useState(9);
  const [timezone, setTimezone] = useState<string>("UTC");
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);

  // Detect timezone, then load any saved preferences (revisits keep their choices).
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    setTimezone(tz);
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("review_cadence_days, reminder_enabled, reminder_hour, timezone, onboarded_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled || !data) return;
      if (data.review_cadence_days && [1, 3, 7].includes(data.review_cadence_days)) setCadence(data.review_cadence_days);
      if (typeof data.reminder_hour === "number") setReminderHour(data.reminder_hour);
      if (data.onboarded_at) {
        setReminderEnabled(!!data.reminder_enabled);
        setSavedReminder(!!data.reminder_enabled);
        if (data.timezone) setTimezone(data.timezone);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const timezones = useMemo(() => {
    let list: string[] = [];
    try {
      list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
    } catch { list = []; }
    if (!list.includes(timezone)) list = [timezone, ...list];
    if (!list.includes("UTC")) list = ["UTC", ...list];
    return list;
  }, [timezone]);

  const toggle = (label: string) =>
    setSelected((prev) => (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]));

  const allOptions = [...PERSONAL_TAGS, ...PROFESSIONAL_TAGS] as string[];
  const addCustom = () => {
    const v = custom.trim().replace(/\s+/g, " ");
    if (!v) { setCustomError("Type a topic first."); return; }
    if (!slugify(v)) { setCustomError("Use at least one letter or number."); return; }
    const slug = slugify(v);
    const existing = [...allOptions, ...selected].find((l) => slugify(l) === slug);
    if (existing) {
      if (!selected.includes(existing)) setSelected((p) => [...p, existing]);
      else setCustomError(`"${existing}" is already selected.`);
      setCustom("");
      return;
    }
    setSelected((p) => [...p, v]);
    setCustom("");
    setCustomError(null);
  };

  const customTopics = selected.filter((l) => !allOptions.includes(l));

  const finish = async (opts: { skip?: boolean } = {}) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("You're signed out. Please sign in again.");

      const { error } = await supabase.from("profiles").upsert(
        {
          user_id: user.id,
          review_cadence_days: cadence,
          // Skipping never turns on optional reminders.
          reminder_enabled: opts.skip ? savedReminder : reminderEnabled,
          reminder_hour: reminderHour,
          timezone,
          theme_preference: preference,
          onboarded_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (error) throw new Error(error.message);

      if (selected.length > 0 && !opts.skip) {
        const rows = selected.map((label) => ({ user_id: user.id, label, slug: slugify(label) }));
        const { error: tErr } = await supabase
          .from("tags")
          .upsert(rows, { onConflict: "user_id,slug", ignoreDuplicates: true });
        if (tErr) toast.warning("Saved your settings, but topics couldn't be added. You can add them from Tags.");
      }

      toast.success("You're all set!");
      navigate({ to: "/dashboard", replace: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setSaveError(`We couldn't save your setup. ${msg}`);
      savingRef.current = false;
      setSaving(false);
    }
  };

  const isLast = step === STEPS.length - 1;
  const art = ART[step];

  return (
    <div className="min-h-screen bg-background px-4 pb-8 pt-5 sm:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <img src={markAsset.url} alt="" className="h-9 w-9 shrink-0 object-contain" />
            <span className="truncate text-xl font-extrabold tracking-tight">Memberry</span>
          </div>
          <Button
            variant="ghost"
            className="min-h-11 shrink-0 font-semibold"
            onClick={() => finish({ skip: true })}
            disabled={saving}
          >
            Skip setup <ChevronRight className="h-4 w-4" />
          </Button>
        </header>

        <Stepper step={step} />

        <main className="mt-5 overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <section className="min-w-0 p-5 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Step {String(step + 1).padStart(2, "0")} of 4
              </p>
              {step === 0 && (
                <RhythmStep cadence={cadence} setCadence={setCadence} />
              )}
              {step === 1 && (
                <ReminderStep
                  enabled={reminderEnabled}
                  setEnabled={setReminderEnabled}
                  hour={reminderHour}
                  setHour={setReminderHour}
                  timezone={timezone}
                  setTimezone={setTimezone}
                  timezones={timezones}
                />
              )}
              {step === 2 && <AppearanceStep value={preference} onChange={setPreference} />}
              {step === 3 && (
                <div>
                  <StepHeading title="What are you curious about?" sub="Pick a few topics to organize your learning. Add more anytime." />
                  <TagGroup title="Personal" options={PERSONAL_TAGS} selected={selected} onToggle={toggle} />
                  <TagGroup title="Professional" options={PROFESSIONAL_TAGS} selected={selected} onToggle={toggle} />
                  {customTopics.length > 0 && (
                    <TagGroup title="Your topics" options={customTopics} selected={selected} onToggle={toggle} />
                  )}
                  <div className="mt-5 space-y-1.5">
                    <Label htmlFor="custom-tag">Add your own topic</Label>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3">
                      <Input
                        id="custom-tag"
                        className="h-11"
                        placeholder="e.g. Investing"
                        value={custom}
                        aria-invalid={!!customError}
                        aria-describedby="custom-tag-msg"
                        onChange={(e) => { setCustom(e.target.value); setCustomError(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
                        maxLength={40}
                      />
                      <Button type="button" variant="secondary" className="h-11 w-11" onClick={addCustom} aria-label="Add topic">
                        <Plus className="h-4 w-4" />
                      </Button>
                      <p className="col-span-2 text-sm text-muted-foreground sm:col-span-1" aria-live="polite">
                        {selected.length} {selected.length === 1 ? "topic" : "topics"} selected
                      </p>
                    </div>
                    <p id="custom-tag-msg" className="min-h-5 text-sm text-destructive" aria-live="polite">
                      {customError}
                    </p>
                  </div>
                </div>
              )}
            </section>

            <aside className="relative hidden flex-col items-center justify-center gap-4 bg-auth-lavender p-8 lg:flex">
              <img key={art.src} src={art.src} alt="" className="max-h-[360px] w-full max-w-sm object-contain" />
              <p className="text-center text-xl font-bold text-foreground">{art.caption}</p>
            </aside>
          </div>

          {saveError && (
            <div role="alert" className="mx-5 mb-3 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive sm:mx-8">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="min-w-0">{saveError} Please try again.</span>
            </div>
          )}

          <footer className="flex items-center justify-between gap-3 border-t p-4 sm:px-8">
            <Button
              variant="outline"
              className="min-h-11 min-w-28"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0 || saving}
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </Button>
            {isLast ? (
              <Button className="min-h-11 min-w-36" onClick={() => finish()} disabled={saving}>
                {saving ? "Saving…" : "Start learning"} {!saving && <ChevronRight className="h-4 w-4" />}
              </Button>
            ) : (
              <Button className="min-h-11 min-w-36" onClick={() => setStep((s) => s + 1)} disabled={saving}>
                Continue <ChevronRight className="h-4 w-4" />
              </Button>
            )}
          </footer>
        </main>
        <p className="mt-4 text-center text-sm text-muted-foreground">Everything here can be changed in Settings.</p>
      </div>
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <nav aria-label="Setup progress" className="mt-4">
      <p className="text-sm font-semibold text-primary sm:hidden">
        Step {step + 1} of 4 · {STEPS[step]}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted sm:hidden" aria-hidden>
        <div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / 4) * 100}%` }} />
      </div>
      <ol className="hidden grid-cols-4 sm:grid">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="relative flex flex-col items-center gap-1.5" aria-current={current ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn("absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2", i <= step ? "bg-primary" : "bg-muted")}
                />
              )}
              <span
                className={cn(
                  "relative z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-bold",
                  done || current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="h-4 w-4" aria-label="Done" /> : i + 1}
              </span>
              <span className={cn("text-sm", current ? "font-semibold text-primary" : done ? "text-foreground" : "text-muted-foreground")}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepHeading({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-5 mt-2">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mt-2 text-muted-foreground">{sub}</p>
    </div>
  );
}

function SelectedMark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2",
        on ? "border-primary bg-primary text-primary-foreground" : "border-border",
      )}
    >
      {on && <Check className="h-3.5 w-3.5" />}
    </span>
  );
}

function RhythmStep({ cadence, setCadence }: { cadence: number; setCadence: (n: number) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + CADENCE.length) % CADENCE.length;
    setCadence(CADENCE[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div>
      <StepHeading title="Find a rhythm that fits your life." sub="Choose when you’d like to return to your reviews. You can change this anytime." />
      <div role="radiogroup" aria-label="Review rhythm" className="space-y-3">
        {CADENCE.map((o, i) => {
          const on = cadence === o.value;
          return (
            <button
              key={o.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => setCadence(o.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "flex min-h-11 w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                on ? "border-primary bg-auth-blush" : "border-border hover:bg-accent/50",
              )}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <CalendarDays className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{o.label}</span>
                <span className="block text-sm text-muted-foreground">{o.hint}</span>
              </span>
              <SelectedMark on={on} />
            </button>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Your review rhythm is a preference. Cards keep their own spaced-review schedule.
      </p>
    </div>
  );
}

function ReminderStep(props: {
  enabled: boolean;
  setEnabled: (b: boolean) => void;
  hour: number;
  setHour: (n: number) => void;
  timezone: string;
  setTimezone: (s: string) => void;
  timezones: string[];
}) {
  const { enabled } = props;
  return (
    <div>
      <StepHeading title="A gentle nudge, if you’d like one." sub="Choose whether Memberry emails you when it’s time to review." />
      <div className="space-y-3">
        <div className="flex items-center gap-4 rounded-2xl border p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <Mail className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <Label htmlFor="reminders" className="text-base font-bold">Email review reminders</Label>
            <p className="text-sm text-muted-foreground">
              Sent once on your review days, at the time below, only when cards are waiting.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1">
            <Switch id="reminders" checked={enabled} onCheckedChange={props.setEnabled} />
            <span className="text-xs text-muted-foreground" aria-hidden>{enabled ? "On" : "Off"}</span>
          </div>
        </div>

        <fieldset disabled={!enabled} className={cn("space-y-3", !enabled && "opacity-60")}>
          <div className="flex items-center gap-4 rounded-2xl border p-4">
            <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted sm:grid"><Clock className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="rem-hour">Reminder time</Label>
              <Select value={String(props.hour)} onValueChange={(v) => props.setHour(Number(v))} disabled={!enabled}>
                <SelectTrigger id="rem-hour" className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, h) => (
                    <SelectItem key={h} value={String(h)}>{formatHour(h)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border p-4">
            <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted sm:grid"><Globe className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="rem-tz">Timezone</Label>
              <Select value={props.timezone} onValueChange={props.setTimezone} disabled={!enabled}>
                <SelectTrigger id="rem-tz" className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {props.timezones.map((tz) => (
                    <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Detected from your device. You can change it.</p>
            </div>
          </div>
        </fieldset>
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Optional. You can turn reminders on later in Settings.
      </p>
    </div>
  );
}

function MiniPreview({ dark }: { dark: boolean }) {
  return (
    <div className={cn(dark && "dark", "w-full")}>
      <div className="flex h-20 gap-1.5 rounded-lg border bg-background p-1.5 text-foreground">
        <div className="flex w-1/4 flex-col gap-1">
          <span className="h-1.5 w-full rounded bg-primary/70" />
          <span className="h-1.5 w-3/4 rounded bg-muted-foreground/30" />
          <span className="h-1.5 w-3/4 rounded bg-muted-foreground/30" />
          <span className="h-1.5 w-3/4 rounded bg-muted-foreground/30" />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <span className="h-8 rounded bg-accent" />
          <div className="flex flex-1 gap-1">
            <span className="flex-1 rounded bg-card ring-1 ring-border" />
            <span className="flex-1 rounded bg-card ring-1 ring-border" />
            <span className="flex-1 rounded bg-card ring-1 ring-border" />
          </div>
        </div>
      </div>
    </div>
  );
}

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match system" },
];

function AppearanceStep({ value, onChange }: { value: ThemePreference; onChange: (t: ThemePreference) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + THEMES.length) % THEMES.length;
    onChange(THEMES[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div>
      <StepHeading title="Make yourself comfortable." sub="Choose how your study space looks. You can change this anytime." />
      <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
        {THEMES.map((t, i) => {
          const on = value === t.value;
          return (
            <button
              key={t.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "relative flex flex-col items-center gap-3 rounded-2xl border-2 p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                on ? "border-primary bg-auth-blush" : "border-border hover:bg-accent/50",
              )}
            >
              {t.value === "system" ? (
                <div className="relative w-full">
                  <MiniPreview dark={false} />
                  <div className="absolute inset-0 overflow-hidden" style={{ clipPath: "inset(0 0 0 50%)" }}>
                    <MiniPreview dark />
                  </div>
                </div>
              ) : (
                <MiniPreview dark={t.value === "dark"} />
              )}
              <span className="flex items-center gap-2 font-semibold">
                <SelectedMark on={on} /> {t.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        {value === "system"
          ? "Memberry will follow your device’s light or dark setting automatically."
          : "Your choice applies right away so you can see how it feels."}
      </p>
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
  selected: string[];
  onToggle: (label: string) => void;
}) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o);
          return (
            <button
              key={o}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onToggle(o)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                on ? "border-primary bg-auth-blush text-foreground" : "border-border hover:bg-accent/50",
              )}
            >
              {o}
              {on && (
                <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
