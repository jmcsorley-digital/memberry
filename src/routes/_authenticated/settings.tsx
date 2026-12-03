import { SoundSettingsCard } from "@/components/sound-settings-card";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { nextReviewDate } from "@/lib/sm2";
import { DAILY_GOAL_META, normalizeDailyGoal, type DailyGoal } from "@/lib/review-session";
import { useTheme, type ThemePreference } from "@/components/theme-provider";
import { DeleteAccountCard } from "@/components/delete-account-card";

export const Route = createFileRoute("/_authenticated/settings")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Settings — Memberry" },
    { name: "description", content: "Manage your Memberry account, review scheduling, reminders and appearance." },
    { property: "og:title", content: "Settings — Memberry" },
    { property: "og:description", content: "Manage your account and personalize your Memberry study preferences." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SettingsPage,
});

type Profile = {
  review_cadence_days: number;
  daily_goal: DailyGoal;
  reminder_enabled: boolean;
  reminder_hour: number;
  timezone: string;
  last_reviewed_on: string | null;
  first_name: string;
  last_name: string;
  new_cards_per_day: number;
  target_retention: number;
};

const CADENCE_OPTIONS = [
  { value: 1, label: "Every day", hint: "Best for building a daily habit." },
  { value: 3, label: "Every 3 days", hint: "A gentle rhythm that fits busy weeks." },
  { value: 7, label: "Once a week", hint: "Low-pressure weekly check-in." },
];

function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState<string>("");
  const [savingName, setSavingName] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setEmail(user.email ?? "");
      const { data } = await supabase
        .from("profiles")
        .select("review_cadence_days, daily_goal, reminder_enabled, reminder_hour, timezone, last_reviewed_on, first_name, last_name, new_cards_per_day, target_retention")
        .eq("user_id", user.id)
        .maybeSingle();
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      setProfile({
        review_cadence_days: data?.review_cadence_days ?? 1,
        daily_goal: normalizeDailyGoal(data?.daily_goal),
        reminder_enabled: data?.reminder_enabled ?? false,
        reminder_hour: data?.reminder_hour ?? 9,
        timezone: data?.timezone ?? tz,
        last_reviewed_on: data?.last_reviewed_on ?? null,
        first_name: data?.first_name ?? "",
        last_name: data?.last_name ?? "",
        new_cards_per_day: data?.new_cards_per_day ?? 10,
        target_retention: data?.target_retention ? Number(data.target_retention) : 0.9,
      });
    })();
  }, []);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          review_cadence_days: profile.review_cadence_days,
          daily_goal: profile.daily_goal,
          reminder_enabled: profile.reminder_enabled,
          reminder_hour: profile.reminder_hour,
          timezone: profile.timezone,
          new_cards_per_day: profile.new_cards_per_day,
        },
        { onConflict: "user_id" },
      );
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    window.dispatchEvent(new CustomEvent("yu:refresh"));
    toast.success("Settings saved");
  };

  const saveName = async () => {
    if (!profile) return;
    setSavingName(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSavingName(false); return; }
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          first_name: profile.first_name.trim() || null,
          last_name: profile.last_name.trim() || null,
        },
        { onConflict: "user_id" },
      );
    setSavingName(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Profile updated");
  };

  const updatePassword = async () => {
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) { toast.error(error.message); return; }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password updated");
  };

  if (!profile) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const nextDate = nextReviewDate(profile.last_reviewed_on, profile.review_cadence_days);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your account and control how often you review what you've learned.
        </p>
      </div>

      <SoundSettingsCard />

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold">Profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Update the name shown across your account.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label>Email</Label>
          <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
            {email}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="first-name">First name</Label>
            <Input
              id="first-name"
              value={profile.first_name}
              onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
              maxLength={100}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="last-name">Last name</Label>
            <Input
              id="last-name"
              value={profile.last_name}
              onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
              maxLength={100}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={saveName} disabled={savingName}>
            {savingName ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold">Password</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a new password. Minimum 8 characters.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            onClick={updatePassword}
            disabled={savingPassword || !newPassword || !confirmPassword}
          >
            {savingPassword ? "Updating…" : "Update password"}
          </Button>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold">Daily review goal</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            How many cards make up one daily review session.
          </p>
        </div>
        <RadioGroup
          value={String(profile.daily_goal)}
          onValueChange={(v) => setProfile({ ...profile, daily_goal: normalizeDailyGoal(Number(v)) })}
          className="gap-3"
        >
          {DAILY_GOAL_META.map((opt) => (
            <Label
              key={opt.value}
              htmlFor={`goal-${opt.value}`}
              className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:bg-accent"
            >
              <RadioGroupItem id={`goal-${opt.value}`} value={String(opt.value)} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium">{opt.label}</p>
                <p className="text-xs text-muted-foreground">{opt.hint}</p>
              </div>
            </Label>
          ))}
        </RadioGroup>
      </Card>

      <RetentionPanel initial={profile.target_retention} />

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold">Review cadence</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Between review days, the dashboard hides due cards so you can focus. Your next
            review day is <span className="font-medium text-foreground">{nextDate}</span>.
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-md border p-3">
          <div>
            <p className="text-sm font-medium">New cards per day</p>
            <p className="text-xs text-muted-foreground">How many items from your library join review each day (0–50).</p>
          </div>
          <Input
            type="number"
            min={0}
            max={50}
            className="w-20"
            aria-label="New cards per day"
            value={profile.new_cards_per_day}
            onChange={(e) => setProfile({ ...profile, new_cards_per_day: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })}
          />
        </div>
        <RadioGroup
          value={String(profile.review_cadence_days)}
          onValueChange={(v) => setProfile({ ...profile, review_cadence_days: Number(v) })}
          className="gap-3"
        >
          {CADENCE_OPTIONS.map((opt) => (
            <Label
              key={opt.value}
              htmlFor={`cad-${opt.value}`}
              className="flex cursor-pointer items-start gap-3 rounded-md border p-3 hover:bg-accent"
            >
              <RadioGroupItem id={`cad-${opt.value}`} value={String(opt.value)} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium">{opt.label}</p>
                <p className="text-xs text-muted-foreground">{opt.hint}</p>
              </div>
            </Label>
          ))}
        </RadioGroup>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="text-base font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a theme. "Match system" follows your device setting automatically.
          </p>
        </div>
        <RadioGroup
          value={preference}
          onValueChange={(v) => setPreference(v as ThemePreference)}
          className="gap-3"
        >
          {(["light", "dark", "system"] as ThemePreference[]).map((v) => (
            <Label
              key={v}
              htmlFor={`theme-${v}`}
              className="flex cursor-pointer items-center gap-3 rounded-md border p-3 hover:bg-accent"
            >
              <RadioGroupItem id={`theme-${v}`} value={v} />
              <span className="text-sm font-medium capitalize">
                {v === "system" ? "Match system" : v}
              </span>
            </Label>
          ))}
        </RadioGroup>
      </Card>

      <Card className="space-y-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Email reminders</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We'll email you on review days when cards are waiting.
            </p>
          </div>
          <Switch
            aria-label="Email reminders"
            checked={profile.reminder_enabled}
            onCheckedChange={(v) => setProfile({ ...profile, reminder_enabled: v })}
          />
        </div>
        {profile.reminder_enabled && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Send at</Label>
              <Select
                value={String(profile.reminder_hour)}
                onValueChange={(v) => setProfile({ ...profile, reminder_hour: Number(v) })}
              >
                <SelectTrigger aria-label="Reminder send time"><SelectValue /></SelectTrigger>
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
                {profile.timezone}
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
      </div>

      <DeleteAccountCard />
    </div>
  );
}
function RetentionPanel({ initial }: { initial: number }) {
  const [retention, setRetention] = useState(initial);
  const save = async (v: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ target_retention: v }).eq("user_id", user.id);
    if (error) toast.error(error.message);
    else toast.success(`Target retention set to ${Math.round(v * 100)}%`);
  };
  return (
    <Card className="space-y-5 p-6">
      <h2 className="text-base font-semibold">Scheduling target: {Math.round(retention * 100)}%</h2>
      <p className="mt-1 text-sm text-muted-foreground">Higher brings cards back more often so you forget less. 90% is a good balance.</p>
      <Slider aria-label="Target retention" className="mt-4 max-w-md" min={80} max={95} step={1}
        value={[Math.round(retention * 100)]} onValueChange={([v]) => { if (v !== undefined) setRetention(v / 100); }} onValueCommit={([v]) => { if (v !== undefined) void save(v / 100); }} />
    </Card>
  );
}

