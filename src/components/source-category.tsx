import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateTags } from "@/lib/quiz.functions";
import { loadCategoryLabels } from "@/lib/classification";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

/** Radix Select reserves "" for "no value", so the uncategorized choice needs its own key. */
const UNCATEGORIZED = "__uncategorized__";

/** Category picker + "Organize again" for one source. Manual picks are kept on reclassify. */
export function SourceCategory({ sourceId, onChanged }: { sourceId: string; onChanged: () => void }) {
  const classify = useServerFn(generateTags);
  const [category, setCategory] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cats = useQuery({ queryKey: ["library", "categories-labels"], queryFn: () => loadCategoryLabels(supabase) });

  const load = async () => {
    const { data } = await supabase.from("videos").select("category, classification_error").eq("id", sourceId).maybeSingle();
    setCategory(data?.category ?? "");
    setError(data?.classification_error ?? null);
  };
  useEffect(() => { void load(); }, [sourceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (value: string) => {
    const next = value === UNCATEGORIZED ? "" : value;
    const prev = category;
    setCategory(next);
    const { error: e } = await supabase
      .from("videos")
      .update({ category: next || null, category_source: next ? "manual" : "ai" })
      .eq("id", sourceId);
    if (e) { setCategory(prev); toast.error("Couldn't save the category."); return; }
    window.dispatchEvent(new Event("memberry:library-changed"));
  };

  const organize = async () => {
    setBusy(true);
    try {
      const r = await classify({ data: { video_id: sourceId } });
      if (r.uncertain) toast.message("Memberry wasn't sure how to organize this source, so it left it uncategorized.");
      else toast.success("Organized");
      await load();
      onChanged();
      window.dispatchEvent(new Event("memberry:library-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't organize this source.");
    } finally {
      setBusy(false);
    }
  };

  const labels = [...(cats.data ?? []), ...(category && !(cats.data ?? []).includes(category) ? [category] : [])];

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor={`cat-${sourceId}`} className="text-muted-foreground">Category</label>
      <Select value={category || UNCATEGORIZED} onValueChange={(v) => void pick(v)}>
        <SelectTrigger
          id={`cat-${sourceId}`}
          aria-label="Category"
          className="h-8 w-auto min-w-[10rem] gap-2 rounded-full bg-card py-0 pr-3 text-sm"
        >
          <SelectValue placeholder="Uncategorized" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNCATEGORIZED}>Uncategorized</SelectItem>
          {labels.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5" disabled={busy} onClick={() => void organize()}>
        <RefreshCw className="h-3.5 w-3.5 motion-safe:data-[busy=true]:animate-spin" data-busy={busy} />
        {busy ? "Organizing…" : category ? "Organize again" : "Organize"}
      </Button>
      {error && error !== "uncertain" && <span role="status" className="text-xs text-destructive">{error}</span>}
      {error === "uncertain" && !category && <span role="status" className="text-xs text-muted-foreground">Not sure yet — try again or pick one.</span>}
    </div>
  );
}
