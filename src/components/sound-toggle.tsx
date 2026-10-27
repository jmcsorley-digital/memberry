import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setSoundPrefs, useSoundPrefs } from "@/lib/sound";
import { cn } from "@/lib/utils";

export function SoundToggle({ className }: { className?: string }) {
  const { enabled } = useSoundPrefs();
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn("h-11 w-11 rounded-xl", className)}
      aria-pressed={enabled}
      aria-label={enabled ? "Mute sound effects" : "Turn on sound effects"}
      title={enabled ? "Mute sound effects" : "Turn on sound effects"}
      onClick={() => setSoundPrefs({ enabled: !enabled })}
    >
      {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </Button>
  );
}
