import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { loadDueReviewCount } from "@/lib/review-due";

export function useReviewDueCount() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["review-due-count"],
    queryFn: () => loadDueReviewCount(supabase),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    const refresh = () => { void queryClient.invalidateQueries({ queryKey: ["review-due-count"] }); };
    window.addEventListener("yu:refresh", refresh);
    return () => window.removeEventListener("yu:refresh", refresh);
  }, [queryClient]);
  return query.isFetching || query.isError ? undefined : query.data;
}