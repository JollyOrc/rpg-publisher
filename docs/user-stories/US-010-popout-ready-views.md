# US-010 — Book's views ready for pop-out windows

**Status:** Done (2026-12-12; #29–#32; M6 passed with the workaround `Refresh`, #33; not released yet, the Scorecard re-read goes into #15 after the next release). The owner chose the scope on 2026-12-12:
all 40 places, not only the 8 that matter in pop-out windows.

**As** the author **I want** Book's reading-view blocks, progress list,
preview and settings to build their elements with Obsidian's helpers and to
run their timers on `window` **so that** they work in pop-out windows and
the community directory's Scorecard reports no `prefer-create-el` and no
`prefer-window-timers` findings.

Issue: #15 (from the Scorecard of release 1.0.0, read 2026-12-11; still
listed for 1.1.0, read 2026-12-12).
Tickets: #29 (shorthand), #30 (canvas), #31 (timers), #32 (lint, M6,
close) (G3 2026-12-12).

## What the Scorecard says (release 1.1.0, read 2026-12-12)

- *Uses `document.createElement` instead of Obsidian's `createEl` helpers*
  (medium, rule `obsidianmd/prefer-create-el`).
- *Use 'window.clearTimeout()' / 'window.setTimeout()' /
  'window.requestAnimationFrame()' … for popout window compatibility*
  (medium, rule `obsidianmd/prefer-window-timers`).

## What was measured (2026-12-12, `npm run lint:obsidian` on 9337a97)

- 40 warnings, all in Book's plugin code (`parts/book/src/plugin/`):
  - **32 shorthand sites** (`prefer-create-el`): an element helper is
    already used, `el.createEl('span', …)`, and the rule wants the
    shorthand `el.createSpan(…)` (or `createDiv`). `details/processor.ts`
    lines 83, 95, 97, 103, 191; `entries/processor.ts` lines 72, 87, 128,
    165, 169–172, 289–291, 300, 302, 307, 313, 319, 348, 350, 356, 361,
    362, 367, 377, 493, 510; `progress/draw.ts` lines 25, 27. These already
    build in the parent's document: the change does not alter what the user
    sees.
  - **1 canvas** (`prefer-create-el`): `preview/canvas.ts` line 26,
    `document.createElement('canvas')`, in the one helper that makes every
    canvas (US-012 AC-7, SCAR-008).
  - **7 timers** (`prefer-window-timers`): `presets/store.ts` lines 235
    (`clearTimeout`), 236 (`setTimeout`), 277, 397 (`clearTimeout`);
    `preview/panel.ts` lines 167, 402 and `settings/settings-tab.ts`
    line 92 (`requestAnimationFrame`).
- The same search over the rest of the shipped code (`src`, Cards,
  Compile): no `document.createElement`, no other `document.*` call, no bare
  timer (grep; Book's `document.pageCount` / `document.draw` are a PDF
  variable named `document`). A grep is a lower bound (SCAR-032); the lint
  run over all four source folders is the inventory.
- The rule's own source (`eslint-plugin-obsidianmd` 0.6.0,
  `preferWindowTimers.js`): every bare timer becomes `window.<name>()`; the
  rule also flags `activeWindow.<name>()` ("Timer functions should use
  'window'"). With `@types/node`, a bare `setTimeout` is typed as Node's
  (returns `NodeJS.Timeout`); `window.setTimeout` returns a `number`.
- Obsidian's types (`obsidian.d.ts`): `createEl`, `createDiv`, `createSpan`
  exist on every element and as globals; the global ones build in the main
  window's document. `el.doc` / `el.win` are an element's own document and
  window. `minAppVersion` 1.7.2 has all of them.
- Book's tests: the reading-view and progress tests build into `FakeEl`
  (`tests/support/fake-obsidian.ts`), which has `createSpan` (since RPG
  Publisher US-008 #22) and `createDiv`, both through its `createEl`, so
  the shorthand gives the same fake tree. The store's tests use
  `vi.useFakeTimers()`; the panel and settings tests stub the global
  `requestAnimationFrame`. Node has no `window`: code that calls
  `window.setTimeout` fails there until the tests provide one.

**Not measured** (SCAR-024, SCAR-045): what breaks in a pop-out window
today; whether the preview redraws in a pop-out window while the main
window is minimised (`window.requestAnimationFrame` is the main window's).
The manual check (AC-6) measures both on 1.1.0 and on the new build.

## Who uses what this story changes (SCAR-027)

- The 32 shorthand sites: the reading-view tests over `FakeEl`
  (us-035-preview, us-035-preview-cases, us-038-details-processor,
  us-041-preview-band, us-044-band-preview, rpgp-us-008-preview,
  us-042-progress) and the tree compare of `rpgp-us-008-same-output`.
- Text checks over the touched files: `tests/tooling/us-038-one-place`
  reads `details/processor.ts`; every test that reads one of the six files
  as text is listed at G3 (search by file name and by the moved text).
- The canvas helper: us-012-canvas-helper, us-012-browser-downsample,
  us-012-panel-behavior (each stubs `document.createElement`).
  us-012-panel's text check "only the canvas helper creates a canvas"
  already accepts `createEl('canvas')` (read 2026-12-12).
- The timers: us-008-preset-store (fake timers), us-012-panel-behavior,
  us-029-panel, us-029-settings-tab, us-042-settings-tab, us-021-groups-details
  (stub `requestAnimationFrame`).
- `tests/integration/merge.test.ts` (US-004 AC-2, AC-3) pins
  `parts/book/src/plugin/settings/settings-tab.ts` by SHA-256 (the old
  plugins' save behaviour unchanged): the timer change alters the file, so
  the hash is re-pinned after the diff is read (found at G3 by running the
  root suites under a throwaway version of the change).
- `docs/technical/architecture.md`, "Lint warnings left on purpose": the
  `prefer-create-el` (33) and `prefer-window-timers` (7) line goes.

## Acceptance criteria

- **AC-1 Shorthand helpers.** Each of the 32 shorthand sites calls the
  shorthand with the same options. Examples:
  `root.createEl('span', {cls: 'o2t-dt-item'})` →
  `root.createSpan({cls: 'o2t-dt-item'})`; `line.createEl('span')` →
  `line.createSpan()`. The elements built are the same: for every
  statblock, details block, notice and progress list of the test notes
  (invented, chosen so that together they reach each of the 32 sites), the
  tree (tag, classes, attributes, text, order) is equal before and after
  (SCAR-015: by structure, every element). *Amended at G2:* not *Lantern
  Coast*, whose notes do not reach every site; reach is checked per site.
- **AC-2 The canvas.** The one canvas helper builds its canvas with
  Obsidian's `createEl('canvas')`; no other file makes a canvas (the
  US-012 AC-7 text check stays). Size, context options and `release()` are
  unchanged.
- **AC-3 Timers on `window`.** The 7 timers call `window.setTimeout`,
  `window.clearTimeout` and `window.requestAnimationFrame`; the store's
  timer is typed `number | null`. The store still waits for quiet before it
  reads changed presets (the us-008-preset-store timings unchanged), the
  panel still restores its scroll and paints after a change, the settings
  tab still restores its scroll.
- **AC-4 Tests that run on `window`.** New test files are named
  `rpgp-us-010-…` (Book has its own older US-010, fonts; SCAR-011).
  Book's test setup gives Node a
  `window` that is the global object, so `vi.useFakeTimers()` and the
  `requestAnimationFrame` stubs reach `window.*`. A test shows each of the
  three timer kinds is called on `window` (a spy on `window`, red on
  9337a97). The `document.createElement` stubs of the canvas tests become
  stubs of the global `createEl`, built like Obsidian's (returns an element
  of the tag, not appended).
- **AC-5 Lint and Scorecard.** `npm run lint:obsidian` over `src` and
  `parts/*/src` reports 0 `prefer-create-el` and 0 `prefer-window-timers`
  (40 today); every other rule's count is unchanged; the diff has no
  `eslint-disable` comment and no disguised form (SCAR-023). The
  architecture line of "Lint warnings left on purpose" is removed. After
  the next release the Scorecard is read; what it says is recorded in #15
  (not a criterion: not in our hands).
- **AC-6 Pop-out manual check M6.** In a test vault, first with 1.1.0, then
  with the new build (its own version, shown in the plugin list): a note
  with a statblock and a details block opened in a pop-out window, reading
  view (blocks drawn, same look as in the main window); the preview panel
  dragged into a pop-out window (pages drawn; `Refresh` redraws them).
  Every difference between the two builds is recorded. *Amended
  2026-12-12 (owner, after M6 run 1):* the automatic redraw after a change
  (note, preset, main window minimised) is not checked; once a note or the
  panel moves to another window, or a preset note is opened, the preview
  may stop redrawing by itself on 1.1.0 already. Workaround: `Refresh`
  (issue #33, closed, not pursued).
- **AC-7 Nothing else changes.** The publish outputs of *Lantern Coast* are
  unchanged (the US-007 hash list); the gate is green.

## Out of scope

- The settings-search and 1.13 API items (#16), CSS features (#17),
  disclosures (#18).
- `activeWindow` / `el.win` for timers: the rule rejects `activeWindow`; if
  AC-6 shows a pop-out problem with `window`, that is a finding for a
  decision, not a silent change.
