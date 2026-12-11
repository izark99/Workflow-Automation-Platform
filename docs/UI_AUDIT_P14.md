# UI review of Phase 14 (T14.13)

What was reviewed: the reference tables header with its three buttons (Import file, Import table file, New table); the toolbar with the Export menu closed and open (xlsx, csv, whole table); the dialog "Import table file" in each state (no file, a valid file with warnings, a file with 20 versions and a long file name, a file with 20 errors and more, a name that is taken, a failure of the import, a file that cannot be read). 20 audits of these routes in light and dark at 1440 px, plus 9 screenshots in Vietnamese (light, 1440 px) of the Export menu and the dialog states. Each was read from its screenshot and from the audit's measures. The full `npm run test:ui-rules` (light 1280 and 1440, dark 1440, pseudo-locale) is the gate and ran in T14.12; it runs again in T14.15.

Checked and found fine: the three header buttons fit in one row, in English and in Vietnamese ("Nhập tệp", "Nhập tệp bảng", "Bảng mới"); the Export menu has the same width as its button label needs and shows its three items without clipping, also in Vietnamese ("Phiên bản dạng xlsx", "Phiên bản dạng csv", "Cả bảng (.reftable.json)"); the summary card with 20 versions wraps and scrolls inside the dialog body; the warnings and the error box of a failed import read well in Vietnamese; the one primary button of each dialog state (the UI rules). The 20-error limit is asserted by the unit and e2e tests; in the screenshots the list is cut by the scroll of the dialog, so its last line was not looked at.

Severity: high blocks a person, medium is visible and wrong, low is polish.

| # | Screen | Item | Severity | Finding | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Import table file, long file name | Alignment | medium | The "Change file" button was squeezed to 72 px by the long name and its label overflowed. | Fixed here: `.row > button { flex: none }` in `import-flow.module.css` (the audit now measures 110 px) |
| 2 | Import table file, long file name | Text | low | The file name was cut with an ellipsis and had no `title`, so the full name could not be read. | Fixed here: the span has `title` with the file name |
| 3 | Import table file | Alignment | low (old) | "Change file" (110 px) under a 517 px area (the audit: "controls in a column have different widths"). | None: a button has the width of its text, as in `docs/UI_AUDIT_P12.md`, finding 4 |
| 4 | Import table file, Vietnamese | Text | low (by design) | File errors and warnings that come from the engine are texts of the app, but the file name and the table name are the user's own and stay as typed. | None |
| 5 | Dialog, warnings at the bottom (20 versions) | Hierarchy | low | The warning list is below the fold of the dialog body and needs a scroll. | None: the body scrolls, and the Import button stays in the footer |

## Tasks

No task is added: findings 1 and 2 are fixed above in a few lines, and the others match limits already accepted in earlier reviews.
