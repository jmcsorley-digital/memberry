import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { GenerationProgress, type ProgressStep } from "@/components/generation-progress";
import { useGeneration } from "@/components/generation/generation-provider";
import type { Job } from "@/lib/generation-jobs";

/** Live progress for one study-pack job, with retries and the manual-transcript fallback. */
export function JobProgress({ job, onLaunch }: { job: Job; onLaunch?: () => void }) {
  const { retryStep, submitTranscript, dismiss } = useGeneration();
  const [transcript, setTranscript] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const steps: ProgressStep[] = job.steps.map((s) => ({
    key: s.key,
    label: s.label,
    status: s.status,
    detail: s.detail,
    error: s.error,
    action: s.link && (
      <Button asChild size="sm" variant="outline" onClick={() => onLaunch?.()}>
        <Link to={s.link.to as never} params={s.link.params as never}>{s.link.label}</Link>
      </Button>
    ),
    // A missing transcript is fixed by pasting one, not by retrying the fetch.
    onRetry: s.key === "fetch" && job.needsManualTranscript ? undefined : () => retryStep(job.id, s.key),
  }));

  const onSubmitTranscript = async () => {
    const text = transcript.trim();
    if (text.length < 20) return toast.error("Paste the full transcript (at least a few sentences).");
    setSubmitting(true);
    try {
      const pending = submitTranscript(job.id, text);
      setTranscript("");
      await pending;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <GenerationProgress
        title={job.outcome ? (job.outcome.tone === "success" ? "Study pack ready" : "Study pack finished with issues") : `Building "${job.title}"`}
        subtitle={
          job.outcome
            ? job.outcome.text
            : "Open anything as soon as it's ready. You can close this window or keep browsing; we'll keep building and let you know when it's done."
        }
        steps={steps}
        footer={
          job.videoId && (
            <div className="mt-4 flex justify-end">
              <Button asChild size="sm" onClick={() => onLaunch?.()}>
                <Link to="/videos/$id" params={{ id: job.videoId }}>Go to source page</Link>
              </Button>
            </div>
          )
        }
      />
      {job.needsManualTranscript && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold">Paste the transcript manually</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            YouTube didn't return captions. Open the video, click "…" → "Show transcript", copy the text, and paste it here.
          </p>
          <Textarea
            className="mt-3 h-48"
            placeholder="Paste the transcript here…"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={onSubmitTranscript} disabled={submitting}>
              {submitting ? "Continuing…" : "Continue with this transcript"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => dismiss(job.id)} disabled={submitting}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
