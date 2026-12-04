// Daily intake: moves library items (quiz questions + flashcards) that aren't
// in review yet into the review list, a few per day.
import { DEFAULT_DAILY_GOAL, intakeAllowance } from "./review-session";
import { loadExcluded } from "./review-exclusions";

export type Candidate = { kind: "question" | "flashcard"; id: string; sourceId: string; sourceCreatedAt: string };

export const DEFAULT_NEW_PER_DAY = 10;

export function intakeRemaining(perDay: number, addedToday: number): number {
  return Math.max(0, Math.min(50, perDay) - addedToday);
}

// Oldest sources first, round-robin across sources so one source doesn't dominate.
export function pickIntake(candidates: Candidate[], limit: number): Candidate[] {
  if (limit <= 0) return [];
  const groups = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const g = groups.get(c.sourceId) ?? [];
    g.push(c);
    groups.set(c.sourceId, g);
  }
  const ordered = [...groups.values()].sort((a, b) => a[0].sourceCreatedAt.localeCompare(b[0].sourceCreatedAt));
  const out: Candidate[] = [];
  let i = 0;
  while (out.length < limit && ordered.some((g) => g.length > i)) {
    for (const g of ordered) {
      if (g[i]) out.push(g[i]);
      if (out.length >= limit) break;
    }
    i++;
  }
  return out;
}

// Works with the browser client (RLS) or the admin client (filtered by userId).
export async function loadCandidates(client: any, userId: string, sourceId?: string, deckId?: string): Promise<Candidate[]> {
  let qq = client.from("questions").select("id, video_id, videos!inner(created_at, user_id)").eq("videos.user_id", userId);
  if (sourceId) qq = qq.eq("video_id", sourceId);
  let fq = client.from("flashcards").select("id, deck_id, flashcard_decks!inner(video_id, created_at)").eq("user_id", userId);
  if (sourceId) fq = fq.eq("flashcard_decks.video_id", sourceId);
  if (deckId) fq = fq.eq("deck_id", deckId);
  const [q, f, c, ex] = await Promise.all([
    deckId ? Promise.resolve({ data: [] }) : qq,
    fq,
    client.from("cards").select("question_id, flashcard_id").eq("user_id", userId),
    loadExcluded(client, userId),
  ]);
  // Items already in review, or removed from review, aren't candidates.
  const haveQ = new Set<string>([...(c.data ?? []).map((r: any) => r.question_id).filter(Boolean), ...ex.questions]);
  const haveF = new Set<string>([...(c.data ?? []).map((r: any) => r.flashcard_id).filter(Boolean), ...ex.flashcards]);
  const out: Candidate[] = [];
  for (const r of q.data ?? []) {
    if (!haveQ.has(r.id)) out.push({ kind: "question", id: r.id, sourceId: r.video_id, sourceCreatedAt: r.videos?.created_at ?? "" });
  }
  for (const r of f.data ?? []) {
    if (!haveF.has(r.id)) {
      const d = r.flashcard_decks;
      out.push({ kind: "flashcard", id: r.id, sourceId: d?.video_id ?? `deck:${r.deck_id}`, sourceCreatedAt: d?.created_at ?? "" });
    }
  }
  return out;
}

export async function countAddedToday(client: any, userId: string): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count } = await client
    .from("cards")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", start.toISOString());
  return count ?? 0;
}

export async function insertCards(client: any, userId: string, picks: Candidate[]): Promise<number> {
  if (picks.length === 0) return 0;
  const today = new Date().toISOString().slice(0, 10);
  const rows = picks.map((p) => ({
    user_id: userId,
    question_id: p.kind === "question" ? p.id : null,
    flashcard_id: p.kind === "flashcard" ? p.id : null,
    ease_factor: 2.5,
    interval: 0,
    next_review_date: today,
    due_at: new Date().toISOString(),
    status: "new",
  }));
  const { error } = await client.from("cards").insert(rows);
  if (error) throw error;
  return rows.length;
}

/** Daily top-up. `extra` adds on top of today's allowance (e.g. "Add 10 now"). */
export async function replenish(
  client: any,
  userId: string,
  perDay: number,
  opts: { extra?: number; sourceId?: string; deckId?: string; all?: boolean; dailyGoal?: number; dueCount?: number } = {},
) {
  const candidates = await loadCandidates(client, userId, opts.sourceId, opts.deckId);
  let limit: number;
  if (opts.all) limit = candidates.length;
  else if (opts.extra) limit = opts.extra;
  else {
    const addedToday = await countAddedToday(client, userId);
    let dueCount: number;
    if (opts.dueCount !== undefined) {
      dueCount = opts.dueCount;
    } else {
      const { count } = await client
        .from("cards")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .lte("due_at", new Date().toISOString());
      dueCount = count ?? 0;
    }
    limit = intakeAllowance(perDay, addedToday, dueCount, opts.dailyGoal ?? DEFAULT_DAILY_GOAL);
  }
  const picks = pickIntake(candidates, limit);
  const added = await insertCards(client, userId, picks);
  return { added, remaining: candidates.length - added };
}
