Press a tab and the black pill stretches and glides over to it, while the list below slides in row by row from the direction you moved.

Ported from Lucian UX/UI Prompt #039 "Sliding pill tabs" (Category: Menus & Tabs · Tags: tabs, segmented, pill, slide, stagger). Live demo: https://lucianlabs.dev/uxui-prompt/#039

## Use

- Markup: copy the root element with class `ux u039` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the tabs back and forth. With a keyboard, use the left and right arrow keys
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Lucian violet literals in its artwork were swapped for cyan (4 values). Other fixed colors in its artwork (avatars, category swatches, illustrations) are kept as Lucian drew them.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
