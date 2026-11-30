While an article card loads, bones in the exact place and size of the real content shimmer to hold the space; when it arrives, the image, title and author fade in over them one after another. The button below loads it again.

Ported from Lucian UX/UI Prompt #439 "Skeleton card" (Category: Loading & Progress · Tags: skeleton, loading, shimmer, placeholder, crossfade, card). Live demo: https://lucianlabs.dev/uxui-prompt/#439

## Use

- Markup: copy the root element with class `ux u439` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the refresh button below to load it again
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #439 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#439 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
