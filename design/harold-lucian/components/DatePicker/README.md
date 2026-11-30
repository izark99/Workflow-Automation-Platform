A single-month calendar. Tap a day and the selection circle springs over to it; change months and the calendar slides sideways. Today is marked with a dot, and past days can’t be picked.

Ported from Lucian UX/UI Prompt #431 "Date picker" (Category: Inputs & Search · Tags: date-picker, calendar, spring, month-slide, keyboard). Live demo: https://lucianlabs.dev/uxui-prompt/#431

## Use

- Markup: copy the root element with class `ux u431` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Tap a few days and move to next month with the arrows. Arrow keys work too
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #431 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#431 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
