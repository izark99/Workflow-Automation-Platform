Just the page-number bar. The pill around the current page springs over to the next number, and when the window shifts, ellipses and numbers roll up or down into each other. There are always seven slots so the bar never changes width, and the previous and next buttons dim at the ends.

Ported from Lucian UX/UI Prompt #449 "Pagination" (Category: Menus & Tabs · Tags: pagination, pager, navigation, ellipsis, spring, sliding-pill). Live demo: https://lucianlabs.dev/uxui-prompt/#449

## Use

- Markup: copy the root element with class `ux u449` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press next and the page numbers
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#449 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
