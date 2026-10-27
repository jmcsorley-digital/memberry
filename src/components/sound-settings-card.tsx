import { Play } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { playSound, setSoundPrefs, useSoundPrefs } from "@/lib/sound";

export function SoundSettingsCard() {
  const { enabled, volume } = useSoundPrefs();
  return (
    <Card className="space-y-5 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold" id="sound-effects-label">Sound effects</h2>
          <p className="mt-1 text-sm text-muted-foreground">Gentle sounds for answers, milestones, and saved favorites.</p>
        </div>
        <Switch aria-labelledby="sound-effects-label" checked={enabled} onCheckedChange={(v) => setSoundPrefs({ enabled: v })} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Label htmlFor="sound-volume" className="w-16">Volume</Label>
        <Slider id="sound-volume" aria-label="Sound volume" className="max-w-xs flex-1" min={0} max={100} step={5}
          value={[Math.round(volume * 100)]} disabled={!enabled}
          onValueChange={([v]) => setSoundPrefs({ volume: v / 100 })} />
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={!enabled}
          onClick={() => playSound("correct", `preview:${Date.now()}`, { force: true })}>
          <Play className="h-4 w-4" /> Preview
        </Button>
      </div>
    </Card>
  );
}
