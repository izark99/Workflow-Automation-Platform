Drag files in and the dashed border starts marching as the area grows; each dropped file fills its own progress bar in the list below. Finished files draw a check, and failed ones can be retried.

Ported from Lucian UX/UI Prompt #032 "Drag-and-drop upload" (Category: Inputs & Search · Tags: upload, dropzone, drag-drop, progress, file). Live demo: https://lucianlabs.dev/uxui-prompt/#032

## Use

- Markup: copy the root element with class `ux u032` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Drop files in or press the area to choose them. Try Retry on the failed file too
- Footprint: a fixed stage (tall). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.
- Lucian violet literals in its artwork were swapped for cyan (2 values). Other fixed colors in its artwork (avatars, category swatches, illustrations) are kept as Lucian drew them.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #032 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#032 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
