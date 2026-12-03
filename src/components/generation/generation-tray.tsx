import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGeneration } from "@/components/generation/generation-provider";
import { JobProgress } from "@/components/generation/job-progress";
import { isRunning, jobHeadline } from "@/lib/generation-jobs";
import { cn } from "@/lib/utils";

/** Topbar button listing study packs that are building or recently finished. Hidden when there are none. */
export function GenerationTray() {
  const { jobs, dismiss } = useGeneration();
  const [open, setOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = jobs.find((j) => j.id === detailId) ?? null;

  if (jobs.length === 0) return null;
  const running = jobs.filter(isRunning).length;
  const attention = jobs.filter((j) => jobHeadline(j).tone === "attention").length;

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" className="h-10 gap-1.5 rounded-xl px-3" aria-label="Study packs in progress">
            {running > 0 ? (
              <Loader2 className="h-4 w-4 motion-safe:animate-spin text-primary" aria-hidden />
            ) : attention > 0 ? (
              <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden />
            )}
            <span className="hidden text-sm sm:inline">
              {running > 0 ? `Building ${running}` : attention > 0 ? "Needs attention" : "Ready"}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-2">
          <p className="px-2 pb-1 pt-1 text-sm font-semibold">Study packs</p>
          <p className="px-2 pb-2 text-xs text-muted-foreground">These keep building while you use Memberry. Closing this tab stops them.</p>
          <ul className="space-y-1">
            {jobs.map((j) => {
              const h = jobHeadline(j);
              return (
                <li key={j.id} className="flex items-start gap-2 rounded-lg p-2 hover:bg-accent">
                  <span className="mt-0.5" aria-hidden>
                    {h.tone === "running" && <Loader2 className="h-4 w-4 motion-safe:animate-spin text-primary" />}
                    {h.tone === "ready" && <CheckCircle2 className="h-4 w-4 text-primary" />}
                    {h.tone === "attention" && <AlertCircle className="h-4 w-4 text-destructive" />}
                  </span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => { setDetailId(j.id); setOpen(false); }}
                  >
                    <span className="block truncate text-sm font-medium">{j.title}</span>
                    <span className={cn("block text-xs", h.tone === "attention" ? "text-destructive" : "text-muted-foreground")}>{h.text}</span>
                  </button>
                  {!isRunning(j) && (
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Clear ${j.title}`} onClick={() => dismiss(j.id)}>
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetailId(null)}>
        <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[600px] overflow-y-auto rounded-2xl p-5 sm:p-6">
          <DialogTitle className="sr-only">{detail ? `Study pack for ${detail.title}` : "Study pack"}</DialogTitle>
          {detail && <JobProgress job={detail} onLaunch={() => setDetailId(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
