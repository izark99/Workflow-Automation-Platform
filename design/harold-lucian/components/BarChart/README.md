Switch between week, month and year and the bars don’t regrow; their count, width and height carry over into the new shape while the axis numbers and average line move along. Sweep across the bars and only the one under you darkens while the big number and tooltip switch to its value and change from the previous one.

Ported from Lucian UX/UI Prompt #095 "Bar chart that changes shape" (Category: Widgets & Charts · Tags: chart, bar, morph, tooltip, scrub). Live demo: https://lucianlabs.dev/uxui-prompt/#095

## Use

- Markup: copy the root element with class `ux u095` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Move the mouse or sweep a finger across the bars. Click a bar to pin it, and switch the period with W·M·Y in the top right. On a keyboard, use ←/→ on the bars
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #095 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#095 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
