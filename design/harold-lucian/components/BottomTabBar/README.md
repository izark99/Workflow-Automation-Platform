A round button rises above the selected tab while the top edge of the bar dips into a matching notch and slides along with it. The icon lifts up into the circle and the label appears below.

Ported from Lucian UX/UI Prompt #041 "Notched bottom tab bar" (Category: Menus & Tabs · Tags: tab-bar, mobile, navigation, notch, indicator). Live demo: https://lucianlabs.dev/uxui-prompt/#041

## Use

- Markup: copy the root element with class `ux u041` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Press the tabs one by one. With a keyboard, use the left and right arrow keys
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #041 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#041 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
