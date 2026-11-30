Just an avatar button. Press it and the menu springs out of the avatar: a name line, Profile, Settings and Help, and a red Log out rise in one after another. Press again, hit Esc or click outside and it folds back into the avatar.

Ported from Lucian UX/UI Prompt #408 "Account menu" (Category: Menus & Tabs · Tags: account-menu, avatar, dropdown, menu, spring, keyboard). Live demo: https://lucianlabs.dev/uxui-prompt/#408

## Use

- Markup: copy the root element with class `ux u408` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Open the menu from the avatar and move with the arrow keys
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Adds a listener on `document` or `window`. Mount each instance once; in a component framework, render it once per page rather than remounting it.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #408 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#408 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
