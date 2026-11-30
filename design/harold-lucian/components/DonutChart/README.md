Hover a donut slice and it slides outward and thickens while the center switches to that category’s amount and share. Click a slice or legend item and it drops out as the remaining slices share its angle and close the circle again, with the total rolling along.

Ported from Lucian UX/UI Prompt #097 "Donut that re-splits" (Category: Widgets & Charts · Tags: chart, donut, legend, filter, hover). Live demo: https://lucianlabs.dev/uxui-prompt/#097

## Use

- Markup: copy the root element with class `ux u097` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Hover a donut slice or a legend item below. Click to remove that category or bring it back
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.
- Lucian violet literals in its artwork were swapped for cyan (1 values). Other fixed colors in its artwork (avatars, category swatches, illustrations) are kept as Lucian drew them.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #097 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#097 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
