## Goal

A `/map` page that turns the user's videos, tags, quizzes and review history into a calm, structured, radial learning map: profile at the center, 4–6 major branches, skills inside each, progress states, and a recommended-next-step panel.

## Data model

Today the app has: `videos`, `tags`, `video_tags`, `questions`, `cards`, `reviews`, `profiles`. Tags are flat, and there is no notion of a "domain" above tags or a "skill" below them. Two new tables (per-user, RLS by `user_id`, with grants):

- `map_domains` — `id, user_id, label, slug, color_key, summary, sort_order, created_at, updated_at`
  A major branch, e.g. "Channel Growth". Colors come from a fixed pastel token set, assigned round-robin.
- `map_skills` — `id, user_id, domain_id, label, summary, sort_order, created_at, updated_at`
  A child skill, e.g. "Thumbnail testing".
- `map_skill_links` — `skill_id, video_id, question_id (nullable)`
  Ties each skill to the source videos and, where possible, specific questions. This is what makes progress computable and lets us highlight "the path that led to this skill".
- Optional `map_domain_tags` — `domain_id, tag_id` so existing tags roll up into domains.

Progress is computed at read time, not stored:
- skill mastery = share of linked questions whose card has `status = 'review'` and `interval >= 21`
- needs review = linked card with `next_review_date <= today`
- in progress = has cards but not mastered
- recommended = linked to a video with no cards created yet
- not explored = video/tag present, zero questions answered

## Map builder (AI)

New `src/lib/learning-map.functions.ts`:
- `rebuildLearningMap()` — server fn (auth middleware). Loads the user's tags, video titles/channels, and question `talking_point` values (cheap text, no transcripts). One Gemini Flash call via the AI gateway returns a JSON hierarchy: 4–6 domains, each with 3–8 skills, each skill referencing the video ids / talking points it came from. Result is upserted by slug so existing rows keep their ids and the map stays stable as it grows.
- `getLearningMap()` — returns domains, skills, link counts and computed progress in a single payload.

Triggering: called at the end of the add-video flow (fire-and-forget, after tagging), plus a manual "Refresh map" button on the page. Never on page load.

## The map UI

New route `src/routes/_authenticated/map.tsx`, sidebar entry "Learning Map" under Learn.

Layout: map canvas on the left (~2/3), context rail on the right (~1/3).

Canvas — custom SVG + absolutely positioned nodes, no graph library:
- Center: profile node (avatar/initials, total videos, overall progress ring).
- Ring 1: domain nodes laid out radially, each in its pastel tone, with a thin progress arc and a count of skills.
- Progressive disclosure: only domains show initially. Selecting one collapses the others to small muted dots and grows that domain's skills outward along an arc, with a staggered spring animation. Breadcrumb ("You › Channel Growth") returns to the overview so the user never loses their place.
- Node states via ring/fill treatment, not extra color: mastered (filled, check), in progress (partial arc), needs review (amber dot), recommended (dashed outline), not explored (light gray outline).
- Hover: small popover with the skill summary, source video count, last reviewed date.
- Pan by drag, zoom with buttons + scroll (transform on a wrapper group), "Reset view".
- Secondary relationships: when a skill is selected, faint dotted links to related skills in other domains (shared video) — thin, low opacity, only on selection.
- View toggle: Map / List. List view is an accessible accordion of the same data (domain → skills → status), also the mobile default.
- Filters: status chips (All / Mastered / In progress / Needs review / Recommended) and a domain filter.

Context rail:
- Overall progress, skills mastered, quizzes completed, study streak (from `profiles.current_streak`), strongest area.
- "Recommended next" — 3 cards: a skill to study, a topic needing review (links to `/review`), and a suggested next video topic.
- Selected-node detail: summary, source videos (links to `/videos/$id`), question count, "Review these cards" action.

Empty state: fewer than 2 videos → an illustrative "your map grows as you add videos" preview with a single call to action, plus a short "how it grows" strip showing 1 video → 3 videos → 8 videos.

## Visual direction

Light-first, near-black text on white, soft gray surfaces. A restrained pastel set added to `src/styles.css` as tokens (`--map-1` … `--map-6`, oklch, plus dark-mode values so the existing theme toggle still works). Minimal borders, generous spacing, lucide icons, subtle motion only on expand/collapse and hover.

## Scope for v1

In: schema + builder + map page + rail + list view + filters + sidebar link + growth explainer.
Out: drag-to-rearrange, saved layouts, sharing/export, cross-user comparison, editing domains/skills by hand (a later pass), map-driven quiz generation.

## Order of work

1. Migration for the three (or four) tables with grants and RLS.
2. `learning-map.functions.ts` builder + reader.
3. Pastel tokens, map canvas component, node components.
4. Route, rail, list view, filters, empty state.
5. Hook rebuild into the add-video flow; verify end-to-end in the preview with a real account.
