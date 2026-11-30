A storage bar split into photos, apps, documents, other and free space. When it scrolls into view the segments grow in one after another while the “96.4 GB of 128 GB used” figure counts up. Hover a segment or a legend item and that segment swells while the rest fade back, and the usage line rolls over to show its name, size and share.

Ported from Lucian UX/UI Prompt #472 "Storage meter" (Category: Widgets & Charts · Tags: storage, meter, segmented-bar, legend, hover-detail, count-up). Live demo: https://lucianlabs.dev/uxui-prompt/#472

## Use

- Markup: copy the root element with class `ux u472` from `preview.html`, then call `HaroldLucian.init(rootElement)` once (or `HaroldLucian.initAll()` for a whole page).
- Interaction: Hover a segment of the bar or the legend below
- Footprint: a fixed stage (340 × 300). Place it in a slot of that size; in a narrower slot set `max-width:100%` on the root and check that nothing clips.
- Colors come from the `ux-*` tokens. Never restyle with raw hex; change the tokens.
- Copy, names and numbers inside the markup and script are sample data. The consumer provides real content in the audience's language, about as long as the sample so the layout holds.
- Starts its animation when it scrolls into view (IntersectionObserver).
- Animates with requestAnimationFrame; loops end on their own or when the root leaves the page.

## Keep

- The license line `<!-- Lucian UX/UI Prompt #472 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#472 -->` at the top of any file you create from this element.
- Its sizes, radii, durations and easing curves, its `aria-*` roles and labels, and its keyboard handling.
