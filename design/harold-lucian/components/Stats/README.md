A stats card with three big numbers split by hairlines. When it comes into view each digit rolls like an odometer and settles on its number; hover a number and it rolls around once more.

Ported from Lucian UX/UI Prompt #426 "Stats" (Category: Sections & Content · Tags: stats, odometer, count-up, numbers, social-proof). Live demo: https://lucianlabs.dev/uxui-prompt/#426

## Use

- Markup: copy the root element with class `ux u426` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Hover a number to roll it again
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Starts its animation when it scrolls into view (IntersectionObserver).

## Keep

- The license line `<!-- Lucian UX/UI Prompt #426 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#426 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
