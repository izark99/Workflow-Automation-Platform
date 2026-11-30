An app sidebar with icons and labels. Pick an item and the highlight springs over to it; press the round button on the edge and the width bounces down to an icon-only rail as the labels melt away.

Ported from Lucian UX/UI Prompt #417 "Collapsible sidebar" (Category: Navigation · Tags: sidebar, rail, collapsible, navigation, spring). Live demo: https://lucianlabs.dev/uxui-prompt/#417

## Use

- Markup: copy the root element with class `ux u417` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press a few items, then collapse and expand with the round button on the right edge
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Lucian violet literals in its artwork were swapped for cyan (1 values). Other fixed colors in its artwork (avatars, category swatches, illustrations) are kept as Lucian drew them.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #417 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#417 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
