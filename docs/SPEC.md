# Data Flow Webapp: MVP specification

A free web app where about 10 colleagues build and run data-processing flows on
xlsx and csv files, inside the browser. Flows and shared reference tables carry
versions with an effective date range. The first target is a monthly timesheet
summary with overtime (OT) checks.

If this file and `testcase/TEST_RULES.md` disagree, `TEST_RULES.md` wins.

## 1. Decisions

| Topic | Decision |
| --- | --- |
| Users | About 10 colleagues, internal use |
| Screen | Laptop only, window width 1280 px or more. No mobile or tablet layout |
| Builder | Drag-and-drop node canvas |
| Execution | Manual run in the user's browser. Input files never leave the user's device |
| Versioning | Flows and reference tables both have versions. One effective date per run |
| Reference data | Shared rule tables live on the server. Files with personal data (timesheet, employee list) are uploaded for each run and stay local. From Phase 5 the admin imports, views and edits the tables, and a user sees the tables that their flows use (section 12.1) |
| File size | Up to the Excel sheet limit per uploaded sheet, subject to the spike result |
| Hosting | Cloudflare Pages (static files) and Supabase (Auth and Postgres), free tier |
| UI language | English is the built-in default. From Phase 4, every UI text is a key in one catalog; Vietnamese is a second language, and the admin can edit any text in the app (section 11.3) |
| Theme | Light, Dark and System, chosen by each user (section 11.4) |
| Session | From Phase 5 a signed-in user is signed out after a number of hours without activity, set by the admin (section 12.2) |
| Layout | From Phase 5 every side panel can be collapsed (section 12.4) |

## 2. Scope

**In scope**

- Canvas builder with 10 node types and one SQL node
- Input from xlsx and csv files. Output to xlsx (several sheets) or csv
- Data preview at every node (first 100 rows)
- Versions with an effective date range for flows and for reference tables
- Shared reference tables that hold rules, not personal data
- Personal flows, shared flows, and user groups
- Soft delete of flows with restore within 30 days
- Phase 4: admin account management, help text behind info buttons, editable texts in two languages, light and dark themes, flow parameters, UI quality pass (section 11)
- Phase 5: import of reference tables from xlsx and csv, reference tables visible to users by use, sign-out after inactivity, texts edited in both languages at once, collapsible panels (section 12)
- Phase 6: smooth dragging of steps on the canvas, input files with a table inside a larger sheet (a region, a stop rule, analysis of a sample file in the browser), every input box of a step that can take a parameter, and a Reference table step that puts a shared table on the canvas (section 13)
- Phase 8: faster building of a flow (auto arrange, align and distribute, adding a step after the selected one and connecting it, duplicating and copying steps), the preview in a large popup, and seven new steps: Sort, Remove duplicates, Top N, Split column, Clean text, Check and Compare (section 15)
- Phase 9: a print layout for the Output step (a header block, a table that repeats its header row, a signature block, page numbers, an xlsx that prints as it is), and reference tables that take their values from a column of another table, with a notice to the admin when new values appear (section 16)
- Phase 10: zoom in the print preview, and an Output step that writes several sheets, each taken from a step of the flow (section 17)
- Phase 11: the UI restyled to the design system Harold Lucian of 27 Nov 2026 (solid cards, one cyan accent, capsule buttons, spring motion), with the Lucian elements for the main controls (section 18)
- Phase 12: a List columns step, three modes for the columns of an Input step, and a minimum width for buttons (section 19)
- Phase 13: export and import of a flow as a file, and creating a flow with an AI: the app writes a brief for the person to give to the AI and reads the flow that comes back (section 20)
- Phase 14: export of a reference table (one version as xlsx or csv, or the whole table as a `.reftable.json` file) and import of that file as a new table whose versions are all drafts (section 21)
- Phase 15: a print layout editor in a popup: a page on which the person drags, resizes and edits text boxes, the data table, a signature block with page numbers and images, snapped to the grid of the sheet, with a page mode for each object (section 22)

**Out of scope for the MVP**

- Scheduled or triggered runs
- Storing input or output files on the server
- Connectors to APIs, databases, or email
- Effective dates on single rows inside a reference table
- Several people editing one flow at the same time
- An approval step before a version becomes effective
- Reference tables created by non-admin users
- Mobile and tablet layouts
- Self sign-up, password reset by email, email invitations (accounts are made by the admin, section 11.1)
- Deleting a user account for good (the admin locks it instead)
- Storing parameter values of a run anywhere (section 11.5)
- Storing a sample file, or any input file, on the server (section 13.2): the analysis of a sample file runs in the browser and only the settings it proposes are saved
- Formulas that read a reference table (LOOKUP, IN, and the like): a reference table is read by the Lookup and Pivot steps and, from Phase 6, by the Reference table step (section 13.3)
- Taking one value from a reference table into an input box, and a list parameter whose options come from a table (both can follow the Reference table step in a later phase)
- Headers of two or more rows, and more than one table read from one sheet by one Input step (section 13.2 lists the other tables that it finds)
- Undo and redo of every edit of the canvas (Phase 8 has one level, for Auto arrange only), a search box in the step list, and steps for date ranges, ranking and running totals (candidates for a later phase)
- PDF output, and email or push messages to the admin about new values of a linked table (Phase 9 prints through xlsx and tells the admin inside the app)

## 3. Architecture

All data processing runs in the user's browser. The server stores only flow
definitions, versions, reference tables, users, groups, and run metadata.

| Part | Technology | Role |
| --- | --- | --- |
| App hosting | Cloudflare Pages | Serves static app files. No server-side processing |
| Canvas | React with React Flow | Drag-and-drop nodes, settings forms, step preview |
| Engine | DuckDB-WASM | Runs each node as a SQL query on local data |
| File reading and writing | SheetJS | Reads xlsx and csv, writes xlsx |
| Server | Supabase (Auth and Postgres) | Sign-in, definitions, versions, reference tables, access rules |

Free-tier limits that shape the design (checked 16 Nov 2026, re-check before launch):

| Service | Limit | Effect |
| --- | --- | --- |
| Supabase | 500 MB database per project. 1 GB file storage. Project paused after 1 week without activity. No automatic backups | Store definitions and small rule tables only. Add a daily keep-alive ping. Export a backup on a schedule |
| Cloudflare Workers and Pages Functions | 10 ms CPU per request. 128 MB memory. 100,000 requests per day | No file processing on the server |

## 4. Data model and versioning

Versioning works at the level of a whole version: each flow version and each
reference table version has `valid_from` and `valid_to`. The user picks one
effective date per run, and the app selects the versions valid on that date.

**Rules**

1. A flow has one or more versions. A reference table has one or more versions.
2. Versions of the same flow or table must not overlap. An empty `valid_to` means the version is still in effect.
3. A Lookup node points to a reference table, not to one version. The version is resolved at run time from the effective date.
4. If no version covers the effective date, the run stops with a clear message. The app never picks the nearest version.
5. A published version is read-only. A change means a new version, copied from the old one.
6. Publishing a new open-ended version sets `valid_to` of the previous open-ended version to the day before the new `valid_from`.
7. The first and the last day of a draft version can be changed at any time ("Edit dates"), and the first day is chosen when a flow or a reference table is made. The dates may not share a day with a published version (a published version with no end that starts earlier is fine: publishing ends it, rule 6). A published version keeps its dates (rule 5).

**Tables**

| Table | Key fields | Purpose |
| --- | --- | --- |
| `profiles` | id, name, role (`admin` or `user`), max_flows | One row per signed-in user. `max_flows` is the number of flows the user may own at one time (empty means no limit), set by the admin |
| `groups`, `group_members` | group id, user id | User groups managed by the admin |
| `flows` | id, name, owner_id, scope (`personal` or `shared`), deleted_at | One row per flow |
| `flow_versions` | flow_id, version_no, valid_from, valid_to, status (`draft` or `published`), change_note, definition (JSON) | Nodes, edges, and settings of one version |
| `flow_group_access` | flow_id, group_id | Which groups can view and run a shared flow |
| `ref_tables` | id, name, description | One row per shared reference table |
| `ref_table_versions` | ref_table_id, version_no, valid_from, valid_to, status, columns (JSON), rows (JSON) | Content of one version. At most 50,000 rows |
| `run_log` | flow_version_id, user_id, effective_date, run_at, row counts, status | Run history. Metadata only, no input data, no parameter values |
| `profiles` (Phase 4 columns) | locked_at, must_change_password | Account lock and forced password change (section 11.1) |
| `ui_texts` (Phase 4) | locale, key, value, updated_by, updated_at | Admin edits of UI texts. No personal data (section 11.3) |
| `app_settings` (Phase 5) | key, value (JSON), updated_by, updated_at | Settings that the admin sets for everyone. The first one is `idle_timeout_hours` (section 12.2) |
| `flow_ref_tables` (Phase 5) | flow_id, version_no, ref_table_name | Which reference tables a flow version uses (Lookup and Pivot steps). Kept by a trigger from the definition; it decides which tables a user may open (section 12.1) |

The `definition` JSON is the single source of truth for a flow. The canvas reads
and writes it, and the engine runs it.

## 5. Node catalog

Each node compiles to one SQL query over the nodes before it, and shows a
preview of its first 100 rows.

| Node | What it does | Main settings |
| --- | --- | --- |
| Input file | Loads one sheet of an xlsx file, or a csv file | Sheet, header row, rows to skip, fill down merged cells, add a row number column. From Phase 6: first and last column, a stop rule, rows to ignore, the columns the file must have (section 13.2; from Phase 12 with three modes: all columns, a list, all except a list; section 19.2) |
| Column mapping | Selects, renames, and types columns in one grid | One grid row per source column: keep or drop, new name, data type. The grid accepts a paste from Excel |
| Filter | Keeps rows that match a condition. Can send the other rows to a second output | Condition expression |
| Formula column | Adds or replaces a column from an expression | Column name, expression |
| Lookup / Join | Adds columns from a reference table or from another node | Source, key columns, columns to bring, behaviour when no match is found |
| Group by | Aggregates rows | Group columns, aggregations (sum, count, min, max, average) |
| Unpivot | Turns many columns into rows | Columns to keep, columns to unpivot, names for the new name and value columns |
| Pivot | Turns row values into columns | Row keys, column source, value, aggregation |
| Append | Stacks two or more inputs | Match columns by name or by position |
| Reference table | From Phase 6: puts a shared reference table on the canvas, the version valid on the effective date | Table |
| Output | Writes the result to a file | File type, sheet name. Several Output nodes can write to one workbook. From Phase 9 an xlsx sheet can have a print layout (section 16.1) |
| Sort | From Phase 8: puts the rows in an order | Columns, direction |
| Remove duplicates | From Phase 8: keeps one row of each group of equal rows. A second output holds the removed rows | Columns that decide, keep the first or the last |
| Top N | From Phase 8: keeps the first N rows, or the N largest or smallest, also per group | N, order column, direction, group columns |
| Split column | From Phase 8: cuts a text column into several columns | Column, how to cut, names of the new columns |
| Clean text | From Phase 8: tidies text columns | Columns, trim, spaces, case, remove Vietnamese marks |
| Check | From Phase 8: tests rules on every row. Rows that fail go to a second output with the rule and the message | Rules (a condition and a message) |
| Compare | From Phase 8: compares two tables by key: rows added, removed, changed | Key columns, columns to compare |
| List columns | From Phase 12: lists the column names of the table that comes in, one row per column (section 19.1) | None |
| SQL | Runs free SQL on the nodes before it | SQL text |

## 6. Formula language

Formulas use Excel function names and work on the columns of the current row,
for example `IF([OT hours] > 4, "Over", "OK")`. Cell and range references such
as A1 or B2:B10 do not exist.

| Tier | When | Functions |
| --- | --- | --- |
| Tier 1 | MVP | Logic: IF, IFS, AND, OR, NOT, IFERROR, SWITCH, ISBLANK, ISNUMBER. Math: ROUND, ROUNDUP, ROUNDDOWN, INT, ABS, MOD, MIN, MAX, CEILING, FLOOR, POWER, SQRT, SUM. Text: LEFT, RIGHT, MID, LEN, TRIM, UPPER, LOWER, PROPER, CONCAT, TEXTJOIN, SUBSTITUTE, REPLACE, FIND, SEARCH, TEXT, VALUE. Date: DATE, YEAR, MONTH, DAY, WEEKDAY, WEEKNUM, ISOWEEKNUM, EOMONTH, EDATE, DATEDIF, DAYS, EFFECTIVE_DATE |
| Tier 2 | After the MVP | SUMIFS, COUNTIFS, AVERAGEIFS, MAXIFS, MINIFS, RANK, running totals, NETWORKDAYS and WORKDAY with a holiday reference table, regular expression functions |
| Not supported | Replaced by nodes | VLOOKUP, XLOOKUP, INDEX and MATCH: use the Lookup node. FILTER, SORT, UNIQUE: use the Filter and Group by nodes. OFFSET, INDIRECT, and other functions that need cell addresses |

`EFFECTIVE_DATE()` returns the effective date of the run. It replaces TODAY, so
that a run for a past period gives the same result every time. Each function is
translated to DuckDB SQL and has unit tests with the result Excel gives.

## 7. Permissions

| Object | Admin | Owner (user) | Group member | Other users |
| --- | --- | --- | --- | --- |
| Personal flow | Full rights | Full rights | No access | No access |
| Shared flow | Full rights | Not applicable. Only the admin creates shared flows | View and run | No access |
| Reference table: name and description | Full rights | Read | Read | Read |
| Reference table: delete | Full rights, only a table that no live flow reads (the message names the flows) | No access | No access | No access |
| Reference table: versions and rows | Full rights (import, edit a draft, publish) | Read, only the tables that a flow they can view or run uses | Same | No access |
| Users and groups | Full rights | No access | No access | No access |
| Number of flows a user may create (a limit per user) | Sets it for any user; has none themselves | Reads its effect only: a new flow or a copy is refused at the limit | Same | No access |
| User accounts (create, reset password, lock, unlock) | Full rights, except locking themselves or the last active admin | Change own password | Change own password | Change own password |
| UI texts | Edit | Read | Read | Read (also before sign-in) |
| App settings (idle sign-out) | Edit | Read | Read | Read |

- The admin can delete any flow. A user can delete a personal flow.
- A deleted flow is hidden, kept for 30 days, and can be restored by the admin.
- A user can copy a shared flow into a personal flow, then edit the copy.
- Every signed-in user can read the name and the description of every reference table, so the Lookup and Pivot steps can offer it. The versions and rows of a table are read only by the admin and by a user for whom a flow uses that table (section 12.1).
- The admin deletes a reference table from the "More" menu of the table, after a confirmation. The table goes for good with all of its versions. It is refused while a live flow reads it (flows point to a table by its name), and the message names the flows; a deleted flow does not count (migration 19, `delete_ref_table`).
- The admin sets, per user, how many flows that user may own at one time (Admin, Users, Edit, "Flows this user may create"; empty means no limit, 0 means none). A flow that is deleted does not count; an admin has no limit. A new flow and a copy of a shared flow are refused at the limit, with a message that says how to go on. The database enforces it with a trigger on `flows` (migration 20), so no path around the app can pass it.
- A person who is not the admin does not get the Admin screen: opening it sends them to the Flows list, with no message. The sidebar has no Admin link for them either.
- Row-level security in Postgres enforces all of this. The client is never trusted.

## 8. Limits and performance

The app accepts any sheet up to the Excel limit of 1,048,576 rows and 16,384
columns. Speed and memory at that size are unknown until the spike measures them.

| Test file | Format | Measure |
| --- | --- | --- |
| 100,000 rows x 40 columns | xlsx and csv | Load time, peak memory, time to run a group-by flow |
| 500,000 rows x 40 columns | xlsx and csv | Same |
| 1,048,576 rows x 40 columns | xlsx and csv | Same, and whether the browser tab survives |

Targets (proposals, not measurements):

- A 200,000-row xlsx file loads in under 30 seconds.
- A csv file at the full row limit loads without a crash.
- If xlsx at the full row limit fails, the app shows a warning and asks the user to save the sheet as csv.

## 9. Acceptance use case: monthly timesheet

The MVP passes when one flow definition turns the timesheet and the employee
list into a workbook that matches the expected workbook cell by cell, for both
datasets in `testcase/`. `testcase/TEST_RULES.md` holds the input layout, the 12
rules, and the test cases.

Flow outline:

1. Input file: load the timesheet (header on row 3), fill down Employee ID and Full name, keep the Row type column.
2. Unpivot the day columns into one row per employee, row type, and day.
3. Formula column: build the date from the day number and the month of the effective date.
4. Lookup: bring join date and leave date from the employee list.
5. Lookup: bring work-day value, day category, and OT type from the Attendance codes reference table.
6. Filter: send invalid rows to Exceptions with a reason.
7. Group by: total valid OT hours per employee per day, per ISO week, and per month.
8. Lookup and Formula column: compare the totals with OT types (day limit) and OT limits (week and month limit).
9. Pivot: one row per employee with day counts and OT hours per OT type.
10. Output: one workbook with the sheets Summary, Exceptions, and OT_breaches.

OT limits and attendance codes always come from reference tables, never from
fixed values in the flow.

## 10. Delivery phases

| Phase | Deliverable | Gate |
| --- | --- | --- |
| 0. Spike | Benchmark of DuckDB-WASM and xlsx reading with real-size files | Measurements recorded, reading strategy decided |
| 1. Engine | A flow defined in JSON runs the timesheet use case, no canvas yet | Output matches the expected workbooks of both datasets |
| 2. Canvas and screens | Seven screens from `docs/DESIGN.md`, working on a local data store | A user can build and run the timesheet flow in the browser |
| 3. Server | Supabase schema, row-level security, sign-in, versions, groups | Permission tests pass on a local Supabase |
| 4. Accounts, themes, texts, parameters | Section 11 | All gates of PROMPT section 2, including G6, pass in one clean run |
| 5. Reference tables, idle sign-out, texts, panels | Section 12 | The same gates pass in one clean run |
| 6. Canvas drag, input regions, parameters in input boxes, Reference table step | Section 13 | The same gates pass in one clean run |
| 7. Harold design system | Section 14 | The same gates pass in one clean run, with no change to `src/engine/`, `src/store/`, `supabase/` and the flow file |
| 8. Faster building and more steps | Section 15 | The same gates pass in one clean run; the acceptance flow and `testcase/` are unchanged; no migration |
| 9. Print layout and linked reference tables | Section 16 | The same gates pass in one clean run, with migration 21 applied from zero; the acceptance flow and `testcase/` are unchanged |
| 10. Print preview zoom and Output with several sheets | Section 17 | The same gates pass in one clean run; no migration; the acceptance flow and `testcase/` are unchanged |
| 11. Harold Lucian design system | Section 18 | The same gates pass in one clean run, with no change to `src/engine/`, `src/store/`, `supabase/` and the flow file |
| 12. List columns step, three modes for the columns of an Input step, minimum button width | Section 19 | The same gates pass in one clean run; no migration; no change to `src/store/` and `supabase/`; the acceptance flow and `testcase/` are unchanged |
| 13. Export and import of a flow, creating a flow with an AI | Section 20 | The same gates pass in one clean run; no migration; new files only in `src/engine/flow-io/` |
| 14. Export and import of reference tables | Section 21 | The same gates pass in one clean run; no migration; no change to `src/store/` and `supabase/`; new files only in `src/engine/reftable-io/` |
| 15. Print layout editor (drag and drop) | Section 22 | The same gates pass in one clean run; no migration; no change to `src/store/` and `supabase/`; a Phase 9 layout prints as before |

## 11. Phase 4 additions

Phase 4 adds seven things to the finished MVP. Everything in sections 1 to 10 still holds, and the acceptance flow
`flows/monthly-timesheet.flow.json` must still pass unchanged.

### 11.1 Account management by the admin

Today an admin makes accounts in the Supabase dashboard. Phase 4 moves this into the Admin screen.

| Action | Who | What happens |
| --- | --- | --- |
| Create account | Admin | Email, name, role, groups and a temporary password. The account is confirmed at once (no email is sent, so addresses such as `name@company.local` work). "Must change password at next sign-in" is on by default |
| Reset password | Admin | Sets a new temporary password for another user, with the same "must change" option. Existing sessions of that user end |
| Lock | Admin | The user cannot sign in, and a session that is still open loses all access at once (row-level security, not only the Auth ban). The profile and the user's flows stay |
| Unlock | Admin | Undoes a lock |
| Change own password | Every signed-in user | From the sidebar. Required right after sign-in when "must change password" is set; the app shows nothing else until it is done |

Rules:

1. The browser never holds the `service_role` key. Account actions run in one Supabase Edge Function, `admin-users`, that checks the caller's own token: the caller must have an active admin profile. The function uses the service role only inside the server.
2. An admin cannot lock themselves, and the last active admin cannot be locked or demoted.
3. Passwords: at least 10 characters. The Create and Reset dialogs offer "Generate", which makes a 16-character password the admin can copy once. The app never shows or stores a password after the dialog closes.
4. A locked user who signs in sees "Your account is locked. Ask your admin to unlock it." and nothing else.
5. Every action says what failed and what to do next, including "this email already has an account".
6. On the local store (no Supabase), the same screens work against an in-memory account service, so the e2e tests cover them.

### 11.2 Help text behind an info button

Explanations take space and make screens busy. From Phase 4 the visible text on a screen is limited to labels,
values, actions, errors, warnings that block an action, and the one line of an empty state. Everything that explains
moves behind an info button (i) next to the thing it explains:

- page subtitles: an (i) after the page title;
- field hints: an (i) after the field label;
- explanations in settings forms, dialogs and cards.

The info button is a toggletip: it opens on click, Enter or Space, and also shows on hover; Escape or a click outside
closes it; it is announced to screen readers; it never hides an error. Details are in `docs/DESIGN.md`.

### 11.3 Every text can be edited, in two languages

1. Every text the user can see comes from one message catalog with stable keys, for example `run.files.title`. This
   includes labels, buttons, help text, empty states, errors from the store and from sign-in, and engine errors. The
   engine stays free of UI code: it returns an error code with parameters, and the UI turns the code into text. An
   engine message without a key falls back to its English text.
2. Texts may hold named placeholders such as `{name}` or `{count}`. Plural forms use the form `{count, plural, one {# row} other {# rows}}`. An edited text must keep the same placeholders as the default; the editor refuses the change otherwise and says which placeholder is missing.
3. Built-in languages: English (`en`, the default and the fallback) and Vietnamese (`vi`). Each user picks a language in the sidebar; the choice is kept in the browser. A text that has no Vietnamese value falls back to English.
4. The admin edits texts on a new Admin tab, Texts: search by key or by text, filter by screen, see the default next to the current value, edit, and reset to the default. (Phase 5, section 12.3, changes this: both languages are shown and edited together, with no language to pick.) Edits are stored in `ui_texts` and reach other users the next time they load the app, with no new deployment.
5. User data is never translated: flow names, column names, reference table content and file content are shown as they are.
6. Dates in the UI keep the form `30 Sep 2026`; month names come from the catalog, so Vietnamese shows them in Vietnamese.

### 11.4 Light, Dark and System themes

- Each user picks Light, Dark or System in the sidebar (and on the sign-in screen). System follows the operating system and changes live when it changes. The choice is kept in the browser and applied before the first paint, so the page never flashes the other theme.
- Both themes come from the same tokens (`docs/DESIGN.md`). Both meet the contrast rules of the Accessibility section.
- The canvas follows the app theme, never the operating system on its own. Today React Flow turns dark when the operating system is dark while the app stays light; that is a bug to fix (11.4 fix, task T4.3).

### 11.5 Flow parameters

A flow can ask the user for values before a run, on the same screen as the files: for example a period, a cut-off
date, a department code, or a yes/no switch.

1. A flow version holds a list of parameters in its definition. Each has a key (letters, digits, underscore; unique in the version), a label, a type, "required", an optional default, and help text (shown in an (i)).
2. Types: `date` (date picker), `text`, `number`, `list` (a dropdown of fixed options written in the parameter) and `boolean` (checkbox).
3. Formulas read a parameter with `PARAM("key")`. The type of the result is the type of the parameter. An unknown key is a syntax error that names the key. Parameters work in every place that takes a formula: Filter, Formula column, Output sort.
4. The SQL step sees the values as a one-row table named `params`, one column per key, next to its inputs `in1`, `in2` (decision D78).
5. The Run screen shows a Parameters card next to the files. Each value is checked before the run starts (required, type, list option); the error sits under the field. The Test tab of the builder asks for test values the same way.
6. Parameter values stay in the browser like file content: they are not sent to the server and not written to `run_log`. They are not remembered between runs; the defaults of the definition fill the form.
7. A flow without parameters works as before. The definition format gets a new version number, and older definitions load with an empty list of parameters, so the acceptance flow file stays unchanged.
8. `EFFECTIVE_DATE()` stays a built-in value, not a parameter.

### 11.6 UI quality pass

A review of every screen in both themes against the checklist in `docs/DESIGN.md` ("UI quality checklist"), written
to `docs/UI_AUDIT.md` with one numbered finding per problem. Each finding becomes a small task. Findings that would
change the behaviour of a gate need a note in `docs/DECISIONS.md` first.

### 11.7 Gates for Phase 4

- G3 and G4 cover the new screens and both themes (`PROMPT.md`, section 2).
- G5 covers `locked_at`, `must_change_password`, `ui_texts` and their row-level security.
- G6 is new: `npm run test:functions` runs the `admin-users` Edge Function on a local Supabase.
- G1 must still pass with the unchanged acceptance flow.

## 12. Phase 5 additions

Phase 5 adds four things to the finished Phase 4 app. Everything in sections 1 to 11 still holds unless this section
changes it, and the acceptance flow `flows/monthly-timesheet.flow.json` must still pass unchanged.

### 12.1 Reference tables: import, view, adjust, and who sees what

**The admin** can, on the Reference tables screen:

1. **Import a file** into a table. The file is `.xlsx` or `.csv` and is read in the browser. The dialog has these steps: choose the file; for xlsx, choose the sheet; give the header row (default 1); see the first 20 rows; check the columns (the name comes from the header, the type is guessed from the first 1,000 filled cells as boolean, number, date or text, and the admin can change it); choose the target; Import.
2. The target is one of: **a new table** (name and description); **a new version of a table** (valid from, as for any new version); **the draft of a table**, which replaces the rows and columns of its existing draft (offered only when the table has a draft, and it asks first).
3. An import always makes a draft. It never publishes. The admin looks at the draft, adjusts it, and publishes it as today.
4. An import is refused, and nothing is saved, when: the file has more than 50,000 rows or more than 100 columns; a column name is empty or repeated (names are compared without regard to case); a cell does not fit the type of its column. The message names the first problems with row and column (for example "Row 14, column Limit: "abc" is not a number") and says what to do. Blank cells stay blank. Date cells of Excel and text such as `2026-09-30` are dates; other date text is an error that says to fix the file or to choose the type text.
5. **View**: any version, as a read-only grid with paging.
6. **Adjust a draft**: edit cells, add and remove rows, and add, rename, change the type of and remove columns. A published version stays read-only; a change is a new version (section 4, rule 5). The admin can change the description of a table. The name of a table cannot change, because flows point to it by name; to rename, create a new table.
7. The dialog says, behind an info button, that a reference table is shared with every user who has a flow that uses it, and so must not hold personal data.

**A user** sees, on the Reference tables screen, the tables that a flow uses for which the user may view or run that flow: their own personal flows, and shared flows of their groups. A table counts as used when any version of such a flow, draft or published, has a Lookup or Pivot step that points to it. The user opens its versions and rows read-only, and sees "Used by" with the names of those flows. A user sees no button that changes a table. When no flow of the user uses a table, the screen says so in its empty state. A deleted flow no longer counts.

The name and the description of every table are visible to every signed-in user, so the Lookup and Pivot steps can offer every table. A user who picks a table that no saved flow of theirs uses yet cannot open its rows until the flow is saved; the step says so.

Rules for the server: row-level security enforces all of this (section 7). `flow_ref_tables` is kept by a trigger on `flow_versions` and is filled once for the flows that exist.

### 12.2 Sign-out after inactivity

1. The admin sets "Sign out after (hours of no activity)" on a new Admin tab, Settings: a whole number from 1 to 72, default 8. It is stored in `app_settings` as `idle_timeout_hours`. Everyone signed in can read it; only an active admin can change it.
2. Activity is a pointer move or press, a key press, a scroll or wheel, a touch, and the window getting focus. The time of the last activity is kept in the browser (`localStorage`), written at most once every 5 seconds, so several tabs of the same browser share it. A flow run in progress counts as activity for as long as it runs.
3. 2 minutes before the limit a dialog says "You will be signed out in mm:ss because there was no activity", with "Stay signed in" (which counts as activity) and "Sign out now". When the builder or a reference table has unsaved changes, the dialog also says that they will be lost.
4. At the limit the app signs the user out in the browser and shows the sign-in screen with the quiet message "You were signed out after {hours} hours without activity." This is not an error. When the app is opened after the limit has already passed, the user is signed out at once with the same message.
5. The app reads the limit after sign-in and again every 15 minutes, so a new value reaches open sessions without a new sign-in.
6. The check runs in the browser. The sign-out removes the session from the browser; the access token that Supabase issued stays valid until it expires, at most one hour later, which `docs/DEPLOY.md` states under Limits.
7. On the local store (no Supabase) the same logic runs against the in-memory account service, so the e2e tests cover it. A development hook shortens the limit for tests.

### 12.3 Texts: both languages at once

The Admin tab Texts no longer asks for a language.

1. The table has the columns Key, English, Vietnamese and Actions. Each language cell shows the current text (two lines at most; the full text is read by screen readers and shown in the edit dialog) and a badge "Edited" when it differs from the default.
2. Filters: search (a key, or a text in either language), screen (the first part of the key), and "Edited only".
3. Edit opens one dialog with the key and two text areas side by side, English and Vietnamese, each with its default below it and a "Reset" for that language. One Save saves both; Ctrl+Enter also saves; Tab goes English, Vietnamese, Save.
4. Both texts are checked against the placeholders of their own default (section 11.3). If either text fails, nothing is saved, and the error sits under the text that failed. A text that equals its default is not stored.
5. The save is one action on the server: either both changes are stored or neither is.
6. "Reset both" in the dialog and in the row removes the edits of the key in both languages.

### 12.4 Collapsible panels

Every panel at the side of a screen can be collapsed to a narrow rail and opened again:

| Panel | Where | Open | Collapsed |
| --- | --- | --- | --- |
| Sidebar | Every screen except the builder | 232 px | 64 px rail |
| Step list | Builder, left | 184 px | 48 px rail |
| Settings panel | Builder, right | 380 px | 48 px rail |
| Table list | Reference tables, left | its width today | 48 px rail |

1. Each panel has a toggle button at its top (36 px, an icon, `aria-expanded`, an accessible name such as "Collapse sidebar" or "Expand settings panel"). The rail keeps the toggle.
2. The state of each panel is kept per user in the browser and applied before the first paint, so a reload does not flash the other state. Every panel starts open.
3. The sidebar rail shows the navigation as icons with the same accessible names, a "Create flow" button as an icon, and one user button that opens the same four controls as the open footer (language, theme, change password, sign out). Nothing that the open sidebar offers becomes unreachable.
4. The step list rail shows only the toggle: steps are added from the open list. The settings panel rail shows the toggle and, written upright, the name of the selected step. Clicking a step card on the canvas opens a collapsed settings panel, because it shows the intent to configure that step.
5. The content next to a collapsed panel takes the space. The canvas keeps the position of its steps, and "Fit to screen" uses the new size. The title and the first block of a screen keep their y (DESIGN, Layout).
6. A transition is at most 200 ms and does not run with `prefers-reduced-motion`.
7. The window is still at least 1280 px wide; collapsing is for room, not for a smaller window.

### 12.5 Gates for Phase 5

- G3 has the journeys of this section: an admin imports a csv and an xlsx file into a new table, a new version and a draft, and publishes; a user sees only the tables of their flows; a user is signed out after the limit (with a fake clock) and keeps the session when active; the admin changes the limit and it reaches an open session; the admin edits one text in both languages with one Save; every panel collapses, survives a reload and opens again.
- G4 checks every route in both themes with panels open, and the routes with each kind of panel collapsed (light at 1280 and 1440 px, dark at 1440 px), the new dialogs and the new tabs, with the pseudo-locale check on all of them.
- G5 covers `app_settings`, `flow_ref_tables` and the new row-level security on `ref_table_versions` (every cell of the permission table in section 7), and the function that saves two texts in one transaction.
- G6 and G1 are unchanged: `admin-users` still passes `npm run test:functions`, and the acceptance flow still passes untouched.

## 13. Phase 6 additions

Phase 6 adds three things to the finished Phase 5 app. Everything in sections 1 to 12 still holds unless this section
changes it, and the acceptance flow `flows/monthly-timesheet.flow.json` must still pass unchanged (its definition keeps
`schemaVersion` 1 and is not edited).

### 13.1 Dragging steps on the canvas

Dragging a step card on the canvas is jerky today, and a card can disappear while it is dragged. The cause is not known
yet: the first task measures it. The requirements are about what the user sees:

1. A step never disappears: during a drag and after the drop, every step of the flow is in the page, visible, and at the
   position the user left it (or where React Flow panned it to, when the drag reached the edge of the canvas).
2. A drag is smooth: in headless Chromium at 1440 x 900, with 12 steps, the 95th percentile of the time between two
   frames while a card is dragged is at most 33 ms, and with 60 steps at most 50 ms (a measured budget; T6.2 records the
   numbers it reached and the test keeps them).
3. One drag is one change: the position is written to the flow definition when the card is dropped, not on every pointer
   move. The "unsaved changes" state turns on once, and the settings panel, the step list and the other cards do not render
   again during a drag.
4. The edges follow the card during the drag. The selection is kept. A published (read-only) version cannot be dragged.
5. The same holds with each panel open and collapsed, and for a step that is dragged in from the step list.

### 13.2 Input files that hold a table inside a larger sheet

A file exported from another system often has a title block above the table, the table inside one part of the sheet, and
a footer under it (totals, signatures, a date and place). Today the Input step has only a header row, rows to skip and
fill down. From Phase 6:

1. **A region.** The Input step can read only the table: from the header row down, from a first column to a last column,
   up to a stop rule. The stop rule is one of: the end of the sheet (the default, as today); the first row that is empty
   in the whole region (or the first N empty rows in a row, N from 1 to 10); the first row where a chosen column (or any
   column) contains, starts with or equals a text, such as "Prepared by" or "Signature" (not case sensitive, and the row
   itself is not read); a fixed last row. A list of rows to ignore can name a column and a text, for example subtotal rows.
   A count of **total rows at the bottom to remove** (0 to 10, 0 by default; 1 or 2 in practice) leaves out the last rows of the
   table, counted after the stop rule, the rows to ignore and the empty rows. The analysis of a sample file proposes the count
   when the last 1 or 2 rows of the table are sums of the numbers above them (a column whose number is the sum of at least two
   numbers above, with another column that is empty or text, or two such columns). A total row that has a total word is taken
   by the rows to ignore instead, never counted twice. The setting does not take a parameter.
   Rows above the header row and below the stop rule are never loaded, so a text in the footer cannot break a column type.
2. **The columns the file must have.** The step can list the column names that the file must contain (case does not
   matter, order does not matter, other columns are allowed). When the file lacks one, the run stops before any step runs and
   says which are missing and which columns the file has instead. A step without the list works as today.
3. **Analyze a sample file.** In the builder, on the Test tab of an Input step, where the person chooses a test file, a
   button "Analyze file" reads the file in the browser and proposes: the sheet (when the first sheet holds no table, the sheet
   with the largest table), the header row, the first and last column, a stop rule, the columns the file must have, and the
   columns that look like merged cells (to fill down). Each proposal has a confidence (high, medium, low) and a reason that
   is shown behind an info button. The analysis also lists the areas that it leaves out (title rows, footer rows) and any other
   tables that it found in the sheet, with their rows and columns, so the person sees what is not read.
4. The proposal is never applied by itself. The person looks at a preview of the sheet with the region marked and the other
   rows dimmed, changes what is wrong, and presses "Apply to the step", which fills the Configure tab. Anything that the
   analysis cannot decide is left empty and said so; a wrong guess that nobody sees is worse than no guess.
5. The sample file stays in the browser, like every input file (section 3). The analysis sends no request that carries file
   content, and no file is stored on the server: only the settings of the step are saved with the flow. Anyone who can edit the
   flow can analyze a file; it is not an admin feature.
6. The analysis reads at most 2,000 rows and 100 columns of one sheet and finishes in under 2 seconds on the benchmark file
   of 2,000 rows. It uses no data of the test files in the repository: the words that mark a footer ("Prepared by",
   "Signature", "Người lập", "Ký tên", and similar) are a short list of generic words in English and Vietnamese kept in one
   module, never an employee ID, a name or a number of the acceptance data.
7. The region applies to xlsx and csv alike. A csv file has no sheets; its columns are numbered. The result is the same table
   whichever way the file is read (the streaming xlsx reader or DuckDB `read_csv`).

### 13.3 Parameters in every input box, and the Reference table step

Parameters (section 11.5) are defined as today, in the Parameters panel on the right of the builder; nothing about that panel
changes. They work in formulas only. From Phase 6 they also work in the input boxes of every step, and a shared reference table
can be put on the canvas like any other step.

**Parameters in the input boxes**

1. A single-value setting can take a parameter. In the flow definition `{"$param": "period"}` replaces the literal value. The
   definition format gets `schemaVersion` 3; older definitions load unchanged and the acceptance flow is not edited.
2. **Which settings.** Every single-value setting of every step: a text, a number, a date, a yes/no switch, and a dropdown of
   fixed choices (for example the Input step's sheet and header row, the Output step's file name, the Pivot step's fill value,
   the Unpivot step's new column names, the Lookup step's behaviour when nothing matches). Not: the choice of a column of the
   data, the rows of a list or a grid (Column mapping rows, Group by aggregations, Lookup keys), and formulas and SQL, which read
   parameters with `PARAM("key")` and the table `params` (section 11.5). One registry module lists the settings with their type,
   and a test fails when a setting of a step form is neither in the registry nor in its short list of exclusions, so a new
   setting cannot be forgotten. From Phase 9 the text boxes of the print layout of an Output step take a parameter too (section 16.1,
   D142): the date line, the text of each header line, and the title, line and name of each signer. The switches, the
   choices and the buttons of the group (paper, orientation, margins, alignment, bold, size) do not. The binding sits in the field
   (`{"print": {"paper": {"$param": "paper"}}}`) and is named by its path (`print.paper`, `print.header.0.text`) in the messages.
3. **Types.** A parameter fits a setting of the same type; a `list` parameter fits a text setting; for a dropdown of fixed
   choices the value must be one of its choices (checked before the run, with the choices named). A parameter that is blank
   and optional leaves an optional setting unset; for a required setting it is an error that names the step and the setting.
4. **Resolved before the run.** The engine replaces every binding by the value of its parameter before a step is compiled, so
   the step modules see plain values and do not change. The Test tab (with its test parameter values) and the Run screen show
   the resolved value next to the setting ("Now: Sheet1"), so the person sees what will be used. Values stay in the browser
   (section 11.5 item 6).

**The Reference table step**

5. A new step, "Reference table", is one entry of the step list (not one per table). It is added to the canvas like any other
   step (dragged in, or with its button). It has no input and one output. The table is chosen afterwards, in the Configure tab,
   from a dropdown of every table name (as the Lookup step offers them). The step loads all columns and rows of the table.
6. **Version and date.** The step uses the version of the table that is valid on the effective date of the run, which is the same
   effective date that selects the flow version, with the same rule and the same engine functions as the Lookup step (section 4).
   The Run screen lists the table and its version with the other versions used; the Test tab shows the version used for its test
   date ("v2, from 01 Jul 2026 to 31 Dec 2026"). When no version covers the date, or versions overlap, the run stops with the
   existing message that says which table and which date.
7. **The date check.** Before a flow version is published, and on the Reference table step, the app checks the whole range of the
   flow version (its start and end dates) against the published versions of each table that the flow reads. A day with no version
   of a table is shown as a warning that names the table and the days ("OT limits has no published version from 01 Jan 2027 to
   30 Jun 2027: a run for these dates will stop"). The warning does not block the publish, because the admin may add the table
   version next. The same function serves the step, the publish dialog and the Run screen.
8. **Connecting it.** Its output connects to any step that takes a table: the right input of Lookup and Join, Append, Pivot,
   SQL. The "Reference table" source that the Lookup step already offers stays, so flows made before Phase 6 run unchanged.
9. **Who reads which table (section 12.1) follows.** A Reference table step counts as reading its table: `flow_ref_tables`
   lists it, so a person who may run the flow can read the rows. The database function that fills `flow_ref_tables` and
   `referencedTables()` of the engine give the same answer for the same definition, with this step included; a test keeps them
   together (migration 18). Until the flow is saved the table is not readable for a person who does not yet have a flow that
   reads it, and the step says "Save the flow to read this table", as the Lookup step does.
10. A flow without parameters in input boxes and without the step works as before.

### 13.4 Gates for Phase 6

- G1 adds the layouts: a generated set of files with a title block, a table inside the sheet, a footer, merged title cells,
  more than one table in a sheet, a header on a later row, and the same as csv, each run through the real engine in Chromium
  with the settings of its region and compared to the expected rows cell by cell. The generator is a script of the repository
  (never `testcase/`); a second set runs the analysis and expects it to find the region of each clear layout and to report low
  confidence on the ambiguous ones. A flow with a Reference table step runs with the table version of the effective date (two
  versions, two dates), and a flow whose Input step takes its sheet and header row from parameters runs. The two acceptance
  datasets still pass with the same flow file.
- G2 has unit tests for the region and the stop rules, the columns the file must have, the analysis, the parameter bindings, the
  registry of settings that take a parameter, the Reference table step and the date check.
- G3 has the journeys of this section: dragging steps (the budgets of 13.1, no step disappears, one drag is one change); an
  Input step is set up from a sample file with Analyze file and runs; settings of several steps take a parameter and the Test tab and
  the Run screen show the resolved values; a Reference table step is dragged in, a table is chosen, and it feeds a Lookup and an
  Append; the date check warns about a gap; a file that lacks a required column stops with the message; the analysis sends no
  request with file content.
- G4 checks every new route in both themes (light at 1280 and 1440 px, dark at 1440 px) with the pseudo-locale check: the parameter
  control and a field that uses a parameter, the Reference table step and its states, the date check warning, the analysis
  panel in each state, the region preview, the run messages.
- G5 covers migration 18 (the function that lists the tables a definition reads, now with the Reference table step, the trigger,
  the backfill) with the parity cases of the engine, and `ref_table_versions` access for a table that a flow reads only through
  the Reference table step.
- G6 (`admin-users`) and G0 (the spike) are unchanged.

## 14. Phase 7 additions

Phase 7 changes how the whole app looks, and nothing else. It adds no feature, no setting, no table, no migration, and it
does not change the engine, the flow definition, the data stores, the wording of any text or any behaviour. Everything in
sections 1 to 13 still holds, the acceptance flow `flows/monthly-timesheet.flow.json` is not edited, and the budgets of
section 13.1 (dragging steps) still hold. Requirement 1 is below; more requirements of the same kind are added as 14.x.

The visual authority is the design system "Harold" (Spatial), kept in this repository as a snapshot in `design/harold/`
(`design/harold/SOURCE.md` says where it came from). Where it disagrees with `design/screens/` (the teal look of Phases 2
to 6), Harold wins. From Phase 11 the authority is Harold Lucian (section 18); the Spatial look of this section is replaced. `docs/DESIGN.md` ("Harold design system (Phase 7)") records the exact values and what replaces each old rule.

### 14.1 The look

1. Glass panels over a soft blue scene, in the style of visionOS: a translucent panel with blur, a lit top edge and a soft
   shadow. The scene is the only gradient of the app. Dark and light are both Harold themes, and both hold the same
   contrast targets.
2. One blue (`primary` as a fill, `primary-text` as text and line). The warm second hue (Ember, `accent`) appears at most
   once per screen and never means a warning or an error. The orange call-to-action button of Phases 2 to 6 is gone: the
   one main action of a screen is the one `primary` button.
3. Type is Be Vietnam Pro, with full Vietnamese support, and JetBrains Mono for formulas and code. Both are served by the
   app itself (no font request to another address). Vietnamese marks never clip: text styles keep the line heights of the
   Harold type table.
4. Shape: radii of 8, 14, 22 and 32 px and pills. Controls have fixed heights of 32 and 40 px, no outline on buttons,
   and an outline of `border-strong` on inputs. Spacing uses only 4, 8, 12, 16, 24, 32, 48 and 64 px.
5. Icons are the 47 Lucide icons of Harold, drawn in `currentColor`.

### 14.2 Tokens and themes

1. `src/ui/tokens.css` holds the Harold tokens of `design/harold/tokens.json`, with the same names and values, for both
   themes. A test reads the snapshot and fails when the two differ. No raw colour, radius, shadow or blur value exists
   outside `tokens.css`.
2. The tokens of Phases 2 to 6 (`--color-bg`, `--color-card`, `--color-cta`, ...) are replaced. While the app is being
   moved they may exist as aliases that point to Harold tokens; at the end of the phase no alias and no use of an old name
   is left, and a test fails if one comes back.
3. The Light, Dark and System choice of Phase 4 stays. System follows the operating system; when the browser reports no
   preference the app uses dark (Harold's default).
4. Contrast is tested, not assumed. A unit test composites every translucent surface over the scene (the lightest part
   of it) and checks every text and ground pair of both themes at 4.5:1 (3:1 for control borders, focus rings and
   icons that carry meaning). If a Harold value fails its own target, the test records the pair and the build asks
   Harold under "Needs Harold" instead of changing the value.
5. React Flow takes its colours from the tokens (dots, edges, handles, selection, controls) in both themes.

### 14.3 Glass, and what it must not cost

1. A glass panel is: translucent fill, `blur-md` with `saturate(1.5)`, a 1 px `border` and `shadow-sm`. Menus, selects, date
   pickers, dialogs, toasts and sticky table headers use `surface-overlay` (nearly opaque). A panel inside a panel uses the
   inset tint, not a second blur.
2. No limit on glass: Harold's recipe may be used on any surface, in any number, including tables, grids, the step cards and
   the controls of the canvas. Two things still hold. A blurred element does not change size by animation (the width of a
   collapsing panel keeps its 200 ms and the panel has no blur while it moves, 14.4). And the one safeguard is the drag budget:
   if blur makes a drag test of 13.1 fail, the build removes the blur from the element that causes it (the `surface-overlay`
   fill stays), records which element and why in `docs/DECISIONS.md`, and does not loosen the budget.
3. Text on glass keeps its contrast (14.2 item 4). Long reading and long forms may use `surface-overlay` where the contrast
   test or the review shows that glass hurts them; that is a choice per surface, not a rule.
4. Fallbacks: without `backdrop-filter`, and under `prefers-reduced-transparency`, glass panels switch to
   `surface-overlay` with no blur.
5. Dragging a step is as smooth as before: the tests of 13.1 pass unchanged on the new look (`e2e/canvas-drag.spec.ts`
   keeps its budgets and its numbers; `npm run perf:canvas` is run again and its report replaced).

### 14.4 Controls, layout and states

1. Every component of the app is restyled to its Harold counterpart: button and icon button (primary, secondary, ghost,
   danger; sizes 32 and 40 px), text field, dropdown, date picker, checkbox, search field, tabs and filter chips,
   dialog, menu, info button and its popover, toast, badge, card, table, skeleton, empty state, error and warning
   messages (the Harold alert), progress bar, pagination, breadcrumbs, sidebar, page header. The behaviour and the keyboard
   keys of each stay as they are.
2. Page structure: the 240 px sidebar (a 64 px rail when collapsed, SPEC 12.4), a 64 px page header with breadcrumbs, the
   title with its info button and the actions, content up to 1200 px wide. The builder keeps its panel widths (184, 380 and
   the 48 px rails) and its 240 x 56 px step cards; only their look changes. The minimum window width stays 1280 px.
3. Tables: header 40 px, rows 44 px plus a 1 px divider (dense 36 px), numbers right-aligned in tabular figures, status
   always a word or an icon with a colour.
4. Focus: a 2 px `primary-text` ring with a 2 px gap in the scene colour on every interactive element, in both themes.
5. Motion: 120 ms for hover, press and toggles, 200 ms for menus and popovers, 260 ms for dialogs, closing about two
   thirds of that; only opacity and transform move; none with `prefers-reduced-motion`. The one exception is the width
   of a collapsing panel (Phase 5): it keeps its 200 ms and the panel has no blur while it moves.
6. Loading, empty and error states keep their rules (DESIGN "Loading, empty, and error states"): skeleton in the final
   layout after 300 ms, an empty state with one action, an error that says what failed and what to do.
7. The patterns that Harold names under "Avoid" are not used: a gradient other than the scene, gradient text, a glow around
   a component, a card with a coloured stripe on one side, emoji, an icon in a coloured circle above a card title.

### 14.5 What does not change

- Every flow, run, version, permission, reference table and text behaves as before; the catalog keys and both languages stay.
- Dates stay `30 Sep 2026` and numbers keep their current format in every language (Harold's Vietnamese formats
  `20/11/2026` and `3.024` are a later phase, see "Needs Harold").
- The parts of Harold made for phones and for charts (app bar, bottom navigation, sheet, list item, KPI tile, avatar,
  chart colours) are not used: the app is for laptops, 1280 px and wider.
- `src/engine/`, `src/store/`, `supabase/` and the flow file have no change at all.

### 14.6 Gates for Phase 7

- G1, G5 and G6 are unchanged and must still pass. A search of the diff against `main` finds no change in `src/engine/`,
  `src/store/`, `supabase/` or `flows/`.
- G2 has the token parity test, the contrast test with composited surfaces, a test that no old token name or raw colour is
  left, the icon set test (every icon the app uses is in the set) and the font test (the families load from the app's own
  files).
- G3 passes unchanged: every journey of Phases 2 to 6, the drag budgets included. A selector may change only when the
  markup changed on purpose, and the log says which. New: the three themes show every journey's key screen readable
  (Light, Dark, System with no preference), the fallbacks without blur render, the Vietnamese sample text is not clipped,
  and a run sends no request to a font or script host.
- G4 holds the Harold rules on every route in light at 1280 and 1440 px and in dark at 1440 px, with the pseudo-locale check:
  button heights 32 and 40 px (and the 24 px info button), one `primary` button per screen, table rows 45 px, sidebar 240
  or 64 px, no gradient except the scene, no coloured stripe on one side of a
  card, font sizes only from the Harold scale, the 4 px spacing scale of 14.1, the focus ring, and axe.
- The Pages build (`npm run build:pages`) stays under its size limit with the fonts, and `npm run test:acceptance:pages` passes.

## 15. Phase 8 additions

Phase 8 makes a flow faster to build and adds seven steps. It has no server part: no migration, no change to `src/store/`
or `supabase/`, and `DataStore` is unchanged. Everything in sections 1 to 14 still holds. The acceptance flow
`flows/monthly-timesheet.flow.json` is not edited and keeps `schemaVersion` 1, and `testcase/` is not read or changed. The
drag budgets of section 13.1 still hold.

### 15.1 Auto arrange, align and distribute

1. A button "Auto arrange" in the canvas controls puts the steps in order. With no selection, or one step selected, it
   arranges the whole flow. With two or more steps selected it arranges only those, and keeps the top left corner of
   their bounding box where it is.
2. The layout runs from left to right. A step is in the column after the last of its inputs (the longest path from a step
   with no input). Inside a column the steps are ordered to reduce crossing edges (the average row of their neighbours),
   with the `match` output of a Filter above its `nomatch` output. The gap between columns is 80 px and between steps in a
   column 40 px, the columns are centred on one horizontal axis, and flows that are not connected to each other are stacked
   with 120 px between them. The result depends only on the flow: arranging twice gives the same positions.
3. Arranging is one change of the flow definition (the "unsaved changes" state turns on once). The view is fitted to the
   result. A toast says "Steps arranged" and has "Undo", which puts every position back; it goes away with the next change.
   A published (read-only) version cannot be arranged: the button is disabled.
4. With two or more steps selected, a small toolbar offers Align left, centre, right, top, middle and bottom, and with three
   or more Distribute horizontally and vertically (equal gaps between the edges of the cards, the two outermost steps stay).
   Each is one change. A switch "Snap to grid" (8 px) is kept per user in the browser and is off by default.

### 15.2 Adding steps faster

1. When exactly one step is selected and it has a free output, adding a step (a click on its button, Enter or Space on it)
   puts the new step to the right of the selected one, on the same row or the first free place, and connects the selected
   step to the first input of the new step that is free and required (Lookup and Join: the left input; Append: the first).
   A Filter connects through `match`. Nothing is connected when the new step has no input (Input file, Reference table),
   when the selected step has no free output (Output) or when no input of the new step fits. With no selection, or with
   several steps selected, a step is added as before.
2. A step dragged from the step list and dropped on an edge goes between the two steps: the edge is split into source to new
   step and new step to target. When the new step cannot take the source or give the target (no input, no output, a second
   input that is required) it is added without touching the edge.
3. Ctrl+D (Cmd+D on a Mac) duplicates the selected steps; Ctrl+C and Ctrl+V copy and paste them. A "Duplicate" button is also
   in the settings panel for a selected step. The copy keeps the settings, bound parameters and the name with " (copy)" added.
   The key of an Input file step is made unique ("Main 2") because a key stands for one test file and one file of a run. Edges
   between copied steps are copied; edges to steps that are not copied are not. The copy is offset by 40 px. Pasting works in
   another version or another flow of the same tab (the clipboard is in memory, it is gone on reload and it is not sent
   anywhere). Each action is one change. A read-only version cannot be pasted into. The keys do not act while a text field has focus.

### 15.3 The preview in a large popup

1. The Test tab preview has an "Expand" button that opens the same rows in a large dialog (up to 90% of the window in each
   direction, at least 960 x 560 px) with a header row that stays in place while the rows scroll, a first column of row
   numbers, and a vertical and a horizontal scroll bar.
2. The popup has "First rows" and "Last rows" (the two previews of item 3), a "Find" box that
   keeps the rows whose text contains the typed text (not case sensitive, in the rows that are loaded) and says how many
   rows match, and "Show more", which runs the preview again with up to 1,000 rows. The message under the table says how many
   rows of how many are shown. Escape closes the popup and the focus goes back to the Expand button.
3. The Test tab has "Preview last rows" next to "Preview first rows" (already built after Phase 7, kept): it shows the last 100 rows to
   check how the end of a file was read. The popup uses both. The numbers of the rows are those of the whole table.
4. The popup shows data in the browser only. A preview sends no request that carries file content, as before.

### 15.4 New steps

Each new step is one node type with its module in `src/engine/nodes/`, its settings in the JSON schema, validation with a
clear message, unit tests, a card, a Configure form, a Test tab, help behind an info button, catalog keys in English and
Vietnamese, and an icon of the Harold set. Single-value settings take a parameter (section 13.3). A flow that holds one of
these steps has `schemaVersion` 4; older definitions (1 to 3) load unchanged, and the acceptance flow stays at 1. The step list has three new groups:
Rows (Sort, Remove duplicates, Top N), Text (Split column, Clean text) and Quality (Check, Compare).

1. **Sort.** One input, one output. A list of keys, each a column (or a formula) with a direction; empty values go last. The
   row order is kept by the steps that work row by row (Filter, Column mapping, Formula column, Split column, Clean text,
   Top N, Check) and is not promised after Group by, Pivot, Unpivot and Append, so a Sort is placed before the step that
   needs the order (Top N, Remove duplicates with "keep first", Output).
2. **Remove duplicates.** One input, outputs `kept` and `removed`. The columns that decide (all columns by default) and
   "keep the first" or "keep the last" of the rows in their current order. Empty values equal each other. `kept` keeps the
   order of the input.
3. **Top N.** One input, one output. N (a whole number from 1 to 1,000,000; it takes a parameter), "by" a column or formula
   with largest or smallest first, or "first rows in the current order", and optional group columns ("the 3 largest per
   department"). Rows with equal values at the limit are cut by their order in the input (no ties kept), and the result is
   sorted by the order column within each group.
4. **Split column.** One input, one output. A text column, and how to cut: at every comma, semicolon, space, tab, or a
   given text; at the first space; or at the last space (a full name into the family and middle names and the given name,
   the usual cut of a Vietnamese name). The names of the new columns, how many parts there are, "put the rest in the last
   part" or "drop the rest", trim each part, and keep or drop the original column. A part that is missing is empty. A new
   name that already exists is an error that says which.
5. **Clean text.** One input, one output. The columns to clean (text columns) and any of: trim the ends, collapse runs of
   spaces to one, remove characters that do not print (line breaks, tabs, non-breaking spaces become a space), UPPER, lower or Proper Case,
   and remove Vietnamese marks (the base letter, with `đ` and `Đ` as `d` and `D`). The result replaces the column, or is
   written to a new column named by adding a suffix.
6. **Check.** One input, outputs `ok` and `errors`. A list of rules; a rule has a name, a condition (a Tier 1 formula that
   is true when the row is fine) and a message. `ok` holds the rows that pass every rule, in order. `errors` holds the
   input columns plus `Rule` and `Message`, one row for every rule that a row fails, so a row that fails two rules appears
   twice. A condition that is empty or null for a row counts as a fail. A setting "Stop the run when a rule fails" is off
   by default; when it is on, a run with at least one error stops with the number of failures per rule. The Test tab and the
   Run screen say how many rows failed each rule.
7. **Compare.** Two inputs, `new` and `old`, and outputs `added` (keys only in new), `removed` (keys only in old) and
   `changed` (keys in both with at least one compared column different). One or more key columns (they must be unique in
   each input: a repeated key stops the run and names it) and the columns to compare (the columns both inputs have, except
   the keys, by default). `changed` holds the keys, the column `Changed columns` (the names, joined by a comma) and for each
   compared column its new value and its old value (`Hours` and `Hours (old)`). Values are compared as the typed values
   (number to number, date to date; empty equals empty).

### 15.5 What does not change

- No server part: no migration, no change to the stores or to `supabase/`, no new function; a deployment on Phase 7 needs only the new app files.
- Existing flows load and run unchanged; a flow without the new steps keeps its `schemaVersion`.
- The acceptance flow, both datasets and the expected workbooks, the drag budgets of section 13.1 and the privacy rule (no
  request carries file content) hold.
- Dates, numbers and the look follow Phases 6 and 7. The new controls use the Harold tokens and icons only.

### 15.6 Gates for Phase 8

- G1 adds a generated flow for each new step, run through the real engine in Chromium and compared to expected rows computed
  in the test by a plain loop (never from `testcase/`), including empty values, Vietnamese text, a repeated key and ties; the
  two acceptance datasets still pass with the same flow file.
- G2 has unit tests for the arrange layout (order, spacing, idempotence, filter outputs, disconnected flows, a selection, align
  and distribute), the connection rules of 15.2, the copy rules (unique keys, edges), and every new node (settings
  validation, SQL, the cases above), plus the catalog test (every key in both languages, every icon in the Harold set).
- G3 has the journeys of this section: Auto arrange on a messy flow (and Undo); align and distribute; adding steps after the
  selected one builds a connected flow without a drag; a step dropped on an edge; duplicate, copy and paste into another flow;
  the preview popup (first and last rows, Find, Show more up to 1,000 rows, Escape); one run through each new step; and the
  drag budgets, which stay as they are.
- G4 checks every new route and state in both themes (light at 1280 and 1440 px, dark at 1440 px) with the pseudo-locale
  check: the canvas controls and the selection toolbar, the popup, and the card and form of each new step.
- G5 and G6 are unchanged; `test:db` still applies the migrations 1 to 20 from zero.

## 16. Phase 9 additions

Phase 9 adds a print layout to the Output step and reference tables that take their values from another table. It adds one
migration, number 21, and one dependency (ExcelJS, used only when a print layout is on). Everything in sections 1 to 15
still holds, the acceptance flow `flows/monthly-timesheet.flow.json` is not edited (it has no print layout, so it is written
as before), and `testcase/` is not read or changed.

### 16.1 A print layout for the Output step

The Output step can write an xlsx sheet that prints as it is: a header block, the table with its header row on every page,
a signature block at the end and page numbers. It is for reports; the default is off, and with it off the step writes the
file exactly as before.

1. **Switch.** The Configure tab of an Output step (format xlsx) has a group "Print layout" with a switch, off by default.
   With the format csv the group is not shown. Several Output steps can write one workbook: each sheet has its own print
   layout; a workbook with at least one print layout is written by ExcelJS (loaded only then, as a separate file of the
   build), and a workbook without one is written as before.
2. **Page.** Paper A4 (default), A3 or Letter; portrait (default) or landscape; margins normal, narrow or wide; "fit all
   columns on one page wide" (on by default, the height is free). The table header row repeats at the top of every page.
   Gridlines are not printed. The print area is the header block, the table and the signature block.
3. **Table.** Thin borders on every cell, a bold header row on a light fill, numbers right aligned, dates as dates, text as text,
   column widths from the content (at least 8 and at most 50 characters), long text wrapped. The values are those of the
   normal file: reading the table back gives the same cells as the file without a print layout.
4. **Header block.** Up to 6 lines above the table, on the first page: the company name, the name of the report, the period,
   and so on. A line has its text, its alignment (left, centre, right), bold, and a size (normal, large, extra large). It
   is merged across the width of the table. A line can hold these tokens, which are replaced when the file is written:
   `{effective_date}` (the effective date as `30/09/2026`), `{month_year}` (`09/2026`), `{run_date}` (the day of the run,
   `dd/mm/yyyy`), `{flow}` (the name of the flow), `{rows}` (the number of rows of the table), and `{param:key}` (the value of a
   parameter, as text). An unknown token or a parameter that does not exist is a validation error that names it. A text box of the
   layout can also take a parameter (section 13.3): the text of a line, the date line, a signer's title, line or name. The Test tab and
   the print preview use the test values of the parameters in these fields.
5. **Signature block.** At the end of the report, directly after the last row on the last page: an optional line on the right
   (for example `Hà Nội, ngày {day} tháng {month} năm {year}` with the tokens `{day}`, `{month}` and `{year}` of the run date),
   then 1 to 5 signers side by side in equal columns: a title in bold ("Người lập biểu"), a line in italics under it ("(Ký,
   ghi rõ họ tên)"), a space of four rows to sign, and an optional name. If the block would not fit on what is left of
   the last page, a page break is put before it, so the block is never cut in two. The pages are decided by the plan of the report
   (`src/engine/output/print/plan.ts`) and not by Excel: the file states the width of every column, the height of every row (from a
   measure of the text that is never lower than what Excel needs), the scale as a number and a manual page break after every page. The
   preview draws the same plan, so the pages that it shows are the pages of the file (D141).
6. **Page numbers.** "Trang 1/5" in the middle of the footer of every page (a switch, on by default). It follows the language of the app: "Page 1/5" when the app is in English.
7. **Size.** A print layout is for reports of up to 20,000 rows; a larger table is refused with a message that says to turn the
   layout off. T9.1 measures the time and the memory and can lower the limit.
8. **Print preview.** The Test tab of an Output step with a print layout reads every row of the table (up to the limit) and shows the
   first page and the last page of the report at their true size, from the plan: the header block, the header row, the rows that are on
   the page, the signature block, the footer. They are the pages of the file, with the same rows on each page; the only thing that can
   change them is a printer that adds its own margins. It can be opened in the large popup of 15.3.
9. **Privacy.** The file is made in the browser. The ExcelJS file is a static asset, and no request carries file content.
   A file with no layout is written as before, byte for byte. When one xlsx file holds a sheet with a layout and a sheet without, the whole
   file is written by ExcelJS: the plain sheet has the same cells and the table style of the writer (D137).

### 16.2 Reference tables that take their values from another table

A table B can take the distinct values of one column of a table A as its key column. The admin then fills the other columns of B.
When new values appear in A, B gets them without anyone typing, and the admin is told.

1. **Link.** An admin links B to A: "Link to a table" in the More menu of B, or "Take the values from a column of another table"
   when a table is made. The admin chooses A, the column of A (`c`), and the key column of B that holds the values (it is added
   as the first column if it does not exist). A table has at most one link as B, and A can feed several tables. A chain (B feeds
   C) is allowed; a cycle is refused with the names of the tables. The link can be removed ("Unlink"): B becomes an ordinary
   table and keeps its rows. A flow reads B as any reference table; the engine does not know about the link.
2. **Values.** The distinct values of `c` in a published version of A: text trimmed, blank values left out, case and accents
   count (`a` and `A` are two values). When a link is made, the values come from the version of A that is in effect today (the
   last published version when none is) and B gets a draft with them as its rows: the key column filled, the other columns empty.
3. **When A changes.** When a version of A is published, every table linked to A takes the values of that version that its key
   column does not hold yet (in any version of B, draft or published). They are added as rows to the draft of B; if B has no
   draft, one is made as a copy of its latest published version. The draft starts on the day the new version of A starts when
   that is after the start of B's last published version, otherwise on the day after the end of B's latest published range
   (the day after its start when that range has no end, D139; today when B has no published version). B is never published by this: the admin does it. A draft of A does not change B. The publish
   of A and the update of B happen together, or neither happens. A value that leaves A stays in B and is shown as "Not in A
   any more" (information, nothing is deleted); the values that A holds are those of its latest published version (D140).
4. **The notice.** The admin sees it in the app, nowhere else (there is no email). Each time rows were added, B has an open
   notice "{n} new values from {A} · {c} need their other columns: {first values}". It shows on the Reference tables screen
   (on the table, with "Open the draft"), as a dot on "Reference tables" in the sidebar, and in the draft the new rows are marked
   "New". The notice closes when the draft that holds the values is published. Publishing with new rows that have every other
   column empty shows a quiet warning in the publish dialog and does not block it.
5. **Refusals.** Publishing a version of A without the linked column is refused and names the linked tables. Deleting A while a
   table is linked to it is refused and names them (unlink first). Deleting B works as before and drops its link.
6. **Rights.** Only an admin links, unlinks, and sees the notices. Who reads the rows of B is as in section 12.1.
7. **Server.** Migration `20261118000021` adds the link to `ref_tables` (`link_table_id`, `link_column`, `key_column`), the table
   `ref_table_link_events` (admin only), the function that applies a link, the change of `publish_ref_table_version` that calls
   it, the cycle and column checks, and the change of `delete_ref_table`. `LocalStore` and `SupabaseStore` give the same messages
   and results; a shared list of cases (`supabase/tests/ref-link-cases.json`) is used by the database test and the unit test.

### 16.3 What does not change

- A flow, a version, a run and the files of a run with no print layout and no link behave as before; the acceptance flow and both datasets pass unchanged.
- The privacy rule holds (no request carries file content), the drag budgets of 13.1 and the Phase 8 steps are untouched.
- No PDF and no email (see the out-of-scope list). An image on the page comes in Phase 15 (section 22).

### 16.4 Gates for Phase 9

- G1 adds a generated flow with a print layout, run through the real engine in Chromium: the file is read back and its table
  equals the table of the same flow without a layout, cell by cell; the page setup (paper, orientation, margins, fit to width,
  the repeated header row, the footer), the header lines (merged, with the tokens replaced) and the signature block are checked
  in the file; a flow with two sheets; a table of 20,000 rows within the measured time. The two acceptance datasets still pass
  with the same flow file and the same bytes as before.
- G2 has unit tests for the print settings and tokens, the writer, the page-break rule, the link rules (distinct values, new
  values, cycles, refusals), and the catalog keys.
- G3 has the journeys: a flow with a print layout is built, previewed, run and downloaded; a table is linked, a version of A is published
  with a new value, B gets a draft, the admin sees the notice, fills the columns, publishes, and the notice closes; a chain; a cycle is refused.
- G4 checks every new route and state in both themes (the print group of the Output form, the print preview, the link dialog,
  the notice, the dot in the sidebar, the marked rows), with the pseudo-locale check.
- G5 covers migration 21 from zero (the link columns, the events table and its rules, the publish function with the cascade, atomic
  with the publish, the cycle and the column checks, the delete refusal, the grants) with the shared cases.
- The Pages build stays under its size limit with ExcelJS as a separate file, and `npm run test:acceptance:pages` passes.

## 17. Phase 10 additions

Phase 10 adds two features and no migration: zoom in the print preview of Phase 9 (17.1), and an Output step that writes several sheets, each
taken from a step of the flow (17.2). Everything in sections 1 to 16 still holds. `flows/monthly-timesheet.flow.json` and `testcase/` are not
edited, and a flow made before Phase 10 loads, runs and writes the same file as before.

### 17.1 Zoom in the print preview

The print preview (16.1 item 8) draws the pages of the plan that the file is written from. Harold asked to be able to zoom it, to read a page
at the size of the paper and to check a line of the table.

1. **Where.** The large dialog of the print preview ("Open large") has a zoom bar. The two page boxes in the panel stay small; a click on a page
   box opens the dialog on that page, and "Open large" opens it on the first page (the keyboard way).
2. **Levels.** The bar has "Zoom out" and "Zoom in" buttons, the level as a button that opens a list ("Fit width", "Fit page", 50 %, 75 %, 100 %,
   125 %, 150 %, 200 %, 300 %, 400 %) and a "Fit" shortcut (Fit page). The buttons and the keys also step to 25 % (D147). The range is 25 % to 400 % of the true size of the paper (100 % is the paper at 96 dpi:
   A4 is 794 x 1123 px). The dialog opens on "Fit width", as the preview did before.
3. **Keys and gestures.** `+` and `-` step through the levels, `0` is "Fit width", Ctrl and the mouse wheel (and a pinch on a trackpad, which the browser
   sends as Ctrl and wheel) zoom around the pointer, the wheel and the arrow keys scroll, and a drag with the mouse pans a page that is larger than the
   dialog. The scrolling area is one focusable region with a name. At the limits the button of that direction is disabled.
4. **Pages.** The dialog shows one page at a time with "First", "Previous", "Page n of N", "Next" and "Last" (and PageUp, PageDown, Home and End when the
   region has focus). The level stays when the page changes. The last page and the first page of the panel are reachable at any level.
5. **The drawing.** The page is the same drawing as before, scaled; text and lines stay sharp at 400 %. A change of level of a page of up to 60 rows
   takes 100 ms or less to draw in the build's measure (`docs/PRINT_PERF.md` records it). The signature block, the footer and the header row
   that repeats are drawn at every level as in the file.
6. **Reading aids.** A change of level is announced in a polite live region ("Zoom 150 %"). Reduced motion: the level changes at once. The level is not
   saved; each time the dialog opens it is "Fit width".

### 17.2 An Output step that writes several sheets

Today one Output step writes one sheet, and several Output steps with the same file name write the sheets of one workbook (section 5). From
Phase 10 one Output step can write several sheets, and for each sheet the user chooses which step it comes from.

1. **Connections.** The Output step takes 1 to 20 connections (it takes one today), like Append. Each connection is one sheet of the workbook:
   the table that the connected step gives. A Filter step has two outputs, so its two tables can be two sheets of one Output step.
2. **Sheets on the Configure tab.** With the format xlsx the group "Sheets" lists one card for each sheet, in the order of the sheets in the file:
   the source (a dropdown of the steps and outputs that can be connected, showing "step number, step name, output"; the card stores it as `stepId:handle`, and the connection `in1`, `in2`, ... of its place is written from it), the sheet name, the sort, the
   columns, and the print layout of 16.1, each as the Output form has them today. The buttons are "Add sheet" (a menu whose list is the source: choosing one adds the sheet and makes the connection on the canvas), "Remove sheet" (it removes the connection too), and "Move up" and "Move down". The number of sheets is the
   number of cards. A connection made or removed on the canvas adds or removes its card (a step removed on the canvas takes its connections with it), a connection replaced on the same input keeps its card, and changing a source on a card moves the connection. A step keeps at least one sheet. While a step has the old settings, its one sheet is the form as it was and the group "Sheets" holds only "Add sheet" (D148).
3. **Names.** The default name of a sheet is the name of its source step, cut to 31 characters, without the characters that Excel refuses, and
   made unique by a number in brackets. A sheet name must be unique in the workbook (across all Output steps that write the same file), 1 to 31 characters,
   and follow the rules of today. A message names the sheet that clashes.
4. **Old definitions.** An Output step with the settings `sheet`, `sort`, `columns` and `print` at the top (all that exist today) is read as one sheet
   and stays as it is until the user presses "Add sheet": the first press moves those settings into the first card. A definition that has `sheets` has no
   `sheet`, `sort`, `columns` or `print` at the top, and has `schemaVersion` 6; a definition with none has the version that it had.
5. **csv.** A csv file has one table: with the format csv the group "Sheets" is not shown, a second connection is refused with a message, and the
   setting `file` and the format are as today.
6. **Checks before a run.** A message that says what failed and what to do: a connection with no card or a card with no connection, a source that does not
   exist or that makes a loop, a duplicate sheet name, more than 20 sheets, a second connection with the format csv, a print layout over the row limit of
   16.1 on a sheet, a column that the source does not have. The checks that read the definition run on the canvas (the Configure and Test tabs of the step show them) and before a run; a column that the source lacks and the row limit of a layout need the table and stop the run with a message that names the sheet.
7. **Parameters.** The sheet name and the text boxes of the print layout of each sheet take a parameter as in section 13 and 16.1; the paths are
   `sheets.N.name` and `sheets.N.print...`. The source of a sheet does not take one.
8. **Test tab.** The preview of an Output step with several sheets has the list of the sheets above the preview (tabs with the sheet names); the table,
   the rows and the print preview shown are those of the selected sheet; a change of tab after a preview reads the other sheet at once.
9. **Run screen.** The file is listed once, with the number of sheets ("3 sheets") whenever the file has several (also when several Output steps write one file name), one download as today; the "Print layout" badge appears when a
   sheet has a layout. The progress and the errors name the sheet.
10. **The file.** The workbook has the sheets in the order of the cards. A sheet with a print layout is written as in 16.1; a sheet without one is written as in
    D137. The result of an Output step with three sheets equals, cell by cell, the workbook that three Output steps with the same file name write now.
11. **Canvas.** The Output card shows the number of sheets under its name when it has more than one, and its input handle accepts several connections.

### 17.3 What does not change

- A flow with the old Output settings runs as before and writes the same bytes (the acceptance flow compares them); both datasets pass.
- The print layout, the linked tables, the drag budgets of 13.1 and the privacy rule (no request carries file content) are untouched.
- No migration, no new dependency, and `src/store/` and `supabase/` have no change (the definition is stored as a JSON document).

### 17.4 Gates for Phase 10

- G1 adds a generated flow with one Output step and three sheets (two of them from the two outputs of one Filter, one with a print layout): the file is read
  back and every sheet equals the same sheet from three Output steps with one file name, cell by cell; the order and the names of the sheets, the page
  setup of the sheet with the layout, and the refusals of 17.2 item 6 are checked. The old Output settings still give the same bytes; both acceptance
  datasets and the layout files pass.
- G2 has unit tests for the settings (old and new shape, the `schemaVersion`), the sync between the connections and the cards, the names, the validation
  messages, the zoom levels, the fit values and the zoom around a point.
- G3 has the journeys: a flow is built with one Output step and three sheets, previewed per sheet, run and downloaded; the connection of a sheet is removed
  on the canvas and its card goes; the print preview is opened large, zoomed with the buttons, the keys and Ctrl and the wheel, panned, and the pages are stepped.
- G4 checks the new routes and states in both themes (the group Sheets in each state, the sheet tabs of the Test tab, the zoom bar in each state, the large
  dialog at 400 %), with the pseudo-locale check.
- G5 and G6 are unchanged and pass. The Pages build stays under its size limit, and `npm run test:acceptance:pages` passes.

## 18. Phase 11 additions

Phase 11 changes how the whole app looks, and nothing else, as Phase 7 did. It adds no feature, no setting, no table and no migration, and it does not
change the engine, the flow definition, the data stores, the wording of any text or any behaviour. Everything in sections 1 to 17 still holds, the
acceptance flow is not edited, and the budgets of section 13.1 (dragging steps) still hold.

The visual authority is the design system "Harold Lucian" (version of 27 Nov 2026), kept in this repository as a snapshot in `design/harold-lucian/`
(`SOURCE.md` says where it came from and what it holds). It replaces Harold (Spatial, `design/harold/`) as the authority; `design/harold/` stays as a
reference of the look of Phases 7 to 10. Where Harold Lucian and the Spatial look disagree, Harold Lucian wins. `docs/DESIGN.md` ("Harold Lucian design
system (Phase 11)") records the exact values, the mapping from the old token names and what replaces each Phase 7 rule.

### 18.1 The look

1. **Solid cards on a warm page.** The page is `ux-page` (a warm off-white in the light theme, near-black in the dark theme); cards, panels, dialogs and menus
   are solid `ux-surface` with the card shadow (`shadow-sm`: a hairline, a contact shadow and a long soft one; `shadow-lg` for layers that float).
   There is no scene, no glass, no blur and no gradient anywhere in the app's own UI. The drawn page of the print preview stays white with black
   text in both themes (D144).
2. **One cyan.** `ux-accent` (deep cyan in the light theme, bright cyan in the dark theme) is the action colour: the primary button, a selected state, the
   focus ring and the first series of a chart. `ux-accent-2` (indigo) only partners it. Status colours are `ux-mint` (success), `ux-warn` and
   `ux-danger`, always with a word or an icon. The orange Ember accent of Harold Spatial is gone; the Draft state uses `ux-accent-2`.
3. **Capsule buttons and 22 px cards.** Buttons, chips, switches and avatars are capsules (`radius-full`); inputs and menu items use `radius-md`; cards,
   panels and dialogs use `radius-lg` (22 px); sheets use `radius-xl`.
4. **Motion that explains.** The Lucian elements move to show what changed (a pill slides to the new tab, a switch thumb stretches, a toast springs up and
   stacks, a button turns into a check). The house easing and the spring are `--ux-ease` and `--ux-spring`. Motion animates opacity and transform only. With
   reduced motion every transition and animation becomes an instant change that ends in its final state. Nothing moves while a step is dragged on the canvas.
5. **Language.** Sentence case, buttons are verbs, no emoji, no exclamation marks; the wording of the app is not changed by this phase.

### 18.2 Tokens, themes and type

1. **Tokens.** `src/ui/tokens.css` holds every token of `design/harold-lucian/tokens.json` with the same name and value, for both themes (colour, spacing,
   radius, shadow, size) and the type styles as variables. The names of Harold Spatial that the code uses (`surface-100`, `border-strong`, `primary` and the
   others) stay as aliases of the new tokens until the clean-up task, as in Phase 7; `docs/DESIGN.md` has the mapping.
2. **Themes.** Light, Dark and System as before. **The default changes**: System with no browser preference is light (Harold Spatial's was dark). Light is also the
   theme of printed reports and of the print preview frame.
3. **Contrast.** The contrast of every text and ground pair of both themes is tested (4.5:1 for text, 3:1 for the boundary of a control, the focus ring and a
   meaningful icon). A pair that fails its target (the resting outline `ux-line-2` of a field does) is written to Blockers and to "Needs Harold" with the
   numbers, the token value is not changed, and the build draws the boundary of a field, a checkbox and a switch with `ux-ink-3` until Harold decides.
4. **Type.** Be Vietnam Pro for the text and JetBrains Mono for formulas and ids, from `@fontsource` (as in Phase 7). The styles are those of the system:
   `h1` 28/38, `h2` 20/30, `h3` 16/24, `body` 15/23, `label` 14/20 (600), `small` 13/19, `caption` 12/16, `mono` 13/20. `display-xl`, `display` and `kpi`
   are for slides and reports and are not used. Nothing the user must read is below 12 px. Numbers in tables use tabular figures. Line heights keep the
   stacked marks of Vietnamese text unclipped.
5. **Spacing and size.** The scale is 4, 8, 12, 16, 22, 32, 48 and 72 px (`space-1` to `space-8`). Controls: 40 px (`control-md`) by default, 32 px in dense
   toolbars and table rows, 24 px for the info button, and 48 px (`control-lg`) only for the buttons of the sign-in and change-password screens (the app
   is for laptops; 48 px is the mobile size of the system).

### 18.3 The Lucian elements

The system holds the 480 elements of Lucian UX/UI Prompt (MIT). The app takes the look and the motion of the elements that match its main controls, and keeps
its own component APIs, semantics, keyboard handling and tests. The elements are DOM demos with fixed stages, not generic components, so each is rebuilt in
React with CSS modules from its markup, CSS and script in `design/harold-lucian/components/`.

| App component | Lucian element | Notes |
| --- | --- | --- |
| Button, icon button | Button #438 (the look) | The capsule, the spring press, the loading ring and the check of #438 are used for the long actions (Run, Publish, Download, Save draft); the other buttons have the same capsule and press without the morph |
| Checkbox, radio, switch | SelectionControls #433 | The checkbox bounces as its check draws; the switch thumb stretches while pressed |
| Tabs (Setup, Configure, Test; page tabs) | Tabs #416 | The thumb stretches and catches up; panels glide in |
| Segmented switch, filter chips | SlidingPillTabs #039 | |
| Dropdown | Select #031 | The list opens below the field with the current value checked, a highlight that glides, typeahead |
| Date picker | DatePicker #431 | The format stays `30 Sep 2026`, the week starts on Monday, it opens upward when there is no room |
| Text field, text area | TextField #434 | The focus glow, the error that slides in (and the shake once), a check when a field was corrected |
| Search and find fields | SearchField #429 | The field and the highlight only; the suggestion list is not used |
| Toast | Toast #435 | Stack of up to 3, fan out on hover, swipe to dismiss; "Undo" of Auto arrange stays |
| Dialogs | ConfirmDialog #436 | The dialog look for every dialog; the trash animation only on a delete confirmation |
| Tooltip | Tooltip #437 | Glides between neighbours without a second wait |
| Skeleton | Skeleton #439 | In the shape of the final layout |
| Empty state | EmptyState #440 | The folder illustration only on the empty Flows list and the empty Reference tables list; the others keep an icon |
| Sidebar | Sidebar #417 | 240 px, collapses to the 64 px rail with the spring; the order and the items stay |
| Pager, breadcrumbs, account menu | Pagination #449, Breadcrumb #415, AccountMenu #408 | |
| Tables | LiveTable #227 | The look of the header, the rows and the hover; the table keeps its behaviour |
| File drop zones | DragAndDropUpload #032 | Run screen and the test file zones; privacy rule unchanged |
| Download button | ProgressDownloadButton #004 | Shows the real progress of writing the files |
| Copy buttons | CopyButtonThatTurnsIntoACheck #008 | |

Not used: the charts, BottomTabBar, Stats and LiveMetric (the app has none of those), and the 451 elements that are not in the snapshot.

Rules for the port: the CSS of an element keeps its sizes, radii, durations and easing curves exactly and reads every colour from the tokens (no raw colour,
and the colour rule of the UI tests still applies); the script is rebuilt with React state, refs and effects, and every listener, timer and observer is removed on unmount;
the `aria-*` roles, labels and keyboard handling of the element are kept where they do not lower what the app has today; the sample text and numbers of an element are
never shipped. The file that holds the work of an element starts with its license line
`Lucian UX/UI Prompt #ID · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#ID`, and a test fails if one is missing or its id is not in the snapshot.
A file with that line is exempt from the tests of raw sizes, radii and shadows (the element's own values are kept), not from the colour test.

### 18.4 What does not change

- Every flow, run, version, permission, reference table, text and file behaves as before; the catalog keys and both languages stay, and no new text is added.
- Dates stay `30 Sep 2026` and numbers keep their format. The parts of Harold Lucian made for phones, slides and reports are not used.
- The Phase 7 to 10 structure of every screen stays (the sidebar order, the page headers, the builder panels, the print group, the preview, the notices).
- `src/engine/`, `src/store/`, `supabase/` and the flow file have no change at all.

### 18.5 Gates for Phase 11

- G1, G5 and G6 are unchanged and must still pass. A search of the diff against `main` finds no change in `src/engine/`, `src/store/`, `supabase/` or `flows/`.
- G2 has the token parity test (against `design/harold-lucian/tokens.json`), the contrast test, a test that no old token name, raw colour, gradient or
  `backdrop-filter` is left, the font test, the license-line test of 18.3, and unit tests of each ported element's behaviour (keyboard, ARIA, the cleanup on unmount).
- G3 passes unchanged: every journey of Phases 2 to 10, the drag budgets included. A selector may change only when the markup changed on purpose, and the log
  says which. New: the three theme choices show the key screen of every journey readable (the default with no preference is light), a run with reduced motion shows
  each ported element in its final state at once, and a run sends no request to a font or script host.
- G4 holds the rules on every route in light at 1280 and 1440 px and in dark at 1440 px, with the pseudo-locale check: button heights 24, 32 and 40 px (48 px on the
  sign-in screens), one primary button per screen, the rows of a table, the sidebar at 240 or 64 px, no gradient, no stripe on one side of a card, the font sizes of 18.2,
  the spacing scale of 18.2, the focus ring (2 px `ux-accent` with a 3 px offset), and axe.
- The Pages build stays under its size limit with the new CSS and script; the size of the app's CSS and JS before and after is written in `docs/DECISIONS.md`.
  `npm run test:acceptance:pages` passes.

## 19. Phase 12 additions

Phase 12 adds one step, three modes for the columns of an Input step and one rule for buttons. It adds no migration and no table, does not edit `src/store/` or
`supabase/`, and adds no dependency. Everything in sections 1 to 18 still holds. The acceptance flow, both datasets, `flows/monthly-timesheet.flow.json` and
`testcase/` are not edited, the normal xlsx and csv output is not changed, and the drag budgets of section 13.1 still hold. Of `src/engine/` only the new step,
its registration, the flow version (19.1) and the reading of an input file (19.2) change.

### 19.1 The List columns step

Request of Harold (3 Dec 2026): "a step that gets the list of all the column names of the configured input file".

1. **What it does.** A step "List columns" has one input and one output. Its output is a table with one row for each column of the table that comes in,
   in the order of the columns. It has two columns: `Position` (a whole number, 1 for the first column) and `Column name` (the name exactly as it is,
   with the case and the spaces). It reads the names only, never the rows, so it is as fast on a file of 100,000 rows as on a file of 5 rows.
2. **Where it is used.** Connected to an Input file step it lists the columns of the file as the step reads it (the sheet, the header row, the region and
   the settings of section 13.2 applied; a column added by "add a row number column" is included, a column outside the region is not). Connected to any other
   step it lists the columns that this step produces. The output can go to any step (Output, Filter, Lookup / Join, Compare, Check) like any other table.
3. **No settings.** The step has no setting, so there is nothing to bind to a parameter. The Configure tab says so in one line and says what the output has.
   The step name can be edited like any other.
4. **The columns are read when the flow runs.** For a flow run on a Run screen the list is that of the file that was chosen for the run, so a run on a
   file with another set of columns gives another list. A step with no input connected stops the run with a message that says to connect it; a test file
   that is not chosen on the Test tab shows the message of the other steps ("Choose a test file").
5. **Names with special characters.** Names with quotes, accents, Vietnamese marks, commas, brackets or only spaces are listed unchanged, in the preview and
   in the xlsx and csv output. A name that is empty or repeated in the file is listed as the file gives it after the Input step's own naming rule (section 13.2);
   this step adds no rule.
6. **The step list and the card.** The step is in the group Quality of the step list (with Check and Compare), has a card, an icon of the Harold set, a Test tab
   with the preview, help behind an info button, and catalog keys in English and Vietnamese.
7. **Version.** A flow that holds a List columns step (or an Input step in the mode "all except", 19.2) is saved as `schemaVersion` 7 and older definitions (1 to 6) load and run unchanged, as in Phases 8 to 10.
   `FLOW_SCHEMA_VERSION` becomes 7. The acceptance flow stays at 1.

### 19.2 Three modes for the columns of an Input step

Request of Harold (3 Dec 2026, corrected the same day): the columns the file must have (section 13.2, point 2) become three modes: **all columns (follows the file)**, **a list
that is chosen**, **a list that is left out**.

1. **The choice.** The Configure tab of an Input file step has a segmented choice "Columns" with three modes, in this order:
   - **All columns** (the default; follows the file). Every column that the step reads is passed on, whatever the file has, and nothing is checked. A file that gets a new
     column, or loses one, runs without a change to the step. This is the step as it works today with no list.
   - **Chosen columns.** A list of column names. The file must contain each of them (case does not matter, order does not matter). When the file lacks one, the run stops
     before any step runs and says which are missing and which columns the file has instead (the message of section 13.2). **Only the chosen columns are read into the table
     of the step**, in the order of the file; every other column is left out. This is the mirror of "All columns except".
     **Change for existing flows (decided by Harold, 3 Dec 2026):** until Phase 11 a list `expect` also passed on the other columns. From Phase 12 a step that has a list `expect`
     passes on only those columns, so a later step that used another column of the file now stops with the message "Column ... does not exist in the input of this step".
     The setting keeps its name (`expect`) and its place; the Input form shows an old step in the mode "Chosen columns". `docs/DEPLOY.md` says so for the upgrade.
   - **All columns except.** A list of column names that are left out. Every other column is passed on, so a column that is added to the file later follows the file. A
     name of the list that the file does not have is not an error (nothing is left out for it); the form says "not in the test file" beside it when a test file is
     chosen. The left-out columns are not read into the table of the step, so no later step, no preview and no output has them.
2. **Helping the choice.** In the two list modes the person adds names from the columns of the test file (read as the step reads it now, without the list itself) or types
   a name, and each name can be removed, as the list of section 13.2 allows today. With no test file the person types the names, and the form says that choosing needs a test
   file, with the message that is already used ("Choose a test file ..."). A button "Add all columns of the test file" fills the list of **Chosen columns** in one click (a
   snapshot of the names; it is an ordinary list afterwards). The form keeps the list of each of the two modes while the person switches between them, so no list is lost
   by a click; only the list of the mode that is selected is saved.
3. **What is saved.** Mode "all": nothing (no list). Mode "chosen": the list `expect` (same name as before, new meaning above). Mode "except": a new list `exclude`, and the step is read as such by the
   engine (`src/engine/input/load.ts`, xlsx and csv alike, the same table whichever way the file is read). A step never holds both lists: the form saves only the active one.
   A definition that holds `exclude` is `schemaVersion` 7 (19.1, point 7); a definition with `expect` or none keeps its version, so a flow that does not use "except" keeps its version. The lists do not take a parameter (section 13.3 stays as it is). Names are matched without regard to case, as `expect` is.
4. **"Except" and the other settings.** The left-out columns are removed after the header row is read and the names are made (so "except" works on the names that the step would
   give), before "fill down merged cells" and the row number column; "fill down" or "rows to ignore" that name a left-out column is an error at run time that says so.
   Leaving out every column is an error that says so ("The step would have no column ...").
5. **The analysis of a sample file** keeps proposing a list of columns (section 13.2, point 3); "Apply to the step" puts it in the mode "Chosen columns". The list is the columns whose header cell is filled, so a column with an empty header is left out once it is applied; the analysis panel says so in its line for the list.
6. A published version is read-only, so the choice and the lists are disabled there.

### 19.3 A minimum width for buttons

Request of Harold (3 Dec 2026): buttons have a minimum width, about the width of the word "Xoá", so a button with a short label is not too narrow.

1. **The rule.** A button that holds a text label is never narrower than the button "Xoá" (the natural width of that label with the padding of the size, about 58 px at 40 px high); the build uses 64 px as the minimum at 40 px high and 56 px at 32 px high (a test checks that each is at least the measured width of "Xoá"). A button that holds a text label is at least 64 px wide at 40 px high and at least 56 px wide at 32 px high; a label that is longer is as wide as it needs,
   with the padding of the size as before. The label is centred. The value is a token of the app (the default of "Needs Harold"), not a number in a component.
2. **Exempt.** The icon-only button (square, its own size), the circle of the morph, the info button of 24 px, a button that is `block` (full width), and the controls
   that are not buttons (tabs, chips, segmented switches, menu items). The 48 px buttons of the sign-in screens already have a longer label.
3. **Where it matters.** "Mở" (the Open button of the lists, which is too narrow now), "Xoá", "Lưu", "Huỷ", "Sửa", "OK", "Up", "Undo" and similar short labels, in the toolbars, the dialogs, the tables and the toasts, in both languages and in
   the pseudo-locale. Nothing else about a button changes: heights, radius, padding, focus ring and motion keep their values.

### 19.4 What does not change

- Flows, versions, runs, permissions, reference tables, texts and files behave as before; a flow that has no List columns step keeps its `schemaVersion`.
- The Phase 11 look, the tokens (an added token follows the naming of `tokens.css`), the type, the motion and the control heights.
- A step in the mode "all columns" is read exactly as before. A step with a list `expect` is read as "chosen columns", which now leaves the other columns out (19.2, point 1). The acceptance flow has no list, so it is unchanged.
- No change to `src/store/`, `supabase/`, the migrations (still 1 to 21), `flows/` and `testcase/`.

### 19.5 Gates for Phase 12

- G1 has a generated flow Input file, List columns, Output run through the real engine in Chromium for an xlsx file and a csv file, with a region, a header row that is not
  the first, a row number column, Vietnamese names, names with quotes and with only spaces, and 100 columns; the expected rows are computed in the test by a plain loop,
  never from `testcase/`; the two acceptance datasets still pass with the same flow file. A run on a file with other columns gives another list.
- G2 has unit tests for the node (settings, order, `Position`, special names, an input with no column), the flow version (7 only with the step, 1 to 6 unchanged), the
  catalog (every key in both languages, the icon in the Harold set), the three modes in `src/engine/input/load.ts` (all: a file with another set of columns runs; chosen: the missing-column messages unchanged and the other columns left out; except: the columns are left out, a name that is not in
  the file is ignored, names that differ only by case, every column excepted is an error, "fill down" on a left-out column is an error, xlsx and csv give the same table), the form
  logic that keeps both lists and saves the active one, and the minimum width rule.
- G3 has the journeys: build Input, List columns, Output and run it; the three modes on a file with a region and a run on a second file with other columns (the mode "all"
  and "except" follow it, "chosen" stops with the message); the choice and the lists disabled on a published version; the drag budgets, which stay as they are.
- G4 has a new rule `buttonMinWidth` (19.3) on every route in light at 1280 and 1440 px and in dark at 1440 px, with the pseudo-locale check, and the route
  `/dev/components` with a row of short labels ("Mở", "Xoá", "OK", "Lưu"); every other rule is unchanged. The cards and the forms of the new step and the three modes of 19.2 are checked.
- G5 and G6 are unchanged; `test:db` still applies the migrations 1 to 21 from zero. A search of the diff against `main` finds no change in `src/store/`,
  `supabase/`, `flows/` and `testcase/`, and in `src/engine/` only the files of 19.1 and of the input reading of 19.2.

## 20. Phase 13 additions

Phase 13 adds two features: exporting and importing a flow as a file, and creating a flow with the help of an AI (the app writes a brief for the person to give to
an AI, and reads the flow that the AI answers). It adds no migration, no table and no dependency, and does not edit `src/store/`, `supabase/`, `flows/` or
`testcase/`. Everything in sections 1 to 19 still holds. The acceptance flow, both datasets, `flows/monthly-timesheet.flow.json` and `testcase/` are not edited, the
normal xlsx and csv output is not changed, and the drag budgets of section 13.1 still hold. In `src/engine/` the phase adds one new folder, `src/engine/flow-io/`
(no React, no Supabase, no network), with its tests; it does not change an existing engine file. If a task finds that an existing engine file must change, the task
stops and asks the user first (the way D162 did for `bindable.ts`).

Requests of Harold (7 Dec 2026): "export and import a flow", and "create a flow from a description: an AI writes the flow and it is imported; the web app must have a
place where the user gets all the information to give to the AI so that it can write the flow". The choices that were settled with Harold the same day are D167 to D170 of
`docs/DECISIONS.md`: one version for each file and an import always makes a new flow (20.1, 20.4); the brief carries column names only, and the person ticks what goes
in (20.5, 20.7); a flow that names a reference table that is missing is imported with a warning (20.3); both features are one phase.

### 20.1 The flow file

1. **The file is the flow definition (section 4), and nothing else.** There is no second format (the rule of `PROMPT.md`, section 6). The file is JSON in UTF-8, the
   name ends with `.flow.json`, the text has 2 spaces of indent, the keys in this order (`schemaVersion`, `name`, `parameters`, `nodes`, `edges`, then any other key
   in the order of the definition) and a final line break, so that two exports of the same version are the same bytes. `flows/monthly-timesheet.flow.json` is such
   a file and imports as it is.
2. **What it holds.** What the version holds: the steps (id, type, label, position, settings), the connections, the parameters (key, label, type and the rest of
   what the definition keeps) and `name`, which is set to the name of the flow. It does not hold the dates, the status, the change note, the owner, the groups,
   the run history, the test files, the content of any input file or a user name. The settings are exported as they are, so a text that the flow holds (a condition,
   a formula, a list of values, a default of a parameter) is in the file: the file is as sensitive as the flow.
3. **The version of the format is the version of the definition.** `schemaVersion` is written as the version has it, and is never raised or lowered (an old version
   exports as an old definition). A file whose `schemaVersion` is newer than the app supports is refused when read, with the message that the app already gives for an unsupported
   version (it says which versions the app reads).
4. **The file name** is `<flow name>-v<number>.flow.json`. The characters `\ / : * ? " < > |` and the control characters become `-`; spaces and letters of any
   language (Vietnamese marks included, in NFC) are kept; the name is cut to 80 characters before the suffix; an empty name gives `flow`.

### 20.2 Export in the app

1. **Where.** On the Versions screen each version has an "Export" button (a 32 px button in the row). In the builder the header has a menu button (an icon button with
   the label "More", 40 px) whose first item is "Export version"; it exports the version that is open. The place of the menu is the default of "Needs Harold".
2. **What is exported.** On the Versions screen the version as it is saved. In the builder the version as it is on the canvas now, saved or not, so a person can
   export a flow that is being built. Export does not check the flow: a draft that is not finished (a step that is not connected) is exported as it is, and the
   file is read back by the rules of 20.3 when it is imported.
3. **Who.** Everyone who can open the flow (the owner, a member of a group of a shared flow, an admin), for a draft and for a published version, because they can read
   the definition already. Export changes nothing on the server and writes nothing to the run history.
4. **How.** The file is made in the browser and downloaded (no request). A toast says the name of the file. On a published version and in a read-only view the button
   works the same.

### 20.3 Reading a flow file (one path for the import and for the AI answer)

`readFlowText(text, context)` in `src/engine/flow-io/read.ts` takes the text of a file or of an AI answer and the names of the reference tables that exist, and
returns either the flow or the errors. It is pure, throws nothing for bad input, and is the only way a flow file enters the app.

1. **Limits.** A text of more than 2 MB, or a flow of more than 300 steps, is refused with a message that says the limit and what to do (the defaults of "Needs Harold").
2. **Finding the JSON.** The text is one JSON object; or it has a fenced block (` ```json ` ... ` ``` `) that holds one; or it has other text around one balanced
   object (an AI answer often has an introduction and a note after the block). A byte order mark and CRLF line breaks are accepted. When there are several candidates
   the first one that has a `nodes` list is taken. This tolerance is only for finding the object: what is found is checked as strictly as a file. When there is no
   object, or the JSON is not valid, the error says what failed and where (line and column) and what to do ("Give the flow as one JSON object").
3. **Safety.** The keys `__proto__`, `constructor` and `prototype` anywhere in the object, a nesting deeper than 50 levels, and a value that is not JSON are
   refused. Nothing in a flow file is run when it is read; a flow runs only when a person runs it, and its SQL step is limited as it always was (section 5, one
   read-only SELECT or WITH query, in the browser, on the data of the flow only).
4. **Checks.** The definition goes through `validateFlow` (the shape, the ids, the connections and handles, the cycles, the version rules, the parameters and the
   bindings of section 13.3) and through the checks of the settings of each step that need no data (for every step type the parse of its settings that its module does
   before it reads a table; the first task of the phase lists them). Whether a column exists is known only when the flow runs on a file, so it is not checked here: the
   Test tab shows it, for each step, as for any flow. **All the errors are returned**, not the first, in the order of the steps, each with the step (id and label),
   the setting when there is one, what failed, and what to do next (the convention of `CLAUDE.md`). The errors are written so that a person and an AI can both act
   on them (20.7, point 6).
5. **Positions.** A step with no `position` gets one from the layout of Auto arrange (`src/engine/flow/arrange.ts`, section 15.1), left to right in the order of
   the connections; a step that has a position keeps it.
6. **Warnings, which do not stop an import.** A reference table that a Lookup, Pivot or Reference table step names and that is not in the given list (the names are
   compared as those steps compare them); and each SQL step (named), with the line "This step runs a query in your browser on the data of this flow only. Read it before
   you run the flow".
7. **The result** is `{ ok: true, definition, name, warnings }` or `{ ok: false, errors }`. Reading a file that the export wrote gives back the same definition
   (the round trip is tested for the acceptance flow, for every generated flow of Phases 6 to 12 and for the examples of 20.6).

### 20.4 Import in the app

1. **Where.** The header of the Flows screen has a secondary button "Import flow" next to "Create with AI" (20.7). The "Create flow" button of the sidebar stays the one
   primary button. In the empty state of the screen the two are links of the text.
2. **The dialog "Import a flow".** The person chooses a file (`.json` or `.flow.json`). It is read and checked at once, in the browser. When there are errors the
   dialog lists them (up to 20, then "and 7 more"), saves nothing, and lets the person choose another file. When the flow is valid the dialog shows what it holds (the
   name, the number of steps and their types, the number of parameters, the `schemaVersion`), the warnings of 20.3 point 6, and two fields: "Flow name" (the name of the
   file, required, at most 100 characters) and "First day" (the first day of the first version, with the same default and rules as the dialog "Create flow", section 4
   rule 7). The button "Import" is the confirming button of the footer.
3. **What it does.** It makes a personal flow (sharing is done afterwards as today) with one draft version, number 1, that holds the definition. It never publishes. It
   opens the builder on the new flow. A step that had no position is arranged (20.3 point 5).
4. **Failures.** An error of the flow limit (`max_flows`) or any other error of "Create flow" is shown as that dialog shows it. When the flow is made and saving the
   definition then fails, the new flow is deleted again so that no empty flow stays, and the dialog says that nothing was saved and what to do next.
5. **Permissions.** Every signed-in user, as for "Create flow". It gives no new right: a person who imports a flow that names a reference table gets what adding a
   Lookup to that table by name gives today (section 12.1): the rows appear only through a flow that the person may view, as always.
6. **No request** carries the file. The only calls are the store calls that "Create flow" and "Save draft" already make.

### 20.5 The AI brief

The brief is the text that a person gives to an AI (a chat, any provider) so that it can write a flow. `buildBrief(input)` is in `src/engine/flow-io/brief/`, pure and
deterministic. The brief is one Markdown document in English (a document for a model, not a text of the app: it is not in the catalog, and the person's own request
stays in the language that the person wrote it). It is built from the code of the app, never typed by hand, so it cannot fall behind it (20.6).

1. **Its input.** `request` (the text the person typed), `files` (a list of `{ label, sheet, headerRow, columns }`, column names only), `refTables` (a list of `{ name,
   description, columns }`, the columns only when the person may read the table) and `functionDescriptions` (the English descriptions of the formula functions,
   passed in by the app from the catalog). The type has no place for a row of data, so no row can get in.
2. **The sections, in this order.**
   1. *Role and answer rules.* The AI writes one flow for the app; it answers with one JSON object in one ` ```json ` block that is the flow and nothing else; if
      something cannot be built with these steps it builds the closest flow and says in a short note after the block what is missing; it never invents a step type or a
      setting; the step labels are in the language of the request.
   2. *The file format.* The fields, the current `schemaVersion` (from `FLOW_SCHEMA_VERSION`), ids that are unique, the handles of each step type (from `NODE_PORTS`),
      the form of an edge, that `position` is left out, that `parameters` is a list.
   3. *The steps.* All the step types: what each does, its inputs and outputs, and a table of its settings (name, type, required or not, default, meaning, allowed
      values), and one valid example of its settings. From the registry of 20.6.
   4. *Formulas.* The syntax of section 6 (columns in square brackets, text in double quotes, the operators and their precedence, blanks) and the list of the Tier 1
      functions with the arguments and a line each.
   5. *Parameters and bindings.* How a parameter is written, and `{"$param": "key"}`; the list of the settings that take one, from the registry of section 13.3.
   6. *Habits that make a flow work.* A column used by a step must exist in the step before it; names are case sensitive; an Input step gets a `key` (the name of the
      file on the Run screen); a flow ends in an Output step; reference tables are named exactly; dates are ISO in data; no data values are written into the flow
      except constants the request needs; use the SQL step only when no other step can do it.
   7. *Examples.* Three complete flows (20.6), each with the request that gives it.
   8. *Check before answering.* A short list the AI goes through (every edge ends in a step that exists, every column exists upstream, every required setting is
      set, the JSON is valid).
   9. *The person's context.* The files and their columns, the reference tables (name, description, columns), each as given, and the line "These are the only facts
      about the data. Do not assume other columns."
   10. *The request*, verbatim, last.
3. **Size.** The brief with all steps and examples and no context is at most 60,000 characters (a test holds it). The dialog shows the length and, above 100,000
   characters, says that some chat apps cut a long message and offers the file instead.
4. **What it never holds.** A row of any file, a value of a cell, a parameter value of a run, the name of a user, the name of a flow of another person. A file label
   defaults to the name of the file without its extension; the person sees it in the brief and can edit it.

### 20.6 The facts that the brief is made from

1. **A registry of the steps** (`src/engine/flow-io/brief/node-docs.ts`): for each of the 20 step types a description, and for each setting its name, type, whether it
   is required, its default, its meaning and its allowed values, and one valid example of the settings. A test reads the module of each step type (the way
   `bindable.test.ts` reads them) and fails when a setting that the module reads is not documented, or a documented setting is not read; a second test puts every
   example in a one-step flow and requires `validateFlow` to accept it; a third compares the handles and the bindable settings with `NODE_PORTS` and `bindable.ts`.
2. **A registry of the functions** (`functions-docs.ts`): every function of the registry with its arguments from the registry and its description from the
   catalog; a test fails when a function of the registry is missing; every example formula is compiled by the real parser.
3. **Three example flows** (`examples.ts`, in `src/engine/`, not in `flows/`): a small one (Input file, Filter, Output), one with a Lookup to a reference table and a
   formula column, and one with a Group by, a Pivot and an Output with two sheets. Each goes through `readFlowText` without an error, and each runs through the real
   engine in Chromium on generated files, with the expected rows computed in the test by a plain loop (never from `testcase/`).

### 20.7 Create with AI (the dialog)

1. **Where.** A secondary button "Create with AI" in the header of the Flows screen. It opens a large dialog with three steps and a step indicator (the labels
   "Describe", "Give it to the AI", "Bring the answer back"). The text the person has typed stays while the dialog is open and is cleared when it closes; nothing is
   saved anywhere (not on the server and not in the browser storage), because a description may hold personal data.
2. **Step 1, Describe.** A text area "What should the flow do?" (required, 20 to 4,000 characters, with an example in its placeholder). Optional context: "Files the
   flow reads" (up to 5): the person chooses an xlsx or csv file, chooses the sheet and the header row, and sees its column names; each name can be left out; the
   label can be edited. **Only the names of the columns are read; no row goes into the brief.** "Reference tables": the tables the person may read are listed with
   their descriptions and a checkbox; a ticked table adds its name, description and column names; a table whose rows the person may not read is listed by name and
   description only. An info button says what goes into the brief.
3. **Step 2, Give it to the AI.** A read-only field with the whole brief, its length, a button "Copy" (it says "Copied" for two seconds) and a button "Download
   as file" (`flow-brief.md`), and a list "What is in it": the description, the number of files and their columns, the tables, the steps and functions, three examples,
   and "No data rows". It says to paste the brief into the AI and to ask for the answer as it describes.
4. **Step 3, Bring the answer back.** A text area (or a file) for the answer of the AI and a button "Check the answer", which runs `readFlowText` (20.3). When there
   are errors they are listed as in 20.4 and a button "Copy the errors for the AI" copies a short text: that the flow has these problems, each error with its step and
   what to do, and the request to answer again with the complete corrected JSON. When the flow is valid the dialog shows the summary and the warnings of 20.4 and the
   fields "Flow name" and "First day"; the button "Create draft flow" does what the import does (20.4 points 3 and 4) and opens the builder. The dialog says that the
   person must check every step on the Test tab before publishing.
5. **Nothing leaves the browser from the app.** The app calls no AI, holds no key, and makes no request. The person copies the brief out and pastes the answer in. A
   test fails when the whole journey makes a request other than the loading of the app.
6. **The errors serve two readers.** The same error list is read by the person and, copied, by the AI; so each error names the step by id and label and the setting by
   its name, and says what to write instead.

### 20.8 What the phase does not do

- No call to an AI service, no key, no chat inside the app, no learning from the flows that people make.
- No check of meaning: a valid flow can compute the wrong thing. A flow made by import or by AI is a draft that is never run by itself; the Test tab previews each step.
- No import into an existing flow or version, no file with several versions, no library or gallery of flow files, no export of runs. (Reference tables are exported in Phase 14, section 21.)
- No sending of a file, a flow or a brief to the server.

### 20.9 What does not change

- Flows, versions, runs, permissions, reference tables, texts and files behave as before. A flow that is exported and imported keeps its `schemaVersion`.
- The Phase 11 look, the tokens (an added token follows the naming of `tokens.css`), the type, the motion and the control heights; the new dialogs use the components
  of the app. The sidebar keeps one primary button.
- No change to `src/store/`, `supabase/`, the migrations (still 1 to 21), `flows/` and `testcase/`, and no change to an existing file of `src/engine/`.

### 20.10 Gates for Phase 13

- G1: the acceptance flow, exported and read back, runs for both datasets to the same workbook as the original (the flow file is only read); the three examples of 20.6
  run through the real engine in Chromium on generated files, with expected rows computed in the test; the round trip holds for every generated flow of Phases 6 to 12.
- G2: unit tests for the export (the file name rules, the order of the keys, equal bytes for equal input, the round trip), the reading (a text with a fence, with
  text around the object, with a byte order mark, with invalid JSON and where it fails; the limits; the refused keys; all the errors and their order; positions; the
  warnings), the brief (the order of the sections, the request last, the three registries against the code, the size, the types that leave no place for a row), the
  repair text, the import sequence with a store that fails after the flow is made, and the catalog (every key in both languages).
- G3: journeys: export from the Versions screen and from the builder and compare the downloaded file with the definition; import in a clean browser and get the same
  flow, run it; import a file with errors and see that nothing was saved; the same on a read-only published version; Create with AI: describe, add a csv (a cell
  value that is in the file is not in the brief) and a reference table, copy (the clipboard holds the brief), paste an answer (an example), check, create, build and run;
  paste an invalid answer, see the errors, copy them; the journey makes no request other than static assets; the drag budgets stay as they are.
- G4: the dialogs in each state and the entry points on every route they touch, in light at 1280 and 1440 px and in dark at 1440 px, with the pseudo-locale and
  `/dev/components` for any new component; every other rule is unchanged.
- G5 and G6 are unchanged; `test:db` still applies the migrations 1 to 21 from zero. A search of the diff against `main` finds no change in `src/store/`, `supabase/`,
  `flows/` and `testcase/`, and in `src/engine/` only new files of `src/engine/flow-io/` and their tests.

## 21. Phase 14 additions: export and import of reference tables

Settled with Harold on 11 Dec 2026 (D175 to D178). This phase has no migration, no new dependency and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`;
in `src/engine/` it adds only new files in `src/engine/reftable-io/`. The work runs in the browser. Nothing leaves it.

### 21.1 The two kinds of file

1. **Data file of one version**: `.xlsx` or `.csv`, data only. The xlsx has one sheet named after the table (31 characters at most, illegal characters removed), one header row
   with the column names and then the rows, with typed cells (numbers as numbers, dates as dates with the format `yyyy-mm-dd`, booleans as booleans, text as text, an empty cell
   as empty). The csv is UTF-8 with a byte order mark, comma separated, one header row, a date as `2026-09-30`, a boolean as `true` or `false`, a field with a comma, a quote or a
   line break in double quotes. The file names are `<table name>-v<n>.xlsx` and `.csv` (illegal characters to `-`, 80 characters at most). The Phase 5 import reads the file
   back to the same columns, types and rows (a round trip that a test holds).
2. **Table file**: `<table name>.reftable.json`, UTF-8, 2 spaces, a final line break, the same bytes for the same input. It holds
   `{ "format": "data-flow-reference-table", "formatVersion": 1, "name", "description", "versions": [ { "versionNo", "validFrom", "validTo", "status", "columns": [ {"name","type"} ], "rows": [ [cell, ...] ] } ] }`.
   Dates are ISO strings. A cell is a string, a number, a boolean or null, as the store holds it. The file has no id, no link (`RefLink`), no notice of a link, no user and no run
   history. `status` is information only: an import ignores it (21.4). The versions are in the order of `versionNo`.

### 21.2 Export in the app

1. On the Reference tables screen, the table header has "Export" (a menu): "Version as xlsx", "Version as csv" (for the version that is open, draft or published) and "Whole table
   (.reftable.json)". It is offered to everyone who can open the rows of the table (section 12.1). A table whose rows the person may not open has no Export.
2. The file is made in the browser from the rows that the screen already holds, and is saved as a download. A toast says the file name. The export makes no request.
3. A table of more than 50,000 rows cannot exist (section 8), so the export has no size refusal; the table file is refused above 40 MB with a message that says to export
   the versions one by one as xlsx.

### 21.3 Reading a table file (engine, no React, no Supabase)

`readRefTableFile(text)` checks, in this order, and returns all the errors it finds up to 20 with the position (version, row, column) and what to do:
the size (40 MB), valid JSON with the position of a failure, `format` and `formatVersion` (a newer version says to update the app), the name (1 to 100 characters, as in
section 12.1) and the description, 1 to 20 versions, in each version the dates (ISO, `validTo` not before `validFrom`), 1 to 100 columns with names that are not empty and not
repeated (compared without regard to case) and a type from the list of Phase 5, at most 50,000 rows, every row as long as the columns, and every cell fit for its column type (the
rules of Phase 5). The keys `__proto__`, `constructor` and `prototype` are refused. A list of warnings, not errors: two versions whose dates overlap; a version that was
published in the file (it arrives as a draft); a link that the file does not hold. Nothing is saved when there is an error.

### 21.4 Import in the app

1. On the Reference tables screen, for the admin, "Import table file" next to the Phase 5 button "Import a file" (a user sees neither). It opens a dialog: the file field, the summary
   (name, description, the versions with their dates, the number of rows and columns), the warnings, the errors, a "Name" field (the name of the file, changed to `name (2)` and
   so on while the name is taken; the name that the admin types is checked against the existing tables, and a taken name is an error), the "Cancel" button and the one primary button "Import".
2. The import always makes a **new table** with **every version as a draft**, with the dates and the rows of the file, numbered from 1 in the order of the file. It never publishes and never
   changes an existing table. The table has no link; the dialog says that a link is set again on the Reference tables screen.
3. The store is called through its existing methods (a new table, then the other versions, then the dates). If a call fails after the table was made, the message says what was made
   and what was not, and the table stays for the admin to remove. If an existing method cannot set the first day of the first version, or cannot make a draft that overlaps another draft,
   stop that task and ask Harold (D162 is the precedent): the phase does not edit `src/store/` or `supabase/`.
4. The data file of one version is imported with the Phase 5 dialog, which is not changed.
5. After the import, the screen shows the new table with its drafts. Texts are in the catalog in English and Vietnamese.

### 21.5 What the phase does not do

- No import into an existing table from a table file, no merge of two tables, no publish from an import.
- No export or import of the link of a table (`RefLink`) or of its notices, of flows or of runs.
- No scheduled backup, no copy to the server, no cloud storage. The file is as sensitive as the table: the Phase 5 rule that a table holds rules and no personal data applies.

### 21.6 What does not change

- Reference tables, versions, links, permissions, the Phase 5 import and the Phase 9 linked tables behave as before. The Phase 11 look and the tokens.
- No change to `src/store/`, `supabase/`, the migrations (still 1 to 21), `flows/` and `testcase/`, and no change to an existing file of `src/engine/`.

### 21.7 Gates for Phase 14

- G1: for generated tables (all four column types, empty cells, text with commas, quotes, line breaks and accents, 50,000 rows, 100 columns, three versions), export then import
  gives the same name, description, columns, types, rows and dates, for the table file; and the data file, read with the Phase 5 reader, gives the same columns, types and rows,
  for xlsx and for csv. The acceptance of the timesheet flow (with its two datasets) is unchanged and passes.
- G2: unit tests for the writers (the bytes, the byte order mark, the quoting, the date cells, the file names, equal bytes for equal input), for `readRefTableFile` (every
  error and its position and order, the limits, the refused keys, the warnings, a newer `formatVersion`), and for the import sequence with a store that fails after the table was made.
- G3: journeys in the browser: export of the three kinds from the screen and a compare of the downloaded bytes with the table; import as the admin of a table file made in another
  browser context and see the drafts with their dates; an invalid file saves nothing; a user without rights sees no import button and a call from the page is refused; a name that is taken;
  the journey makes no request other than static assets and the store calls.
- G4: the new entry points and the dialog in each state on the Reference tables route, in light at 1280 and 1440 px and in dark at 1440 px, with the pseudo-locale and
  `/dev/components` for any new component; every other rule is unchanged.
- G5 and G6 are unchanged; `test:db` still applies the migrations 1 to 21 from zero. A search of the diff against `main` finds no change in `src/store/`, `supabase/`, `flows/` and
  `testcase/`, and in `src/engine/` only new files of `src/engine/reftable-io/` and their tests.

## 22. Phase 15 additions: the print layout editor

Settled with Harold on 11 Dec 2026 (D179 to D183). Phase 14 must be merged first. Read sections 16 and 17 first: the plan, the pagination, the writer and the preview of the print layout
are the base, and D141 (the preview draws the same plan as the file) is kept. This phase has no migration and no new dependency (ExcelJS and the pointer events are enough)
and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`. In `src/engine/output/print/` it may change existing files, only as far as T15 says, and a layout without
a canvas prints byte for byte as before.

### 22.1 The editor

1. Where: the Output step, for each sheet (section 17), has the button "Edit layout" in the group Print layout, next to "Preview". It opens a large popup (as the print preview): the page on
   the left and the middle, the properties of the selected object on the right, a toolbar above. The popup does not change the flow until "Apply"; "Cancel" asks first when there are changes.
   "Apply" puts the layout in the settings of the Output step; saving the version is the usual Save.
2. The page is drawn from the same plan as the file (a table with a sample of the real rows, or a sample row when the flow has not run), on the paper, the orientation and the margins of the
   group Print layout, with the zoom of section 17 (25 to 400%). The grid is shown on request ("Show grid").
3. Toolbar: Text, Table, Signatures, Page numbers, Image (each adds an object, in the middle of the page or at the place where it is dropped from the toolbar), Undo and Redo (50 steps in the popup),
   Zoom, Show grid, Show all pages. A flow with no layout opens with the table already on the page and the margins as set.
4. The person can: select an object (click), move it (drag, or the arrow keys by one step, with Shift by ten), resize it (the eight handles), edit text in place (double click, or Enter on a selected
   text box), delete it (Delete), duplicate it (Ctrl+D), and move it forward or backward. Guides show the alignment with the other objects and the margins. Everything is reachable by the keyboard;
   an object has an accessible name and a position that a screen reader can read ("Text box, columns B to F, row 3").
5. The properties of an object: the page mode (22.4), for a text box the text with the token menu (every token of section 16.2, and `{param:key}` for the parameters of the flow), align, bold and
   size as in section 16; for the table whether the header row repeats; for the signatures the titles, the lines and the names (up to 5, as in section 16); for the image the file, the alternative text and
   "keep the shape". Parameters are accepted in the text of the layout as they are today.

### 22.2 The model: a grid, objects, no free x and y

1. The sheet has columns (the columns of the layout; the table's columns) and rows of one small step (one text line at 10 pt, from the plan). An object has a column range and a row (and a height in rows) and snaps to
   them. A text box, signatures and page numbers are cells (a merge of the range), so they are real cells of the xlsx and print where the preview shows them.
2. The table is placed by its first row. Its columns are the columns of the data, so it can move up and down; it cannot move sideways in the editor. Its width is the width of its columns. (The spike T15.1
   found that a file can hold a table that starts at another column, D189 item 5; the editor keeps the up and down rule until Harold asks for the sideways move.)
3. An image floats: ExcelJS anchors it at a cell and an offset, so it can sit at an exact position and size, and it may cover cells. Types: png and jpg. The limits (default): 200 KB for each image, 3 images for each sheet, 10
   for each flow; a larger file is refused with the size and what to do. The image is stored in the flow definition as data, not as an input file, and the dialog says so.
4. The layout is stored in the settings of the sheet as `print.canvas` (a list of objects with `id`, `kind`, the range, the page mode and the properties of its kind). A definition that holds `print.canvas` has
   `schemaVersion` 8; a definition without it keeps its version. The reader refuses a canvas that is not valid, with the position, as the other settings.
5. Two objects may not hold the same cell (an image is exempt). The editor does not let a drop end on a taken cell (it moves the object to the nearest free place) and the reader refuses it.

### 22.3 The old layouts

A layout of Phase 9 (the header lines, the date line, the signers and the page numbers) stays valid and prints as before. The editor opens it as objects (the lines of the header as text boxes in the order of the
plan, the signers as the signature block, the page numbers as their object) with a tested conversion, and the layout becomes a canvas layout only when the person applies and saves. The group "Print layout" keeps
the page setup (paper, orientation, margins, fit to width, repeat the header row); the fields that the editor replaces say "Edited in the layout editor" with the button. There is no way back to the old shape
from a canvas layout, and a canvas layout can be removed ("Reset layout") to the Phase 9 defaults.

### 22.4 Pages: the mode of each object

1. Each object has a page mode: **First page** (only on page 1), **Every page** (as a header or a footer), **Last page**, **Follows the table** (placed under the last row of the table, on the page where it ends;
   if it does not fit it goes to the next page; the row of the object is the gap after the table).
2. The table runs from the place where it was dragged to the end of the print area. The pages after the first start at the top margin of the print area, below the top band: the objects of mode Every page that sit above the
   table form the top band, the ones below the table's first row form the bottom band, and the table never runs into the bottom band.
3. The canvas draws one template page and a label on each object for its mode ("Every page"). "Show all pages" draws the pages of the plan, as the preview does, so the person sees page 2 and the last page.
4. An object that would overlap the table, or sit where its mode cannot be written, is moved to the first free row below the table (or above the band) and the editor shows a warning on the object. The rules, settled by
   the spike of T15.1 and recorded in D189: (a) the objects above the table with mode Every page, from the first of them to the header row, are the print title rows; a First page object may not sit inside that band;
   (b) the objects below the table are the foot of the page: Every page, First page and Last page are written as rows before each break, Follows the table right under the last row, and the foot of the last page sits at the bottom
   of the print area; (c) an object with mode Last page or Follows the table goes below the table; (d) an image above the table has the mode First page only; (e) an empty table is the header row alone, and a table that ends on
   page 1 gives one page; objects that do not fit under the last row go to a page of their own, and an object taller than a page is refused; (f) the table is not one block of cells in the file when an Every page object sits below it.
5. The page numbers object takes the format of section 16 and is the footer of the file (left, centre or right by its alignment; D189 item 2), so it has no row on the grid.

### 22.5 Plan, preview and file

1. The plan (section 16, `plan.ts`) gets the canvas as input, and the preview and the writer read the same plan (D141). With no canvas the plan is the one of Phase 9. The limit of 20,000 printed rows applies.
2. The writer puts each object in the cells of its range, merges them, applies the style, writes the images with their anchors, sets the print area, the breaks, the repeated rows and the footer fields, as in Phase 9.
3. A test holds that for every generated layout the preview model and the cells of the file say the same (range, text, merge, style, page of each object); this test is the base of the phase (T15.1, G1).

### 22.6 What the phase does not do

- No PDF, no email, no free x and y inside a cell, no rotation, no shapes, no lines or borders drawn as objects, no text that wraps around an image, no layers other than forward and backward, no group of objects.
- No sideways move of the table (22.2) unless the spike finds it holds; no table other than the data table of the sheet; no second data table on a page.
- No image editing (no crop, no filter), no SVG, no image from a web address: only a file of the person.
- No change to what a sheet writes outside the print layout, and no change to csv output.
- No store or database change, no template library shared between flows (a later phase can add it).

### 22.7 What does not change

- The Phase 9 layout, the preview zoom of section 17 and the Output step with several sheets behave as before; a layout with no canvas gives the same bytes in the xlsx as before.
- The Phase 11 look and the tokens; the print page keeps the white and black of `print-paper.css`. The editor uses the components of the app, and its own pieces (the page surface, the handles, the guides) follow `docs/DESIGN.md`.
- No change to `src/store/`, `supabase/`, the migrations (still 1 to 21), `flows/` and `testcase/`; `src/engine/` changes only in `src/engine/output/print/` and in the checks of the new setting.

### 22.8 Gates for Phase 15

- G1: for generated layouts (all object kinds, all page modes, A4, A3 and Letter, both orientations, 1, 2 and 40 pages, a table that ends on page 1, an empty table, a layout with 3 images) the plan, the preview
  model and the cells of the xlsx agree (22.5); a layout with no canvas gives the same xlsx bytes as on `main`; the acceptance of the timesheet flow with both datasets is unchanged and passes.
- G2: unit tests for the grid and snapping, the collision rule, the page modes and the bands, the conversion of a Phase 9 layout, the reading and refusing of `print.canvas` (every error and its position), the
  image limits, the token menu, the undo history, and the writer (merges, styles, image anchors).
- G3: journeys: open the editor on a flow with no layout, add a text box, the table, signatures and an image by drag and by keyboard, set a mode, apply, save, run and download the xlsx and compare
  its cells with the editor (the same ranges and text); open a Phase 9 layout and see the same objects; cancel with changes asks; an image that is too large is refused. The drag of an object has a budget
  (the median frame time of 60 moves, measured as `e2e/canvas-drag.spec.ts` does, written to `docs/CANVAS_PERF.md`-style notes in `docs/PRINT_EDITOR_PERF.md`); the drag budgets of the flow canvas stay as they are.
- G4: the popup in each state (empty, many objects, an object selected, a warning, all pages shown, the image dialog, the error of a large image, the cancel prompt) and the button in the group, in light at 1280
  and 1440 px and in dark at 1440 px, with the pseudo-locale and `/dev/components` for any new component; every other rule is unchanged, and the keyboard reaches every action.
- G5 and G6 are unchanged; `test:db` still applies the migrations 1 to 21 from zero. A search of the diff against `main` finds no change in `src/store/`, `supabase/`, `flows/` and `testcase/`.
