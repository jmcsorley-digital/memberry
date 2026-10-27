import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { slugify } from "@/lib/classification";
import { mergeLinks } from "@/lib/taxonomy";

// Category/topic edits for the signed-in person. RLS scopes every query to their rows;
// sources and study packs are never deleted here.

const label = z.string().trim().min(1, "Name can't be empty").max(48, "Keep it under 48 characters");
const id = z.string().uuid();

type Ctx = { supabase: any; userId: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function ownCategory({ supabase, userId }: Ctx, catId: string) {
  const { data } = await supabase.from("categories").select("id, label").eq("id", catId).eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("Category not found");
  return data as { id: string; label: string };
}
async function ownTag({ supabase, userId }: Ctx, tagId: string) {
  const { data } = await supabase.from("tags").select("id, label").eq("id", tagId).eq("user_id", userId).maybeSingle();
  if (!data) throw new Error("Topic not found");
  return data as { id: string; label: string };
}

export const createCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ label }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const slug = slugify(data.label);
    if (!slug) throw new Error("Use letters or numbers in the name");
    const { data: row, error } = await supabase.from("categories")
      .insert({ user_id: userId, label: data.label, slug, sort_order: 200 }).select("id").single();
    if (error) throw new Error(error.code === "23505" ? "You already have that category" : "Couldn't create the category");
    return { id: row.id };
  });

export const renameCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id, label }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const cat = await ownCategory(context, data.id);
    if (cat.label === data.label) return { ok: true };
    const { error } = await supabase.from("categories").update({ label: data.label, slug: slugify(data.label) }).eq("id", cat.id);
    if (error) throw new Error(error.code === "23505" ? "You already have that category" : "Couldn't rename the category");
    const { error: vErr } = await supabase.from("videos").update({ category: data.label }).eq("user_id", userId).eq("category", cat.label);
    if (vErr) throw new Error("Renamed, but some sources didn't update. Try again.");
    await supabase.from("map_domains").update({ label: data.label, slug: slugify(data.label) }).eq("user_id", userId).eq("slug", slugify(cat.label));
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const cat = await ownCategory(context, data.id);
    // Sources stay; they just become Uncategorized (marked manual so AI won't silently refile them).
    const { data: moved, error: vErr } = await supabase.from("videos")
      .update({ category: null, category_source: "manual" }).eq("user_id", userId).eq("category", cat.label).select("id");
    if (vErr) throw new Error("Couldn't update affected sources");
    await supabase.from("map_domains").delete().eq("user_id", userId).eq("slug", slugify(cat.label));
    const { error } = await supabase.from("categories").delete().eq("id", cat.id);
    if (error) throw new Error("Couldn't delete the category");
    return { sources: (moved ?? []).length };
  });

export const createTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ label, category_id: id.nullable().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.category_id) await ownCategory(context, data.category_id);
    const slug = slugify(data.label);
    if (!slug) throw new Error("Use letters or numbers in the name");
    const { data: row, error } = await supabase.from("tags")
      .insert({ user_id: userId, label: data.label, slug, category_id: data.category_id ?? null }).select("id").single();
    if (error) throw new Error(error.code === "23505" ? "You already have that topic" : "Couldn't create the topic");
    return { id: row.id };
  });

export const renameTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id, label }).parse(i))
  .handler(async ({ data, context }) => {
    const tag = await ownTag(context, data.id);
    const { error } = await context.supabase.from("tags").update({ label: data.label, slug: slugify(data.label) }).eq("id", tag.id);
    if (error) throw new Error(error.code === "23505" ? "Another topic already has that name — merge them instead" : "Couldn't rename the topic");
    return { ok: true };
  });

export const moveTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id, category_id: id.nullable() }).parse(i))
  .handler(async ({ data, context }) => {
    const tag = await ownTag(context, data.id);
    if (data.category_id) await ownCategory(context, data.category_id);
    const { error } = await context.supabase.from("tags").update({ category_id: data.category_id }).eq("id", tag.id);
    if (error) throw new Error("Couldn't move the topic");
    return { ok: true };
  });

export const deleteTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id }).parse(i))
  .handler(async ({ data, context }) => {
    const tag = await ownTag(context, data.id);
    // Only the topic label and its links go; sources and study packs stay.
    const { error } = await context.supabase.from("tags").delete().eq("id", tag.id);
    if (error) throw new Error("Couldn't delete the topic");
    return { ok: true };
  });

export const mergeTopics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ from_id: id, into_id: id }).refine((v) => v.from_id !== v.into_id, "Pick a different topic").parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    await ownTag(context, data.from_id);
    await ownTag(context, data.into_id);
    const { data: links, error } = await supabase.from("video_tags").select("video_id, tag_id, source").in("tag_id", [data.from_id, data.into_id]);
    if (error) throw new Error("Couldn't read topic links");
    const add = mergeLinks(links ?? [], data.from_id, data.into_id);
    if (add.length) {
      const { error: iErr } = await supabase.from("video_tags").upsert(add, { onConflict: "video_id,tag_id", ignoreDuplicates: true });
      if (iErr) throw new Error("Couldn't move sources to the merged topic");
    }
    await supabase.from("map_skills").update({ tag_id: data.into_id }).eq("tag_id", data.from_id);
    const { error: dErr } = await supabase.from("tags").delete().eq("id", data.from_id);
    if (dErr) throw new Error("Merged links, but couldn't remove the old topic");
    return { moved: add.length };
  });
