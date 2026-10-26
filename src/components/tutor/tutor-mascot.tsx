import idle from "@/assets/memberry-mark.png.asset.json";
import thinking from "@/assets/memberry-thinking.png.asset.json";
import responding from "@/assets/memberry-responding.png.asset.json";
import type { ChatStatus } from "@/components/chat-window";
import { cn } from "@/lib/utils";

const SRC: Record<ChatStatus, string> = { idle: idle.url, thinking: thinking.url, responding: responding.url };

export function TutorMascot({ status, className }: { status: ChatStatus; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)} aria-hidden="true">
      {(Object.keys(SRC) as ChatStatus[]).map((k) => (
        <img
          key={k}
          src={SRC[k]}
          alt=""
          className={cn(
            "absolute inset-0 h-full w-full object-contain transition-opacity duration-200 motion-reduce:transition-none",
            status === k ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
      {status === "thinking" && (
        <span className="absolute -right-1 -top-1 flex gap-0.5 rounded-full bg-card px-1 py-0.5 shadow-sm">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1 w-1 rounded-full bg-primary motion-safe:animate-pulse"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </span>
      )}
    </span>
  );
}

export const STATUS_TEXT: Record<ChatStatus, string> = {
  idle: "Memberry is ready",
  thinking: "Memberry is thinking",
  responding: "Memberry is responding",
};
