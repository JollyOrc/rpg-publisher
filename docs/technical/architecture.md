# Architecture

Written with #1 (2026-12-10). The plugin is one Obsidian plugin made of three
**parts** and the new publish code.

## Layout

| Folder | What | Since |
|---|---|---|
| `parts/compile/` | Obsidian Vault Compiler, its whole repository as of `c67655a` (= 0.30.0 + scars pointer); code in `plugin/src/`, tests in `tests/` | #1 |
| `parts/book/` | Obsidian2Typst, whole repository as of `07144da` (= 0.27.2 + manual check M49 + scars pointer); `src/core` pure, `src/plugin` Obsidian | #1 |
| `parts/cards/` | Game Card Creator, whole repository as of `50f75cd` (= 0.7.0 + internal tickets #59–#62 + scars pointers) | #1 |
| `src/plugin/` | the shell: `main.ts` (one plugin, the parts as children), `part-store.ts` (one `data.json`, a key per part), `settings-import.ts`, `settings-tab.ts`, `styles.css` | #1, #3 |
| `src/core/merge/`, `src/core/publish/` | new pure code (no Obsidian, Node or I/O; lint rule) | #2, #3, #5 |
| `build/` | the one build (`build-plugin.mjs`), `link-parts.mjs` | #1 |
| `tests/unit`, `tests/integration` | the new tests | G2 |

Why whole repositories and not `src/<part>`: every old test finds its files
relative to its own repository (fixtures, `node_modules/…wasm`, `scars/`,
`manifest.json`). Kept whole, the ~6,500 old tests run unchanged from their
part folder (`npm run test:book` …) and every copied file was proved
byte-equal to its source (1,460 files, 2026-12-10). The parts' docs, manuals
and release tooling come along as they were; they are retired or merged by
later tickets (the manual: #7).

## How the parts start

`src/plugin/main.ts` creates each part's old plugin class with the one
manifest, its own id `rpg-publisher-<part>` (Obsidian keys commands and
settings tabs by id; #2 sets the final command ids) and its own key in
`data.json` (`loadData`/`saveData` replaced per part, `part-store.ts`), and
adds it as a child: it loads and unloads with RPG Publisher.

#2 (US-001) makes them one plugin to the user:

- **Pause (AC-9).** If Vault Compiler, Obsidian2Typst or Game Card Creator
  is enabled, `onload` shows a lasting notice (`src/core/merge/pause.ts`)
  and starts no part: they register the same note blocks.
- **Commands (AC-2).** Each part's `addCommand` is replaced: the old id is
  looked up in `src/core/merge/commands.ts` (`COMMANDS`) and the command is
  registered on RPG Publisher with the new id and name. An unmapped command
  throws, so a new part command cannot slip in unnamed.
- **Ribbon (AC-3, D2).** The parts' ribbon icons are dropped; one icon opens
  a menu of the fixed items (`RIBBON`, only those whose command exists),
  then the Book part's preset entries (`showPresetEntries`).
- **Menus (AC-4).** Every file, files and editor menu item of the parts is
  in the section `MENU_SECTION` (`rpg-publisher`); Book items keep their
  `Book: ` prefix (from its string table).
- **Views and jump links (AC-5, AC-7).** Book's view types are
  `rpg-publisher-export-progress` and `rpg-publisher-style-panel`. Warnings
  notes link with `rpg-publisher-goto`; the old `obsidian2typst-goto` is
  still answered. Writer and reader are one module
  (`src/core/merge/goto-link.ts`) that the Book part imports; a missing or
  invalid line opens line 1, as Obsidian2Typst did.

#3 (US-003, US-004) gives one settings store and one tab:

- **Import once (US-003).** Before any part starts, `settings-import.ts`
  checks for RPG Publisher's own `data.json`; without one it reads the three
  old plugins' `data.json` and `manifest.json` (fixed ids under
  `configDir/plugins/`, never written) and writes the result of
  `src/core/merge/import-settings.ts`: each part's defaults, the known keys
  over them, the record `imported`, one notice. Book presets are notes and
  stay where they are.
- **One store (US-004 AC-4).** `part-store.ts` keeps the file's text and
  changes one key per save (`src/core/merge/settings-store.ts`); writes run
  in order, a failed write does not block the next.
- **One tab (US-012 #38).** The shell registers native groups. Publish
  uses named render rows for drafts and a native confirmation switch.
  Advanced switches the running logger. The initial settings read finishes
  before registration. Synchronous snapshots supply the controls, and
  queued field patches merge against the last successful write.
  Compile contributes path fields and Maps, Headings and Entry data pages.
  Drafts update both path previews. A confirmed reset synchronises mounted
  fields and the Enter/blur baseline. Cards and Book supply native
  pages and lists. Late registrations refresh the index.
- **More options (AC-3).** Each part has an `openOwnSettings` (VC: new, used
  by its dialog; O2T: made public; GCC: a field its dialog deps use); the
  shell sets it to `openAt(part)`, which opens the tab and scrolls to the
  heading. Cards' `keepSettingsBackup` is set false: no
  `data-before-settings-screen.json` of the shared file.

Known gaps until their tickets: the creature statblock lookup of Cards goes
through `app.plugins.plugins['obsidian2typst']`, which is not there inside
RPG Publisher (creature cards without statblocks until #7).

#4 (US-002) gives one compiler:

- **One worker (AC-1, AC-3, AC-4).** `src/plugin/compiler/worker.ts` is the
  only worker built; both parts start it from their own `start-worker.ts`
  (`embedded:worker-source`). Its core (`worker-core.ts`) hands every
  message of a worker to one part's own, unchanged worker logic, chosen by
  the first message: an `init` with `compilerText` is Cards (it decodes in
  the worker, its US-008 AC-13); anything else (an `init` with bytes, a
  `scan`) is Book. So books keep sessions, retry, cancel, preview, scan and
  their read-back; cards keep their long-lived worker, extra-font cache,
  `gcc-fit` and their error lines. The parts' own `worker.ts` files are no
  longer built (kept: their tests import the cores).
- **Embedded once (AC-1, AC-2).** The build answers each part's `embedded:`
  imports (names unchanged) with shared modules: one compiler WASM text, one
  renderer, one worker source, one text per font file; each part's font set
  is a module importing its files in its old order (Book: DejaVu Sans Mono,
  Libertinus Serif; Cards: Libertinus Serif, RPGAwesome). A font name in both
  folders must be the same bytes; an embedded module without content stops
  the build. `main.js`: 34,695,551 → 18,881,950 bytes.

Why not Cards through Book's compile service (the ticket's first idea): the
two services differ in worker life, error form, extra fonts and font-info
answers; mapping one onto the other would change one part's behaviour
(AC-3/AC-4). Routing by worker keeps both exactly, and the compiler, its
WASM and the fonts are still one.

## Publish core (#5)

`src/core/publish/` decides a release without touching anything:
`game-note.ts` reads the game note's text (YAML through `yaml`; a number
`version` refused) and checks every field, `paths.ts` the two folders (as
segments: normalised, then "inside" by whole segments, case ignored on macOS
and Windows), `plan.ts` names every file and refuses clashes,
`run.ts` runs a plan over injected `Parts` and `Disk` and alone writes the
report (SCAR-038), `zip.ts` writes a stored, fixed-date, UTF-8, Unix-marked
zip, `index-wait.ts` waits for Obsidian's index. The wiring to the real
parts, the disk and the menus is #6.

## Publish Game in the plugin (#6)

- **Part entries (AC-10).** Each part got one entry for publishing that asks
  nothing and saves no setting (measured first: only Book's export dialog
  and Compile's dialog and tab write settings): Compile `compileForPublish`
  (the plain command's run with the game's starting note; returns the
  compiled note's vault path or the reason; refused when Compile writes
  outside the vault), Book `exportForPublish` (`publish-export.ts`: the
  export command's `convertNote` + `runPrepared` with the entry's preset and
  folder; warnings counted through the run's progress hook, notices become
  the reason, the warnings note goes into `_build` instead of the vault,
  AC-3) and `isExporting`, `openPublishProgress`; Cards `runner.runForPublish`
  (an output-folder override, no question, no notice). The old entry points
  behave as before (old suites unchanged).
- **Ports** (`src/plugin/publish/`, no Obsidian import except `command.ts`
  and `modals.ts`): `parts.ts` binds the core's `Parts` to those entries
  (pages read with Book's PDF reader; warnings links as `file://` URLs);
  `disk.ts` is the one writer (release folder and zip with Node's fs, vault
  copies and the report through `VaultWrites`), refuses any other release
  folder, and says what exists (`existingOf`); `flow.ts` is one publish
  (refuse before asking, the question asked again when what exists changed
  while it was open, SCAR-016; busy check again after it; progress rows;
  only `publish.confirmReplace` may be written).
- **Obsidian** (`command.ts`, `modals.ts`): the command `publish-game` and
  "Publish this game…" in the file menu of a game note (Obsidian's
  frontmatter index decides the menus; the run reads the file's text,
  US-005 AC-1); the chooser is a fuzzy suggest; the question a modal with
  Cancel focused; progress in Book's progress tab (one row per step).
- **Gap until #7:** creature cards need Book's statblocks, which Cards
  still asks through the old public API; `cards-preset` (D9) is in the
  core's Cards request, but `parts.ts` does not hand it on: no effect until
  #7.

## Build

`npm run build`: type check of the shell, then `esbuild.config.mjs` →
`build/build-plugin.mjs` (Obsidian2Typst's build as the base): `main.js`
(CommonJS, desktop) with the compiler WASM, workers and fonts embedded as
text — an `embedded:` import is answered from the set of the part that
imports it (`partOf`) — the yaml licence banner (Vault Compiler), and the
licence check of every bundled package from the metafiles (Game Card
Creator's `licences.mjs`). `styles.css` is written from the three parts'
styles.

## Checks

| Command | Covers |
|---|---|
| `npm run typecheck:shell` | `src/plugin` and everything it imports, with options all parts compile under |
| `npm run typecheck:parts` | each part with its own `tsconfig.json`, unchanged |
| `npm run typecheck` | `src/core`, `tests` (strict) — green from #5 (SCAR-044) |
| `npm run lint`, `lint:parts` | new code (purity rule for `src/core`) / each part with its own config |
| `npm test`, `test:integration` | the new tests |
| `npm run test:compile`, `test:book`, `test:cards` (+ `:integration`) | the old suites, from their part folder |

`npm install` runs `build/link-parts.mjs`: each part gets a `node_modules/`
of links to the root packages and a copy of `scars/` (both git-ignored; real
folders, because Obsidian2Typst's published-files walk reads a folder link
as a file).

## Files, the adapter and Node's file system (US-007 AC-4)

Inside the vault, outside its config folder, every read, write, existence
check and stat goes through the Vault API. Book's export writer and Cards'
card writer send a path that lies inside the vault through a vault route
(`parts/book/src/plugin/in-vault.ts`, `parts/cards/src/plugin/in-vault.ts`):
folders with `createFolder`, files with `createBinary` / `modifyBinary`,
times from `TFile.stat`. The config folder is always `Vault#configDir`.

What stays, and why:

| Where | What | Why |
|---|---|---|
| `src/plugin/main.ts` (settings import) | `adapter.exists` / `read` | the old plugins' `data.json` in the config folder; the Vault API does not see the config folder |
| `src/plugin/publish/command.ts` `vaultRoot` | `FileSystemAdapter#getBasePath` | the vault's folder on disk, for absolute release paths |
| `src/plugin/publish/command.ts` `diskStamp` | `adapter.stat` | the index wait (US-006 step 3) compares the file on disk with the index's view; reading the index here would compare it with itself |
| `parts/compile/plugin/src/main.ts` `getVaultRoot`, `copyDebugInfo` | `getBasePath`; `adapter.read` | the vault's folder on disk; Compile's own `data.json` in the config folder |
| `parts/book/src/plugin/main.ts` debug info | `adapter.read` | Book's `data.json` in the config folder |
| `parts/book/src/plugin/in-vault.ts`, `parts/cards/src/plugin/in-vault.ts`, `parts/cards/src/plugin/obsidian-deps.ts` | `getBasePath` | the vault's folder on disk, to tell inside from outside (Cards without an Obsidian import, SCAR-031 of Game Card Creator) |
| `parts/cards/src/plugin/settings/store.ts` | `adapter.exists` / `copy` | the one-time backup of Cards' `data.json` in the config folder; switched off inside RPG Publisher (US-003 AC-2) |
| Node `fs`: `src/plugin/publish/{disk,parts,command}.ts`, Book's and Cards' `disk-writer.ts`, Compile's `OutputWriter` | write, read, stat | only for folders **outside** the vault: release folders, exports and card folders chosen outside the vault |

## Settings migration (US-012 #38)

The desktop minimum is 1.13.0. Keep historical release mappings intact.
Cards reads the shell snapshot when indexing and rendering. Its edits
use the Cards queue. Structural edits refresh the registered shell.
Book subscribes to preset notes when the shell connects. The store
loads after layout readiness and updates the index even while Settings
is closed. The store releases that subscription on unload.
Book shares its field editors with the style panel. Named native rows
use the host setting and flush pending fields on disposal. A mounted
font page shares one request per folder. A preset change invalidates
the request and disposed rows ignore late results. Cover stays in the panel.
The #39 check found zero guideline errors and zero warnings. The shell
and all three parts use native definitions. The style panel keeps its
own modal editors. The release workflow checks the staged manifest
against the tag, source minimum and versions.json. Keep the 1.1.1
minimum at 1.7.2. The next release requires 1.13.0.

Scorecard browser-feature findings left on purpose (#17, owner 2026-12-12):

- *Unexpected browser feature "multicolumn"* (3, `parts/book/styles.css`):
  `column-gap` on flex boxes (statblock band, details row), not multi-column
  text. The checker counts `column-gap` under the multi-column feature;
  Chromium supports it on flex boxes from version 84.
- *Unexpected browser feature "css-text-indent"* (2, same file): a plain
  `text-indent: -1em` hanging indent; "partial" concerns only the keywords
  `hanging` and `each-line`, which are not used. Rewriting the indent could
  change the statblock's look for no user benefit.
