# Remaining onboarding illustrations

Create three new Memberry illustrations and place them in the onboarding steps.

## Illustrations
1. **Your rhythm**: Memberry holding the flashcard, standing next to a pink wall calendar with check marks on the days.
2. **Appearance**: Memberry reading the green book, with a soft yellow sun on one side and a lavender crescent moon with small sparkles on the other.
3. **Interests**: Memberry reading the green book, surrounded by four round topic symbols (sprout, light bulb, bar chart, globe) joined by dashed lines.

Every picture keeps the established character: broad pink raspberry lobes, deep-magenta arms and legs, angular dark-plum glasses, a compact olive-green crown and soft flat cartoon shading. There is no text in the art and the background is transparent.

## Approach
- Each picture is made with the image editor (GPT Image 2.5 Sunburst), starting from the existing approved mascot pose: the flashcard pose for step 1 and the reading pose for steps 3 and 4. The editor accepts reference images but can't produce transparency on its own, so each picture is generated on white and the background is then removed.
- Each result is checked against the character before it's used. If one drifts (wrong glasses, a glossy 3D look, extra text), it gets regenerated.
- Copies are saved in Files under `mascots/` for reuse.

## Technical details
- Store each image as an app asset pointer in `src/assets/` (`memberry-rhythm-calendar`, `memberry-reading-sun-moon`, `memberry-reading-topics`).
- Update the `ART` list in `src/routes/_authenticated/onboarding.tsx` so steps 1, 3 and 4 use the new images. Step 2 keeps the envelope picture.
- Check all four steps on desktop with screenshots.
