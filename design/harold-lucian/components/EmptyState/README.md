The first screen of an empty workspace. An empty folder bobs gently in the air; press “Create first project” and a document drops into the folder, the folder bounces and sparkles burst.

Ported from Lucian UX/UI Prompt #440 "First-run empty state" (Category: Empty & Error States · Tags: empty-state, onboarding, illustration, first-run, cta, spring). Live demo: https://lucianlabs.dev/uxui-prompt/#440

## Use

- Markup: copy the root element with class `ux u440` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press “Create first project”
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #440 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#440 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
