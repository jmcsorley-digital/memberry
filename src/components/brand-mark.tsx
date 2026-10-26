import { cn } from "@/lib/utils";
import markAsset from "@/assets/memberry-mark.png.asset.json";

/** Memberry logo mark: the berry mascot. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={markAsset.url}
      alt=""
      aria-hidden="true"
      className={cn("h-6 w-6 rounded-md object-contain", className)}
    />
  );
}
