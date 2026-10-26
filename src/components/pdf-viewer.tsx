import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function PdfViewer({ storagePath, title, page }: { storagePath: string; title: string; page?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    supabase.storage
      .from("sources")
      .createSignedUrl(storagePath, 60 * 60)
      .then(({ data }) => {
        if (!cancelled) setUrl(data?.signedUrl ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [storagePath]);
  if (!url) return <div className="h-[70vh] w-full animate-pulse rounded-lg border bg-muted" />;
  return (
    <iframe
      key={page ?? 0}
      src={`${url}#page=${page ?? 1}`}
      title={title}
      className="h-[70vh] w-full rounded-lg border"
    />
  );
}
