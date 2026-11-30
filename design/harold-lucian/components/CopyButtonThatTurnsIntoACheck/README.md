Copies the install command in one go. Press it and the stacked-squares icon is redrawn as a check, a gleam passes over the command, and a “Copied” bubble pops up.

Ported from Lucian UX/UI Prompt #008 "Copy button that turns into a check" (Category: Buttons · Tags: button, copy, clipboard, tooltip, code). Live demo: https://lucianlabs.dev/uxui-prompt/#008

## Use

- Markup: copy the root element with class `ux u008` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the copy icon on the right, or switch package managers first
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #008 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#008 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
