import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AI_MAX_PDF_EXTRACT_CHARS, capSourceText } from "@/lib/ai-limits";

// Read an uploaded PDF (already in the user's private "sources" folder),
// extract its text page by page, and save it as a learning source.
export const ingestPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ storage_path: z.string().min(3), filename: z.string().min(1).max(300) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.storage_path.startsWith(`${userId}/`)) throw new Error("Invalid file location");

    const { data: blob, error: dlErr } = await supabase.storage.from("sources").download(data.storage_path);
    if (dlErr || !blob) throw new Error("Couldn't read the uploaded PDF.");

    const { extractText, getDocumentProxy, getMeta } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    let author: string | null = null;
    let title: string | null = null;
    try {
      const meta = await getMeta(pdf);
      const info = (meta.info ?? {}) as Record<string, unknown>;
      author = typeof info.Author === "string" && info.Author.trim() ? info.Author.trim() : null;
      title = typeof info.Title === "string" && info.Title.trim() ? info.Title.trim() : null;
    } catch {
      /* metadata is optional */
    }
    const pages = (text as string[]).map((t, i) => `[[p.${i + 1}]] ${t.replace(/\s+/g, " ").trim()}`);
    const content = capSourceText(pages.join("\n\n"), AI_MAX_PDF_EXTRACT_CHARS);
    const plainLen = (text as string[]).join(" ").replace(/\s+/g, "").length;
    if (plainLen < 200) {
      throw new Error(
        "This PDF has almost no readable text (it may be a scan). Try a PDF with selectable text.",
      );
    }

    const fallbackTitle = data.filename.replace(/\.pdf$/i, "");
    const { data: row, error } = await supabase
      .from("videos")
      .insert({
        user_id: userId,
        kind: "pdf",
        youtube_url: "",
        video_id: `pdf:${crypto.randomUUID()}`,
        title: title ?? fallbackTitle,
        channel: author,
        transcript: content,
        storage_path: data.storage_path,
        page_count: totalPages,
      })
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Couldn't save the document.");
    return { video_id: row.id, title: title ?? fallbackTitle, pages: totalPages, length: content.length };
  });

// Save pasted text or a Markdown/TXT file's text (read in the browser) as a source.
// Content is stored as-is; the optional source link is metadata and is never fetched.
export const ingestText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        kind: z.enum(["text", "markdown"]),
        content: z.string(),
        title: z.string().max(300).optional(),
        source_url: z.string().max(2000).optional(),
        filename: z.string().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { validateText, validateSourceUrl, titleFromContent } = await import("@/lib/text-source");
    const err = validateText(data.content) ?? validateSourceUrl(data.source_url);
    if (err) throw new Error(err);
    const { supabase, userId } = context;
    const title = data.title?.trim() || titleFromContent(data.content, data.filename);
    const { data: row, error } = await supabase
      .from("videos")
      .insert({
        user_id: userId,
        kind: data.kind,
        youtube_url: "",
        video_id: `${data.kind === "markdown" ? "md" : "text"}:${crypto.randomUUID()}`,
        title,
        transcript: data.content,
        source_url: data.source_url?.trim() || null,
      })
      .select("id")
      .single();
    if (error || !row) throw new Error(error?.message ?? "Couldn't save this source.");
    return { video_id: row.id as string, title, length: data.content.length };
  });
