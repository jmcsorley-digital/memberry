import { Button } from "@/components/ui/button";
import type { SaveState } from "@/hooks/use-autosave";

/** Quiet inline save feedback; only says "Saved" after the save succeeded. */
export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry?: () => void }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs">
      {state === "saving" && <span className="text-muted-foreground">Saving…</span>}
      {state === "saved" && <span className="text-muted-foreground">Saved</span>}
      {state === "error" && (
        <>
          <span className="text-destructive">Couldn't save.</span>
          {onRetry && (
            <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onRetry}>
              Try again
            </Button>
          )}
        </>
      )}
    </span>
  );
}
