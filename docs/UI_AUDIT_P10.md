# UI review of Phase 10 (T10.15)

What was reviewed: every Phase 10 route of the UI rules in both themes at 1440 px with `playwright.ui-audit.config.ts` (36 audits: the zoom bar
of the large print preview at Fit width, 100 %, 300 % with the pan cursor, 400 % and 25 % with a disabled button, on the last page and with one
page; the group "Sheets" with two sheets, with three sheets (a layout, a sort, columns, number-like text), with a sheet that has no source, with a
connection that has no sheet, with a source that is not its connection, with two sheets of one name, at the limit of twenty sheets, with the
name and the layout bound to parameters and with the format csv; the sheet tabs of the Test tab before and after a preview), the screenshots of
the routes at a tall viewport (2,300 px: the settings panel and the dialog are seen whole, not cut at 900 px), and the script measurements of the
audit. The full `npm run test:ui-rules` runs in T10.15 and again in T10.16 (the final run).

Checked and found fine: contrast in both themes (no axe violation on any Phase 10 route); the zoom bar is one row at 1440 px with 32 px buttons, the
disabled state of "Zoom out" at 25 %, of "Zoom in" at 400 %, of "First" and "Previous page" on the first page and of "Next page" and "Last" on the
last page; the focus ring of the scrolling region; the cursor of a page that can be dragged; the cards of the group "Sheets" (the header with the
number, the name of the sheet and the three icon buttons, the source dropdown, the fields of the old form inside each card); the alerts at the
foot of the group name the sheet; the csv sentence is a note, not an alert; the Output card says "3 sheets"; the sheet tabs of the Test tab in the
dark theme (the selected tab is readable, the print preview and the table follow the tab).

Severity: high blocks a person, medium is visible and wrong, low is polish.

| # | Screen | Item | Severity | Finding | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Canvas, Flows list | Accuracy | medium | The line under the canvas ("3 steps, 1 output sheet") and the line of the Flows list counted the Output steps, so a step that writes three sheets was counted as one sheet. | T10.15a: both lines count the sheets of every Output step (`outputSheetCount`, `countSteps`) |
| 2 | Large print preview | Spacing | low | The space around the page in the scrolling region was 20 px, which is not on the Harold spacing scale (the audit: "off the Harold spacing scale ... padding 20px"). | T10.15b: `ZOOM_PADDING` is 24 px, and the fit uses the same value |
| 3 | Group "Sheets" | Length | low | Each card holds the whole old form (columns, sort, print layout, number-like text), so three sheets with a layout make the settings panel about 4,000 px long. | Later: a card that can be folded to its header |
| 4 | Group "Sheets" | Alignment | low | "Load columns from test file" is 105 px next to the 297 px source dropdown in a card (the audit: "controls in a column have different widths"). | Later: the pattern of the Output form of Phases 4 to 9, intended |
| 5 | Group "Sheets", parameter fields | Alignment | low | A bound header line shows "Use a fixed value" (32 px) next to the 40 px remove button. | Later: the pattern of the bound fields of Phase 9 |
| 6 | Settings panel | Spacing | low (old) | The 29 px margin of the parameter link button and React Flow's panel margins are reported on every canvas route. | Later: the patterns of the audits of Phases 6 to 9 |
| 7 | Large print preview | Orientation | low | At 300 % there is no mark of where the visible part is on the page. | Later: a position line (a scroll bar is the browser's own) |

## Tasks

- T10.15a The counts under the canvas and in the Flows list count sheets (finding 1).
- T10.15b The space around the page in the zoom view is 24 px (finding 2).
