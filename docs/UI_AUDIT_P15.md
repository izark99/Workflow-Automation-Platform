# UI review of Phase 15 (T15.23)

What was reviewed: the popup "Edit layout" in light and dark at 1440 px and in Vietnamese, with a layout of 30 objects, a long text in a text box (selected, with its properties), an image on the table, and A3 landscape at zoom 400 %; the group "Print layout" before and after Apply. Screenshots were taken from the running app (not committed).

Checked and found fine: the popup keeps the layout of the print preview (title, toolbar, zoom bar, page; list and properties on the right) in both themes; the page is white with black text in the dark theme too; a long text wraps in its box and the selected box shows its eight handles; 30 objects scroll in the list without moving the buttons; an image is drawn at its position over the table (it covers cells by design; the plan gives no warning for it, the writer anchors it where the plan says); the toolbar names fit in Vietnamese ("Hoàn tác", "Làm lại", "Nhân bản", "Đưa lên trên", "Đưa xuống dưới"); A3 landscape draws a page twice as wide as A4 at the same zoom (54 % against 109 %).

Severity: high blocks a person, medium is visible and wrong, low is polish.

| # | Screen | Item | Severity | Finding | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | Popup, every page | Text | high | The data cells of the sample table read `builder.printEditor.sample 1`: the key of the catalog was missing (the code cast the key, so no check caught it). | Fixed here: the keys `builder.printEditor.sampleCell` ("Sample", "Mẫu") in both languages; e2e test "the sample rows read Sample n" |
| 2 | Properties of a text box | Alignment | medium | The menu "Insert a token" showed an empty button under a separate caption. | Fixed here: the button reads "Choose a token" / "Chọn mã thay thế" (`props.tokenChoose`) |
| 3 | Image refusals | Text | low | The refusal type had a code `tooBig` with no message and no place that makes it. | Fixed here: the dead code is removed from `image-file.ts` |
| 4 | Popup at zoom 400 %, A3 landscape | Hierarchy | low | After the zoom the view shows the middle of the page, which is empty when the objects are at the top left. | None: the zoom view is the one of the print preview of Phase 10 and keeps its centre; a person scrolls or uses "Fit" |
| 5 | Popup, Vietnamese | Alignment | low | The switch "Hiện lưới" sits at the end of the tools row and "Hiện mọi trang" is on the next row (the English labels fit on one row). | None: the toolbar wraps by design and nothing is clipped |
| 6 | Popup, 30 objects | Hierarchy | low | Objects under the table are outside the first screen of the page; only the list shows them. | None: the list is the model for every object, and the page scrolls |

## Tasks

No task is added: findings 1 to 3 are fixed above in a few lines, and 4 to 6 match limits that earlier reviews accepted (`docs/UI_AUDIT_P10.md`, `docs/UI_AUDIT_P12.md`).
