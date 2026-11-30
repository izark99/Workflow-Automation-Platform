A single breadcrumb trail from Home to the current page. The middle steps sit folded behind …; press it and they spring open sideways. Press a step and the trail after it folds away as that step becomes the current page.

Ported from Lucian UX/UI Prompt #415 "Breadcrumb" (Category: Navigation · Tags: breadcrumb, navigation, overflow, path, spring). Live demo: https://lucianlabs.dev/uxui-prompt/#415

## Use

- Markup: copy the root element with class `ux u415` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press … to open the hidden steps, then press a step in the middle
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #415 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#415 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
