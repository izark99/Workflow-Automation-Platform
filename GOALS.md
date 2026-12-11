# Goal conditions for Claude Code `/goal`

Run one phase per goal. When a goal is reached, review the result, run `/clear`
to start with an empty context, and paste the next goal. Each line below is one
command: copy it whole.

If a goal stops at its turn limit, check `PROGRESS.md`, then paste the same goal
again.

In a cloud session at claude.ai/code: select this repository, choose the
permission mode that lets Claude run commands without asking, send
`/model sonnet`, then `/advisor opus`, then paste the goal. Merge the session's
branch into `main` after each phase, so the next session starts from it.

## Phase 0: Spike

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 0 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 0 task in PROGRESS.md is ticked; "npm run spike" exited 0 and docs/SPIKE_RESULTS.md exists with the six measurements and the chosen xlsx reading strategy; "npm run check" exited 0; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 15 turns.
```

## Phase 1: Engine

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 1 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 1 task in PROGRESS.md is ticked; "npm run test:acceptance" exited 0 with both datasets passing (2026-09 and 2026-10) on the same flows/monthly-timesheet.flow.json; "npm run check" exited 0; a search of src/ and flows/ for the fixture employee IDs (E0001 to E0012, E9999) returns no match; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 50 turns.
```

## Phase 2: Canvas and screens

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 2 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 2 task in PROGRESS.md is ticked; "npm run test:e2e" exited 0; "npm run test:ui-rules" exited 0 at 1280 and 1440 px; "npm run test:acceptance" and "npm run check" still exit 0; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 55 turns.
```

## Phase 3: Server

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 3 only. The goal is met when your Evidence block in this conversation shows all of: every task in PROGRESS.md is ticked; "npm run test:db" exited 0 on a local Supabase; a full "npm run gates" started after "npm ci" exited 0 with all six gates passing; "head -1 PROGRESS.md" prints STATUS: COMPLETE; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 30 turns.
```

## Phase 4: Accounts, themes, texts, parameters

Before you paste it: make sure `main` has every Phase 3 change and the D71 Pages build, and that line 1 of
`PROGRESS.md` says `STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 4 first.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 4 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 4 task in PROGRESS.md is ticked, including the tasks that T4.10a added from docs/UI_AUDIT.md; "npm run test:functions" exited 0 on a local Supabase; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- flows/monthly-timesheet.flow.json" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 80 turns.
```

## Phase 5: Reference tables, idle sign-out, texts, panels

Before you paste it: make sure `main` has every Phase 4 change (and the follow-up pull requests), and that line 1 of
`PROGRESS.md` says `STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 5 first, above all the first one
(who sees the rows of a reference table): the build uses the default unless the list says otherwise.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 5 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 5 task in PROGRESS.md is ticked, including the tasks that T5.21 added from docs/UI_AUDIT_P5.md; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 14 to 17 applied from zero; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the routes of the collapsed panels included; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- flows/monthly-timesheet.flow.json" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 75 turns.
```

## Phase 6: Canvas drag, input regions, parameters in input boxes, Reference table step

Before you paste it: make sure `main` has every Phase 5 change (and the follow-up pull requests), and that line 1 of
`PROGRESS.md` says `STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 6 first, above all the first one
(the sample file is read in the browser and never stored): the build uses the default unless the list says otherwise.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 6 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 6 task in PROGRESS.md is ticked, including the tasks that T6.22 added from docs/UI_AUDIT_P6.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 14 to 18 applied from zero; "npm run test:acceptance" exited 0 with both datasets and the layout files; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the routes of the parameter control, the Reference table step and the analysis panel included; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- flows/monthly-timesheet.flow.json" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE; "git status --porcelain testcase" is empty. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 80 turns.
```

## Phase 7: Harold design system

Before you paste it: make sure `main` has every Phase 6 change (merge the Phase 6 pull request first: the check
"`git diff main` is empty" below only means something when `main` already has Phase 6), and that line 1 of `PROGRESS.md` says
`STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 7 first, above all the first four (where the look comes from,
the default theme, the end of the orange call-to-action, the text size): the build uses the default unless the list says
otherwise. This phase changes the look only; it reads `design/harold/` and does not need access to the design system itself.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 7 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 7 task in PROGRESS.md is ticked, including the tasks that T7.19 added from docs/UI_AUDIT_P7.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the Harold rules and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 18 applied from zero; "npm run test:acceptance" exited 0 with both datasets and the layout files; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/engine src/store supabase flows" is empty; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 70 turns.
```

## Phase 8: Faster building and more steps

Before you paste it: make sure `main` has every Phase 7 change and the follow-up pull requests (the admin features, the dialog and panel fixes, the scroll bar), and that line 1 of
`PROGRESS.md` says `STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 8 first, above all the first three (the layout of Auto arrange, adding after the selected step, copy and paste): the build uses the default unless the list says otherwise. This phase has no migration and no server part.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 8 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 8 task in PROGRESS.md is ticked, including the tasks that T8.19 added from docs/UI_AUDIT_P8.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the canvas controls, the popup and the card and form of every new step included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 20 applied from zero; "npm run test:acceptance" exited 0 with both datasets, the layout files and the generated flow of each new step; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- supabase src/store" is empty; "git diff main -- flows/monthly-timesheet.flow.json" is empty; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 90 turns.
```

## Phase 9: Print layout and linked reference tables

Before you paste it: merge the Phase 8 pull request first, and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS` (the build sets it back when it starts, if Phase 8 set it to COMPLETE). Review the "Needs Harold" rows marked Phase 9 first, above all the print format (xlsx through ExcelJS, no PDF), the tokens of the header lines, and when a linked table changes and how the admin is told: the build uses the default unless the list says otherwise. This phase adds migration 21 and the ExcelJS dependency; deploying it is a human step described in `docs/DEPLOY.md`.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 9 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 9 task in PROGRESS.md is ticked, including the tasks that T9.19 added from docs/UI_AUDIT_P9.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the print group, the print preview, the link dialog and the notice included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets, the layout files, the generated flow of each Phase 8 step and the print layout flow; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- flows/monthly-timesheet.flow.json" is empty; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 90 turns.
```

## Phase 10: Print preview zoom and Output with several sheets

Before you paste it: merge the Phase 9 pull requests first (the zoom and the sheets build on the print preview, the large dialog and the print bindings), and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS` (the build sets it back when it starts, if an earlier phase set it to COMPLETE). Review the "Needs Harold" rows marked Phase 10 first, above all how a sheet gets its step (one connection for each sheet, listed as cards on the Configure tab) and where the zoom is (only the large dialog): the build uses the default unless the list says otherwise. This phase has no migration and no new dependency; the app is deployed as before.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 10 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 10 task in PROGRESS.md is ticked, including the tasks that T10.15 added from docs/UI_AUDIT_P10.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the zoom bar, the group Sheets and the sheet tabs included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets, the layout files, the generated flow of each Phase 8 step, the print layout flow and the flow with one Output step and three sheets; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- flows/monthly-timesheet.flow.json src/store supabase" is empty; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 80 turns.
```

## Phase 11: Harold Lucian design system

Before you paste it: merge the Phase 10 pull request first (the check "`git diff main` is empty" below only means something when `main` already has Phase 10), and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS`. Review the "Needs Harold" rows marked Phase 11 first, above all the first four (where the look comes from, the default theme, the Lucian elements that are used, the control sizes): the build uses the default unless the list says otherwise. This phase changes the look only; it reads `design/harold-lucian/` and does not need access to the design system itself. It changes the default theme to light and removes the glass look of Phase 7.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 11 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 11 task in PROGRESS.md is ticked, including the tasks that T11.19 added from docs/UI_AUDIT_P11.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the Harold Lucian rules and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets and every generated flow of Phases 6 to 10; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/engine src/store supabase flows" is empty; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 130 turns.
```

## Phase 12: List columns step, three modes for the columns of an Input step, minimum button width

Before you paste it: merge the Phase 11 pull request first (the checks "`git diff main`" below only mean something when `main` already has Phase 11), and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS`. The choices of this phase were settled with Harold on 3 Dec 2026 and are in D159 and D160 of `docs/DECISIONS.md`; one of them changes existing flows: a list of columns `expect` of an Input step now leaves the other columns out, so check the flows that use one. This phase has no migration and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`; in `src/engine/` it adds one step, the flow version 7 and the mode "all columns except" of the input reading.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 12 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 12 task in PROGRESS.md is ticked, including the tasks that T12.8 added from docs/UI_AUDIT_P12.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged, and with the journeys of the List columns step and of the three modes of the Input columns; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with the rule buttonMinWidth and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets and every generated flow of Phases 6 to 12; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/store supabase flows" is empty; "git diff main --stat -- src/engine" lists only the files named in PROGRESS.md for Phase 12 (the List columns node, the flow version files, and the input reading); "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 110 turns.
```

## Phase 13: Export and import of a flow, and creating a flow with an AI

Before you paste it: merge the Phase 12 pull request first (the checks "`git diff main`" below only mean something when `main` already has Phase 12), and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS`. The choices of this phase were settled with Harold on 7 Dec 2026 and are in D167 to D171 of `docs/DECISIONS.md`: one version for each file and an import always makes a new flow; the brief for the AI carries column names only; a missing reference table warns and still imports; both features are in one phase; the file is the flow definition itself. This phase has no migration, no new dependency and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`; in `src/engine/` it adds only new files in `src/engine/flow-io/`. The app never calls an AI and holds no key: the person copies the brief out and pastes the answer in.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 13 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 13 task in PROGRESS.md is ticked, including the tasks that T13.18 added from docs/UI_AUDIT_P13.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged, and with the journeys of the export, of the import (a file exported in one browser context and imported in a clean one gives the same flow and the same run on generated files; a file with errors saves nothing) and of Create with AI (the brief holds the column names and no cell value, a pasted answer is checked, created and run; one test fails on any request that is not a static file of the app); "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with every new dialog state and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets, with the round trip of the acceptance flow (export, read, run) and with every generated flow of Phases 6 to 13; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/store supabase flows" is empty; "git diff main --stat -- src/engine" lists only new files in src/engine/flow-io/ and their tests; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 140 turns.
```

## Phase 14: Export and import of reference tables

Before you paste it: merge the Phase 13 pull request first (the checks "`git diff main`" below only mean something when `main` already has Phase 13), and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS`. The choices of this phase were settled with Harold on 11 Dec 2026 and are in D175 to D178 of `docs/DECISIONS.md`: two kinds of file (a data file of one version as xlsx or csv, and a table file `.reftable.json` with every version); export for everyone who can open the rows, import of a table file for the admin only; an import always makes a new table whose versions are all drafts and never publishes; the link of a table is not in the file. This phase has no migration, no new dependency and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`; in `src/engine/` it adds only new files in `src/engine/reftable-io/`. Everything runs in the browser.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 14 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 14 task in PROGRESS.md is ticked, including the tasks that T14.14 added from docs/UI_AUDIT_P14.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged, and with the journeys of the export (the three kinds, the downloaded bytes compared with the table), of the import (a table file made in one browser context and imported as the admin in a clean one gives the same table with every version as a draft; an invalid file saves nothing; a user has no import button and a call from the page is refused; a taken name is refused) and one test that fails on any request that is not a static file or a store call; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with every new dialog state and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets and with the round trips of generated reference tables (table file, xlsx, csv; four column types; 50,000 rows; 100 columns); a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/store supabase flows" is empty; "git diff main --stat -- src/engine" lists only new files in src/engine/reftable-io/ and their tests; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 120 turns.
```

## Phase 15: The print layout editor (drag and drop)

Before you paste it: merge the Phase 14 pull request first, and make sure line 1 of `PROGRESS.md` says `STATUS: IN PROGRESS`. This is the largest and riskiest phase so far. The choices were settled with Harold on 11 Dec 2026 and are in D179 to D183 of `docs/DECISIONS.md`: a popup with a page on which objects are dragged, resized and edited; objects are a text box, the data table, signatures with page numbers and an image (a logo, which reverses the old out-of-scope line); positions snap to the grid of the sheet so that the page matches the xlsx file (D141); each object has a page mode (first page, every page, last page, follows the table); old Phase 9 layouts print as before. The first task is a spike (T15.1) that can stop the phase if the preview and the file cannot agree: then set `STATUS: BLOCKED`, write the finding, and ask Harold. This phase has no migration, no new dependency and does not edit `src/store/`, `supabase/`, `flows/` or `testcase/`; in `src/engine/` it changes only `src/engine/output/print/` and the checks of the new setting.

```
/goal Read PROMPT.md and follow it exactly, one task per turn, Phase 15 only. The goal is met when your Evidence block in this conversation shows all of: every Phase 15 task in PROGRESS.md is ticked, including the tasks that T15.24 added from docs/UI_AUDIT_P15.md; "npm run test:e2e" exited 0 with the canvas drag spec inside it and unchanged, and with the journeys of the editor (add a text box, the table, signatures and an image by drag and by keyboard, set page modes, apply, save, run, download the xlsx and compare its cells with the editor; a Phase 9 layout opens as the same objects; cancel with changes asks; a too large image is refused) and the drag budget of the editor met; "npm run test:ui-rules" exited 0 in the light theme at 1280 and 1440 px and in the dark theme at 1440 px, with every state of the popup and the /dev/components route included; "npm run test:functions" exited 0 on a local Supabase; "npm run test:db" exited 0 on a local Supabase with the migrations 1 to 21 applied from zero; "npm run test:acceptance" exited 0 with both datasets, with the agreement test of the plan, the preview model and the cells of the xlsx for every generated layout, and with a layout without a canvas giving the same xlsx bytes as on main; a full "npm run gates" started after "npm ci" exited 0 with all seven gates passing; "npm run test:acceptance:pages" exited 0; "git diff main -- src/store supabase flows" is empty; "git diff main --stat -- src/engine" lists only files in src/engine/output/print/ and the checks of the new setting, with their tests; "git status --porcelain testcase" is empty; "head -1 PROGRESS.md" prints STATUS: COMPLETE. Also stop when "head -1 PROGRESS.md" prints STATUS: BLOCKED, or after 200 turns.
```
