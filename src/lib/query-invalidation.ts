import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Cache keys refreshed whenever the app signals that study data changed. */
export const STUDY_DATA_KEYS = [["dashboard"], ["library"], ["collection"], ["review-due-count"]] as const;

/** Bridges existing window change events to the query cache; clears it on sign-out. */
export function useStudyCacheSync() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => {
      for (const queryKey of STUDY_DATA_KEYS) void queryClient.invalidateQueries({ queryKey: [...queryKey] });
    };
    window.addEventListener("yu:refresh", refresh);
    window.addEventListener("memberry:library-changed", refresh);
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") queryClient.clear();
    });
    return () => {
      window.removeEventListener("yu:refresh", refresh);
      window.removeEventListener("memberry:library-changed", refresh);
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);
}
