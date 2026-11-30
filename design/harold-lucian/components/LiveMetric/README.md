Each digit of the big number rolls on its own, so when the value changes only the digits that differ spin up or down. The trend line below shifts one step left with every new value, and switching metrics rolls the number up from zero while the line morphs into its new shape.

Ported from Lucian UX/UI Prompt #098 "Live metric with rolling digits" (Category: Widgets & Charts · Tags: kpi, odometer, sparkline, realtime, dashboard). Live demo: https://lucianlabs.dev/uxui-prompt/#098

## Use

- Markup: copy the root element with class `ux u098` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Watch the value change every few seconds. Tap Visitors, Conversion or Revenue below to switch metrics, and pause live updates with the button in the top right
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Starts its animation when it scrolls into view (IntersectionObserver).
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #098 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#098 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
