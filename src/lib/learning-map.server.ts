// Pure helpers + prompt building for the personalized learning map.
// Kept out of *.functions.ts so server-function splitting stays safe.

export const MAP_COLOR_COUNT = 6;

export type SkillStatus = "mastered" | "progress" | "review" | "recommended" | "new";

export function mapSlugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export type MapSourceVideo = {
  id: string;
  title: string | null;
  channel: string | null;
  talking_points: string[];
};

export function buildMapPrompt(videos: MapSourceVideo[], tagLabels: string[]): string {
  const catalogue = videos
    .map((v, i) => {
      const points = v.talking_points.slice(0, 8).join("; ") || "(no quiz yet)";
      return `${i + 1}. id=${v.id}\n   title: ${v.title ?? "Untitled"}\n   channel: ${v.channel ?? "unknown"}\n   key points: ${points}`;
    })
    .join("\n");

  return `You are building a personalized learning map for someone who studies via YouTube.

Group their library into a small, calm curriculum: 3 to 6 MAJOR DOMAINS (broad areas of learning), each with 2 to 8 SKILLS (specific, teachable capabilities).

Rules:
- Domains are broad areas a person would describe as a subject, e.g. "Channel Growth", "Monetization", "Productivity", "Health".
- Skills are concrete and demonstrable, e.g. "Thumbnail testing", "Pricing a digital offer". 2-5 words, Title Case.
- Every skill must list the video ids it came from, using the exact id strings given below. Never invent ids.
- Every video must appear under at least one skill.
- "summary" is one short sentence (max 20 words) explaining what the domain or skill covers.
- Prefer reusing the learner's existing topic vocabulary where it fits: ${tagLabels.length ? tagLabels.join(", ") : "(none yet)"}.
- Do not create more than 6 domains. Fewer, clearer domains are better than many thin ones.

Library:
${catalogue}`;
}

export type SkillProgressInput = {
  questionIds: string[];
  cards: Map<string, { status: string; interval: number; next_review_date: string }>;
  today: string;
};

export type FallbackDomain = {
  label: string;
  summary: string;
  skills: { label: string; summary: string; video_ids: string[] }[];
};

// Deterministic grouping used when the model returns nothing usable.
export function buildFallbackDomains(videos: MapSourceVideo[]): FallbackDomain[] {
  const groups = new Map<string, MapSourceVideo[]>();
  for (const v of videos) {
    const key = (v.channel ?? "").trim() || "My Library";
    const list = groups.get(key) ?? [];
    list.push(v);
    groups.set(key, list);
  }
  return [...groups.entries()].slice(0, 6).map(([label, vids]) => ({
    label,
    summary: "Grouped automatically from your saved videos.",
    skills: vids.slice(0, 8).map((v) => ({
      label: (v.title ?? "Untitled video").slice(0, 60),
      summary: v.talking_points[0] ?? "",
      video_ids: [v.id],
    })),
  }));
}

type _UnusedSkillProgressInput = {
  questionIds: string[];
  cards: Map<string, { status: string; interval: number; next_review_date: string }>;
  today: string;
};

export type SkillProgress = {
  status: SkillStatus;
  question_count: number;
  mastered_count: number;
  due_count: number;
  started_count: number;
  progress: number;
};

export function computeSkillProgress(input: SkillProgressInput): SkillProgress {
  const { questionIds, cards, today } = input;
  const total = questionIds.length;
  let mastered = 0;
  let due = 0;
  let started = 0;
  for (const qid of questionIds) {
    const card = cards.get(qid);
    if (!card) continue;
    started += 1;
    if (card.status === "review" && card.interval >= 21) mastered += 1;
    if (card.next_review_date <= today) due += 1;
  }
  let status: SkillStatus;
  if (total === 0) status = "new";
  else if (started === 0) status = "recommended";
  else if (mastered === total) status = "mastered";
  else if (due > 0) status = "review";
  else status = "progress";

  return {
    status,
    question_count: total,
    mastered_count: mastered,
    due_count: due,
    started_count: started,
    progress: total === 0 ? 0 : Math.round((mastered / total) * 100),
  };
}