Press Save and a toast springs up from below, a check draws itself and a thin time bar runs down. Press again and toasts stack like a deck (up to three); hover and they fan out while the timers pause. Flick one sideways or press × to dismiss, and Undo turns the toast into “Undone”.

Ported from Lucian UX/UI Prompt #435 "Toast notifications" (Category: Alerts & Feedback · Tags: toast, notification, stack, swipe, undo, spring, auto-dismiss). Live demo: https://lucianlabs.dev/uxui-prompt/#435

## Use

- Markup: copy the root element with class `ux u435` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press Save a few times, then hover the toasts. Swipe one sideways to dismiss
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
