import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Permanently deletes the signed-in user's account and all their study material. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Uploaded files in the private sources bucket.
    const paths = new Set<string>();
    const { data: vids } = await supabaseAdmin
      .from("videos")
      .select("storage_path")
      .eq("user_id", userId);
    for (const v of vids ?? []) if (v.storage_path) paths.add(v.storage_path);
    const { data: listed } = await supabaseAdmin.storage.from("sources").list(userId, { limit: 1000 });
    for (const f of listed ?? []) paths.add(`${userId}/${f.name}`);
    const owned = [...paths].filter((p) => p.startsWith(`${userId}/`));
    if (owned.length) {
      const { error } = await supabaseAdmin.storage.from("sources").remove(owned);
      if (error) {
        console.error("deleteMyAccount storage", error);
        throw new Error("Could not remove your files. Please try again.");
      }
    }

    // 2. Tables not cascaded from the auth user.
    for (const table of ["affirmations", "motivation_clips", "tags", "categories"] as const) {
      const { error } = await supabaseAdmin.from(table).delete().eq("user_id", userId);
      if (error) {
        console.error("deleteMyAccount", table, error);
        throw new Error("Could not remove your data. Please try again.");
      }
    }

    // 3. The account itself; everything else cascades.
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) {
      console.error("deleteMyAccount user", error);
      throw new Error("Could not delete your account. Please try again.");
    }
    return { ok: true };
  });
