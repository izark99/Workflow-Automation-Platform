# Harold Lucian design system: snapshot

Reference only, like `design/harold/` and `design/screens/`. Nothing under `src/` imports these files and the build never edits them.

- Source: the design system "Harold Lucian", a private claude.ai design-system artifact owned by Harold, version `1795792525-0002`, last changed 2026-11-27 (`lastChange` note: "Added the rest of the Lucian library (480 elements in total, grouped by Lucian category plus Core) and switched the accent from violet to cyan.").
- It is the sibling of Harold (Spatial, `design/harold/`): the same token structure and rules for HR and data work, with a calm look (solid white cards on a warm off-white page, one cyan accent, capsule buttons, spring motion) and the interactive elements of Lucian UX/UI Prompt (lucianlabs.dev/uxui-prompt, MIT).
- Copied on 2026-11-30: `README.md` (the brand book), `tokens.json`, `design-system.json`, `api/tokens.md`, and for 29 elements `components/<Name>/README.md` and `preview.html`: the 24 Core elements and `SlidingPillTabs`, `StretchySwitch`, `DragAndDropUpload`, `CopyButtonThatTurnsIntoACheck`, `ProgressDownloadButton`.
- `components/core.css` and `components/core.js` are the blocks of those 29 elements cut out of the system's `bundle.css` and `bundle.js` (each block starts with the license line of its element; the head of each file is the shared `.ux` base). The full bundles (480 elements, about 3 MB) were not copied.
- Not copied: the other 451 elements, the live previews of the system, the generated files (`tokens.css`, `manifest.json`, the other `api/` cards).
- The elements are React-free, DOM-based demos with fixed stages (340 x 300 for most). The app rebuilds their look and motion in React with CSS modules and keeps the license line of each element in the file it takes it from (see `LICENSE-LUCIAN.md`). It does not import the bundle.
- If Harold changes the design system, a new snapshot replaces these files in one commit and the change is logged in `docs/DECISIONS.md`.
