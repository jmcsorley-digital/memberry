# Memberry mascot illustrations from the character sheet

## Image model
- **Tool:** the image editor (GPT Image 2.5 Sunburst, the quality-first edit model).
- **Reference images:** yes. The character sheet is passed straight into the model as the source for every new pose, so the body, leafy crown, glasses, proportions and style carry over. The current Memberry logo can also be passed in as a second reference.
- **Transparent backgrounds:** not built into the model. The model draws the mascot on plain white and a separate step then cuts the white away, giving a real transparent PNG. Every result gets checked against both the cream and the dark-plum background so thin edges, the glasses and any white props (such as a flashcard) don't get damaged. If the cut-out fails, the mascot is redone on a solid ivory background instead.

## Rules for every mascot image
- Same raspberry-pink body, green leaves, angular dark-plum glasses, proportions and soft cartoon style as the sheet. Only the pose, expression and props change.
- No words, buttons, cards or speech bubbles drawn into the picture. Those stay as real page elements.
- Reuse an existing mascot first. Current mascots: logo, study-at-desk scene, streak flame, weekly goal, concepts learned.
- Each new image is made once, saved, and loaded from the image library. Nothing is redrawn when a page loads.

## New illustrations proposed (only where nothing existing fits)
| Spot | Pose from the sheet |
|---|---|
| Review: "You're all caught up" | Celebrating, arms up |
| Review: session or bonus round complete | Proud wink |
| Review: bonus round in progress (small, beside the counter) | Holding a flashcard |
| Library / Flashcards: empty state | Reading a book |
| Not-found / error page | Thinking, hand on chin |

Each one is shown to you before it goes into the app. You can drop any of them.

## Technical details
- Generate with `imagegen--edit_image` (`model: sunburst`, `image_paths: [user-uploads://image-7.png]`, `transparent_background: true`, square 1024). Prompt names the single pose, says "one character only, isolated, no text, no shadow label" and lists the sheet's hex palette.
- Inspect each PNG at full size on light and dark. Upload approved files with `lovable-assets` as `src/assets/memberry-<pose>.png.asset.json`. Import the pointer `.url` in each component, with `alt` text and fixed width/height to avoid layout shift.
- Save the mascot rules to project memory (design/brand) so later work follows them.
