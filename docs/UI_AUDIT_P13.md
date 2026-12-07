# UI review of Phase 13 (T13.18)

What was reviewed: the Flows header with its two buttons and its empty state; the Versions screen (Export buttons); the builder header menu open; the dialog "Import a flow" (no file, errors, 27 and 60 errors, a valid flow with warnings, a name that is too long); the three steps of "Create with AI" (empty, with a file and a table, a 4,000 character request with 5 files of 100 columns each, a long brief, copied, an answer with errors, with 60 errors, the errors copied, a valid answer). 46 audits of the new dialog routes in light and dark at 1440 px, plus screenshots in Vietnamese (light, 1440 px) of the Flows screen, the import dialog (no file, 27 errors, a valid flow) and the three steps of Create with AI (a file, the brief, 40 errors, a valid answer). Each was read from its screenshot and from the audit's measures. The full `npm run test:ui-rules` (light 1280 and 1440, dark 1440, with the pseudo-locale and the Vietnamese minimum button width) is the gate and ran in T13.18.

Checked and found fine: the chips of 100 columns wrap and scroll inside the card (screenshot); the brief field scrolls inside its box (Vietnamese screenshot); the one primary button of each dialog state (the UI rules); the Vietnamese labels "Tạo bằng AI" and "Nhập flow", the step names and the buttons of the three steps fit (screenshots). The 20-error limit and the line "and N more" are asserted by `e2e/import-flow.spec.ts` ("many errors"); in the screenshots the list is cut by the scroll of the dialog, so the last line was not looked at.

Severity: high blocks a person, medium is visible and wrong, low is polish.

| # | Screen | Item | Severity | Finding | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Flows header | Alignment | medium | The header spreads its children, so with two buttons "Create with AI" sat in the middle of the bar and "Import flow" at the right. | Fixed here: the two buttons are in one wrapper (`.headerActions`, gap 8 px) |
| 2 | Create with AI, step 3 | Spacing | medium | "Choose a file with the answer" and "Check the answer" touched each other: the class of their row had no style. | Fixed here: `.answerBar` is a wrapping row with a gap of 8 px |
| 3 | Create with AI, step 3, 20 or more errors | Hierarchy | medium | "Copy the errors for the AI" was under the list, so with many errors it was out of sight and needed a scroll. | Fixed here: the button is above the list |
| 4 | Import and Create with AI dialogs | Hierarchy | low | The headings inside the dialogs started at h3 or h4 (the dialog title is not a heading), so the audit saw a jump from h1. | Fixed here: the section headings are h2 and h3 |
| 5 | Both dialogs | Alignment | low (old) | A 97 px "Add a file", a 204 px "Check the answer" or the 200 px date field under a 712 px field (the audit: "controls in a column have different widths"). | None: a button has the width of its text, as in `docs/UI_AUDIT_P12.md`, finding 4 |
| 6 | Flows, empty state | Alignment | low | "Create flow" (112 px) and the ghost "Import a flow file" (131 px) differ in width in one column. | None: two actions of different weight; each has the width of its text |
| 7 | Vietnamese, Flows filter | Text | low | A first screenshot showed the chip "Tất cả luồng" behind its pill. | None: the pill was still sliding; after 1.5 s the label is clear |
| 8 | Create with AI, step 3 (Vietnamese screenshot) | Spacing | low | The check icon of "The answer is a valid flow" touched its text: the class `.ok` had no style. | Fixed here: `.ok` is a flex row with a gap of 8 px |
| 9 | Import and Create with AI, Vietnamese | Text | low (by design) | The error lines (and the brief) are in English in Vietnamese: they come from the engine and are not texts of the app (D171). | None: the frame (title, intro, buttons) is Vietnamese, as every other engine error of the app |
| 10 | Builder routes, import of reference tables | Spacing, alignment | low (old) | React Flow's own panel margins; a number in the reference table preview not right-aligned. | None: as in the earlier reviews |

## Tasks

No task is added: findings 1 to 4 and 8 are fixed above in a few lines, and the others match limits already accepted in `docs/UI_AUDIT_P12.md`.
