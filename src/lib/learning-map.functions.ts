import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { NoObjectGeneratedError, generateText, Output } from "ai";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import {
  MAP_COLOR_COUNT,
  buildMapPrompt,
  buildFallbackDomains,
  computeSkillProgress,
  mapSlugify,
  type MapSourceVideo,
  type SkillStatus,
} from "@/lib/learning-map.server";

const mapSchema = z.object({
  domains: z.array(
    z.object({
      label: z.string(),
      summary: z.string(),
      skills: z.array(
        z.object({
          label: z.string(),
          summary: z.string(),
          video_ids: z.array(z.string()),
        }),
      ),
    }),
  ),
});

export type LearningMapSkill = {
  id: string;
  label: string;
  summary: string | null;
  status: SkillStatus;
  progress: number;
  question_count: number;
  mastered_count: number;
  due_count: number;
  videos: { id: string; title: string | null }[];
};

export type LearningMapDomain = {
  id: string;
  label: string;
  slug: string;
  summary: string | null;
  color_key: number;
  progress: number;
  skills: LearningMapSkill[];
};

export type LearningMapPayload = {
  domains: LearningMapDomain[];
  stats: {
    videos: number;
    questions: number;
    skills: number;
    mastered_skills: number;
    reviews: number;
    due_cards: number;
    streak: number;
    strongest: string | null;
  };
  recommendations: {
    study: { skill_id: string; label: string; domain: string; video_id: string | null } | null;
    review: { skill_id: string; label: string; domain: string; due: number } | null;
    explore: string | null;
  };
  generated: boolean;
};

// Rebuild the map from the user's videos, quiz talking points, and tags.
export const rebuildLearningMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: videos } = await supabase
      .from("videos")
      .select("id, title, channel")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    const videoRows = videos ?? [];
    if (videoRows.length === 0) return { domains: 0, skills: 0 };

    const videoIds = videoRows.map((v) => v.id);
    const { data: questions } = await supabase
      .from("questions")
      .select("id, video_id, talking_point")
      .in("video_id", videoIds);
    const { data: tags } = await supabase.from("tags").select("label").eq("user_id", userId);

    const byVideo = new Map<string, string[]>();
    for (const q of questions ?? []) {
      if (!q.talking_point) continue;
      const list = byVideo.get(q.video_id) ?? [];
      list.push(q.talking_point);
      byVideo.set(q.video_id, list);
    }

    const source: MapSourceVideo[] = videoRows.map((v) => ({
      id: v.id,
      title: v.title,
      channel: v.channel,
      talking_points: byVideo.get(v.id) ?? [],
    }));

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");
    const gateway = createLovableAiGatewayProvider(apiKey);
    const model = gateway("google/gemini-3.5-flash");

    const prompt = buildMapPrompt(source, (tags ?? []).map((t) => t.label));
    type RawMap = z.infer<typeof mapSchema>;
    let output: RawMap = { domains: [] };
    try {
      const res = await generateText({
        model,
        output: Output.object({ schema: mapSchema }),
        prompt,
      });
      output = res.output;
    } catch (error) {
      // Structured output sometimes fails; retry as plain JSON text and parse it.
      const raw = NoObjectGeneratedError.isInstance(error)
        ? (error.text ?? "")
        : (
            await generateText({
              model,
              prompt:
                prompt +
                `\n\nReturn ONLY raw JSON, no markdown fences, in this exact shape:\n{"domains":[{"label":"","summary":"","skills":[{"label":"","summary":"","video_ids":[""]}]}]}`,
            })
          ).text;
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      try {
        const parsed = JSON.parse(start >= 0 ? raw.slice(start, end + 1) : raw) as {
          domains?: unknown;
        };
        const list: unknown[] = Array.isArray(parsed.domains) ? (parsed.domains as unknown[]) : [];
        output = {
          domains: list.map((d: unknown) => {
            const o = d as Record<string, unknown>;
            const skills: unknown[] = Array.isArray(o.skills) ? (o.skills as unknown[]) : [];
            return {
              label: String(o.label ?? ""),
              summary: String(o.summary ?? ""),
              skills: (skills as unknown[]).map((s: unknown) => {
                const so = s as Record<string, unknown>;
                const ids: unknown[] = Array.isArray(so.video_ids)
                  ? (so.video_ids as unknown[])
                  : [];
                return {
                  label: String(so.label ?? ""),
                  summary: String(so.summary ?? ""),
                  video_ids: ids.map((id) => String(id)),
                };
              }),
            };
          }),
        };
      } catch {
        throw new Error("The model returned an unusable response. Try again.");
      }
    }

    const validIds = new Set(videoIds);
    let domains = (output.domains ?? [])
      .map((d) => ({
        label: (d.label ?? "").trim(),
        summary: (d.summary ?? "").trim(),
        skills: (d.skills ?? [])
          .map((s) => ({
            label: (s.label ?? "").trim(),
            summary: (s.summary ?? "").trim(),
            video_ids: (s.video_ids ?? []).filter((id) => validIds.has(id)),
          }))
          .filter((s) => s.label && s.video_ids.length > 0)
          .slice(0, 8),
      }))
      .filter((d) => d.label && d.skills.length > 0)
      .slice(0, 6);

    if (domains.length === 0) {
      console.warn("[learning-map] model returned no usable domains; using fallback grouping");
      domains = buildFallbackDomains(source);
    }
    if (domains.length === 0) throw new Error("Couldn't build a map from your library yet.");

    const keptDomainIds: string[] = [];
    let skillCount = 0;

    for (let i = 0; i < domains.length; i++) {
      const d = domains[i];
      const slug = mapSlugify(d.label);
      const { data: domainRow, error: dErr } = await supabase
        .from("map_domains")
        .upsert(
          {
            user_id: userId,
            label: d.label,
            slug,
            summary: d.summary || null,
            color_key: (i % MAP_COLOR_COUNT) + 1,
            sort_order: i,
          },
          { onConflict: "user_id,slug" },
        )
        .select("id")
        .single();
      if (dErr || !domainRow) continue;
      keptDomainIds.push(domainRow.id);

      const keptSkillIds: string[] = [];
      for (let j = 0; j < d.skills.length; j++) {
        const s = d.skills[j];
        const { data: skillRow } = await supabase
          .from("map_skills")
          .upsert(
            {
              user_id: userId,
              domain_id: domainRow.id,
              label: s.label,
              slug: mapSlugify(s.label),
              summary: s.summary || null,
              sort_order: j,
            },
            { onConflict: "domain_id,slug" },
          )
          .select("id")
          .single();
        if (!skillRow) continue;
        keptSkillIds.push(skillRow.id);
        skillCount += 1;

        await supabase.from("map_skill_links").delete().eq("skill_id", skillRow.id);
        await supabase
          .from("map_skill_links")
          .insert(s.video_ids.map((vid) => ({ skill_id: skillRow.id, video_id: vid })));
      }

      // Drop skills that no longer belong to this domain.
      const { data: staleSkills } = await supabase
        .from("map_skills")
        .select("id")
        .eq("domain_id", domainRow.id);
      const stale = (staleSkills ?? []).map((s) => s.id).filter((id) => !keptSkillIds.includes(id));
      if (stale.length > 0) await supabase.from("map_skills").delete().in("id", stale);
    }

    const { data: allDomains } = await supabase
      .from("map_domains")
      .select("id")
      .eq("user_id", userId);
    const staleDomains = (allDomains ?? [])
      .map((d) => d.id)
      .filter((id) => !keptDomainIds.includes(id));
    if (staleDomains.length > 0) {
      await supabase.from("map_domains").delete().in("id", staleDomains);
    }

    return { domains: keptDomainIds.length, skills: skillCount };
  });

// Read the map with progress computed from cards + reviews.
export const getLearningMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LearningMapPayload> => {
    const { supabase, userId } = context;
    const today = new Date().toISOString().slice(0, 10);

    const [{ data: videos }, { data: domainRows }, { data: skillRows }, { data: profile }] =
      await Promise.all([
        supabase.from("videos").select("id, title").eq("user_id", userId),
        supabase
          .from("map_domains")
          .select("id, label, slug, summary, color_key, sort_order")
          .eq("user_id", userId)
          .order("sort_order"),
        supabase
          .from("map_skills")
          .select("id, domain_id, label, summary, sort_order")
          .eq("user_id", userId)
          .order("sort_order"),
        supabase
          .from("profiles")
          .select("current_streak")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

    const videoRows = videos ?? [];
    const videoIds = videoRows.map((v) => v.id);
    const videoTitle = new Map(videoRows.map((v) => [v.id, v.title] as const));

    const { data: questions } = videoIds.length
      ? await supabase.from("questions").select("id, video_id").in("video_id", videoIds)
      : { data: [] as { id: string; video_id: string }[] };
    const questionsByVideo = new Map<string, string[]>();
    for (const q of questions ?? []) {
      const list = questionsByVideo.get(q.video_id) ?? [];
      list.push(q.id);
      questionsByVideo.set(q.video_id, list);
    }

    const { data: cardRows } = await supabase
      .from("cards")
      .select("id, question_id, status, interval, next_review_date")
      .eq("user_id", userId);
    const cards = new Map(
      (cardRows ?? [])
        .filter((c): c is typeof c & { question_id: string } => c.question_id !== null)
        .map((c) => [
        c.question_id,
        { status: c.status, interval: c.interval, next_review_date: c.next_review_date },
      ] as const),
    );
    const dueCards = (cardRows ?? []).filter((c) => c.next_review_date <= today).length;

    const cardIds = (cardRows ?? []).map((c) => c.id);
    let reviewCount = 0;
    if (cardIds.length > 0) {
      const { count } = await supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .in("card_id", cardIds);
      reviewCount = count ?? 0;
    }

    const skillIds = (skillRows ?? []).map((s) => s.id);
    const { data: links } = skillIds.length
      ? await supabase.from("map_skill_links").select("skill_id, video_id").in("skill_id", skillIds)
      : { data: [] as { skill_id: string; video_id: string }[] };
    const videosBySkill = new Map<string, string[]>();
    for (const l of links ?? []) {
      const list = videosBySkill.get(l.skill_id) ?? [];
      if (!list.includes(l.video_id)) list.push(l.video_id);
      videosBySkill.set(l.skill_id, list);
    }

    const domains: LearningMapDomain[] = (domainRows ?? []).map((d) => {
      const skills: LearningMapSkill[] = (skillRows ?? [])
        .filter((s) => s.domain_id === d.id)
        .map((s) => {
          const vids = videosBySkill.get(s.id) ?? [];
          const questionIds = vids.flatMap((v) => questionsByVideo.get(v) ?? []);
          const p = computeSkillProgress({ questionIds, cards, today });
          return {
            id: s.id,
            label: s.label,
            summary: s.summary,
            status: p.status,
            progress: p.progress,
            question_count: p.question_count,
            mastered_count: p.mastered_count,
            due_count: p.due_count,
            videos: vids.map((v) => ({ id: v, title: videoTitle.get(v) ?? null })),
          };
        });
      const progress = skills.length
        ? Math.round(skills.reduce((a, s) => a + s.progress, 0) / skills.length)
        : 0;
      return {
        id: d.id,
        label: d.label,
        slug: d.slug,
        summary: d.summary,
        color_key: d.color_key,
        progress,
        skills,
      };
    });

    const allSkills = domains.flatMap((d) => d.skills.map((s) => ({ ...s, domain: d.label })));
    const masteredSkills = allSkills.filter((s) => s.status === "mastered").length;
    const strongest = domains.length
      ? [...domains].sort((a, b) => b.progress - a.progress)[0].label
      : null;

    const reviewTarget = [...allSkills]
      .filter((s) => s.due_count > 0)
      .sort((a, b) => b.due_count - a.due_count)[0];
    const studyTarget =
      allSkills.find((s) => s.status === "recommended") ??
      [...allSkills]
        .filter((s) => s.status === "progress")
        .sort((a, b) => a.progress - b.progress)[0];
    const weakest = domains.length
      ? [...domains].sort((a, b) => a.progress - b.progress)[0].label
      : null;

    return {
      domains,
      stats: {
        videos: videoRows.length,
        questions: (questions ?? []).length,
        skills: allSkills.length,
        mastered_skills: masteredSkills,
        reviews: reviewCount,
        due_cards: dueCards,
        streak: profile?.current_streak ?? 0,
        strongest,
      },
      recommendations: {
        study: studyTarget
          ? {
              skill_id: studyTarget.id,
              label: studyTarget.label,
              domain: studyTarget.domain,
              video_id: studyTarget.videos[0]?.id ?? null,
            }
          : null,
        review: reviewTarget
          ? {
              skill_id: reviewTarget.id,
              label: reviewTarget.label,
              domain: reviewTarget.domain,
              due: reviewTarget.due_count,
            }
          : null,
        explore: weakest,
      },
      generated: domains.length > 0,
    };
  });