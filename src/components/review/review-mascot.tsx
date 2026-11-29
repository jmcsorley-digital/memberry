import { Flame, CalendarDays, AlertTriangle, Check, X } from "lucide-react";
import idle from "@/assets/memberry-review-idle.png.asset.json";
import correct from "@/assets/memberry-review-correct.png.asset.json";
import incorrect from "@/assets/memberry-review-incorrect.png.asset.json";
import { REACTION_COPY, reactionImage, type ReviewReaction } from "@/lib/review-reaction";
import { cn } from "@/lib/utils";

const IMAGES = { idle: idle.url, correct: correct.url, incorrect: incorrect.url } as const;

function Character({ reaction, className }: { reaction: ReviewReaction; className?: string }) {
  const shown = reactionImage(reaction);
  return (
    <div className={cn("relative shrink-0", className)} aria-hidden="true">
      {(Object.keys(IMAGES) as (keyof typeof IMAGES)[]).map((k) => (
        <img
          key={k}
          src={IMAGES[k]}
          alt=""
          loading="eager"
          decoding="async"
          className={cn(
            "absolute inset-0 h-full w-full object-contain object-bottom transition-opacity duration-300 motion-reduce:transition-none",
            shown === k ? "opacity-100" : "opacity-0",
            shown === k && k === "correct" && "motion-safe:animate-[review-bounce_500ms_ease-out_1]",
          )}
        />
      ))}
    </div>
  );
}

function Icon({ r }: { r: ReviewReaction }) {
  if (r === "correct") return <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />;
  if (r === "incorrect") return <X className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />;
  if (r === "error") return <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />;
  return null;
}

const QUIZ_COPY: Record<ReviewReaction, { title: string; body: string }> = {
  idle: { title: "Give it a shot.", body: "Pick an answer, then check how close you were." },
  correct: { title: "Nice recall!", body: "Check the explanation, then move on when you're ready." },
  incorrect: { title: "Not quite — that's how it sticks.", body: "Review the answer below, then keep going." },
  "self-rated": { title: "Compare your answer.", body: "See how well it matched, then move to the next one." },
  error: REACTION_COPY.error,
};

export function ReviewMascot({
  reaction,
  streak,
  compact,
  mode = "review",
}: {
  reaction: ReviewReaction;
  streak?: number;
  compact?: boolean;
  mode?: "review" | "quiz";
}) {
  const copy = mode === "quiz" ? QUIZ_COPY[reaction] : REACTION_COPY[reaction];
  const live = (
    <div role="status" aria-live="polite" className="min-w-0">
      <p className={cn("flex items-start gap-2 font-bold text-foreground", compact ? "text-sm" : "text-2xl leading-tight")}>
        <Icon r={reaction} />
        <span>{copy.title}</span>
      </p>
      <p className={cn("mt-1 text-muted-foreground", compact ? "text-xs" : "text-base")}>{copy.body}</p>
    </div>
  );
  if (compact) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-review-panel p-2 pr-4">
        <Character reaction={reaction} className="h-16 w-16" />
        {live}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-border bg-review-panel p-6">
        <Character reaction={reaction} className="mx-auto h-56 w-56" />
        <div className="mt-4">{live}</div>
        {typeof streak === "number" && (
          <div className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-sm font-semibold text-primary">
            <Flame className="h-5 w-5" aria-hidden="true" /> {streak} day streak
          </div>
        )}
      </div>
      {mode === "review" ? (
        <div className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
          <CalendarDays className="h-6 w-6 shrink-0 text-foreground" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Cards return when they're due.</p>
            <p className="text-muted-foreground">Your next review adapts to how well you remember.</p>
          </div>
        </div>
      ) : (
        <div className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
          <CalendarDays className="h-6 w-6 shrink-0 text-foreground" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Practice at your own pace.</p>
            <p className="text-muted-foreground">Toggle "Add to review" on any question to bring it back later.</p>
          </div>
        </div>
      )}
    </div>
  );
}
