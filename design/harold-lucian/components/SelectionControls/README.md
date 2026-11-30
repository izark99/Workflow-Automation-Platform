The three basic selection controls, tuned to feel good. The checkbox bounces as its check draws in, the radio dot springs over to the other option, and the switch thumb stretches while you press it before gliding across.

Ported from Lucian UX/UI Prompt #433 "Checkbox, radio and switch" (Category: Toggles & Pickers · Tags: checkbox, radio, switch, toggle, spring, micro-interaction). Live demo: https://lucianlabs.dev/uxui-prompt/#433

## Use

- Markup: copy the root element with class `ux u433` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Tap all three. Tab, Space and the arrow keys work too
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #433 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#433 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
