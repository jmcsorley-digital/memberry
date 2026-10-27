import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

export type CollectionSource = { id: string; title: string; category: string | null; topics: string[] };

/** Loads category + topic tag names for the given source ids (read-only). */
export async function loadSourceMeta(ids: string[]): Promise<Map<string, CollectionSource>> {
  const out = new Map<string, CollectionSource>();
  if (ids.length === 0) return out;
  const [{ data, error }, { data: links }, { data: tags }] = await Promise.all([
    supabase.from("videos").select("id, title, category").in("id", ids),
    supabase.from("video_tags").select("video_id, tag_id").in("video_id", ids),
    supabase.from("tags").select("id, name"),
  ]);
  if (error) throw error;
  const tagName = new Map((tags ?? []).map((t: any) => [t.id, t.name as string]));
  const topics = new Map<string, string[]>();
  for (const l of links ?? []) {
    const n = tagName.get(l.tag_id);
    if (n) topics.set(l.video_id, [...(topics.get(l.video_id) ?? []), n]);
  }
  for (const v of (data ?? []) as any[]) {
    out.set(v.id, {
      id: v.id,
      title: v.title ?? "Untitled source",
      category: v.category ?? null,
      topics: topics.get(v.id) ?? [],
    });
  }
  return out;
}

export function CollectionShell({
  title, description, loading, error, onRetry, filters, children,
}: {
  title: string; description: ReactNode; loading: boolean; error: string | null;
  onRetry: () => void; filters?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </header>
      {filters}
      {loading ? (
        <p className="text-sm text-muted-foreground" role="status">Loading…</p>
      ) : error ? (
        <Card className="p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>
        </Card>
      ) : children}
    </div>
  );
}

export function useCollectionFilters<T extends { source: CollectionSource }>(items: T[]) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.source.category).filter(Boolean) as string[])).sort(),
    [items],
  );
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((i) =>
      (!category || i.source.category === category) &&
      (!s || i.source.title.toLowerCase().includes(s) || i.source.topics.some((t) => t.toLowerCase().includes(s))),
    );
  }, [items, q, category]);
  const ui = items.length > 0 ? (
    <div className="flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title or topic" aria-label="Search" className="pl-9" />
      </div>
      {categories.length > 0 && (
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      )}
    </div>
  ) : null;
  return { filtered, ui, hasFilter: !!q || !!category };
}

export function MetaLine({ source }: { source: CollectionSource }) {
  const bits = [source.category, ...source.topics.slice(0, 3)].filter(Boolean);
  if (bits.length === 0) return null;
  return <p className="truncate text-xs text-muted-foreground">{bits.join(" · ")}</p>;
}

export function EmptyCollection({ title, body }: { title: string; body: string }) {
  return (
    <Card className="p-8 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button asChild><Link to="/dashboard">Add material</Link></Button>
        <Button asChild variant="outline"><Link to="/library">Open Library</Link></Button>
      </div>
    </Card>
  );
}

export function useAsyncLoad<T>(fn: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError(null);
    fn().then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) setError("Couldn't load this list. Please try again."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonce]);
  return { data, loading, error, retry: () => setNonce((n) => n + 1) };
}
