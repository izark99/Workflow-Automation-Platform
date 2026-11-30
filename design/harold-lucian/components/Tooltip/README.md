A three-button toolbar. Rest on a button and a tooltip with an arrow pops out of it, showing the name and shortcut; slide to the next button and it glides along with no second wait.

Ported from Lucian UX/UI Prompt #437 "Tooltip" (Category: Alerts & Feedback · Tags: tooltip, toolbar, keyboard-shortcut, spring, micro-interaction). Live demo: https://lucianlabs.dev/uxui-prompt/#437

## Use

- Markup: copy the root element with class `ux u437` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Move the pointer slowly across the buttons. Tab focus shows it too, and Esc closes it
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #437 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#437 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
