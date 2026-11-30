A dialog that asks once more before a delete you can’t undo. Press Delete and the trash can’s lid flips open, a document drops in, the lid snaps shut, and the dialog gently goes away.

Ported from Lucian UX/UI Prompt #436 "Delete confirmation" (Category: Alerts & Feedback · Tags: modal, dialog, confirm, destructive, trash, micro-interaction). Live demo: https://lucianlabs.dev/uxui-prompt/#436

## Use

- Markup: copy the root element with class `ux u436` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press Delete. Cancel or Esc also closes it
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #436 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#436 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
