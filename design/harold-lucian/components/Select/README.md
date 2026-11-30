Press the field and the list grows open right below it, with a check on the current value. Move with the arrow keys and the highlight bar glides along; type a letter to jump straight to items that start with it.

Ported from Lucian UX/UI Prompt #031 "Custom select listbox" (Category: Inputs & Search · Tags: select, listbox, dropdown, keyboard, typeahead). Live demo: https://lucianlabs.dev/uxui-prompt/#031

## Use

- Markup: copy the root element with class `ux u031` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the language field and pick another language. With a keyboard, open it with Enter and move with the arrow keys
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Adds a listener on `document` or `window`. Mount each instance once; in a component framework, render it once per page rather than remounting it.
- Lucian violet literals in its artwork were swapped for cyan (1 values). Other fixed colors in its artwork (avatars, category swatches, illustrations) are kept as Lucian drew them.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #031 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#031 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
