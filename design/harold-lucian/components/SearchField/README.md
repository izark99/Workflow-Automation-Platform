Type into a search field with a ⌘K hint and four suggestions pop open below, the matching letters in bold. Press ↑↓ and the selection bar springs from row to row; press Enter and the list folds away as the field fills in.

Ported from Lucian UX/UI Prompt #429 "Search autocomplete" (Category: Inputs & Search · Tags: search, autocomplete, combobox, command-k, highlight, keyboard). Live demo: https://lucianlabs.dev/uxui-prompt/#429

## Use

- Markup: copy the root element with class `ux u429` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Type “desi”, then choose with ↑↓ and Enter
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #429 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#429 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
