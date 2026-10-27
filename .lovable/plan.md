# Learning Map — Pass 1: layout and interaction

Goal: a readable, staggered, left-to-right learning tree in the style of the reference image, built from the same Library categories, topics and concepts already in use. Nothing about the data, AI generation or review scheduling changes. Pass 2 (dashed links between related topics) is only outlined here and will not be built yet.

## What you will see

- **Bigger map, compact header.** The four large summary cards go away. The title, source and topic counts, and "Refresh concepts" sit in one compact line. The category picker, status filters (All / Practiced / Needs review, plus the existing statuses) and Map/List switch sit in one toolbar. Secondary stats and suggested next steps move below the map.
- **Staggered tree.** Categories on the left as larger colored pills. Topics branch to the right as white rounded nodes, and concepts extend further right. Siblings are offset slightly left and right so branches feel natural. Each category gets its own band with clear spacing between bands.
- **Styling.** Warm cream canvas with a subtle dotted grid. Soft color per category (taken from existing theme colors, so dark mode still works). Small round icon badge on each node. Restrained shadows. Raspberry outline on the selected node. Labels can wrap to two lines instead of being cut off.
- **Real status only.** A small check badge for practiced items and an "N due" chip where items are actually due. Status always comes with a text label or icon, never color alone. No percentages, locks or made-up progress.
- **Connectors.** Solid, smooth curves from each item to the one it belongs under, in the category's color. No arrowheads, since these show grouping, not a required order. A small legend sits in the corner.
- **Large branches.** At first you see categories and their topics. Concepts appear when you expand a topic. A branch with many items shows the first several plus a clearly labeled "Show N more" node.
- **Selection.** Clicking (or pressing Enter) on a node outlines it and its direct branch and gently fades the rest, which stays readable. A compact detail strip below the map shows the category, number of sources, items due, related sources, "Open study pack" and "Review topic" when there is something to review. Selecting never runs AI and never moves the map.
- **Pan, zoom and Fit.** Drag and wheel panning, ctrl/pinch zoom, and +/– buttons with the current zoom percentage. "Fit" now frames what is actually visible. The map fits itself on first load and when you change the category, not after other clicks. Choosing a category zooms to that branch. "All categories" never shrinks text below a readable size; you pan to see the rest.
- **Stability.** The same data always produces the same layout. Expanded branches, selection, pan and zoom are kept when you select, filter by status or refresh. New concepts slot in without the whole map jumping.
- **List view.** The same hierarchy, filters and source actions, with full keyboard support.
- **Mobile.** The map height leaves the page scrollable; single-finger drag pans the map only inside it. Labels stay full size. Details open in the existing bottom sheet. The Ask Memberry button stays clear of the zoom controls.

## Technical details

- **Layout engine:** replace `layoutTree` in `src/components/learning-map-canvas.tsx` with a pure deterministic tidy-tree layout in a new `src/lib/learning-map-layout.ts`, with no new graph library:
  - Columns by depth with a small, deterministic x-stagger per sibling index.
  - Node heights measured from label length (one or two lines) and packed with no overlap.
  - Parents centred on their children, with a minimum gap between category bands.
  - Siblings sorted by a stable key (label, then id).
  - Children past a threshold collapse into a "show more" placeholder node, tracked per parent in state.
  - Returns the node boxes, the connector paths and the overall bounds of what is visible.
- **Connectors:** cubic curves leave from each node's right edge and enter the child's left edge. Siblings fan out vertically to keep connectors from crossing, and no connector passes through a node because the columns don't overlap.
- **Canvas:** keep the existing custom pan and zoom code (it already handles wheel and pinch correctly). Add:
  - a fit computed from the layout bounds, or from the selected category's bounds;
  - zoom clamped to a readable minimum;
  - an explicit "auto-fit" trigger only on mount and on category change;
  - arrow-key and Tab focus between nodes, with a visible focus ring;
  - `touch-action` that allows page scrolling outside the canvas.
- **Highlight:** compute the selected node's ancestors and direct children, and lower the opacity of everything else.
- **Page (`map.tsx`):** compact toolbar, detail strip below the map on desktop (bottom sheet on mobile kept), stats and recommendations moved below. Existing loaders, filters, List view and links stay the same.
- **Tests:** add `src/lib/learning-map-layout.test.ts` covering:
  - same input produces the same positions;
  - no node boxes overlap;
  - branches of uneven size;
  - long labels wrap to two lines;
  - "show more" kicks in past the threshold;
  - fit bounds cover only visible nodes.
- **Verification:** run Playwright on desktop and mobile with your real Library (one category, all categories, a large expanded branch, uncategorized items, status filters, select, expand, pan, zoom, Fit, List view). Confirm "Open study pack" and "Review topic" go to the correct pages, and that no learning data changed.

## Pass 2 (later, not built now)

Saved, AI-suggested "related topic" links between concepts, based on the sources and using stable concept ids. They never change categories and appear as dashed lines that stay mostly hidden until a related node is selected. Each link can be inspected ("why related") and dismissed. They are generated only when you ask, not on every page visit.
