Every few seconds a new order slides in at the top of an order table and glows briefly as the rows below glide down. Press the Amount or Time header and the rows slide past each other into the new order while the sort arrow spins. Press Pause at the top and new orders just pile up; resume and “N new orders” come in all at once.

Ported from Lucian UX/UI Prompt #227 "Live table with incoming orders" (Category: Data Motion · Tags: data-table, realtime, sorting, dashboard, orders). Live demo: https://lucianlabs.dev/uxui-prompt/#227

## Use

- Markup: copy the root element with class `ux u227` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the Amount header to sort, and pause the stream
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Starts its animation when it scrolls into view (IntersectionObserver).

## Keep

- The license line `<!-- Lucian UX/UI Prompt #227 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#227 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
