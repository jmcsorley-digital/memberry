import type React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Circle, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepStatus = "pending" | "running" | "done" | "error";

export type ProgressStep = {
  key: string;
  label: string;
  status: StepStatus;
  detail?: string;
  error?: string;
  action?: React.ReactNode;
  onRetry?: () => void;
};

const STATUS_WORD: Record<StepStatus, string> = { pending: "waiting", running: "preparing", done: "ready", error: "failed" };

export function GenerationProgress({
  steps,
  onRetry,
  onCancel,
  title = "Generating your quiz",
  subtitle = "This usually takes a few seconds. You'll jump straight into the questions when it's done.",
  footer,
}: {
  title?: string;
  subtitle?: string;
  footer?: React.ReactNode;
  steps: ProgressStep[];
  onRetry?: () => void;
  onCancel?: () => void;
}) {
  const hasError = steps.some((s) => s.status === "error");
  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">{subtitle}</p>
      </div>
      <ol className="space-y-3">
        {steps.map((s) => (
          <li key={s.key} className="flex items-start gap-3">
            <span className="mt-0.5">
              {s.status === "done" && <Check className="h-4 w-4 text-primary" />}
              {s.status === "running" && <Loader2 className="h-4 w-4 motion-safe:animate-spin text-primary" />}
              {s.status === "pending" && <Circle className="h-4 w-4 text-muted-foreground/50" />}
              {s.status === "error" && <X className="h-4 w-4 text-destructive" />}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm",
                  s.status === "pending" && "text-muted-foreground",
                  s.status === "done" && "text-foreground",
                  s.status === "error" && "text-destructive",
                )}
              >
                {s.label}
                <span className="sr-only">: {STATUS_WORD[s.status]}</span>
              </p>
              {s.detail && (
                <p className="mt-0.5 text-xs text-muted-foreground">{s.detail}</p>
              )}
              {s.error && (
                <p className="mt-0.5 text-xs text-destructive">{s.error}</p>
              )}
            </div>
            {s.status === "done" && s.action}
            {s.status === "error" && s.onRetry && (
              <Button size="sm" variant="outline" onClick={s.onRetry}>Try again</Button>
            )}
          </li>
        ))}
      </ol>
      {footer}
      {hasError && !steps.some((s) => s.status === "error" && s.onRetry) && (
        <div className="mt-4 flex gap-2">
          {onRetry && <Button size="sm" onClick={onRetry}>Try again</Button>}
          {onCancel && (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}