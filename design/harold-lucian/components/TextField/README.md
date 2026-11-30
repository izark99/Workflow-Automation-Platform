A single email field walks through its states. Tap it and the border glows softly; pause with a malformed address and it shakes its head as a red hint slides down; fix it and a green check pops out.

Ported from Lucian UX/UI Prompt #434 "Input states" (Category: Forms & Input · Tags: input, validation, error, success, shake, form-field). Live demo: https://lucianlabs.dev/uxui-prompt/#434

## Use

- Markup: copy the root element with class `ux u434` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Type part of an email and pause, then finish it
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #434 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#434 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
