Scrub along the line and it splits into color to the left of the cursor and grey to the right, while the price, change and date at the top switch to that point. Dropping below the starting point turns the line and area red; let go and the cursor returns to now, and changing the period morphs the line into its new shape.

Ported from Lucian UX/UI Prompt #096 "Stock line that splits as you scrub" (Category: Widgets & Charts · Tags: chart, line, scrub, stock, morph). Live demo: https://lucianlabs.dev/uxui-prompt/#096

## Use

- Markup: copy the root element with class `ux u096` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Sweep the mouse across the chart or drag with a finger. Change the period with 1D·1W·1M·1Y below. On a keyboard, use ←/→ on the chart
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #096 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#096 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
