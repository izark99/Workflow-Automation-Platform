# UI review of Phase 12 (T12.9)

What was reviewed: every route of the UI rules (169 audits in light and 169 in dark at 1440 px, 338 in all, including the new routes of the List columns step and of the three modes of the Input columns) with `playwright.ui-audit.config.ts`; screenshots of the List columns card and form in both themes; screenshots of the Input form in each of the three modes on a file of 100 columns, in both themes (taken with a throw-away spec, not kept); the buttons with short labels ("Xoá", "Mở") through the rule `buttonMinWidth` (every route, three projects) and `ui-rules/button-min-width.spec.ts` (Vietnamese, `/dev/components`).

Checked and found fine: the minimum width of the buttons (no route fails `buttonMinWidth`; the function chips are 56 to 61 px wide, so the minimum holds); the List columns card (icon `menu`, group Quality) and form (one line and the info button, "Delete step" below) in light and dark; contrast in both themes (no axe violation); the list of 100 columns in "Chosen columns" (the list scrolls inside the panel, the page has no horizontal scroll); keyboard focus ring of the segmented choice.

Severity: high blocks a person, medium is visible and wrong, low is polish.

| # | Screen | Item | Severity | Finding | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Input form, Configure tab, segmented choice "Columns" | Contrast | medium | With the pointer over the chosen option, the label took the hover colour (`ux-ink`), which is the colour of the pill under it: in dark the label of "All columns except" was cream on cream, in light it would be dark on dark. The rule `.option:hover:not(:disabled)` (three classes of specificity) won over `.option[aria-checked='true']`. No UI rule hovers a control, so no gate saw it; a screenshot taken after a click did. | T12.9: the hover rule has `:not([aria-checked='true'])`. A test in `segmented.test.tsx` reads the CSS and fails without it |
| 2 | UI audit | Rule | low | The audit reported the 350 ms colour transition of the segmented option (a port of Lucian element 039) as a transition over 260 ms. | T12.9: `_option_` is in the list of ported elements of `ui-audit/audit.spec.ts`, as for the other ported elements (as in `docs/UI_AUDIT_P11.md`, finding 3) |
| 3 | Input form, segmented choice | Text | low | At the width of the panel (335 px) "Chosen columns" and "All columns except" wrap to two lines inside their option (the pill stays 36 px high, the text is not cut). | None: the label is the name that the spec and the tests use; wrapping is the behaviour that the CSS says (the options share the width). The pseudo-locale rule passes with longer text |
| 4 | Input form | Alignment | low (old) | "Add all columns of the test file" (149 px) sits under a 335 px field, and "Load columns from test file" likewise (the audit: "controls in a column have different widths"). | None: the same finding as `docs/UI_AUDIT_P11.md`, finding 7; a button is not stretched to the width of a field |
| 5 | Builder, formula function list | Alignment | low | The function chips are 56 to 61 px wide, because each one has the width of its text above the new minimum of 56 px. | None: chips of different words differ in width; the audit reports it as it did before |
| 6 | `/dev/components`, Output step | Alignment | low (old) | A 32 px and a 40 px button in one row (the demo shows both sizes; a bound header line). | None: as in `docs/UI_AUDIT_P11.md`, finding 8 |
| 7 | Canvas routes | Spacing | low (old) | React Flow's own panel margins (15 px, 3 px). | None: the styles of React Flow (as in `docs/UI_AUDIT_P10.md`, finding 6) |

## Tasks

No task is added: finding 1 and finding 2 are fixed above, in a few lines, and the others are limits of the audit's rules that match the earlier reviews.
