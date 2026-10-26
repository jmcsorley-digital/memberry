import { cn } from "@/lib/utils";

/** Memberry logo mark: a berry with a leaf, drawn in theme colors. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-6 w-6", className)}>
      <path d="M16 9c2-4 6-5 9-4-1 3-4 5-8 5" className="fill-chart-2" />
      <circle cx="16" cy="19" r="10" className="fill-primary" />
      <circle cx="12.5" cy="16" r="1.4" className="fill-primary-foreground opacity-70" />
      <circle cx="18" cy="21.5" r="1.1" className="fill-primary-foreground opacity-50" />
      <circle cx="20.5" cy="15.5" r="0.9" className="fill-primary-foreground opacity-50" />
    </svg>
  );
}
