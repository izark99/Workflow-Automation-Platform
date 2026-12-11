# Design reference

The look of the app is the design system "Harold Lucian" (27 Nov 2026): solid cards on a warm page, one cyan accent, capsule buttons and
a spring of motion. Its snapshot is in `design/harold-lucian/` (`README.md`, `tokens.json`, `api/tokens.md`, and the markup, CSS and
script of 29 elements, with `LICENSE-LUCIAN.md`): read it for values, never import it, never edit it. The elements are ported to React
and CSS modules in `src/ui/components/` and each file starts with its license line. `design/harold/` is the snapshot of the older
Harold Spatial look (glass over a blue scene) and is only a reference of that look. This file records what the build adopted; where
Harold Lucian and this file differ, this file says why.

`design/screens-harold-lucian/` has a PNG of each of the seven routes in both themes at 1440 px, plus the print preview, the Sheets
group and the sign-in screen, made from the running app with the UI audit (reference only). `design/screens-harold/` shows the
Spatial look and `design/screens/` is the **old reference, kept for structure and layout only**: its colours, radii and fonts are
superseded.

| Screen | Old reference (`design/screens/`) | Route |
| --- | --- | --- |
| Flows | `1-flows` | `/flows` |
| Flow builder | `2-flow-builder` | `/flows/:id/versions/:versionNo` |
| Run a flow | `3-run` | `/flows/:id/run` |
| Versions | `4-versions` | `/flows/:id/versions` |
| Reference tables | `5-reference-tables` | `/reference-tables` |
| Admin | `6-admin` | `/admin` |
| Components and states | `7-components-and-states` | `/dev/components` (development only) |

The structure comes from step-based automation tools: numbered step cards that run top to bottom, a settings panel with Setup,
Configure and Test tabs, and one strong action per screen. Do not copy the branding of any existing product.

## Harold Lucian design system

The tokens are CSS variables with the names of `design/harold-lucian/tokens.json`: `--ux-page`, `--ux-ink`, `--ux-accent`,
`--space-4`, `--radius-md`, `--shadow-sm`, `--control-md`. They are defined once in `src/ui/tokens.css`, for both themes under
`:root[data-theme]`; the theme-independent ones (type, spacing, radius, size, motion) are in plain `:root`. The font families are
`--family-sans` and `--family-mono`, a type style is four variables (`--type-h1-size`, `-line-height`, `-weight`, and `-letter-spacing`
where there is one) and `src/ui/type.css` has a class for each. Three widths are layout and not design tokens: `--layout-sidebar`
(240 px), `--layout-step-list` (184 px) and `--layout-settings` (380 px). Components never use a raw colour, radius or shadow; tests
fail when one appears (D114, D150), and `src/ui/tokens-lucian.test.ts` keeps `tokens.css` equal to the snapshot. The names of Harold
Spatial (`--ink`, `--primary-text`, `--surface-200` and the others) are gone, and a test fails when one returns (T11.17).

Contrast is tested, not assumed (`src/ui/tokens-lucian-contrast.test.ts`): every text and ground pair of both themes is computed, at
4.5:1 for text and 3:1 for the boundary of a control, the focus ring and meaningful icons. The pairs that the system does not meet are
listed there with the decision that handles them.

Theme rules:

- `<html data-theme="light|dark">` is set by a small inline script in `index.html` before the CSS loads, from the saved choice or, for
  System, from `prefers-color-scheme`. The default is light; System follows the browser. `color-scheme` is set to match, so native
  text fields follow.
- Scroll bars are one style everywhere (`global.css`): `scrollbar-width: thin`, no track. No list, panel or page keeps the system's own
  bar.
- React Flow gets its colours from the tokens (dots, edges, handles, selection, controls). Its own defaults never decide a colour.
- No raw colour anywhere outside `tokens.css` and `print-paper.css` (the white and black of a printed page, D144).

### Surfaces and colour

Page `ux-page`. Cards, panels, dialogs, menus and popovers `ux-surface` with `shadow-sm` (resting) or `shadow-lg` (floating). Insets inside a card (input fills, segmented tracks, table header rows) `ux-surface-2`. Hover and pressed fills, skeleton bones and tracks `ux-surface-3` (no `ux-ink-3` text on it). Text `ux-ink`, `ux-ink-2`, `ux-ink-3`. Hairlines `ux-line`; dividers and resting outlines `ux-line-2` (a field, checkbox or switch boundary uses `ux-ink-3` until Harold decides, SPEC 18.2). Action `ux-accent` with `ux-accent-ink` on it; tints `ux-accent-soft` with `ux-ink` text; `ux-accent-2` for the second highlight and for the Draft state. Status `ux-mint`, `ux-warn`, `ux-danger`. No glass tokens are used by the app's own UI. Chart tokens are not used.

### Type

Be Vietnam Pro for text and JetBrains Mono for code, both through `@fontsource` (no font host).

| Style | Size / line | Weight | Use in the app |
| --- | --- | --- | --- |
| `h1` | 28 / 38 | 700 | Page title (one per page) |
| `h2` | 20 / 30 | 600 | Card titles on screens |
| `h3` | 16 / 24 | 600 | Dialog titles, titles of the settings panel and of the step list |
| `body` | 15 / 23 | 400 | Text, paragraphs, messages |
| `label` | 14 / 20 | 600 | Form labels, buttons, tabs, table headers |
| `small` | 13 / 19 | 400 | Table cells, helper text, metadata |
| `caption` | 12 / 16 | 500 | Footnotes, section titles of the sidebar (the only uppercase); the smallest text |
| `mono` | 13 / 20 | 400 | Formulas, keys, ids, SQL |

The weight 650 of the system is written as 600 (T11.2). Numbers in a table, a progress text or a changing value use
`font-variant-numeric: tabular-nums`. Weights below 400 do not exist. Sentence case everywhere. Lines are 60 to 75 characters at most.
The sizes allowed on a route are the sizes of this table plus 20 px (card titles) and the sizes that the ported elements use for
controls.

### Shape, focus and motion

**Shape.** Buttons, chips, pills, switches and avatars `radius-full`; inputs and menu items `radius-md`; cards, panels and dialogs
`radius-lg`; the step cards of the canvas `radius-md` (240 x 56 px). A card is solid: no blur, no border of its own (the hairline is in
`shadow-sm`), no stripe on one side, no card inside a card.

**Focus.** 2 px `ux-accent` ring with a 3 px offset on every interactive element; a text field draws a 1 px `ux-accent` ring on its box.
A field with an error draws it in `ux-danger`. Disabled: 40 % opacity and `not-allowed`.

**Motion.** `--ux-ease` is `cubic-bezier(.2,.8,.2,1)` and `--ux-spring` is `cubic-bezier(.34,1.45,.64,1)`; the duration and curve of each
element are the element's own (about 120 to 550 ms). Only opacity and transform move, except the width of a collapsing panel (200 ms).
Reduced motion: no animation, each element in its final state at once (`e2e/reduced-motion.spec.ts`). The canvas does not animate
while a step is dragged. The UI audit allows 550 ms for the ported elements and 260 ms for everything else.

### Where the surfaces are used

| Surface | Fill |
| --- | --- |
| Page | `ux-page` |
| Sidebar, cards, panels, the step list and the settings panel of the builder, step cards, canvas controls | `ux-surface`, `shadow-sm` |
| Page header (sticky), the header bar of the builder | `ux-surface` |
| Dialog, menu, dropdown list, date picker, info popover, toast, sticky table header | `ux-surface`, `shadow-lg`; a dialog scrim is `ux-shadow-strong` |
| Inset: field fill, segmented track, table header row | `ux-surface-2` |
| Hover and pressed fill, skeleton bone | `ux-surface-3` |

There is no glass, no blur and no gradient anywhere, the page included. The drag budgets of SPEC 13.1 are never loosened (`npm run
perf:canvas`, `docs/CANVAS_PERF.md`).

### Components

Each component of "Components built for this app" is the port of one Lucian element. Behaviour, keyboard keys and accessible names
stay.

| Component here | Lucian element | Note |
| --- | --- | --- |
| Button | 438 | Capsule; `primary`, `secondary` (default), `ghost`, `danger`; `md` 40, `sm` 32, `lg` 48 (sign-in screens only); the press squishes; a long action turns into a ring and then a check and keeps the width |
| Icon-only button | 438 | Always a label and a tooltip (437); toolbars and table rows use `ghost` |
| Field (text, number, textarea), search | 434, 429 | Label above, helper line, the error replaces the helper; the error says what to fix |
| Dropdown | 031 | Selected option in `ux-accent` with a check; opens in 450 ms, closes in 120 ms |
| Date picker | 431 | Our format `30 Sep 2026` stays |
| Checkbox, switch | 433 | Checkbox 18 px; switch 40 x 24 px with a white knob |
| Tabs, filter chips | 416, 039 | The thumb slides under the selected tab; a selected chip has a check |
| Dialog | 436 | Title is the question; the confirm button repeats the verb |
| Toast | 435 | Fixed bottom right, at most 3, 5 s, polite announcement |
| Badge | none | A 22 px capsule; a status carries an icon and a word; Draft is `ux-accent-2` |
| Card, table | none | `ux-surface`, `radius-lg`, `space-5`; the table as in "Layout" |
| Skeleton, empty state | 439, 440 | The skeleton has the row heights of the table |
| Pagination, breadcrumb | 449, 415 | |
| Sidebar, account menu | 417, 408 | The "Create flow" button stays the one `primary` button of the screens that have it |

### Icons and wordmark

The Lucide set of Phase 7 (the same set as the system's), drawn in `currentColor`, stroke 1.6 to 2 px, sizes 16 (dense), 20 (default)
and 24. An icon that the app needs and the set lacks is taken from Lucide v0.460.0 and recorded in `docs/DECISIONS.md`. The wordmark
is "Harold" in `sans` 800 beside a cyan disc (`radius-full`); there is no logo mark.

### Rules that Harold Lucian adds to the UI quality checklist

- No gradient, no gradient text, no glow, no glass, no blur, no card with a coloured stripe on one side, no emoji, no icon in a coloured
  circle above a card title.
- One cyan accent on each screen. `ux-accent` as text only for links, active states and the one highlight, never for body text.
- Status is never colour alone: a word or an icon comes with `ux-mint`, `ux-warn`, `ux-danger` and `ux-accent-2`.
- Empty text says why it is empty and what to do; an error says what failed and what to do.
- No filler numbers and no marketing words ("seamless", "unlock", "empower") in any text.

## Buttons

| Size | Height | Padding | Font | Where |
| --- | --- | --- | --- | --- |
| `md` (default) | 40 px (`control-md`) | 0 16 px | 600 14 px | Page and section actions, sidebar, dialogs |
| `sm` | 32 px (`control-sm`) | 0 12 px | 600 13 px | Table rows, toolbars, the step list, function chips |
| `lg` | 48 px (`control-lg`) | 0 22 px | 600 15 px | The sign-in screens only (`data-auth-screen`) |

Every button is a capsule (`radius-full`). Variants: `primary` (`ux-accent` fill, `ux-accent-ink` text), `secondary` (default,
`ux-surface-3` fill), `ghost` (no fill, `ux-surface-3` on hover) and `danger` (`ux-danger` fill). No variant has a border. Disabled is
40 % opacity on the whole control. Press squishes the button a little (not under reduced motion). A long action (Run, Publish,
Download, Save draft) turns into a ring and then a check and keeps its width; a button that waits (`busy`) keeps its width, shows a
spinner over its label and sets `aria-busy="true"`. An icon button is as wide as it is high, always has a label, and shows it as a
tooltip after 400 ms of hover and at once on keyboard focus; Escape hides the tooltip.

**Minimum width (Phase 12).** A button with a text label is at least 64 px wide at `md` and 56 px at `sm`, so a short word such as
"Xoá" or "Mở" is not a thin pill. It is the custom property `--button-min-width` of the component (not a Harold token). The icon
button and the circle of a long action in progress turn it off. The UI rule `buttonMinWidth` measures every `button[data-variant]`.

Rules:

- At most one `primary` button per screen. On screens with the sidebar it is "Create flow" in the sidebar; in the builder it is "Run";
  in a modal dialog it is the confirming button of the footer, last. The other buttons are `secondary`.
- No other button height exists (the 24 px info button and the 40 x 24 px switch are the two exceptions the UI rules know; 48 px only inside `data-auth-screen`).
- Buttons with the same visible name in a table carry an `aria-label` that names the row.
- Destructive buttons sit 8 px away from their neighbours and open a confirm dialog.

## Layout

- Minimum window width 1280 px. No horizontal page scroll at 1280 or 1440.
- Sidebar 240 px open (64 px as a rail, Phase 5), on `ux-surface`, the same on every screen except the builder.
- The page header is 64 px high, sticky, on `ux-surface`: the breadcrumb line (20 px), the title (28 px on 38 px) with its info
  button, and one action on the right. The content below it is up to 1200 px wide with `space-7` (48 px) side margins and 24 px
  between blocks. On every screen with the sidebar the title is at the same y (**23 px**) and the first block starts at the same y
  (**86 px**); the UI rule `headerPosition` checks both (measured in T7.10, D106).
- Cards are solid (`ux-surface`, `shadow-sm`, no border of their own), `radius-lg` (22 px), `space-5` (22 px) padding, or no padding
  when they hold a table. No card sits inside a card, and none has a coloured stripe on one side.
- Tables: a sticky header of 40 px (41 with its divider) on `ux-surface-2`, 13 px text at 600 in `ux-ink-2`; body rows 44 px plus a
  1 px divider (45 px; dense rows, for a grid where the same data is edited, 36 px plus 1); numbers right-aligned in tabular figures;
  cells do not wrap.
- Builder: header bar 64 px on `ux-surface`, step list 184 px and settings panel 380 px on `ux-surface` (each 48 px as a rail), canvas on
  `ux-page` in between. Step cards are 240 x 56 px on `ux-surface`, 40 px apart, `radius-md`, with a 2 px `ux-accent` ring when
  selected.
- The widths above are the open widths. Collapsing a panel changes only its width and the width of what is next to it: the header, the
  title y (23 px) and the first block y (86 px) do not move (SPEC 12.4).
- Radii: 8 px (`radius-sm`: checkbox, skeleton), 12 px (`radius-md`: field, select, menu, step card), 22 px (`radius-lg`: card, panel, dialog), 28 px (`radius-xl`: sheets) and pills (`radius-full`: button, badge, chip, switch).

## Components built for this app

No browser-default widget is allowed for these. Build them (a headless
accessibility library is allowed, a styled UI kit is not):

| Component | Requirements |
| --- | --- |
| Dropdown | A 40 px field box with a chevron that turns, a `ux-surface` list (opens in 450 ms, closes in 120 ms), the selected option in `ux-accent` with a check at its end, arrow keys, Enter, Escape, type-ahead |
| Date picker | Button showing `30 Sep 2026`, popover with month grid starting Monday, previous and next month, arrow keys, Escape. Opens upward when there is no room below |
| Checkbox and Switch | Drawn 18 px box with `role="checkbox"`, Space toggles. The switch (`role="switch"`, 40 x 24 px) is for a setting that applies at once; no screen has one, because every yes/no is saved later |
| Search field | Field with a search icon inside, no browser clear button |
| Segmented choice (Phase 12) | Port of Lucian element 039: a track with one pill that slides under the chosen option. `role="radiogroup"` with `role="radio"` buttons and `aria-checked`; Tab enters on the chosen option only; the arrow keys move, choose and focus the next option (they wrap). Options are `control-sm` high. Used for "Columns" of an Input step (All columns, Chosen columns, All columns except) |
| Tabs and filter chips | Buttons with a pressed or selected state |
| Dialog | `ux-surface`, `radius-lg`, `shadow-lg` over a scrim of `ux-shadow-strong` (no blur); it has the motion of element 436; focus trap, Escape closes (the top layer only), focus returns to the opener |
| Copy field and Step indicator (Phase 13) | The Copy field is a read-only monospace text area (13/20, 320 px high by default, `rows` to change it) with the length of the text below it, a 32 px "Copy" button that says "Copied" for two seconds, and an optional "Download as file" button. The Step indicator is an ordered list of numbered steps: the current one is filled with `ux-ink` and has `aria-current="step"`, a finished one shows a check, the next ones are `ux-surface-2`. Both are on `/dev/components` |
| Table, Card, Badge, Skeleton, Toast | As drawn on `/dev/components`. A status badge has an icon and a word; the Draft state is `ux-accent-2`. The skeleton has the row heights of the table and a 1.4 s shimmer, also under reduced motion. A toast is fixed at the bottom right, at most 3, 5 s |
| Info button (Phase 4) | See "Info button" below |
| Panel toggle (Phase 5) | See "Collapsible panels" below |
| Theme switch and language switch (Phase 4) | In the sidebar footer, above Sign out: two compact dropdowns, "Theme" (Light, Dark, System) and "Language" (English, Tiếng Việt). The sign-in screen has the same two controls in its top right corner |

Forbidden in the DOM: `<select>`, `input[type=date]`, `input[type=checkbox]`,
`input[type=radio]`, `input[type=search]`, `input[type=color]`, and a visible
`input[type=file]` (a hidden one behind a button is fine). `<input type="text">`
and `<textarea>` are allowed; textareas are not resizable.

## Info button

Explanations live behind an info button (SPEC 11.2), not as visible paragraphs.

- A 24 x 24 px icon button with a 16 px "i" in a circle, `ux-ink-2`, placed 4 px after the title or label it explains. Its accessible name is "About {label}" (from the catalog). This is the one exception to the 40 and 32 px button rule; the UI rule allows it by its `data-infotip` attribute and checks that it is exactly 24 x 24 px (WCAG 2.2 target size).
- It is a toggletip: click, Enter or Space opens a popover, a second click closes it; it also opens on hover after 300 ms and closes when the pointer leaves both the button and the popover; Escape or a click outside closes it; focus stays on the button. The popover text is announced through a polite live region.
- Popover: `ux-surface`, `radius-md`, `shadow-lg`, padding 12 px, max width 320 px, 13 px text, may hold a short list and links. It opens below, or above when there is no room, and never covers the field it explains.
- Never for errors, warnings that block an action, or anything the user must read to finish a task. Those stay visible.
- Info buttons do not count as `primary`, and a screen has no more than one per label.

## Account dialogs (Phase 4)

- Admin, Users tab: each row shows a status badge (Active, Locked, Must change password) and a "More" menu with Reset password, Lock or Unlock. "Add user" opens Create account.
- Create account and Reset password: password field with "Generate" (compact, secondary) and "Copy"; a checkbox "Must change password at next sign-in", on by default. The dialog says once, in an info button, that the password is not shown again.
- Lock: confirm dialog that names the user and says their open session ends now.
- Change password: a full-page card in the same layout as the sign-in screen, with new password and confirm fields. It is the only thing shown while a password change is required.

## Flow parameters (Phase 4)

- Builder: a "Parameters" button (compact, secondary) in the builder header opens a 380 px panel in place of the settings panel: a list of parameters (label, key, type badge) with Add, edit and reorder by keyboard (Move up, Move down). Read-only for a published version.
- Run screen: a Parameters card above the Files card, one row per parameter in the definition order: label with info button, the control for its type, the error under it. The card is hidden when the flow has no parameters.
- The Test tab shows the parameters used upstream of the selected step, in a compact form above the files.

## Spacing

Gaps, margins and padding are on the Harold Lucian scale: 4, 8, 12, 16, 22, 32, 48 and 72 px (`space-1` to `space-8`). 20, 24, 40 and
64 px are gone. The exceptions are 1 and 2 px hairlines and borders, the styles that React Flow owns (its panel margins), and the
negative offset that draws a focus ring around a control. A test (`src/ui/tokens.test.ts`) fails on any other value in a CSS module;
`ui-audit/audit.spec.ts` lists the computed ones on every route.

## UI quality checklist (Phase 4)

Used by the review of SPEC 11.6. Each item is checked on every route in both themes at 1280 and 1440 px.

1. Hierarchy: one h1 per page, h2 for card titles, no skipped levels. The one main action stands out; secondary actions are quieter.
2. Spacing on the Harold Lucian scale (4, 8, 12, 16, 22, 32, 48, 72). Equal gaps between equal things.
3. Alignment: labels, fields and table columns line up; numbers right-aligned; long names truncate with an ellipsis and show the full name on hover and to screen readers.
4. Every data region has its loading, empty and error state, as in the section below.
5. Feedback within 100 ms for every action: pressed state, busy state, or a toast for a finished background action. A toast is never the only place an error appears.
6. Forms: required fields marked, errors under the field after submit or blur (not while typing), focus moves to the first error, Enter submits a dialog.
7. Unsaved changes: leaving the builder or a reference table grid with unsaved changes asks first.
8. Keyboard: every action reachable; visible focus in both themes; Escape closes the top layer; Delete removes the selected step; the builder lists its keyboard keys in an info button.
9. Text: no text under 12 px; sentence case; numbers and dates in one format; no explanation visible that belongs in an info button.
10. Motion: 120 ms for hover, press and toggles; the ported elements keep their own motion, at most 550 ms; everything else at most 260 ms; only opacity and transform move, except the width of a collapsing panel (200 ms). Nothing moves with `prefers-reduced-motion`: each element is at its final state at once.
11. Both themes: no element keeps a light-only or dark-only colour; images and icons stay visible.

## Loading, empty, and error states

- Skeleton: a placeholder with the same header and row heights as the real table, so nothing moves when data arrives. Show it only when loading takes longer than 300 ms. The region has `aria-busy="true"` while loading. A soft band sweeps over the bars every 1.4 s, also with `prefers-reduced-motion`.
- Run in progress: progress bar with `Step n of m` and the step name, plus Cancel run.
- Empty state: icon, one line of text, one action.
- Error state: says what failed and what to do next, next to the place where it failed. Never only a toast.
- Confirm before delete: dialog that names the flow and says it can be restored for 30 days.

## Accessibility

- Text contrast 4.5:1 or more. Control borders 3:1 or more. In both themes, on the solid surfaces.
- Every control is reachable and usable with the keyboard, with a visible focus ring.
- No information by color alone: breaches show a word, not only a red number.

## Collapsible panels (Phase 5)

- Four panels collapse (SPEC 12.4): the sidebar (240 to 64 px), the builder step list (184 to 48 px), the builder settings panel (380 to 48 px) and the Reference tables list (to 48 px).
- The toggle is a small (32 px) secondary icon button with `aria-expanded` and `aria-controls`, at the top of the panel on its inner edge: a chevron that points to the edge the panel sits on when it is open (left chevron for a left panel) and away from it when collapsed. Its accessible name says what it does and which panel: "Collapse sidebar", "Expand settings panel". The toggle sits 12 px from the top and 8 px from the inner edge.
- A rail has the card colour, a 1 px line on its inner edge, and no padding other than 8 px; it never scrolls.
- Sidebar rail (64 px): the toggle, then the "Create flow" button as a 40 x 40 px `primary` icon button, then the three navigation items as 40 x 40 px icon buttons (the current one with the soft primary background, `aria-current`), and at the bottom one 40 x 40 px user button (the first letter of the name) that opens a popover with the name, the role, Language, Theme, Change password and Sign out. Every icon button has an accessible name and a `title` from the catalog.
- Step list rail: the toggle only. Settings panel rail: the toggle, and below it the step name written upright (`writing-mode: vertical-rl`, 13 px, muted, one line, truncated with an ellipsis, full name in `title`); with no step selected the rail shows only the toggle.
- Motion: the width changes in at most 200 ms (`ease-out`); with `prefers-reduced-motion` it changes at once. Contents that do not fit while the width changes are clipped, never wrapped.
- Both themes: the rail and the toggle use the tokens of the card and the line; no new colour.

## Reference table import (Phase 5)

- A "Import file" button (secondary, default size) sits in the Reference tables header next to "New table", for the admin only. It opens a dialog 720 px wide.
- Steps in one dialog, top to bottom, each shown when it applies: file (the visible button "Choose file", the name of the file after it); sheet (a dropdown, xlsx only); header row (a field, default 1); preview (a table of the first 20 rows with the columns as headers); columns (one row per column: a field for the name and a dropdown for the type); target (three chips: "New table", "New version", "Replace the draft", then the fields of the chosen target).
- Errors are listed under the step that caused them, each with row and column (SPEC 12.1 item 4), at most 5, then "and {n} more". The Import button stays disabled while the file, the columns or the target are invalid, and a note says why, as on the Run screen.
- While the file is read or the table is saved, the dialog shows a progress bar with the step ("Reading the file", "Saving"). Cancel works while reading.
- After a successful import the dialog closes, the new draft is open on the screen, and a toast says "Imported {n} rows as a draft. Check it, then publish."
- The screen for a user has no Import button and shows a "Used by" line under the title of each table in the list and above the grid (the flow names, three at most, then "and {n} more").

## Admin: Settings tab and the inactivity dialog (Phase 5)

- Admin gets a third tab, Settings (after Users and Texts). It has one card, "Sign-out after inactivity", with a number field "Hours without activity" (1 to 72), an info button that explains what counts as activity and that the check runs in the browser, and a Save button (default size, enabled only when the value changed and is valid). A saved value shows a toast.
- The inactivity dialog (SPEC 12.2) is a modal dialog titled "Still there?", with the text "You will be signed out in {time} because there was no activity." and, when there are unsaved changes, a second line "Unsaved changes will be lost." Buttons: "Stay signed in" (primary) and "Sign out now" (secondary). The countdown is announced to screen readers once a minute and at 10 seconds, not every second. It never has a close button.
- The sign-in screen shows "You were signed out after {hours} hours without activity." as a quiet note (muted text with an info icon, not an error box) above the form.

## Texts tab (Phase 5)

- Columns: Key (monospace 13 px, 220 px), English, Vietnamese (each takes half of the rest, text clamped to two lines, `data-user-content` on the text because it is the admin's data), Actions (Edit, and Reset when the key has an edit). A cell whose text differs from the default has a soft "Edited" badge under the text.
- Toolbar: the search field, a screen dropdown, and an "Edited only" chip. There is no language control.
- The edit dialog is 880 px wide: the key on top (monospace); below, two equal columns, English and Vietnamese, each with a labelled text area (5 rows), the default under it in muted 12 px text, and a compact "Reset" button for that language; errors sit under the text area that failed; the footer has "Cancel", "Reset both" (secondary) and "Save" (primary).

## Phase 5 additions to the checklist

- Item 8 (keyboard) also covers the panel toggles: every toggle is reachable by Tab in reading order, Space and Enter work, and the focus stays on the toggle when the panel changes width.
- Item 11 (both themes) also covers the rails, the import dialog and the inactivity dialog.
- A UI rule per panel checks the open width and the collapsed width, that the title and the first block keep their y, that nothing needs horizontal scrolling, and that every control of an open panel is reachable when the panel is collapsed (the sidebar rail) or after opening it (the others).

## Dragging steps (Phase 6)

- A card follows the pointer without lag: no CSS transition on its position or transform while it is dragged, no shadow or filter that is recalculated on every frame, `cursor: grabbing` on the card while it is held. The cards, the edges and the controls (zoom bar) are drawn again only when something that they show changes, never on every pointer move.
- The position is written to the flow when the card is dropped (one change per drag). Until then the card is the only thing that moves; the settings panel, the step list and the header do not change.
- A card that is held near the edge of the canvas makes the canvas pan (React Flow's auto pan), and it stays visible. A card is never hidden behind another layer while it is held.
- A published version has no drag: the cursor stays `default` and the card does not move.

## Parameter control (Phase 6)

A single-value input box of a step (SPEC 13.3) can take a parameter. The Parameters panel itself does not change.

- A 40 px icon button (a link icon) at the end of the input box row, with the accessible name "Use a parameter for {field}" and `aria-haspopup="listbox"`. It does not count as `cta`, and it is one height with the box beside it. A read-only version shows it disabled. When the flow has no parameter that fits the setting the button is disabled and its tooltip says so.
- It opens a dropdown list (the Dropdown component) of the parameters whose type fits the setting: label first, the key in muted text after it. Choosing one binds the field.
- A bound field is not an input any more: it is one row with the chip "Parameter: {label}" (the link icon in front, `data-user-content` on the label) and a compact "Use a fixed value" button that gives the field back with its last fixed value. Under it, 12 px muted text "Now: {value}" in the Test tab and on the Run screen (`data-user-content`); when the value cannot be resolved the line is an error under the field that says what failed and what to do. A parameter that is deleted from the flow leaves the field with the chip in the error state "Parameter {key} no longer exists".
- Errors are shown under the field, never in the dropdown only. The dropdown closes with Escape and the focus returns to its button.

## Reference table step (Phase 6)

- One entry in the step list, named "Reference table", in the group Files next to Input file, with the same button size and drag behaviour as the other entries. Its card on the canvas has the table icon, the name "Reference table" and, under it in muted text, the name of the chosen table (`data-user-content`) or "Choose a table" before one is chosen. It has one output handle and no input handle.
- Configure tab: a dropdown "Table" (every table name, `data-user-content`); under it the columns of the table as a read-only list with their types (the newest readable version), and the line "Version used on {date}: v2, from 01 Jul 2026 to 31 Dec 2026" for the test date of the builder. When the table cannot be read yet, the line is "You cannot read this table yet. Save the flow to read this table." and the columns are not listed. When no version covers the test date, an error under the dropdown names the table and the date and says to add a version or change the date.
- The Test tab previews the first 100 rows like every step.
- The date check (SPEC 13.3 item 7): in the publish dialog and under the dropdown, a warning block (the quiet warning style of the Versions screen, with the alert icon, not an error box) lists each gap as "{table} has no published version from {date} to {date}: a run for these dates will stop." The publish button stays enabled. A flow whose tables have no gap shows nothing.
- The Run screen lists the table and its version in the card "Versions used for this date", like the tables of a Lookup step.

## Analyze file (Phase 6)

On the Test tab of an Input step, above the list of test files. The button "Analyze file" (compact, secondary) is enabled when a test file is chosen. While it works the panel shows a progress bar and "Reading the file"; Cancel works.

- Result, top to bottom: one line per proposed setting (Sheet, Header row, First column, Last column, Stop at, Columns the file must have, Fill down), each with its value, a confidence badge (High: soft; Medium and Low: outline, and Low has a warning icon) and an info button that gives the reason. A setting that the analysis cannot decide shows "Not decided" in muted text.
- "Left out": a short list of the areas that are not read ("Rows 1 to 4: title", "Rows 38 to 41: footer") and the other tables that were found ("Rows 12 to 20, columns A to D").
- The preview: the first 30 rows of the sheet in a table with the row numbers in the first column; the header row is bold, the rows of the region are normal, the rows outside the region are dimmed (50% opacity, and "Left out" for screen readers). It scrolls inside its box (focusable, `aria-label`).
- "Apply to the step" (primary, default size) fills the Configure tab and moves to it; "Close" leaves it as it was. A short note in an info button says that the file stays in the browser and only the settings are saved.
- A line "Total rows at the bottom to remove" is shown only when the analysis finds 1 or 2 total rows (the value, the confidence, the reason behind the info button).
- States: no file ("Choose a test file first."), reading, nothing found ("No table found. Set the header row by hand."), error (what failed and what to do).

## Region settings on the Configure tab (Phase 6)

First column and last column (fields that take a letter or a number), "Stop at" (a dropdown: End of the sheet, First empty row, A row that contains a text, A fixed row) with its own fields shown under it, "Rows to ignore" (a list of a column and a text, with Add and Remove), "Total rows at the bottom to remove" (a number field, 0 to 10, under the rows to ignore, with a hint; no parameter control), and "Columns the file must have" (a list of names, filled by Analyze file or by "Load columns" as in the other forms). Each of these settings has the parameter control.

## Run screen: resolved values (Phase 6)

The card "Versions used for this date" gets one more group, "Settings that use a parameter": one row per bound setting, "{step}, {setting}: {value}". It is shown only when the flow has such settings, so the numbering of the cards does not change. A binding that cannot be resolved stops the run with the error under the row, as for a missing file. The tables of Reference table steps are listed with their versions in the same card, and the date check warning of SPEC 13.3 item 7 shows above the list when a gap touches the effective date.

## Phase 6 additions to the checklist

- Item 3 (alignment) also covers the parameter control (one height with the field it belongs to) and the proposal lines of the analysis (labels and values line up).
- Item 4 (states) also covers the analysis panel (no file, reading, nothing found, error), a bound field that cannot be resolved, and the Reference table step (no table chosen, unreadable table, no version for the date, a gap warning).
- Item 8 (keyboard) also covers the parameter dropdown, the Reference table step (added with its button by keyboard, like the other steps) and the preview of the analysis.
- Item 10 (motion): nothing moves on a drag except the card.

## Auto arrange, align and distribute (Phase 8)

- The canvas controls (the React Flow control group, same surface and size as the zoom buttons) get a 32 px icon button "Auto arrange" with a tooltip and the shortcut shown in it. Disabled on a published version. It is not `cta` and not `primary`.
- A toolbar for the selection appears above the bounding box of the selected steps when two or more are selected: icon buttons (32 px) for Align left, centre, right, top, middle, bottom, a divider, then Distribute horizontally and vertically (disabled below three steps). It is a floating layer (`ux-surface`, `shadow-lg`, `radius-md`), it does not move the cards, it is hidden while a card is dragged and reachable with Tab after the canvas (an arrow-free toolbar: `role="toolbar"`, Left/Right between buttons).
- The toast after Auto arrange says "Steps arranged" with the compact button "Undo" (secondary). It stays 8 seconds, longer while it has focus, and goes with the next change.
- A switch "Snap to grid" in the canvas controls (icon toggle with `aria-pressed`). The grid dots of the canvas already show 8 px spacing.
- Arranging does not animate the cards (no transition on position: the drag rule of Phase 6 holds); the view is fitted at once.

## Adding steps faster (Phase 8)

- A step button added with a selected step shows no extra UI; the new card appears to the right, connected, and takes the selection (the settings panel shows it). A screen reader hears "Added {step}, connected to {step}" in the polite status region.
- While a step type is dragged over an edge, the edge is drawn in `ux-accent` and thicker (3 px) and a pill "Insert here" shows at its middle. Nothing else on the canvas changes.
- A "Duplicate" compact button (secondary, copy icon) at the end of the title row of the settings panel for a selected step. After a paste or a duplicate the new cards are selected and the toast says "{n} steps pasted".
- The shortcuts are listed in an info button of the step list ("Ctrl+D duplicate, Ctrl+C copy, Ctrl+V paste, Delete remove") and they are never active while a field, a dialog or a menu has focus.

## Preview popup (Phase 8)

- The "Expand" icon button (maximize icon, 32 px, secondary) sits at the end of the row that holds the count text of the preview on the Test tab.
- The dialog is a wide variant of the Dialog component: up to `calc(100vw - 96px)` by `calc(100vh - 96px)`, at least 960 x 560 px, `radius-xl`, `ux-surface`, the usual scrim. Title "Preview of {step}". The body is a column: a toolbar row (First rows / Last rows as chips, the Find field with the count "{n} of {total} rows match", "Show more" compact secondary), the table (it fills the rest and scrolls in both directions), the message of rows shown. Only the table area scrolls, the toolbar stays.
- The table: header row sticky, first column of row numbers sticky and in `ux-ink-2`, rows 45 px as everywhere, numbers right aligned. A Find match is shown by the count and by hiding the other rows (no highlight colour, so no new colour is needed).
- States: loading (skeleton rows), no rows, an error (what failed and what to do), "stale" when the settings changed since the preview.

## New steps (Phase 8)

- Cards follow the existing card: icon from the Harold set (Sort: arrow-up-down, Remove duplicates: copy-x or the nearest in the set, Top N: list-ordered or the nearest, Split column: split, Clean text: sparkles, Check: shield-check, Compare: git-compare; if one is not in the set the build picks the nearest and the icon test keeps the set closed), the name, one line of summary, handles. Remove duplicates and Check have two output handles with the labels `kept`/`removed` and `ok`/`errors` like Filter's `match`/`nomatch`; Compare has three (`added`, `removed`, `changed`) and two inputs (`new`, `old`).
- The step list has three more groups after Combine: Rows, Text, Quality; the buttons are the same size as the others.
- The forms use the existing parts: ColumnSelect and ColumnList (the same cell that does not change size when the columns load), the rule list of Check is the Filter condition field repeated with a name and a message (a row card with a remove button, "Add rule"), Compare's key pairs are a list like Lookup's keys.
- The Test tab of Check and Compare, and of Remove duplicates, shows the output chips (`ok`/`errors`, `added`/`removed`/`changed`, `kept`/`removed`) like Filter does, with the row counts in the chip text. The Run screen shows the rule counts of a Check as a quiet warning block ("Check {name}: {n} rows failed {rule}").

## What the build chose otherwise (Phase 8)

These are the places where the build differs from the text above; each is recorded in `docs/DECISIONS.md` (D128 to D135).

- The canvas controls are the app's own bar (zoom out, zoom in, Auto arrange, Snap to grid, fit), not the React Flow control group. The shortcut of Auto arrange is Alt+Shift+A and it is shown in the name of the button.
- The step icons are the Harold icons that are nearest to the ones named above: `chevrons-up-down` for Sort, `copy` for Remove duplicates, `trending-up` for Top N, `list-filter` for Split column, `refresh-cw` for Clean text, `circle-check` for Check and `chart-column` for Compare. They appear on every card (16 px at its end, `ux-ink-2`) and on the step list buttons, not only on the new steps. The card keeps the type name as its second line; there is no summary line.
- Ten icons are drawn in the Harold style because the set has none: the six align icons, the two distribute icons, `grid` (Snap to grid) and `maximize` (the Expand button).
- The step list has 19 buttons in 7 groups (Files, Shape, Combine, Rows, Text, Quality, Advanced), not 8.
- The toast of Auto arrange stays 8 seconds. It is not kept longer while it has focus.
- The preview table has row numbers only in the popup; the table of the Test tab is unchanged.
- A paste after a paste of the same copy moves a further 40 px, so that the copies do not hide each other.

## Print layout (Phase 9)

- The Configure tab of an Output step (format xlsx) has the group "Print layout" under the sort rows: a Switch (off by default) with an info button; when on, the group shows, in order: Page (paper and orientation as two dropdowns on one row, margins dropdown, the switch "Fit all columns on one page wide", the switch "Repeat the header row", the switch "Page numbers"), Header lines (a list of up to 6 row cards: the text field, alignment as three icon toggles, "Bold", size dropdown, remove; "Add line"; an info button lists the tokens), Signatures (the optional date line field, then up to 5 signer cards: title, line under the title, name, remove; "Add signer"). The settings panel is 380 px, so a card's controls wrap onto two rows; nothing scrolls horizontally.
- Only the text boxes of the group have the link button of the parameter control beside them, like the other forms: the date line, the text of each header line, and the title, line and name of each signer. The switches, the dropdowns and the alignment buttons have none (a link beside them was out of line and not wanted). A bound text box is one row with the parameter as a chip and "Use a fixed value", which goes to the next line when the row is narrower than 140 px for the chip; the Test tab lists the bound fields with what a run uses, and the print preview draws the test values.
- Defaults when the switch is turned on: A4, portrait, normal margins, fit to width, repeat header, page numbers on, no lines, no signers. The first line added is centre, bold, large.
- Errors sit under the field (a token that does not exist, a line longer than 200 characters, more than the limit of lines or signers, a parameter that is not in the flow).
- The print preview on the Test tab: two page boxes side by side in the panel (first page, last page) with the real paper ratio, each a page of the report drawn at its true size and fitted to its box (a thumbnail in the panel, readable in the large dialog), with the caption "First page" or "Last page" and the note "The report has {n} pages. These are the pages of the file: ...". "Open large" opens it in the wide dialog of Phase 8. It is the plan that the file is written from, not an image of the file. The page is white with black text and grey lines in both themes, like the paper (D144); only the box around it, the captions and the buttons follow the theme.
- The Run screen lists a "Print layout" badge (neutral) beside the download button of a file that was written with a layout.
- Built as: the three alignment buttons are 32 px icon buttons; the pressed one has the soft primary background and the primary border (no second primary button on a screen). The group wraps its controls onto two rows in the 380 px panel. A layout with an error is shown with its errors and is not saved: the last good layout stays. The group is not drawn for csv. A layout switched off keeps its settings.
- The drawing of a page in the print preview carries `data-drawing="print-page"`; the UI rule for font sizes skips it (D138), because the page text is at the size of the printed page scaled to the box (so far below 12 px in the panel). The box has `role="img"` and the label "Page {n} of {total}"; its content is hidden from a screen reader. The preview reads every row of the table (at most 20,000) after the preview of the first rows; while it reads, the note says so; over the limit it shows the message of the run.

## Linked reference tables (Phase 9)

- The detail card of a linked table shows under the title (for an admin only) the line "Values from {A} · {c}" with the link icon, in `ux-ink-2`, and the admin's "Unlink" in the More menu next to "Link to a table" (one or the other, never both).
- The "Link to a table" dialog (420 px): a dropdown for the table (tables that would not make a cycle; the ones that were left out are named under it, with the reason), a dropdown for its column, a field for the key column name of B (filled with the column name), the count line "{n} distinct values will be added as rows" and the buttons Cancel and Link. The New table dialog has a switch "Take the values from a column of another table" that shows the same three controls in place of the paste box.
- The notice is a quiet warning block (the style of the Versions screen warnings: alert icon, not an error box) at the top of the table's detail card for an admin: "{n} new values from {A} · {c} need their other columns: {x}, {y}, and {k} more." with the compact secondary button "Open the draft". The grid of a linked table has a leading cell (the grid has no row number) with a neutral chip: "New" on the rows that the notice names, "Not in {A} any more" on a row whose value the latest published version of A does not hold (D140). The notice's button is not drawn on the draft that it opens. A sidebar "Reference tables" item shows a 8 px `primary` dot, with the accessible name "{n} tables need attention", only for an admin and only while a notice is open.
- The publish dialog of a draft with new rows whose other cells are empty has the quiet warning "{n} new rows have empty columns"; Publish stays enabled.

## Phase 8 and 9 additions to the checklist

- Item 3 (alignment): the canvas controls and the selection toolbar share one button size and one centre line; the key cells of Compare and Lookup are one width; the rows of the header lines and signer cards line up their controls.
- Item 4 (states): the popup (loading, empty, stale, error), a step that has no input yet, the print group (off, on, errors), the print preview (no rows yet), the link dialog (no column, would make a cycle), the notice (one value, many values).
- Item 8 (keyboard): every shortcut of "Adding steps faster" has a button, the selection toolbar is a toolbar, the popup traps focus and returns it, the Find field is reachable first in the popup.
- Item 10 (motion): auto arrange and paste do not animate positions; the popup uses the Dialog motion.

## Print preview zoom (Phase 10)

- The large dialog of the print preview (the wide dialog of Phase 8) has a zoom bar above the page: a "Zoom out" and a "Zoom in" icon button (32 px), the level as a secondary button (32 px) that opens the list "Fit width", "Fit page", 50 %, 75 %, 100 %, 125 %, 150 %, 200 %, 300 %, 400 %, and on the right the page stepper: "First", "Previous page", the text "Page n of N", "Next page", "Last" (the first and last are text buttons, the others icon buttons with a name). A "Fit" button after "Zoom in" sets Fit page. The bar is one row at 1280 px; in the narrow case the stepper goes to a second row.
- The page area is one focusable scroll region named "Print preview". The page is centred when it is smaller than the area and scrolls when it is larger; the cursor is a hand while a larger page can be dragged. The page keeps its shadow (`shadow-sm`) and the white paper (D144).
- Keys on the region: `+`, `-`, `0`, Ctrl and wheel, PageUp, PageDown, Home, End, and the arrows. A polite live region says "Zoom 150 %" and "Page 3 of 12". At 25 % and 400 % the matching button is disabled.
- A click on a page box of the Test tab (the cursor is a zoom-in cursor) opens the dialog on that page. The box is a drawing, not a button (a button over it would break the button sizes); the keyboard way is the "Open the print preview large" button, which opens on page 1.

## Sheets of an Output step (Phase 10)

- The group "Sheets" is on the Configure tab of an Output step (format xlsx), above "Print layout" for a single sheet and in place of it: the print layout is inside each sheet card. A sheet is a card (the card of the form, no nesting beyond one level): a header row with the number and the name of the sheet, "Move up", "Move down" and "Remove sheet" (icon buttons, 32 px, labelled); then "Source" (a dropdown that lists "step number. step name, output" and says "no free output" for a step that cannot be connected), "Sheet name" (a field with the parameter control), "Sort", "Columns", and "Print layout" (the switch and its group, as in Phase 9). "Add sheet" is a secondary button under the last card. With one sheet and the old shape of settings, the one sheet is the form as it always was (not wrapped in a card) and the group "Sheets" holds only "Add sheet"; the first "Add sheet" turns the step into cards (D148). "Add sheet" is a menu button whose list is the source: choosing a source adds the sheet and its connection.
- A sheet whose source is removed on the canvas goes at once; a connection made on the canvas adds a card at the end with the default name. The group shows a polite message of what happened ("Sheet 2 removed: its connection was removed").
- The Test tab shows the sheets of an Output step as tabs with the sheet names above the preview; the print preview follows the selected tab.
- The Output card on the canvas shows "3 sheets" under the name when it has more than one. Its input handle is one handle with several edges, as Append's.
- States: no source (the card says "Choose the step that this sheet comes from." in the problems of the step), a duplicate name, a connection with no sheet, a sheet with no connection, a source that is not its connection, more than 20 sheets ("Add sheet" is disabled), csv (the group is replaced by the sentence "A csv file has one table. Use the format xlsx for several sheets.", a note and not an alert). The problems are alerts at the foot of the group and on the Test tab, where they turn the preview buttons off.
- The tabs of the Test tab are named "Sheets of the file" and their labels are the user's texts. The Run screen lists the file once with a badge "3 sheets" beside "Print layout".

## Export, import and Create with AI (Phase 13)

- **Entry points.** The header of the Flows screen has two secondary buttons, "Import flow" and "Create with AI" (40 px; the sidebar "Create flow" stays the one primary button). The Versions screen has an "Export" button (32 px, `secondary`) in each version row, with an `aria-label` that names the version ("Export version 2"). The builder header gets one icon-only button "More" (40 px, `ghost`, with its label and tooltip) that opens a menu whose first item is "Export version".
- **Import dialog.** The dialog of the app (`radius-lg`, the confirming button last). Step one is a file field; after the file is read the dialog shows a summary card (name, steps by type, parameters, `schemaVersion`), the warnings as an alert list (an icon and a word, never colour alone), then the two fields "Flow name" and "First day", and the buttons "Cancel" and "Import". Errors are a list in an error alert (up to 20 lines, then "and 7 more"); each line names the step and says what to do. Nothing is saved while errors show.
- **Create with AI dialog.** The large dialog of Phase 8, with a step indicator of three numbered chips in a row ("1 Describe", "2 Give it to the AI", "3 Bring the answer back"); the chip of the current step is filled with `ux-ink`, the others are `ux-surface-2`, and a chip is a button only for a step already done (it goes back). Back and Next sit in the footer; "Next" is the confirming button and is disabled until the step is valid. The three steps keep the text the person typed while the dialog is open.
- **Context rows.** A file the person added is a row: the label (a text field), the sheet (a dropdown), the header row (a number field), and a wrapping list of column names as chips with a remove button each; a remove button of a row is a 32 px ghost button named "Remove file {label}". A reference table is a row with a checkbox, its name, its description and the number of columns.
- **The brief field (a new component, "Copy field").** A read-only text area with a monospace face (JetBrains Mono, 13/20), 320 px high, scrolling inside, a `ux-surface-2` fill and the field outline, with the length below it ("12,340 characters") and, on its right, a 32 px "Copy" button. The button shows "Copied" for two seconds and a toast says it; the text area is focusable, named, and selectable. Above 100,000 characters an alert recommends the download.
- **The answer area** is a text area (160 px high, 15 lines at most before it scrolls) with a "Choose file" button beside the label and a "Check the answer" button below; the result is the summary card or the error alert; "Copy the errors for the AI" is a secondary 40 px button in the alert.
- **States to build and to check by the UI rules:** each step of each dialog empty, filled and with errors; a file read with no column; a read-only published version for Export; the pseudo-locale; the Vietnamese texts (the buttons "Nhập flow", "Tạo bằng AI", "Xuất" are short, so the minimum button width of Phase 12 applies); light 1280 and 1440, dark 1440.

## Reference table export and import (Phase 14)

- **Export menu.** In the table header of the Reference tables screen, before "More actions", a menu button "Export" (the `Dropdown` as a menu: 40 px, the label of the button is "Export" and its name for assistive technology is "Export this table", 128 px wide). Three items: "Version as xlsx", "Version as csv" (the version that is open, draft or published) and "Whole table (.reftable.json)". It is there for everyone who can open the rows of the table (a user sees it on a table of their flows), and for no table whose rows the person may not open. A download is made in the browser; a toast says "Exported {file name}". The xlsx is built in a worker (D188). A table file above 40 MB gives a toast that says to export the versions one by one as xlsx.
- **Entry point of the import.** The header of the screen has "Import file" (Phase 5) and "Import table file", both secondary 40 px buttons, for the admin only. The sidebar and the rest of the screen do not change.
- **Dialog "Import table file".** It follows the dialog "Import a flow": the dialog of the app (560 px wide, `radius-lg`, the confirming button last) with the file field ("Choose file", then "Change file") and the name of the chosen file. After the file is read: the summary card ("In this file": name, description, one line for each version with its dates, rows and columns, and the number of rows in all), the warnings in a quiet warning list (an icon and a word, never colour alone: two versions that share days, a version that was published in the file, a link that is never imported), the field "Table name" (the name of the file, changed to `name (2)` while it is taken), a note that every version arrives as a draft, nothing is published and a link is set again on the screen. Buttons: "Cancel" and the one primary button "Import" (disabled until the file is valid and the name is free).
- **Errors.** An invalid file shows one error alert ("This file cannot be imported. Nothing was saved. Fix these in the file, or choose another file.") with a list of at most 20 lines, each with its place (version, row, column, line) and what to do, then "and N more" with N the number of errors that are not shown. A name that is empty, too long or taken is an error under the field with what to do. A failure of the import itself says what was made and what was not ("The table was not made." or "The table X was made, but only 2 of 3 versions were saved.") and what to do next.
- **States to build and to check by the UI rules:** the route of the Reference tables screen with the Export menu closed and open, for the admin and for a user; the dialog with no file, with a valid file (with warnings and with 20 versions), with a long name, with errors (20 and more than 20), with a taken name and with a failure; the pseudo-locale; the Vietnamese texts; light 1280 and 1440, dark 1440. No new component: the menu is the `Dropdown`, the dialog is built from `Dialog`, `Field`, `ErrorState` and `QuietWarning`.

## Print layout editor (Phase 15)

The editor is a large popup like the print preview. The page is on the paper colours of `print-paper.css`; the toolbar is above, the properties panel on the right (380 px, as the settings panel); the handles, the guides and the grid use tokens (no raw value outside `tokens.css`); every action is reachable by the keyboard.

### The popup

- **Entry.** The group "Print layout" of an Output step (and of each sheet card) has a secondary small button "Edit layout" and one line of hint under it, above "Page". It is shown when the layout is on, also when the columns of the table are not known yet (the page then has three sample columns "Column 1" to "Column 3"). "Reset layout" (with a confirm dialog) goes back to the fields of the group. After Apply the group shows the note "Edited in the layout editor" and hides the header lines and signatures sections.
- **Popup.** The wide dialog of the print preview, titled "Edit layout: {sheet}". Left: the toolbar, then the zoom bar and the scrolling region of the page. Right: the side column of 380 px with "Objects on the page" (one button for each object, named for a screen reader, for example "Table, columns A to C, row 1", with its page mode) and, under it, the properties panel of the selected object. The page uses sample rows and says so.
- **Toolbar.** Two groups: "History" (Undo, Redo, 50 steps) and "Layout tools" (Text, Table, Signatures, Page numbers, Image, plus Duplicate, Delete, Bring forward, Send backward on the selected object), and the switches "Show grid" and "Show all pages". A tool that a limit stops is disabled and says why (a title and a note).
- **Page surface.** Drawn from the plan of the file (D141) on the paper colours of `print-paper.css` (white and black in both themes). The grid is dotted cell lines in `--paper-line`. A selected object has the focus ring of the app, and a selected text box or signatures block has 8 square handles (the table has none: it moves up and down only). Guides (lines at the edges and centres of the other objects) show only while an object is held. The page is not in the tab order: the list is the keyboard model, so a screen reader reads the list and the live region `[data-announce]` (one sentence for each change).
- **Moving.** Pointer: an object snaps to the cells of the sheet (D179); rows count in 15 pt steps, a drop on another object goes to the nearest free place (down first, then up, right, left); a pan of the zoom view starts only after 4 px so that a click reaches an object. Keyboard (from the list button, after Enter selects): arrows move by one cell, Shift by ten, Alt with arrows resizes; Delete, Ctrl+D, Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z. Enter on a selected text box edits its text in place (Enter commits, Escape cancels).
- **Properties.** Page mode (First, Every, Last page, Follows the table), text with the token menu, alignment, bold, size; signers (up to 5, each with title, line and name); for an image the alt text, "Keep the shape", the offset and size in pixels and the note that the image is stored in the flow. A typing run is one undo step, and so is a drag.
- **Images.** Added from a file or by dropping a file on the page; png and jpg, 200 KB, 3 for each sheet; a refused file shows a `role="alert"` message that says the size or the type and what to do.
- **Buttons.** Cancel (secondary) and Apply (primary, the one primary button). Apply is enabled when something changed or when the layout came from Phase 9 (it can be applied as it is). Cancel with changes asks "Discard your changes to the layout?" (Keep editing / Discard changes). Escape and Cancel close the popup.
- **List names.** The list names the grid place ("row 2"); a row below the table is an order in the band under the table, so it is not the row of the file (D193). The page, the Test tab preview and the file agree.
- **Test tab.** For a layout with a canvas the print preview draws the pages from the plan of the real rows, with the same `PageView` as the editor.
