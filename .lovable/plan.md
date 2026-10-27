# Learning Map: shared categories + left-to-right tree

## What changes for you
- The map stops branching by creator/channel. Branches come from the same Categories and Topic tags you see in Library.
- Layout becomes a left-to-right tree: Category, then Topics, then Concepts (Concepts only where there's enough material). The central "You" circle and the circular layout are removed.
- Changing a source's category or tags in Library shows up on the map next time you open it. No second organizing step.
- Sources with no category go into an "Uncategorized" group with an "Organize" button.

## Tree and interaction
- Rounded nodes with short labels, thin curved connectors, the same horizontal spacing at every level, and a clear highlight on the selected node.
- Expand/collapse per branch. Large libraries start with Categories and Topics shown and Concepts collapsed.
- Pan, zoom and "Fit to view" stay. On mobile you scroll sideways and labels keep a readable size.
- New category selector built from the Library's category list. "All categories" shows one horizontal lane per category. The existing status filters stay.
- The List view stays and shows the same hierarchy and filters.

## Node details
- A compact side panel (a drawer on mobile) shows the name, a short description when one exists, related sources with creator and title linking to their study packs, review stats, and "Review this topic" when there are due items.

## Progress and recommendations
- Progress per category and topic is pooled from its study items, and each item counts once even when it's linked to several nodes. It uses the same FSRS mastery measure as the rest of the app.
- Owning more sources never raises mastery. Nodes with no review history show "Not practiced yet".
- "Strongest area" and recommendations name categories or topics, and only suggest real actions, such as reviewing due cards in a topic.

## Refresh
- Categories and topics are read live from Library data, so no rebuild is needed for them.
- AI only adds Concepts under existing topics, grounded in source content. It never changes categories or tags. Concepts refresh after imports and reclassification using the existing processing steps, and by the manual "Refresh" button. Nothing refreshes on page visits.
- No sources, tags, cards, reviews or progress are deleted. Loading, empty, sparse and error states explain what needs organizing.

## Technical details
- Source of truth: `videos.category` (fixed `CATEGORIES` in `src/lib/classification.ts`, using the label as its id) plus `video_tags`/`tags`. A new pure builder in `src/lib/learning-map-tree.ts` produces Category, Topic and Concept nodes, deduplicated item sets per node, and an uncategorized bucket.
- Concepts reuse `map_skills` and `map_skill_links`. `map_domains` rows are re-keyed to category labels. Rebuild prompts are limited to one category or topic, with validation that rejects unknown categories or tags. Old creator-named domains are cleaned up by refresh. Skill and link rows are only deleted when stale, and no study data is touched.
- `getLearningMap` returns the tree plus per-node item IDs. Progress is aggregated over unique question and card IDs via `computeSkillProgress`.
- `learning-map-canvas.tsx` is rewritten as a layered tidy-tree layout with cubic connectors, collapse state, and the existing pan/zoom code. `map.tsx` gets the category selector, the details drawer and the list view.
- Tests cover: shared category ids, no creator branches, multiple sources merging into one topic, uncategorized handling, deduplicated progress, and "Not practiced yet". Playwright checks desktop and mobile, filters, expand, fit, list, and links.

## Limitations
- Concept quality depends on the AI and on there being enough text. Sparse topics will honestly show no concepts.
