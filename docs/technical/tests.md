# Tests

`npm test` runs the quick tests (`tests/unit`), `npm run test:integration`
the full ones. Until the code tickets, the quick tests are **red by design**
(their modules do not exist) and the full ones are named todos.

## AC-to-test map (SCAR-003), G2 2026-12-10

| Story  | AC                                                                                                      | Test                                                                                                                                                                                                                            | State                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| US-001 | AC-2, AC-3, AC-7, AC-9                                                                                  | `tests/unit/us-001-shell.test.ts` (commands, ribbon, jump links, pause)                                                                                                                                                         | green (#2)                                                                                            |
| US-001 | AC-4, AC-6, AC-8, AC-10                                                                                 | `tests/integration/merge.test.ts`                                                                                                                                                                                               | AC-4 green (#2); AC-8 green (#7: Book's real answer = fixture; `cards-preset`); AC-10 text check todo |
| US-001 | AC-8 (shell glue, API kept)                                                                             | `tests/unit/us-001-shell.test.ts` (source checks)                                                                                                                                                                               | green (#7)                                                                                            |
| US-001 | AC-11 (one manual)                                                                                      | `tests/unit/us-001-manual.test.ts` (pages per part, front page, command table, links)                                                                                                                                           | green (#7)                                                                                            |
| US-002 | AC-1, AC-2, AC-3, AC-4, AC-5, AC-6                                                                      | `tests/integration/merge.test.ts` (+ the old suites)                                                                                                                                                                            | green (#1, #4); statblock answer #7                                                                   |
| US-003 | AC-3, AC-4, AC-5                                                                                        | `tests/unit/us-003-004-settings.test.ts`                                                                                                                                                                                        | green (#3)                                                                                            |
| US-003 | AC-1, AC-2                                                                                              | `tests/integration/merge.test.ts`                                                                                                                                                                                               | green (#3)                                                                                            |
| US-004 | AC-4                                                                                                    | `tests/unit/us-003-004-settings.test.ts`                                                                                                                                                                                        | green (#3)                                                                                            |
| US-004 | AC-2, AC-3                                                                                              | `tests/integration/merge.test.ts` (source checks; the look and the scroll: M1)                                                                                                                                                  | green (#3)                                                                                            |
| US-005 | D6, AC-1, AC-2 (refusals, defaults)                                                                     | `tests/unit/us-005-game-note.test.ts`                                                                                                                                                                                           | green (#5)                                                                                            |
| US-005 | AC-2 (path tables)                                                                                      | `tests/unit/us-005-paths.test.ts`                                                                                                                                                                                               | green (#5)                                                                                            |
| US-005 | AC-5 (whose vault folder is refused, #113)                                                              | `tests/unit/us-005-paths.test.ts`, `tests/unit/us-005-game-note.test.ts`; M29 not run                                                                                                                                           | green (#113)                                                                                          |
| US-005 | AC-3 (menus, chooser list)                                                                              | `tests/unit/us-005-006-wiring.test.ts`; keys of the chooser and the question: M2                                                                                                                                                | green (#6)                                                                                            |
| US-005 | AC-4 (game note unchanged)                                                                              | `tests/integration/publish.test.ts`                                                                                                                                                                                             | green (#6)                                                                                            |
| US-006 | AC-2 (names, templates)                                                                                 | `tests/unit/us-006-names.test.ts`                                                                                                                                                                                               | green (#3, written early for the Publish section)                                                     |
| US-006 | AC-1, AC-2, AC-7 (plan, clashes)                                                                        | `tests/unit/us-006-plan.test.ts`                                                                                                                                                                                                | green (#5)                                                                                            |
| US-006 | step 2, AC-4, AC-5, AC-7, AC-8, AC-11                                                                   | `tests/unit/us-006-run.test.ts` (fake parts)                                                                                                                                                                                    | green (#5)                                                                                            |
| US-006 | AC-6, step 3                                                                                            | `tests/unit/us-006-zip-index.test.ts` (`unzip -l/-p/-t`)                                                                                                                                                                        | green (#5)                                                                                            |
| US-006 | AC-3, AC-4, AC-9, AC-10, AC-11, step 3                                                                  | `tests/integration/publish.test.ts` (parts' real logic, real compiler)                                                                                                                                                          | green (#6)                                                                                            |
| US-006 | AC-6 (two publishes a second apart, same zip; no `/CreationDate`)                                       | `tests/integration/publish.test.ts`, `tests/unit/us-006-publish-entries.test.ts` (`withoutDate` moves no line)                                                                                                                  | green (#6)                                                                                            |
| US-006 | AC-4, AC-8, AC-11 (busy, date, link, progress)                                                          | `tests/unit/us-005-006-wiring.test.ts`                                                                                                                                                                                          | green (#6)                                                                                            |
| US-006 | AC-10 (no part entry writes settings, SCAR-017)                                                         | `tests/unit/us-006-publish-entries.test.ts`                                                                                                                                                                                     | green (#6)                                                                                            |
| US-009 | AC-1, AC-2 (the helpers: header, pinned bytes, two fresh processes, no `node:zlib`, decode)             | `tests/unit/us-009-embed.test.ts`                                                                                                                                                                                               | green (#25, 2026-12-12)                                                                               |
| US-009 | AC-1, AC-2 (the real build: every embedded text, decode to source, no fflate bundled, two fresh builds) | `tests/integration/us-009-build.test.ts`                                                                                                                                                                                        | green (#25, 2026-12-12)                                                                               |
| US-009 | AC-3, AC-4, AC-7 (`.nvmrc`, engines, the release check, the workflow, the release steps)                | `tests/unit/us-009-release.test.ts`                                                                                                                                                                                             | red by design (G2 2026-12-11)                                                                         |
| US-009 | AC-2 (publish outputs unchanged)                                                                        | `tests/integration/us-007-same-output.test.ts` (existing hash list)                                                                                                                                                             | green                                                                                                 |
| US-009 | AC-5, AC-6, AC-8, AC-9                                                                                  | workflow runs, recorded in the ticket with their links; AC-8 by the gate                                                                                                                                                        | AC-8 green locally (#26, 2026-12-12); rest —                                                          |
| US-010 | AC-1 (32 sites reached, same element trees as 9337a97)                                                  | `parts/book/tests/plugin/rpgp-us-010-same-dom.test.ts` + `parts/book/tests/fixtures/rpgp-us-010-same-dom.sha256`                                                                                                                | green (guards no change; G2 2026-12-12; #29 code done, same trees)                                    |
| US-010 | AC-2 (canvas from `createEl`)                                                                           | `parts/book/tests/plugin/rpgp-us-010-canvas.test.ts`; `us-012-canvas-helper`, `us-012-browser-downsample`, `us-012-panel-behavior` (fakes now of `createEl`)                                                                    | green (#30 code done, 2026-12-12)                                                                     |
| US-010 | AC-3, AC-4 (timers on `window`)                                                                         | `parts/book/tests/plugin/rpgp-us-010-window-timers.test.ts` (store); `us-012-panel-behavior` (frames), `us-012-settings` (shell navigation since #38); setup `parts/book/tests/support/window.ts`                               | green (#31 code done, 2026-12-12)                                                                     |
| US-010 | AC-5 (lint counts, no disable)                                                                          | `tests/integration/us-010-lint.test.ts`                                                                                                                                                                                         | green since #31's code (2026-12-12); recorded at #32                                                  |
| US-010 | AC-6                                                                                                    | manual check `docs/technical/manual-checks/M6.md`                                                                                                                                                                               | #32                                                                                                   |
| US-010 | AC-7 (publish outputs unchanged)                                                                        | `tests/integration/us-007-same-output.test.ts` (existing hash list)                                                                                                                                                             | green                                                                                                 |
| US-012 | AC-1                                                                                                    | us-007-community (minimum and previous release), us-010-lint (including hidden settings violations), us-009-release and release-check at release                                                                                | minimum, lint and staged manifest tests green, actual package check at release                        |
| US-012 | AC-2                                                                                                    | integration/us-012-settings (shell order, names, nested paths), M7–M10 (host search, navigation, repeat visits)                                                                                                                 | M7–M9 and M10b passed                                                                                 |
| US-012 | AC-3, AC-4                                                                                              | unit/us-012-settings (four templates and commit helpers), integration/us-012-settings (composition, invalid draft, reset, logging), M7                                                                                          | shell and M7 passed                                                                                   |
| US-012 | AC-5                                                                                                    | unit/us-012-settings (path, commit, reset), integration/us-012-settings (Compile editors), parts/compile/tests/unit/rpgp-us-012-settings (all fields, draft paths, picker, resets), M8                                          | automated checks and M8 passed                                                                        |
| US-012 | AC-6                                                                                                    | unit/us-012-settings (rule edits, warnings and first problem), integration/us-012-settings (Cards list and size editor), parts/cards/tests/plugin/rpgp-us-012-settings (rule order, suggestions, scoped reset and feedback), M9 | automated checks and M9 passed                                                                        |
| US-012 | AC-7                                                                                                    | unit/us-012-settings (groups, pending changes), integration/us-012-settings (Book list and margin), Book us-029-settings-tab and panel, M10 (late fonts and active preset)                                                      | late-load regression and M10b passed                                                                  |
| US-012 | AC-8                                                                                                    | unit/us-012-settings (reset scope, Cancel focus), M8–M10 (keyboard and stale views)                                                                                                                                             | M8, M9 and M10b passed                                                                                |
| US-012 | AC-9                                                                                                    | unit/us-012-settings (overlapping saves, rejected write and reopen), M7                                                                                                                                                         | store and M7 passed                                                                                   |
| US-012 | AC-10                                                                                                   | [Inventory](settings-parity.md), combined index, M7–M10b, [M11](manual-checks/M11.md), full gate, manual and architecture review                                                                                                | automated gate and M11 passed                                                                         |

Counts: 189 quick tests in 8 files; 26 full tests as todos.

## How the tests were proven (2026-12-10, G2)

A throwaway reference written only from the stories
(`~/Documents/Gits/scratch/rpg-publisher-ref/`, not in the repository) is
run with `npm run test:ref`: **189 passed**. Without it all 8 files fail.
The tests type-check against the reference (strict).

Found while proving: two test slips (a duplicate YAML key in a variant;
`~` is YAML null — now its own test: the default applies), one report
format detail (empty cells), and one **product finding**: a zip whose
entries say "made on DOS" has `Küste` shown as `K++ste` by macOS's `unzip`;
the story (US-006 AC-6) now requires UTF-8 names marked as Unix.

Mutation check of the reference: 36 rules switched off one at a time
(cleaning, template checks, path normalising and inside-checks, config
folder, separators, version as number, deck+folder, vault flag, CRLF,
preset check, clash case, sheet-name clash, reserved report name, extra
already in the folder, the "same preset" hint, zip on failure, vault copies
on cancel, compile without books, index wait, extra copied onto itself,
cancel, the confirm switch, zip order, zip clock date, zip host, index size,
unknown keys, defaults mutated, pause order, old jump link, store key
order): **all caught**. The first run let "zip clock date" survive (the
test waited 1.1 s, zip dates count in 2 s steps); the test now waits 2.1 s
and pins the date 1980-01-01 00:00. Every mutated file was restored and
checked by hash.

## #1 (2026-12-10): the old suites come along

Run from the part folders (`npm run test:compile` … `test:cards:integration`),
compared test by test with a baseline measured the same day in the original
repositories: identical except five Obsidian2Typst tooling checks that skip
because their local inputs (O2T's own `docs/state`, its private-word list)
are git-ignored and not copied. Counts: VC 644 + 1221, O2T 3277 (1 baseline
failure, 1 todo, 5 skipped) + 783, GCC 1311 + 189 — 7,425 tests.
`tests/integration/merge.test.ts`: the VC contract fixture hash, green.

## #2 (2026-12-10): the shell

`tests/unit/us-001-shell.test.ts` green (22; G2 test corrected: an invalid
`line` opens line 1, Obsidian2Typst's contract — SCAR-027).
`merge.test.ts`: every menu item of every part in the `rpg-publisher`
section, and every command a part registers has a `COMMANDS` entry (9);
both proven red by a planted mutant. The parts' own tests were moved to the
new names (jump-link action, view types, `Book: ` prefix from the string
table, menu sections recorded by the Cards fakes). Old suites unchanged in
count: VC 644 + 1221, O2T 3270 (+1 baseline failure, 5 skipped, 1 todo) +
783, GCC 1311 + 189.

## #3 (2026-12-10): settings

`us-003-004-settings` 19/19 and `us-006-names` 22/22 green (`names.ts`
written here because the Publish section checks and shows the templates; the
rest of `src/core/publish` stays with #5). `merge.test.ts`: the five US-003 /
US-004 todos filled in — the import runs on real files in a private temp
folder (old files checksum-equal, second start reads nothing, GCC's backup
never read); AC-2 pins the parts' tab code by hash (unchanged since #1);
AC-3 checks every dialog's path to `openAt`. Mutants (no once-check, reading
the backup, dropping Cards' `selection`) each caught; file restored by hash.
Part tests moved to the new contract: VC `us-7.4-wiring` (More options goes
through `openOwnSettings`), GCC `us-007-store` +1 (backup switched off).
Old suites: VC 644 + 1221, O2T 3270 (+1 baseline failure, 5 skipped, 1 todo)

- 783, GCC 1312 + 189.

## #4 (2026-12-10): one compiler

`merge.test.ts` 12 → 13 tests in the #4 area filled in: the bundle (built
into a temp folder) is ≤ 19,364,590 bytes (18,881,950) and holds the
compiler WASM, the renderer, each of the 7 font files and the worker once;
a book PDF without icons has no RPGAwesome (Libertinus and DejaVu seen, the
reader checked), a card with an icon has it; Book's preview, scan and font
info and Cards' coverage answer through the one worker; the contract sample
(Book) and GCC's composed deck (Cards) give the same pages, text per page
and fonts through the one worker with the bundle's font sets as through the
old worker logic with the old font folders. Mutants caught: compiler
embedded twice (as a real copy, and as an empty module — that one first
survived: the build now refuses an empty embedded module), all workers to
Book, all to Cards, scan workers to Cards, Book given the Cards fonts (that
one first hung: a failing compare of megabyte buffers; fonts are now compared
by checksum). Old suites unchanged: VC 644 + 1221, O2T 3270 (+1 baseline) +
783, GCC 1312 + 189.

## #5 (2026-12-10): the publish core

`npm test` all green for the first time: **193 passed in 8 files** (the 189
of G2 plus the tests added with #2 and #3). The whole tree type-checks
(`npm run typecheck`, SCAR-044): the root config now reads the parts'
declaration files and allows `.ts` imports as `tsconfig.build.json` does;
`build/build-plugin.d.mts` types the build for the tests; `DEFAULT_TEMPLATES`
is typed as `Templates`, not as its literal values. Modules in
`src/core/publish/`: `paths`, `game-note`, `plan`, `run`, `zip`,
`index-wait`; `names` gained `cleanName` (its four transforms in its header,
SCAR-001), now also used for each filled value.

Mutation check of the real modules: 31 planted bugs, one at a time, each
restored and checked by hash — path normalising, inside check, `~`, config
folder, Windows separator, version as a number, deck and folder, the vault
flag, CRLF, preset check, clash case, sheet-name clash, reserved report
name, extra already in the folder, the "same preset" hint, cleaning, zip on
failure, vault copies on cancel, compile without books, the index result
ignored, an extra copied onto itself, cancel, the confirm switch, an own
extra listed as replaced, a sheet when there is none, the size unit, zip
order, zip date, zip host, index size, index timeout: **all caught**. One
mutant (a timeout pushed below zero) made the fake clock run backwards and
hung its run; it was replaced by a timeout 600 ms too late, which is caught.
Found by the tests before the check: the zip's central directory size was
counted 12 bytes too long (`unzip` complained; fixed).

## #6 (2026-12-10): Publish Game in the plugin

`tests/integration/publish.test.ts` runs the plugin's own flow
(`createPublisher`), ports (`publishParts`, `publishDisk`, `existingOf`) and
`data.json` store (`partStore`) over the parts' real logic in Node: Book's
`exportBookForPublish` + `publishExportRun` with the real compiler through
its loopback worker; Cards' runner (`runForPublish`) with its compiler
service through the one worker core and the build's fonts; Compile's
`InMemoryVaultCompiler` (loaded at run time: the part type-checks under its
own config). Only Obsidian is stood in for (vault, index, dialogs, progress
tab); Compile's Obsidian glue (`compileForPublish`) is checked as text
(`us-006-publish-entries`) and run in M2. Fixture: the invented vault
_Lantern Coast_ from `tests/fixtures/lantern-coast/generate.ts` (two book
presets A5/A4, a spell deck, a skills folder, a one-page PDF extra), each
test in its own temporary folder; it has no encounters, so the encounter
sheet stays with the core tests.

Checked inside the outputs (SCAR-015): both book PDFs hold two known
sentences, Libertinus, the page count of the report and the page size of
their own preset (A5 420×595, A4 595×842 — the active preset is the A4 one,
so the A5 size proves the entry's preset); the card PDFs hold their own
card's sentence and not the other's; the zip lists exactly the five files
(`unzip -Z1`), tests clean (`unzip -t`), and each entry is byte-equal to its
release file; vault copies are byte-equal to the release files; the report
note equals the `_build` report; each warnings link opens an existing file.

Time (SCAR-030): the file takes ~20 s (17 tests, 14 publishes); one publish
~1.8 s warm. Limit 240 s per test.

Mutation check: 8 planted bugs (+1 for AC-6 below) in the wiring — "don't ask again" saving
the whole settings, the reset removing the publish folder, the index wait
always true, the active preset instead of the entry's, no vault copies in
the question, cancel ignored, no busy check, no cards warnings link: **all
caught**.

Finding (AC-6): Book's PDFs carry their creation time to the second
(`/CreationDate`, and the PDF ID made from it); Cards' sources set
`#set document(date: none)`. Two publishes in different seconds therefore
differ in both book PDFs and in the zip (seen in 2 of 5 runs). Owner's
decision (2026-12-10): publish PDFs carry no date (`withoutDate` in
`publish-export.ts`; normal exports unchanged); US-006 AC-6 amended. The test
now waits 1.1 s between the two publishes; a ninth mutant (the rule dropped)
is caught.

## #7 (2026-12-11): Cards uses Book directly; one manual

AC-8 as amended (owner 2026-12-11): Book's API stays, at
`app.plugins.plugins["rpg-publisher"].api`; Cards no longer looks up any
plugin — the shell hands it Book's `statblockSourceFor(preset)`.

- `tests/integration/merge.test.ts`: Cards' real runner with Book's real
  `createStatblockTypstApi` over US-030's entries (the inputs of Book's
  US-046 AC-2); the answer Cards receives, written as the kept file, equals
  `o2t-statblock-answer.json` byte for byte; the sheet carries its data and
  the compile its files. Second test: a publish run asks for `cards-preset`
  (its track label shows in the sheet), a normal run for the active preset.
- Cards tests removed with the dropped check (AC-8), each named: the 9 cases
  of `checkStatblockApi` (creature-statblock "the call"), the
  `unavailableWarning` case, the runner's `pluginApi` lookup case. Rewritten:
  the two run-creature "no plugin" cases → `NO_BOOK` (each creature refused
  with the reason, other kinds made), the runner's "no plugin" case → card
  made without statblock. Added: `NO_BOOK`'s answer, the runner's preset
  routing (normal null, publish `cardsPreset`). Cards: 1312 → 1303.
- Cards `us-008-wiring`: main.ts limit 120 → 121 lines (the one field the
  shell sets).
- Book: three tests read the manual at its new place (`../../manual/book/`).

Mutation check: `cardsPreset` ignored in the runner (null passed) → caught by
the integration test and the runner test. The shell glue and Book's
`statblockSourceFor` are text checks; their run in Obsidian is a manual
check (creature cards inside RPG Publisher).

## US-008 (2026-12-11, G2): statblocks for other game systems

Red by design until the US-008 code tickets; every file typechecks and lints
today. Shared data and the shapes the tests read:
`parts/book/tests/support/rpgp-us-008.ts` (Fen Witch, Reed Hag, the model's
new fields — `extraRows`, since the model's `rows` is the box rows' count —
the `<o2t-statblock>` additions `tables`, `height`, `room`, the preview
classes, the pinned messages).

| AC                               | Test                                                                                                                                                                                                                                                                             | Today                                                                                              |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| AC-7 (item 21)                   | `parts/book/tests/integration/rpgp-us-008-same-output.test.ts` + `fixtures/rpgp-us-008-same-output.sha256` (Typst, PDF with compile time blanked, API answer, preview tree; plain and coloured look)                                                                             | green: list taken before any code change                                                           |
| AC-7 (item 21)                   | `parts/cards/tests/integration/rpgp-us-008-same-output.test.ts` + its `.sha256` (a fitting and a full card: Typst, PDF, fit facts)                                                                                                                                               | green, same                                                                                        |
| AC-1, 4, 5, 8 (items 22, 25, 28) | `parts/book/tests/unit/rpgp-us-008-settings.test.ts` (18)                                                                                                                                                                                                                        | green (#19, 5 mutants caught)                                                                      |
| AC-1–5, 10, item 31              | `parts/book/tests/unit/rpgp-us-008-model.test.ts` (24)                                                                                                                                                                                                                           | green (#20, 6 mutants caught)                                                                      |
| AC-1–5, 7, 10 (preview, API)     | `parts/book/tests/plugin/rpgp-us-008-preview.test.ts` (30; 2 added at #22 G4: skills label on the emphasis path, both draws)                                                                                                                                                     | green (#22, 6 mutants caught)                                                                      |
| AC-1–5, 9, 10 (PDF)              | `parts/book/tests/integration/rpgp-us-008-statblock-pdf.test.ts` (19)                                                                                                                                                                                                            | green (#21, 7 mutants caught; AC-10's parts list corrected: the Fen Witch's `skills` is drawn)     |
| AC-3, 9 (report wiring)          | `parts/book/tests/plugin/rpgp-us-008-statblock-report.test.ts` (4; export report, worker query, marker only in the extended helper)                                                                                                                                              | green (#21, added at G4)                                                                           |
| AC-11 (item 32)                  | `parts/book/tests/integration/rpgp-us-008-manual-example.test.ts` (10; since M5 also the export's after-compile warnings)                                                                                                                                                        | green (#24)                                                                                        |
| AC-11 (pages)                    | `tests/unit/us-001-manual.test.ts` (Book 16 pages with the example; links)                                                                                                                                                                                                       | green (#24)                                                                                        |
| AC-3 cards (decision 8)          | `parts/cards/tests/unit/rpgp-us-008-too-wide.test.ts` (8: reader + run order), `parts/cards/tests/plugin/us-008-compiler.test.ts` (+2: the compile answers `statblocks`), `tests/integration/rpgp-us-008-cards.test.ts` (+2: Book's real answer on a card, too wide and fitting) | green (#24, 6 mutants caught)                                                                      |
| AC-6 (item 27)                   | `tests/integration/rpgp-us-008-cards.test.ts` (5; Book's real answer on Cards' sheet)                                                                                                                                                                                            | green (#23, 4 mutants caught; two lookups of the band corrected to the spaceless text they search) |
| AC-6, AC-7 (answer reader)       | `parts/cards/tests/unit/creature-statblock.test.ts` (3 added at #23 G4: `blocks` kept, a bad list refused, absent without it)                                                                                                                                                    | green (#23)                                                                                        |

Totals at G2: 107 tests, 93 red, 14 green; all green since #24 (2026-12-11). Each green one at G2 held for its own
reason: the old behaviour the story keeps (`Skills:` without a label, a
preset without new keys unchanged, no new preview classes), the valid ends
of the order setting (ignored today), a reader check (the PDF bold reader
on a known page, SCAR-028), and one weak one: the manual already says
"left out" and "—" elsewhere (the five key-name tests carry AC-11).

Proven so far: the same-output lists by three mutants (the Typst and the
model's `Skills:`), each red, the source restored and checked clean
(SCAR-018). The red tests fail on the missing feature (each file's run
quoted at G2), not on a broken test.

Left for the code tickets (named, not pinned here):

- The export and publish reports carry `STATBLOCK_TOO_TALL` and
  `STATBLOCK_VALUE_TOO_WIDE`: the PDF test pins
  `statblockWarnings(facts)` in `src/core/entries/report.ts`; the wiring
  into `run-export.ts` and the publish report gets a plugin-level test in
  its ticket (as `us-032-entry-report-export.test.ts`).
- The card sizes at which only `Blocks` is given up: the scan test steps
  Actions 0–240 words by 6; narrow the step if the window is narrower.
- `tests/integration/rpgp-us-008-cards.test.ts` runs at the repo root and
  points `process.cwd()` at `parts/cards` for Cards' font loading (restored
  after); it copies `words14` because `creature-fixtures` reads a file at
  import time.

## US-017 (#44): Keep a preceding paragraph with its callout

- AC-1–AC-3: `parts/book/tests/integration/us-028-settle-pdf.test.ts`
  checks PDF placement with fitting on and off, facing pages, unchanged
  presets and styles, intervening blocks, and the warning for oversized content.
- AC-4: the same Book suite recompiles the exported Typst and compares its
  layout. `tests/integration/publish.test.ts` checks the resulting PDF against
  a control preset through Publish Game.

## US-018 (#40): Two-column sections — test plan (G2 draft, 2026-12-15)

Plain-language plan, shown to the owner before any test is written
(working agreement 13). All notes are invented _Lantern Coast_ text. PDF
checks run the bundled compiler on the A5 test book.

**Reader first (SCAR-028).** Book's PDF test reader knows the text of a
page, not where on the page it is. It gains the start position of every
text run, checked on a page whose two columns are known before any test
relies on it.

**AC-1 Heading marker**

- `## Rules %% columns %%` with two sub-sections and a following `## Tides`:
  Rules is full width, the sub-sections' text is in two columns, Tides is
  back to one column.
- The left column is full before the right one starts, and the right one
  is full before the next page.
- The marker is not printed: not in the heading, contents, bookmarks or
  running header.
- Edges: a marked level-one heading runs to the next level-one heading. A
  marked heading is the last one in the note. A marked heading inside an
  embedded section.

**AC-2 Note property** (Compile and Book)

- `typst-columns: true` writes the `o2t-columns` block at every
  occurrence of the note, and its section is in columns.
- `false`, absent: nothing written. `"yes"`, `1`, a list: Compile's
  warning, nothing written.
- The property and a marker on one heading: one section, no warning.
- No heading after the block: `COLUMNS_NO_HEADING`. Embedded in a quote:
  skipped silently. The exported note's own property.
- The existing entry-block test with `typst-columns: 2` stays green.

**AC-3 Where the marker is read**

- One case per warning, each with its line: in a callout, a quote, a list
  item (`COLUMNS_IN_CONTAINER`); alone on a line and inside body text
  (`COLUMNS_NOT_ON_HEADING`); nested (`COLUMNS_NESTED`); in the front
  matter (`COLUMNS_IN_FRONT_MATTER`).
- In a code block and in inline code: printed, no warning.
- With `%% keep %%` on the same heading: the whole section moves to the
  next page together, in columns.
- Another `%% note %%` comment: as in 1.3.0.

**AC-4 Column gap**

- Column widths at 0, 5, 8 and 73 mm match the table in the story.
- Refused: −1, text, 74 (a column under 20 mm). The preset stays valid;
  the Defaults' gap or 5 mm is used, with a warning naming the line (D6,
  owner 2026-12-15; first planned as "preset invalid").
- The settings row: shows the value, writes it, and updates when the preset
  changes while the tab is open.

**AC-5 Balancing**

- The story's example: 8 lines, 4 in each column, against 8 in the left
  column without balancing.
- A sweep: short, medium and long sections started at a dozen points down
  the page, with and without a list, a callout and a picture. On every
  case, every word is in the PDF, nothing lies below the text area or over
  the following text, and the columns end within two lines unless a
  picture or kept block prevents it.
- The compile count never exceeds the budget (D4). A forced overrun gives
  `COLUMNS_UNBALANCED` and an unbalanced section with every word printed.
- Several column sections in one book settle together.

**AC-6 Full-width elements, and D5**

- An entry in the middle of a column section: balanced columns above, the
  entry full width, columns again below, reading order kept.
- A six-column table spans; a two-column table stays in its column (D1).
- A level-one heading ends the section.
- D5 once decided: a sub-heading with a page-break rule inside a column
  section.

**AC-7 Inside the columns**

- An oversized sized image is capped to the column with
  `IMAGE_WIDTH_CAPPED`; an unsized picture fits the column; image fitting
  with `images.minScale` works there.
- A keep region and a `keepWithPrevious` callout that would split move to
  the next column, and compile without a page-break error (D2). Too tall
  for a column: `KEEP_TOO_LONG`.

**AC-8 Both forms, every route**

- Re-compiling the exported Typst with its assets gives the same pages and
  columns.
- Publish Game's book gives the same placement as the export.
- Amended (owner, 2026-12-15, #63): the Book preview compiles once and sets
  every column section unbalanced, left column first; every word, nothing
  below its columns or beside the following text; its Typst differs from
  the export's in the off line only.

**AC-9 No change without the switch**

- The existing byte-identical checks of Typst and PDF output stay green.
  A book without markers converts to the same Typst as 1.3.0.

**Deliberately left out:** three or more columns; balancing any page but
a stretch's last; footnotes inside a column section (followed as found);
wide tables across a spread (#41); full-page images (#48); timing on a
real book, which belongs to the book run at the story's close.

### US-018 AC-to-test map (G2, 2026-12-15)

All files are new unless marked; every new test is red until the code
except the guards named below. Paths are under `parts/book/tests/` unless
given in full. The prefix `rpgp-us-018-` keeps them apart from the Book
part's own US-018 (statblock rows).

| AC       | Tests                                                                                                                                                                                                                                                                                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reader   | `integration/rpgp-us-018-pdf-runs.test.ts` (3, green): run positions on known pages; `support/pdf.ts` gains `PdfPage.runs`                                                                                                                                                                                                                                                       |
| AC-1     | `unit/rpgp-us-018-columns-convert.test.ts` (stretch extent, H1 to H1, last heading, two sections, marker not printed, no COMMENT_DROPPED); `integration/rpgp-us-018-columns-pdf.test.ts` (placement, left before right, Tides full width; control without marker, green; contents, bookmarks and running header without the marker — guard, green today) |
| AC-2     | `parts/compile/tests/integration/rpgp-us-018-columns-block.test.ts` (values, embeds, order break–keep–columns, embedded twice, quote, starting note, no frontmatter leak); convert test (block marks the heading, block plus marker, COLUMNS_NO_HEADING, exported note's own property)                                                                                           |
| AC-3     | convert test: one case per warning with its line, code block and inline code, nested, front matter, keep plus columns, another comment                                                                                                                                                                                                                                           |
| AC-4, D6 | `unit/rpgp-us-018-column-gap.test.ts` (parse, refused values leave the preset valid, default 5, geometry at 0/5/8/73, 74 refused by the page setup, fallback to the Defaults' gap or 5 mm with a warning naming the line, settings row after Gutter, shown value); `plugin/rpgp-us-018-gap-rows.test.ts` (typed value saved, preset value shown and locked, Details rows follow the preset, COLUMNS_GAP_REFUSED in the prepared note's warnings); convert test (`#let o2t-columns-gap = <g>mm`); PDF test (right column offset at 0/5/8/73); `tests/integration/publish.test.ts` (two presets, offsets differ by half the gap difference) |
| AC-5     | PDF test: the 8-line example; sweep at leads 0–10 × plain/extras × 3 sections (every word, nothing below the text area, no overlap, balance within two lines, compiles ≤ control + 3, COLUMNS_UNBALANCED count; plain: at most one export with a section unbalanced — added at #62, SCAR-023); `columnCompileLimit: 0`                                                                                                                                         |
| AC-6, D1 | convert test (entry ends and resumes the stretch); PDF test (entry spans, wide table spans — guard, green today; narrow table stays in its column — guard, green today)                                                                                                                                                                                                          |
| D5       | convert test (h3 page rule, o2t-break right, no `#pagebreak` inside any stretch, six cases); PDF test (h3 rule: new page, balanced above, columns resume; o2t-break right: odd page)                                                                                                                                                                                             |
| AC-7, D2 | PDF test (sized image capped at 54.0 mm with IMAGE_WIDTH_CAPPED, unsized fits; `images.minScale` 70 shrinks a picture to the column space somewhere in a six-lead sweep against 100, never wider than the column; keep sweep on single and facing pages against a no-keep control — guard, green today; KEEP_TOO_LONG for 10 paragraphs that fit a page but not a column, control without marker warns nothing; keepWithPrevious sweep over every lead from 4 to 14 against a control — widened at #61, the six-lead sweep never split the control); convert test (keep inside a stretch uses a column break) |
| AC-8     | PDF test (recompile of the written `.typ` gives the same runs and pictures; #63: the one-compile preview at leads 0, 3, 8, 11 × plain/extras — every word, no overlap, left column first in plain text, with a control showing the cases overflow when balanced in one compile); `plugin/rpgp-us-018-columns-preview.test.ts` (stretch and gap in the preview source; a preset gap edit reaches the next request; #63: the preview source differs from the export Typst in the off line only, and not at all without columns); Publish Game case above |
| AC-9     | convert test (no `o2t-columns` or gap line without the switch); Compile test (no block without the property); the existing byte-identical checks                                                                                                                                                                                                                                 |
| AC-10 (#82) | `parts/compile/tests/integration/rpgp-issue-82-title-markers.test.ts` (every marker, levels 1 and 2, normalise on and off, several, other comments, code, nested, wrapper, markdown embed, property plus marker, section embed, links, equal titles; guards: preamble, quote, starting note); `parts/book/tests/unit/rpgp-issue-82-marked-links.test.ts` (link targets with a marker); `tests/integration/issue-82-title-markers.test.ts` (compiled equals direct in Typst and warnings for every marker, link to the note) |
| AC-11 (#83) | `parts/compile/tests/integration/rpgp-issue-83-marked-links.test.ts` (links: wiki, markdown, with text, upper case, marker as written, same note, heading path, markers inside and at the start, a marker in the link only, a heading that is only a comment; section embeds at every `extractSection` site: wiki, markdown, quote, sentence, wrapper, quoted wrapper, markdown in a wrapper; several headings that differ only in the marker; section end; guards: `#Pier`, a part of the marker, HTML form, other punctuation, a heading without a marker; all with normalise on and off); `tests/integration/issue-83-marked-links.test.ts` (compiled book through Book without link warnings, section embed equals the direct text in Typst and warnings) |
| AC-12 (#84) | `parts/compile/tests/integration/rpgp-issue-84-section-embeds.test.ts` (section embeds find `#`, `:`, `\|` and `^` headings, also with a marker, wiki and markdown, anchor as written still found, `%3A` and `%25` decoded once, upper case, blanks, bold, section end; every `extractSection` site: wiki, markdown, quote, sentence, wrapper, quoted wrapper, markdown in a wrapper; which heading wins; guards: `#Night`, `#noon`, a longer anchor, `#Pier`, other punctuation, an HTML comment, an empty anchor, a heading path, code; all with normalise on and off); `parts/book/tests/unit/rpgp-issue-84-marked-links.test.ts` (also every marker Book reads itself, and links that carry `<!-- … -->`) (direct export: wiki and markdown links, with and without text, heading paths, markers at the start, inside and several, existing resolutions unchanged, an exact heading before a marked one, equal marked headings, words never printed, a link without text, guards, `<!-- -->` is no space, the heading index); `tests/integration/issue-84-section-embeds.test.ts` (compiled book through Book: the section embed equals the direct text in Typst and warnings; links to a marked heading in a compiled book resolve as before) |
| Compile US-1.4 AC-2, AC-8 (#85) | `parts/compile/tests/integration/rpgp-issue-85-compiled-text.test.ts` (the ticket's example with its exact notes; six written examples in five kinds of code, in the starting note and one to three levels deep by wiki, markdown and mixed embeds; section, quoted, sentence and wrapper embeds; chapter declaration and property embeds left as written; both syntaxes on one line read left to right; map picture and the author's own `assets/` path; guards: real embeds and pictures still arrive, a missing embed reported once at its own note; all with normalise on and off); `tests/integration/issue-85-code-in-embedded-notes.test.ts` (compiled book through Book prints the code as written and equals the direct text in Typst and warnings) |

Counts at G2 (after the owner's review, 2026-12-15): convert 33 (28
red), column gap 18 (14 red), preview 2 (2 red), gap rows 5 (4 red), PDF
23 (18 red; 5 green guards: the AC-1 control, the marker in contents and
headers, both tables, the keep sweep), reader 3 (green), Compile 17 (10
red), Publish Game 1 (red): 102 tests, 77 red. Every red fails at the
missing feature, read one by one.

**Plan items added after review (owner, 2026-12-15):** the settings row
and Details pop-up, `images.minScale` inside a column, and the marker in
the contents, bookmarks and running header. Every plan item now has a
test.

**Tickets (G3, 2026-12-15):** Compile file → #58; gap unit and rows → #59 (the D6 export test also
checks the gap line in the Typst, so it turns green with #60);
convert file and the PDF tests for the AC-1 control, AC-4 at 73 mm, both
AC-6 tables and the contents → #60; PDF AC-7 → #61; PDF AC-5, D5 h3 rule,
and (moved from #60, owner 2026-12-15) AC-1 placement, AC-4 at 0, 5 and
8 mm, AC-6 entry and D5 `o2t-break` → #62; preview, Publish Game and the
AC-8 recompile → #63.

**G4 #60 finding (2026-12-15):** with the stretch set as Typst fills it (left
column first, unbalanced, #60), the PDF tests that need text in the right
column of a section shorter than one column cannot pass: AC-1 placement
(3 + 3 paragraphs), AC-4 at gap 0, 5 and 8 (6 paragraphs), AC-6 entry (3
paragraphs above, 6 below), D5 `o2t-break right` (8 paragraphs) and the
Publish Game case (8 short paragraphs) set everything in the left column. The
same tests with longer text (9, 14, 12 and 20 paragraphs) pass on #60's code,
so they turn green with the balancing of #62 or with longer test text; the
tests are unchanged. Gap 73 (narrow columns) passes today. Owner
(2026-12-15): the six move to #62, unchanged; the Publish Game case stays
with #63. The G3 assignment missed the G0 measurement that a short
section fills only the left column.

**Known weak spot:** the keepWithPrevious control has not yet been seen to
split (the columns do not exist yet); if it never splits once they do, the
sweep's leads are changed until it does (SCAR-023).

## US-019 (#48): Full-page and full-bleed pictures — test plan (G1 draft, 2026-12-15)

Plain-language plan, shown to the owner before any test is written
(working agreement 13). Invented _Lantern Coast_ text and pictures; PDF
checks run the bundled compiler on the A5 test book (bleed 3 mm, facing
pages, folios and running header on).

**Reader first (SCAR-028).** The PDF reader reports a cropped picture's
drawn size (918 pt for the probe's picture), not what shows. Tests of
`bleed` read the clip rectangle too, checked first on the cover, whose
clip is known.

**AC-1 Pieces**
- `page`, `bleed`, `Bleed` in both reference forms and in every order with
  `kind`, `min`, a size and a caption: placed, never in the caption.
- Look-alikes stay caption: `pages`, `full page`, `bleed 3`, a file named
  `page.png`.
- `page` and `bleed` together: the last wins, `IMAGE_PLACE_CONFLICT` once.

**AC-2 Deferral**
- The measured example: two pages, all text on page 1, picture alone on
  page 2.
- A heading above the picture on a fresh page: the picture waits for the
  next page.
- Two in a row: one page each, in order.
- Sweep: 0 to 34 paragraphs before the picture (as measured): every
  paragraph once, the picture page without text, on the expected page;
  repeated with a `page` picture and with a caption.
- With an image-fit picture just before and just after (floats and settle
  retries on the same pages): every picture shown once, nothing over text.

**AC-3 `bleed` crop**
- Picture covers the PDF page; clip equals the page (or the page inside the
  slug).
- `IMAGE_BLEED_CROPPED` at `cropWarningPercent` 0, 5 (built-in), 50 and
  100 for the 52 % crop: warns at 0, 5 and 50, not at 100. A picture the
  shape of the page: no warning at 5.

**AC-4 `page` fit**
- 300 × 200 px: 300 × 200 pt, centred. 200 × 300 px with caption: inside
  the text area, caption under it. A small picture: natural size, not
  enlarged (D3).

**AC-5 The picture's page**
- No folio, no header on it; the next page's folio counts it. A guard test
  without the switch-off shows the folio over the picture.
- Slug 0 and 5 mm: the slug stays empty.
- Contents and bookmarks unchanged.

**AC-6 Caption**
- `page` prints it; `bleed` prints none and warns `IMAGE_BLEED_CAPTION`
  with the text.

**AC-7 Kinds**
- Group form with `place` (and with `min`): placed. Number form unchanged
  (US-048 tests stay green).
- Bad `place`, unknown key, bad `min` in the group: settings error naming
  the path.
- Settings tab row reads and writes `plate: bleed`, `map: page 80`, and
  keeps the number form (D2); typed then used at once (SCAR-016).

**AC-8 Region**
- The story's example: `eel.png` bleed by kind, `crab.png` page by its own
  piece.
- Line region and heading region; region ends at the next same-or-higher
  heading.
- Marker in a callout, quote, list, code fence, middle of a line; nested;
  unclosed; unknown piece: each its warning, as the keep markers.

**AC-9 Precedence**
- Each sort (placement, kind, min) at each level: own → region → kind →
  preset, one case per pair (D6).

**AC-10 No effect**
- Own piece, region piece and kind placement in a callout, quote, list,
  table cell, link, heading, footnote, entry, back notes: set as today; the
  first two warn `IMAGE_PLACE_IGNORED`, the kind does not. Cover never
  placed.

**AC-11 Columns**
- The measured example and the 20/30 case: columns above close balanced,
  picture page, columns resume; every word once. Composed: a placed picture
  next to an entry and a wide table in the same section.

**AC-12 Fit, keep, dpi**
- A placed picture gives no `IMAGE_FLOATED`/`MOVED`/`FIT_UNSETTLED`.
- In a kept passage: placement dropped, `KEEP_BREAK_DROPPED` (D7).
- `images.minDpi` on a `bleed` picture uses the drawn size.

**AC-13 Both forms, every route**
- The exported `.typ` recompiles to the same pages; the preview and the
  book in Publish Game show the same placement and warnings.

**AC-14 Unchanged books**
- The existing book fixtures export the same `.typ` byte for byte.

Breaks (D4): picture before a `page`, `right` and `left` heading break:
the picture page comes before the break.

### US-019 AC-to-test map (G2, 2026-12-15)

Paths under `parts/book/tests/` unless given in full; prefix
`rpgp-us-019-` (Book's own old US-019 is another story). Every test is red
at the missing feature except the guards named.

| AC | Tests |
| --- | --- |
| Reader | `integration/rpgp-us-019-pdf-clip.test.ts` (2, green): the cover's drawn size (918 × 612 pt for 300 × 200 px) and clip read correctly |
| AC-1 | `unit/rpgp-us-019-place-convert.test.ts`: both forms, 24 orders with kind/min/size/caption, case, `IMAGE_PLACE_CONFLICT` last wins; look-alikes `pages`, `full page`, `bleed 3`, `page.png` (guards, green) |
| AC-2 | `integration/rpgp-us-019-place-pdf.test.ts`: measured example; heading above on a fresh page; two in a row; sweeps 0–34 for `bleed`, `page`, captioned `page` (picture page = page of the text before + 1, no text on it, every paragraph once); image-fit pictures before and after |
| AC-3 | convert test: `IMAGE_BLEED_CROPPED` at 0/5/50/100 and a page-shaped picture; PDF test: 918 × 612 pt, clip = page, warning in the report |
| AC-4, D3 | PDF test: 300 × 200 pt centred; large pictures scaled down; tall with caption inside the text area; 40 × 40 px not enlarged |
| AC-5 | PDF test: folios `1, '', 3`, no header; slug 5 mm on the resolved 465 × 641 pt page (clip 14 pt, 437 × 612 pt) |
| AC-6 | convert test: `IMAGE_BLEED_CAPTION`; `page` keeps the caption |
| AC-7, D2 | `unit/rpgp-us-019-kinds.test.ts` (parse group/number, path-named problems, merge — 4 green guards, row text both ways); `plugin/rpgp-us-019-kinds-row.test.ts` (typed `plate: bleed` saved, preset group shown, draw → change → use; number form and a refused word — guards); convert test (kind group places) |
| AC-8 | convert test: line and heading regions, extent, eel/crab, five warnings with lines, code fence and other comments (guards) |
| AC-9, D6 | convert test: one case per pair of levels per sort |
| AC-10 | convert test: own and region pieces in nine places warn `IMAGE_PLACE_IGNORED` and equal today's output; kind placement there silent (guards); cover never placed (guard) |
| AC-11, D8 | PDF test: 6/10 example (3 + 3 above, resumed below, picture page 2, Tides page 3), 20/30 with `page` (5 pages, page 3), entry + wide table composed; sweep 0–24 paragraphs before a bleed picture in a column section (added at G3, owner, SCAR-021) |
| AC-12, D7 | convert test: no `fit-flow` for a placed picture, `KEEP_BREAK_DROPPED` (block and heading keep), drawn width ~324 mm in the image facts; PDF test: no fit warnings, `IMAGE_LOW_DPI` from the drawn size (24 dpi at minDpi 30, none at 20) |
| AC-13 | PDF test: `.typ` recompiles to the same pages (AC-2 and column example); `plugin/rpgp-us-019-place-preview.test.ts` (AC-2 equal to export, column placement and words, warnings; unplaced book equal — guard); `tests/integration/publish.test.ts` (A5 and A4 presets: picture alone on page 2, `IMAGE_BLEED_CROPPED`) |
| AC-14 | convert test: three byte-identical guards (green) |
| D4 | PDF test: `page`, `right`, `left` breaks after the picture |

Counts at G2: convert 100 (78 red), kinds 20 (13 red), kinds row 8 (6
red), clip reader 2 (green), PDF 23 (23 red), preview 4 (3 red), Publish
Game 1 (red): 158 tests, 124 red, 34 green guards. Every red read: empty
placement lists, missing warnings, page counts, folios, sizes, picture
pages with text.

**Chosen where the story gives no value** (G2, for the owner's review):
`#o2t-place("bleed" | "page", path, line: …)` as the written call; crop
message matched by share, pixel and page size only; a nested region closes
at the first `%% /images %%` (as keep); `KEEP_BREAK_DROPPED` at the
picture's line; the sweep rule "picture page = page of the text before +
1"; `page` vertical centre of the text area ±5 pt; D4 `left` asserted as
"Tides" on an even page after the picture; the Publish Game case compares
the two presets' warning codes, not the standalone export (Book's support
helpers cannot load fonts from the root run).

**Correction at G2:** the story's slug numbers (G1: 408 × 584 pt) came from
a probe that set the slug without resolving the page; re-measured on the
resolved page (465 × 641 pt): clip 437 × 612 pt at 14 pt, drawn 918 × 612
pt. Story and test fixed.

**Tickets (G3, 2026-12-15):** seven tickets, label `US-019`, milestone
"Image and Layout Features", in coding order. The converter half and the
Typst half of the placed picture are two tickets (#65, #66): the first is
judged on unit tests that run in seconds, the second on the PDF tests, and
together they were too much for one session. All 158 tests are assigned
exactly once (checked by script against the names Vitest reports, 158
unique names, 158 assigned).

| Ticket | Scope | Tests it owns |
| --- | --- | --- |
| #64 | Kinds group form, Image kinds row (AC-7 settings, D2) | 28: `rpgp-us-019-kinds.test.ts` (20), `rpgp-us-019-kinds-row.test.ts` (8) |
| #65 | Pieces, `#o2t-place` call, crop and caption warnings, fit exclusion, unchanged books (AC-1, AC-3 warning, AC-6, AC-12 fit-flow, AC-14, D1) | 26 in `rpgp-us-019-place-convert.test.ts`: describes AC-1 (11), AC-3 (6), AC-6 (4), AC-14 (4) and the AC-12 fit-flow test (1) |
| #66 | Slot, picture page, header and folio off, `bleed` and `page` drawn (AC-2, AC-3 drawing, AC-4, AC-5, AC-12 dpi, D3, D4) | 20: `rpgp-us-019-pdf-clip.test.ts` (2) and in `rpgp-us-019-place-pdf.test.ts` the describes AC-2 (7), AC-3/AC-5 (2), AC-4/D3 (3), AC-5/D4 (4), AC-12 (2) |
| #67 | Region marker, kinds that place, precedence (AC-7 convert, AC-8, AC-9, D5, D6) | 35 in the convert file: describes AC-7 (6), AC-8 (14), AC-9 (15) |
| #68 | No effect in containers, keep drops it (AC-10, AC-12 keep, D7) | 39 in the convert file: describe AC-10 (37) and the two AC-12 keep tests |
| #69 | Columns (AC-11, D8) | 4: describe AC-11 in `rpgp-us-019-place-pdf.test.ts` (the column sweep added at G3) |
| #70 | Preview, Publish Game, `.typ` recompile, manual, [M13](manual-checks/M13.md), whole gate (AC-13) | 18: `rpgp-us-019-place-preview.test.ts` (4), describe AC-13 in the PDF file (2), the US-019 cases in `tests/integration/publish.test.ts` (3), and the Compile wiki image conversion cases in `web-images.test.ts` (9) |

Counts: 28 + 26 + 20 + 35 + 39 + 4 + 7 = 159 (125 red, 34 green guards; the column sweep added after the G3 check, owner 2026-12-15).
**#64 coded (2026-12-15):** its 28 tests are green, and 4 were added to
`rpgp-us-019-kinds.test.ts` (now 24): the smallest size of a kind with and
without `min`, no `IMAGE_KIND_UNDEFINED` for a defined kind without `min`, a
group without `place`, and a bad number after the place word. US-019 now has
163 tests, 106 red.

**#65 coded (2026-12-15):** its 26 tests are green, and 4 were added to the
convert file: placed with the image fit off, no crop check without cover
settings, a picture inside a text paragraph, a missing file. The crop share
of the AC-3 example is corrected from 52.4 % to 52.5 % in the story and the
tests (the first number came from rounded points).

**#66 coded (2026-12-15):** its 20 tests are green. The AC-4 sizes
320 × 214 and 313 × 469 pt enlarged the pictures against D3; the owner kept
D3, and story and tests now say 300 × 200 and 200 × 300 pt. Six tests were
added: large `page` pictures scaled down to the text area, header and folio on the pages around
the picture page with facing pages on and off, a picture first and last in
the note, a template's own page background, the print check of a `page`
picture. Four expectations were corrected: with a `left` break the first
chapter starts on page 2 too, so its picture is on page 3; the crop warning
needs cover settings (#65); the drawn width is 324.0 mm, not 323.x; the
header guard used a book in which no page can have a header.

**#67 coded (2026-12-15):** its 35 tests are green, and 10 were added to the
convert file: markers directly under or above text without a blank line (as
keep, US-053 AC-1), a region inside a heading region, marked headings in a
row, a closer without a region and on a heading, `page bleed` and no piece in
one marker, `min 5%` and `min 40 %`, the marker with keep and columns on one
heading, a region's min in a callout, the crop warning of a picture placed by
its region or kind with the image fit on and off. Where the story gives no
value: an `%% images %%` marker without a piece warns `IMAGES_PIECE_UNKNOWN`,
`page bleed` in a marker warns `IMAGE_PLACE_CONFLICT` at the marker, a stray
`%% /images %%` warns `IMAGES_UNCLOSED` (as keep). The AC-10 guard "a kind's
placement in a creature entry" is red since #67 (an entry outside an entries
chapter is not yet excluded; own pieces had the same gap) and is #68's.

**#68 coded (2026-12-15):** its 39 tests are green, and 29 were added to the
convert file: eleven more routes of a picture at `minScale` 70 and 100
(callout title, bold text, callout in a list, glossary run-in text, entry of an
entries chapter, sub-heading of an entry, nested entry, callout in a kept
passage, kept passage in the back notes, footnote called twice, callout in a
column section), an entry's illustration, the picture after an entry's end, an
entry heading with a keep marker, both pieces in a container, a missing
picture, and in a kept passage own piece, region and kind alike and the picture
right after it. Where the story gives no value: a kind's placement in a kept
passage warns `KEEP_BREAK_DROPPED` too (it would work there without the keep,
as a preset's heading break); a container inside a kept passage, and a kept
passage in the back notes, warn `IMAGE_PLACE_IGNORED`; bold text and a glossary
term's run-in text count as places without effect; a missing picture warns
`ASSET_MISSING` only. On the code before #68, 26 of the 29 are red; the other
three are guards (after an entry, a missing picture, after a kept passage).

**#69 coded (2026-12-15):** its 4 tests are green, the sweep with one expectation
dropped (see below). 34 tests were added in two new files:
`tests/unit/rpgp-us-019-columns-convert.test.ts` (17: the section is cut as
stretch, picture, stretch with the picture in no stretch, for `bleed` and
`page`, for the placement of an own piece, a region and a kind; a picture first,
last or alone; two in a row; text on both sides of one and of two pictures; a
table, an entry, two sections; and the pictures that must not cut: callout,
quote, list item, entry, kept passage with an own piece and with a kind,
missing file, no balance label in the call, none without a placed picture) and
`tests/integration/rpgp-us-019-columns-pdf.test.ts` (11: text and pictures in
one paragraph, two pictures in one paragraph, the picture alone against the
picture in text, region and kind against an own piece, callout, kept passage
and missing file in the PDF, the compiles of the two examples and of the 25
leads). On the code before #69, 17 of the first 28 are red (11 convert, 6 PDF); the
other 11 are guards (pictures that are not placed: 5 convert, 3 PDF; no
placement: 1 convert; compiles: 2 PDF).

Where the story gives no value, chosen: a paragraph that holds a placed picture
is cut at the picture. The text before and after it stays in the columns, as
two stretches; the paragraph is not split further than an inline picture
already splits it (US-003 AC-1c: the text before and after a picture are paragraphs
of their own). Several pictures in one paragraph: one cut each, the calls in
order, so `bleed` then `page` give two picture pages in that order. Two pictures
in a row, a picture first in the section and a picture last leave no empty
stretch. Whether a picture was placed is read from the emitter (the calls
`placedImage` wrote), not from the text of the line, so an ignored picture, one
dropped in a kept passage, one in a creature entry or one that is missing
does not cut. Own piece, region and kind reach the same code. The balance
reader needed no change: it reads its records by the `o2t-columns-balance`
label, and the placed call has none. Placement adds no compile of its own:
measured with the bundled Typst 0.14.2, the 6/10 example takes 1 compile, the
20/30 example 1 (without the picture 1 and 3), and the 25 leads of the sweep 1
to 3 (the limit asserted is the first compile and the three of D4). The Typst
of books without a placed picture in a column section is byte for byte the
same as before (28 books compared old against new: sections with plain,
unplaced and ignored pictures, tables, entries, keep, a missing file, and a
top-level placed picture).

The sweep expected "Tides" on or after the picture page. That contradicts AC-2
(the text after a picture fills the current page first): in 11 of 25 leads (0
to 4, 16 to 21) the text after the picture is short and "Tides" still fits on
the page before it. The expectation was dropped (owner, 2026-12-15); the
others hold for all 25 leads.

Typst crash found and fixed at #69: some layouts stopped with "internal error:
tags weren't properly closed" (typst-pdf 0.14.2), in the export and the
preview, and also without columns, when a long callout follows a placed picture
(so since #66). The picture's slot left 0.5 pt of its page free and Typst ran
the box or columns after it through that rest. The slot is now as high as the
text area. Measured: 680 layouts (five page sizes; callout, columns, text, two
pictures; `bleed` and `page`) without a crash or a misplaced picture, also with
a slot 5 pt too high. Six tests added to the columns PDF file (now 17), five of
them red before the fix.

Green guards are assigned to the ticket whose code could break them. The
AC-13 recompile of the AC-2 example needs only #65 and #66 and may turn
green early; it stays with #70, which owns the route. A test that needs two
tickets' code is with the later one: the AC-7 convert tests (a kind places a
picture) are with #67, not #64; the region-around-a-container cases of
AC-10 are with #68, after the regions of #67.

**Whole-tree checks (SCAR-044):** `npm run test:book` (the preview file),
`npm run test:book:integration` (AC-11, AC-13) and the root
`npm run test:integration` (the Publish Game case) can be green only after
#70. Each earlier ticket is judged on its own assigned tests; the failing
set of `npm run test:book` and `test:book:integration` must equal, by name,
the US-019 tests of the later tickets, and everything outside US-019 is
green. `typecheck` and `lint` are green today and stay green at every
ticket.

## US-020 (#41): Wide tables across a spread — test map (G2, 2026-12-16)

[Approved plain-language plan](test-plan.md#us-020--wide-tables-across-a-spread-41).
Paths in the table are relative to `parts/book/tests/` except the root
Publish Game test. Counts by file are disjoint, while the AC rows overlap.

| AC | Executable checks |
| --- | --- |
| AC-1 | `unit/rpgp-us-020-spread.test.ts`: next-table marker with and without a blank line, intervening text, repeated marker, ordinary following table, missing target, code fence, container isolation. |
| AC-2 | `integration/rpgp-us-020-spread-pdf.test.ts`: four and five columns, full cell order, aligned row baselines with wrap on both sides, formatted text, alignment and empty-cell case. A hand-built Typst pair checks the reader against aligned and deliberately offset rows. |
| AC-3 | Same PDF file: A5 and A4 resolved margins, running headers and folios. A known table edge, an intrusive rule and a fill verify the path reader. Painted bounds are path geometry with a 0.6 pt stroke allowance. The desktop check will inspect text clearance at reading size. |
| AC-4 | Same PDF file: pages 2–3 after page 1, pages 4–5 after page 2, empty alignment page, first and last table, consecutive pairs. |
| AC-5 | Same PDF file: real Book export with columns above and below a facing pair, followed by full-width text. Compare fallback for an ordinary narrow and wide table to unmarked controls. |
| AC-6 | Marker file: facing-page requirement, one column, quote, kept passage. Compare ordinary Typst and rendered content and check the warning reason and allowed source location. PDF file: overheight and exact-height boundary. The boundary uses the painted height of the roomy spread, rounding the margin towards available space to allow for PDF coordinate precision, then reduces available height by 0.5 mm. |
| AC-7 | PDF file: recompile written Typst with geometry, content and folios. `plugin/rpgp-us-020-spread-preview.test.ts`: actual renderer input and preview controller state, including fallback warning count. Root `tests/integration/us-020-spread-publish.test.ts`: Compile marker guard and independent facing/single-page assertions in one publish. Marker file: unmarked Typst digests, captured from the unchanged converters at `c50f368`. |

Baseline counts: marker 12 (10 red, 2 green), PDF 16 (14 red, 2 green),
Preview 2 (1 red, 1 green), Publish Game 3 (2 red, 1 green). In total 27
tests fail for the missing spread layout or its specific warnings, and six
pass. The green Preview fallback count is an existing dropped-comment
warning, so the Book and Publish Game checks independently require the
fallback reason and source location. The current compile preserves the
marker. Logs are under `~/Documents/Scratch/rpg-publisher/spread-g0/`.

The desktop check requires a build that implements the spread. At G3,
assign the intended reds by ticket, then narrow the baseline exclusions
as implementation progresses.

All 15 baseline gate commands passed, including 8,343 existing test
passes. Only the four new US-020 test files were filtered from this gate.
The full red run of those files is recorded separately in `g2-book.log`
and `g2-publish.log`; the filtered gate is `g2-gate.log`.

### US-020 ticket ownership (G3, 2026-12-16)

| Ticket | Assigned cases | Baseline |
| --- | --- | --- |
| [#71](https://github.com/JollyOrc/rpg-publisher/issues/71) | Marker file: unmatched, literal code, nested isolation, four static fallbacks and unchanged-book guard. | 6 red, 2 green |
| [#72](https://github.com/JollyOrc/rpg-publisher/issues/72) | Marker file: four successful next-table cases. PDF file: the two reader guards, three split cases, both fold-clearance cases, three parity cases and the written Typst recompile. | 13 red, 2 green |
| [#73](https://github.com/JollyOrc/rpg-publisher/issues/73) | PDF file: column continuation, both fallbacks under columns, overheight fallback and the exact-height boundary. | 5 red |
| [#74](https://github.com/JollyOrc/rpg-publisher/issues/74) | Both preview cases and all three root Publish Game cases. Owns the final all-suite gate and desktop handover. | 3 red, 2 green |

The four sets cover all 33 named G2 cases exactly once. Sequence is #71 →
#72 → #73 → #74. Tickets before #74 run their own cases and the existing
suites, with only the exact expected failures from later tickets accepted.

**#71 coded (2026-12-16):** All eight assigned cases pass. The marked
table retains its marker's source line when the images scan replaces a
table node. A table in that situation still falls back inside a kept
passage. The scanner hands eligible final table nodes and source lines
to the later renderer. The four #72 next-table cases check association
before continuing to their expected missing-spread assertions.

Compared all 33 results by name with the G3 assignment. #72 has 13
remaining failures, #73 has five and #74 has two. The single-page
Publish Game warning passed ahead of #74 because #71 now reports the
fallback. The four staged files therefore have 13 passes and 20 expected
failures. `TABLE_SPREAD_IGNORED` is registered in Book's warning registry.

**#72 coded (2026-12-16):** All 15 assigned cases pass without fixture changes.
The helper splits contiguous columns and gives both halves their shared
measured row heights. Opening uses a weak break to an even page and
closing uses a weak page break, so the end of the document and a run of
consecutive spreads add no unwanted blank page. The written Typst
recompiles to matching cells, page order, geometry and folios. The helper
is present only when a marked table is eligible.

Compared all 33 cases against the G3 assignments. #71 has 8 passes, #72
has 15, #74 has 5. All five remaining failures belong to #73. Column cases
currently attempt page breaks inside the column stretch. The overheight
cases need the measured-height fallback. Logs: `g4-72-book.json` and
`g4-72-publish.json` in the project scratch spread-g0 folder.

**#73 coded (2026-12-16):** All five assigned cases pass, and the 33
original staged cases are green. An additional PDF case mixes a fitting
and an overheight table inside one column section, checks the warning at
the latter table and recompiles the written Typst. Separate preview and
Publish Game tests verify the measured warning reaches both routes.
The original test names and assignments are unchanged.

The compiled Typst measures each marked table before reserving any
pages, using the same fixed-width row heights for the fit decision and
the two halves. Only a section with a spread candidate uses the
spread-aware column path. A fitting table closes and resumes the stretch.
An overheight table follows the existing ordinary narrow/wide rule and
keeps its surrounding flow. The final compiler reports a single overflow
fact at the marker line, which Book export and Preview use for the warning.

**#74 local verification (2026-12-16):** Both assigned Preview cases and
all three assigned Publish Game cases pass, along with the three #73
regressions. All 15 gate commands pass with 8,379 tests, five skips and
five TODOs. [M14](manual-checks/M14.md) records the verified fixture,
reading-size inspection of the automated PDF and desktop steps.

## US-021 (#49) Book decoration

Book's suites are in `parts/book/tests/`, named `rpgp-us-021-…`; the first
PDF checks of every criterion are in `integration/…-decoration-pdf.test.ts`.

| Criteria | Automated checks |
| --- | --- |
| AC-1 | `integration/…-headings-pdf`, `unit/…-decoration-settings` |
| AC-2 | `unit/…-marginalia`, `integration/…-marginalia-pdf` |
| AC-3 | `integration/…-marginalia-pdf`, `integration/…-marginalia-fit-pdf` |
| AC-4 | `integration/…-marginalia-fit-pdf`, `plugin/…-decoration-preview`, `tests/integration/us-021-decoration-publish`, and in `parts/compile/tests/integration/` `…-marginalia-block` and `…-marginalia-assets` (the plugin's own asset write) |
| AC-5 | `unit/…-drop-caps`, `integration/…-drop-caps-pdf` |
| AC-6 | `unit/…-callout-icons`, `integration/…-callout-icons-pdf` |
| AC-7 | `tests/integration/us-021-combined` (all routes, with and without decoration), `plugin/…-decoration-export`, `plugin/…-decoration-preview` |
| AC-8 | `unit/…-margin-picture`, `integration/…-margin-picture-pdf`, `plugin/…-margin-picture-export`, `plugin/…-margin-picture-preview`, `tests/integration/us-021-margin-picture-publish` |
| AC-9 | `unit/…-issue-100-marginalia-levels` and `…-levels-followup`, `integration/…-issue-100-marginalia-levels-pdf` and `…-pdf-followup`, `tests/integration/rpgp-issue-100-routes` and `…-routes-followup`, and in `parts/compile/tests/integration/` `…-issue-100-marginalia-levels-block` and `…-block-followup` (Book's suites are named `rpgp-issue-100-…`, the old rows that pinned level 1 are in `unit/…-marginalia` and Compile's `…-marginalia-block`) |
| AC-10 | `unit/…-issue-101-marginalia-picture` (+ `-followup`), `integration/…-issue-101-marginalia-picture-pdf` (+ `-pdf-followup`), `…-picture-composed-pdf` and `…-picture-messages-followup`, `plugin/…-issue-101-rows` (+ `-rows-followup`) and `…-controller-followup`, `tests/integration/rpgp-issue-101-routes` (+ `-routes-followup`); changed existing: `integration/…-decoration-pdf`, `…-marginalia-fit-pdf`, `plugin/us-029-layout`, `us-029-settings-tab`, `unit/us-008-presets`, `us-019-folios-headers`, `tests/integration/us-012-settings` (snapshot) |
| AC-11 | `unit/…-issue-106-row-vertical-align`, `integration/…-issue-106-row-vertical-align-pdf`, `…-row-limits-pdf` and `…-row-composed-pdf`, `plugin/…-issue-106-rows`, `tests/integration/rpgp-issue-106-routes`; changed existing: `unit/us-008-presets`, `us-019-folios-headers`, `plugin/us-029-layout`, `us-029-settings-tab`, `tests/integration/us-012-settings` (snapshot) |

**AC-8 (#99, G2 written 2026-12-19, red until the code):** the callout margin
picture is checked in five files. Source of truth: AC-8 of the story.

| AC-8 part | Where | What is measured |
| --- | --- | --- |
| Reading `marginIcon` as a picture path | `unit/…-margin-picture` | paths in seven extensions and cases are read as written; `"◆◆"`, `"rune.bmp"`, `"Layout/Icons"`, `"rune.png.txt"` stay refused with `DECORATION_REFUSED` and their line (controls, green) |
| Reading `marginIconLines` | `unit/…-margin-picture` | 1, 1.5, 2.25, 3, 10 read; 0, 0.01, 0.5, 0.99, −1, 11, 10.5, `"big"`, `true`, `[3]`, `""` refused with the line; `null` unset |
| The chain | `unit/…-margin-picture`, `integration/…-margin-picture-pdf` | the style, an alias, the built-in style, `callouts.default`, an unknown type; a refused value gives the next one, in the end 1; in the PDF 2, 1.5, 1.5, 3, 3 lines |
| Controls: character or none give the Typst as before | `unit/…-margin-picture` | SHA-256 of the whole Typst of three small books, written from the code before #99 (green now); with `marginIconLines` on a character |
| Size in lines | `integration/…-margin-picture-pdf` | height for 1 (default), 1.5, 3 lines at 10 pt and 3 lines at 8 pt against the values of AC-8 (±0.1 mm); 6, 10 lines and 14 pt against the formula N × 0.645 em + (N − 1) × 0.65 em (±0.2 mm); aspect ratio 0.25, 0.75, 3 (±0.01); an SVG by its painted bounds; the foot at the baseline of line 2 of a wrapped title |
| Place in the margin | `integration/…-margin-picture-pdf` | top level with the title's capitals (±0.35 pt), outer side on right, left and single pages, wholly between the text area and 2 mm before the trimmed edge, in a list, nested, beside a thick border, without a title (first line), no text moved (every run of the page equal to the book without the picture) |
| Margin or inside by width | `integration/…-margin-picture-pdf` | 3 lines at 10.3 mm wide goes to the margin, at 12.6 mm inside (limit 11.1 mm); a narrow margin puts 1 and 3 lines before the title with its baseline at the picture's foot, nothing overlapping; without a title and without room the picture has its own line |
| Foot rule | `integration/…-margin-picture-pdf` | 6 lines, 8 positions of the title from 462 pt on page 1 to the top of page 2: moves up to end at the text area's foot, else stays level; every run of the page as without the picture |
| Two columns | `integration/…-margin-picture-pdf` | 44 boxes with a 1-line picture: outer column margin, inner column before the title, on both sides of a spread; sweeps of 16 to 32 positions: a 3-line picture is inline before the title in both columns and the layout settles, for a short title, a title that wraps only with the picture and no title; a 1-line picture beside a short title follows AC-6 like a character (margin and inline both occur, settles); a 1-line picture with no title, and beside a title that just fills its line (a 4 : 1 picture), is inline in both columns and settles |
| Creature entry | `integration/…-margin-picture-pdf` | beside and below a statblock on a right, a left and a single page, with a 1-line picture; with a 3-line picture (inline wherever the statblock stands between the box and the outer margin, the margin below it, the layout settles; beside the statblock on a left page with nothing between: the left margin, owner 2026-12-20); beside an entry illustration (facing pages, illustration on the outer edge: all four before the title; single pages, illustration left then right: the first entry's two boxes in the right margin, the second's before the title) |
| Icon and picture together | `integration/…-margin-picture-pdf` | icon before the title and picture in the margin; with no room picture, icon, title in that order |
| Split box, keep | `integration/…-margin-picture-pdf` | 20 positions each, with a title in the margin, without a title, and inside: the picture once, on the opening page; `keep: true` keeps box and inside picture on one page (the sweep shows a split without it) |
| Composed cases (SCAR-002) | `integration/…-margin-picture-pdf` | a box without a title, 6 lines, 9 positions at the page foot (ends at the foot or level with the first line, text unmoved); a title with bold, italic, a link, inline code and a footnote mark: one picture, level in the margin, before the title with no room, no word off the title's line; a character style and a picture style in one book: the runs equal those of the book with the character style only; a first word wider than the box (25 letters at 40 pt on 322 pt) with a left-aligned and with a centring template, 1 and 3 lines: in a 60 mm margin the picture is level and no text moves; before the title the title stays on its first line, on the picture's foot beside it, the body below the picture and moved by the picture's extra height (measured 2026-12-20 on the prototype: 1 line 0, 3 lines 103.6 pt; with the centring template the picture and the title are centred as one line, and a word that is wider than the box overflows to the left, as it does without a picture; accepted, no warning, owner 2026-12-20) |
| Tall pictures of following boxes (Q1) | `integration/…-margin-picture-pdf` | three one-line boxes in a row, 0.25 : 1 picture: 3 lines clear the next picture by 5.2 mm, 6 lines overlap it by 8.5 mm (±0.25 mm), 10 lines by more than 20 mm; every picture in the margin and level with its title; the runs equal those of the same book with a character icon (minus the character) and equal those of the book without pictures; no warning |
| A picture wider than the box (Q2) | `integration/…-margin-picture-pdf` | a 3 : 1 picture of 10 lines inside the box, with and without a title: its width is the box's inner width (the box's fill less its two insets, ±0.6 pt), the ratio 3 : 1 (±0.01), lower than 10 lines, inside the text area, no text on the picture; at 3 lines a 3 : 1 picture is 11.41 mm high (not shrunk); the title on the line after the picture's foot, at the start of the text (owner, 2026-12-20) |
| Leading of the template, room at the edge (SCAR-019) | `integration/…-margin-picture-pdf` | `set par(leading: 1.2em)` in the template: 3 lines 15.29 mm, 1.5 lines 5.53 mm, 1 line 2.28 mm (±0.1 mm) and the formula N × cap + (N − 1) × 1.2 em; an outer margin of 13 mm at bleed 0, 10 and slug 0, 10: a 9.1 mm wide picture fits the margin 2 mm clear of the trimmed edge, a 9.7 mm one stands before the title |
| The five kinds (SCAR-040) | `integration/…-margin-picture-pdf` | PNG, JPEG, GIF and WebP at 2 lines: drawn once, 6.84 mm high (±0.2 mm), ratio kept (0.75, 1.5, 1, 1), level in the margin; SVG at 3 lines by its painted bounds: 11.41 mm, ratio 0.75 |
| Missing picture | `unit/…-margin-picture`, `integration/…-margin-picture-pdf`, `plugin/…-margin-picture-export` | the exact list of warnings (`CALLOUT_MARGIN_ICON_MISSING`, style name, line 0, "was not found" / "is not an image"), once per style, no `FONT_GLYPH_MISSING`, nothing copied, the box drawn with its fill and text and no picture |
| Preset note | `plugin/…-margin-picture-export` | the three refused `marginIcon` and five refused `marginIconLines` values with `Preset "Book", line 4: callouts.note.<field>`; the book then as without the value |
| Wording of the refusals (Q3, SCAR-023, SCAR-027) | `unit/…-margin-picture`, `plugin/…-margin-picture-export`, `plugin/…-decoration-export` | the two messages word for word as AC-8 states them: `callouts.note.marginIcon must be one character, such as ◆, a picture (png, jpg, jpeg, gif, webp, svg) or "none"; it is not used` and `callouts.note.marginIconLines must be a number from 1 to 10; it is not used` (the unit test with its line, the plugin tests with `Preset "Book", line 4: `); the old pinned message in `plugin/…-decoration-export` (AC-7) is the first |
| Forms of the value (SCAR-009) | `unit/…-margin-picture` | a path written unquoted, unquoted with spaces, single-quoted, with a trailing comment, with a `#` inside quotes and in flow style is read as the path; a trailing space is refused; `marginIconLines` written `3.0`, `1e1`, `+2` is 3, 10, 2; `"3"` (a number in quotes) is refused (AC-8 says "a number" and does not state this case) |
| A path as the path of `icon` (SCAR-001, SCAR-033) | `unit/…-margin-picture` | `/Layouting/…`, `../…`, a backslash path, `~/…`, a URL, a wrong-case name, a path as the note writes it, an NFD name of an NFC folder and a plain path: the same files and the same warnings as `icon` with the code `CALLOUT_MARGIN_ICON_MISSING`; a margin picture and an icon of the same name in two folders, and a third called `quill-2.png`: all destinations differ (SCAR-011) |
| Book preview | `plugin/…-margin-picture-preview` | the actual preview preparation and the bundled compiler: the picture is in the request's files (`assets/tall.png`), 3 lines high, level with the title, in the right margin; the preview's smaller copy (100 × 150 px) draws the same picture as the export within 0.1 pt; a picture too wide for the margin stands before the title on its foot, as in the export; a missing picture gives the one warning (`CALLOUT_MARGIN_ICON_MISSING`, name of the style) and the box without it |
| Carried | `unit/…-margin-picture`, `integration/…-margin-picture-pdf`, `tests/integration/us-021-margin-picture-publish` | assets as for `icon` (`assets/_external/…`); one picture file in the exported Typst folder of both presets; a fresh compile of that folder draws the same pictures; the missing picture in the report of Publish Game |
| Registry | `unit/…-margin-picture` | `docs/technical/warning-codes.md` lists `CALLOUT_MARGIN_ICON_MISSING` for AC-8 and names `marginIconLines` in the row of `DECORATION_REFUSED` |

The picture reader of these tests (`pictures` in
`tests/support/rpgp-us-021-margin-picture.ts`) reads the pictures through
every open matrix; it is checked first on a page of known places and on the
icon of a callout (SCAR-028). The SVG's own fill (`#22aa66`, not the title
colour) is asserted from its painted paths; PNG pixels are not read back.

The desktop preview, publish and viewer text selection are in
[M15](manual-checks/M15.md), passed 2026-12-16. Not tested: the colour of a
heading's rule, and paper.

**AC-9 (#100, G2 written 2026-12-21, G3 follow-up 2026-12-21, red until the
code):** chapter marginalia at heading levels 2 and 3. Source of truth: AC-9 of
the story (decisions D1 to D3, (a), (b) and the section-embed rule, owner
2026-12-21). Book's shared readers are `tests/support/rpgp-issue-100.ts`
(the Typst walker `stops`, `valueAt`, the pinned message texts) and
`…-100-pdf.ts` (the footer reader and the books). Each reader is checked on a
known fixture first (SCAR-028).

| AC-9 part | Where | What is measured |
| --- | --- | --- |
| Readers | `unit/…-levels-followup`, `integration/…-pdf-followup` | `stops` and `valueAt` on a fixture with marks, a part start, terms and a heading call; `stops` throws on a mark it cannot read; marks written equal marks read; the footer reader gives `Watch ◆` and nothing, refuses a page with no folio (so a footer that failed to print never reads as nothing), a name on no page, and a roman folio |
| Footer lookup | `unit/…-levels`, `…-levels-followup` | cost guard (no per-page filter, green) and the planned form `query(selector(<o2t-marginalia>).or(<o2t-part-start>).before(here()))` |
| Declaring | `unit/…-levels`, `…-levels-followup` | levels 1 to 6 above and below a heading, the example between an empty H2 and an H1, the second comment, containers (quote, list, callout, quote in a list, list in a quote, table, line of text) at levels 2 and 3 with the position table of level 1 repeated, edge text of the writer (`- x`, `= y`, `#z`, `1. a`, `*b*`, `@c`, `end \`) as the same mark at levels 1 to 3 |
| Messages | `unit/…-levels-followup`, Compile `…-block-followup`, `…-routes-followup` | the four `MARGINALIA_IGNORED` texts word for word, with "a heading of level 1 to 3" for "level-1 heading"; the second-comment text unchanged; the row in the published report |
| Inheriting, clearing, part starts | `unit/…-levels`, `integration/…-pdf` and `…-pdf-followup` | both worked examples, an empty declaration, levels 4 to 6 neither start nor end a section, skipped levels, a book that starts at level 2 or 3, back notes and contents at H2, padding after an H2 or H3 section, blank pages added by `breakBefore: right`, a creature chapter at H2 with a picture page, front matter with roman folios |
| Page edge | `integration/…-pdf-followup` | the start of an H2 and an H3 swept over the page foot (one line a step, 10 steps, with and without a page break before it, facing and single): body runs equal the book without declarations, each page's footer follows the section that starts on it, Typst settles |
| Glossary | `unit/…-levels-followup`, `integration/…-pdf-followup` | a glossary at level 1, 2 and 3: run-in terms (their text where the paragraph starts and on the page it runs over to), a lone term, a heading inside a term, assembled entries, paragraphs that start with `(`, `[`, `=`, `#`, `@`, `/` |
| One report per declaration | `unit/…-levels-followup`, `integration/…-pdf-followup` | one `ASSET_MISSING`, one `FONT_GLYPH_MISSING` and one `MARGINALIA_SMALL` per declaration at its line, though the value returns to a parent over several sections and pages |
| Pictures | `unit/…-levels-followup`, `integration/…-pdf-followup`, `…-routes-followup` | copied once at H2 and H3 (comment and carried property), not copied at H4 to H6 or with folios off; drawn in the footer of their section only; in the preview's files, the export, the exported folder compiled again and Publish Game |
| Compile | `…-block`, `…-block-followup` | whole-note embeds at levels 1 to 6; the starting note's property goes to its first own heading of level 1 to 3 (an H2, an H3, an H2 before an H1, past H4 to H6, past a code block, past an embedded note's headings), warns with the new text for only an H4, H5, H6, only embeds, only code, none; a section embed carries only where it lands at level 1 (controls, green) |
| Controls | `unit/…-levels`, `integration/…-pdf-followup` | an H1-only book keeps one mark per H1 and the same pages (SCAR-027); the running header at `runningHeaderLevel` 1, 2, 3 and the contents at depth 3 are those of the book without declarations; folios off writes nothing |
| Repair of a stranded heading (#104, #105) | `integration/…-pdf-followup` | an H2 and an H3 with a declaration directly above a footnoted paragraph, leads 18 to 28 (lead 23 strands the heading, lead 22 moves the footnote): heading and first line on one page, the page's footer is the heading's text, the lines equal the export without declarations |

Not tested here (decided at the code, or at G4): the interface of the resolver
(F12), the wall-clock time of the lookup (F15: the G0 numbers are Typst CLI
0.14.2; G4 times the plugin's own compile). A contents page can only stand
before or after an H1 (`placeContents`), so none falls inside a section.

**AC-10 (#101, first step; G2 written 2026-12-21, red until the code):** the
size and the place of the chapter picture. Source of truth: AC-10 of the story
(owner decisions 2026-12-21). The numbers are AC-10's, re-measured at G2 with
Typst CLI 0.14.2 (Libertinus Serif, A5 print geometry): the height rule
N × 0.658 em + (N − 1) × 0.65 em of the footer's 0.9 × body size, D = 0.3 ×
bottom margin + 0.592 × body size (read from the PDF at 25, 30, 20, 18, 13 and
14 mm and 10 pt, and 25 mm at 12 and 8 pt, within 0.003 pt), the folio's digit
width 0.465 em (`12` at 9 pt is 8.37 pt, not the 9.0 pt of AC-10's table). The
helpers are `tests/support/rpgp-issue-101.ts` (PDF side) and
`…-101-measures.ts` (pure, readable from the root tests); their first checks
are against AC-10's own numbers in `unit/…-issue-101-marginalia-picture`
(SCAR-028). The picture is read with `footerImages` (every open `cm`); an SVG
is drawn as paths and so is not used (the tests use PNG files).

| AC-10 part | Where | What is measured |
| --- | --- | --- |
| Helpers against the story | `unit/…-picture` | heights 5.9, 11.8, 17.7, 29.5 (10 pt) and 7.1, 21.2, 35.4 (12 pt); D 27.2, 31.4, 22.9, 28.4, 26.0; 2.8, 2.3, 2.5, 1.9 lines (controls, green) |
| The keys | `unit/…-picture` | `marginaliaPictureLines` 1, 1.5, 2, 10 read, 0, 0.5, 11, `"big"`, `true` refused with path, message and line; `marginaliaAlign` the four values and `centre` as `center`, `"middle"`, 1, `true` refused; null unset; the Defaults |
| The chain | `unit/…-picture`, `unit/us-008-presets`, `unit/us-019-folios-headers` | built-ins 2 and `beside`; preset › Defaults › built-in per key; the two keys travel with `pageFurniture` and never reach the page geometry (SCAR-001) |
| Typst text | `unit/…-picture` | marks as at 1.4.2 (exact), a changed size or place changes the preamble only, `centre` = `center`, no declarations or folios off write the same text, helper and label names for the template check (SCAR-011), one writer of the helpers (SCAR-017) |
| Rows | `plugin/…-issue-101-rows`, `plugin/us-029-layout`, `plugin/us-029-settings-tab`, `tests/integration/us-012-settings` | labels, paths, kinds, the dropdown's four values and their shown names, saved to the Defaults, a preset's values shown and not editable, refused messages, reset question (draw, change, use), Details table, Page numbers gets a gear whose modal holds the two rows, the 42 rows of the layout, the settings index |
| Size and fit, facing and single | `integration/…-picture-pdf` | 2 lines by default (26.5 × 17.7 and 11.8 × 17.7 pt), 1, 1.5, 2 lines, the foot on the folio's baseline, aspect kept; eleven geometries: 3 lines fit at 30 mm, 3, 4, 10 lines drawn at D at 25, 20 and 18 mm and at 12 pt, 2 lines at 13 mm (D) and 14 mm (fit); smaller files enlarged; text and ornaments at the footer's size on one baseline, in source order |
| Place | `integration/…-picture-pdf` | `beside`, `left`, `center`, `right` on a right page, a left page (folio 11, 12) and a single page: edge positions, 1 em to the folio, never nearer; folio unchanged; a 40 : 1 banner scaled to its room (about 302.9 pt facing, 147.0 pt single; centre 285 pt) |
| Warning | `integration/…-picture-composed-pdf` | once per declaration at its line, over many pages, two declarations of three, the lines that fit rounded down at six geometries, no warning where it fits or for text, folios off, strict mode, no room (D under 1 pt), both warnings for a banner, `MARGINALIA_SMALL` as in AC-3 |
| Composed | `integration/…-picture-composed-pdf` | the AC-9 example (lantern, lantern, bow, lantern), a shared page, a cleared section, two columns, blank pages added, roman `viii` beside its folio, unnumbered front matter, an entries chapter with its overflow page and a creature's picture page, a template's footer (wins with page numbers off only) |
| Forms of the output (SCAR-046) | `integration/…-picture-composed-pdf`, `tests/integration/rpgp-issue-101-routes` | compileBook, Book's export and the exported Typst compiled again; Book preview, Publish Game with its exported folder compiled again, with the preset's name in the warning |
| Controls | `integration/…-picture-pdf`, `unit/…-picture`, routes | text-only marginalia where it stood at 1.4.2 (positions measured at G2), a book without declarations the same pages, no picture on a page without a number, the same book without the keys at 2 lines |
| G3 follow-up: place of text-only and mixed rows (F1) | `integration/…-picture-pdf-followup` | `Watch ◆ pier` (48.645 pt wide) and `Watch ◆ ![[wide.png]]` at the four alignments on right, left and single pages: the row's near edge by AC-10's table, one baseline with the folio, 1 em from it; controls at `beside`, `right` facing and `center` single |
| G3 follow-up: running header (F2) | `integration/…-picture-pdf-followup` | header text, font, size and runs equal with and without the two keys and with no declarations, at level 1 and 3, facing and single |
| G3 follow-up: names (F5), key class (F6) | `unit/…-picture-followup`, `plugin/…-rows-followup` | every label the row's helpers mention is `o2t-marginalia-…` (the breaks' `o2t-part-start` is only read) and named for the template check; the picture fact has a second label of that form; `builtinValue` and `effectiveValue` of both keys (2, `beside`); the rows with nothing set (empty field, hint naming the built-in, not owned); the Details table; `o2t-marginalia(p)` writes no fact (SCAR-038) |
| G3 follow-up: edges (F7) | `unit/…-picture-followup`, `plugin/…-rows-followup`, `integration/…-picture-pdf-followup`, `…-messages-followup` | `10.01`, `.nan`, `.inf`, `-.inf`, quoted `"2"` refused (preset, Defaults, typed row); 8 pt body (3 lines 23.6 pt fit D = 26.0, 4 and 10 lines drawn at D, warning 3.2 lines); a height equal to D (13.8427 mm) and 0.003 pt under (13.84 mm) fit, 0.04 pt under (13.8 mm) warns with 1.9 lines; a set value 3.5 named as typed |
| G3 follow-up: another body font (F8) | `integration/…-picture-pdf-followup`, `…-messages-followup` | DejaVu Sans Mono, measured with Typst CLI 0.14.2 on its own (scratch `g3-tests/font/run.sh`): cap 6.8379 pt at 9 pt and 8.2055 pt at 10.8 pt, leading 0.65 em, D = 0.3 × bottom + the footer's cap (28.098 pt at 25 mm and 10 pt, 29.465 pt at 12 pt, 23.846 pt at 20 mm), a digit 5.418 pt: 2 lines 19.53 pt, 3 lines drawn at D, warning 2.6 lines |
| G3 follow-up: message texts (F9) | `integration/…-picture-messages-followup`, `…-picture-composed-pdf`, `tests/integration/rpgp-issue-101-routes-followup` | the whole texts of `MARGINALIA_PICTURE_SHRUNK` and of the no-room message, with the source part in its three forms (`page.marginaliaPictureLines of preset "<name>"`, `… in the Defaults`, `built-in 2`), through Publish Game with three publishes (built-in at 13 mm, Defaults 3 lines, preset 2 beating Defaults 5; no room at a 0 mm margin and a 1 pt body); the refusal texts with `"center"` |
| G3 follow-up: shell (F10) | `plugin/…-controller-followup`, `tests/integration/rpgp-issue-101-routes` | the preview controller's count after its compile for `marginaliaSmall` (once per declaration) and the new fact `marginaliaPicture` (`{line, lines}` per page, `lines` 0 = no room; the names are the tests' and may be renamed with them); a text check that `main.ts` passes each fact into `PreviewCompile`; the routes preview test reads the count the controller shows after its compile (with the keys one higher than without at 22 mm, equal at 30 mm) |

Changed existing tests (the 1 em picture became 2 lines): `…-decoration-pdf`
(the height of the long row's picture), `…-marginalia-fit-pdf` (the `FRAMED`
row: height 2 lines against the scaled text, foot on the baseline; "a smaller
picture is not enlarged" now "is enlarged"). The sweep of 16 rows and its
bounds of 2 and 15, the roman-folio test and the edge and gap checks stay as
they are: measured by arithmetic, the shrink starts at the same row (10 facing,
5 single) with 11.8 pt for `tall.png` instead of 6 pt. Also changed for the new
rows and keys: `us-008-presets`, `us-019-folios-headers`, `us-029-layout`,
`us-029-settings-tab`, `us-012-settings` (the index snapshot is written from
the Running header group's pattern and is to be confirmed at the code).

Not tested here: the Typst helper text itself (no test compares it, as before),
the position of the new rows in `DEFAULT_ROWS` (the layout order is pinned, the
list order is not), the
desktop look of the two rows (M-n at G4), a real export at 200 ppi (SCAR-025,
G4).

**SVG limit (G3 F13):** an SVG picture is drawn by Typst as paths, so the PDF
reader (`footerImages`, every open `cm`) does not see it and no test asserts
the size of an SVG row; every picture of these tests is a PNG. The story's own
examples use `lantern.svg`: manual check M22 (G4) looks at an SVG at 2 lines
beside a PNG of the same shape at 200 ppi.

**Time limits (G3 F14, SCAR-030, measured 2026-12-21):** one compile takes
0.1 to 0.3 s alone; the slowest test of the #101 book files 0.9 s alone, 16.2 s
with the machine busy (load average 12 on 8 cores); the five publishes of the
two routes files 6.2 s alone, the two of the routes file 48.6 s and the three of
the follow-up 62 s busy; the preview tests 2.4 s busy. So `HEAVY`
(`support/rpgp-issue-101-measures.ts`) is 120 s (was 300 s), the routes file
180 s per `beforeAll` and 60 s per preview test, the follow-up routes 240 s for
its three publishes: each at least 3.5 times the slowest busy time. One
existing test (`us-019-folios-headers`, "has the rule and the helpers once")
needed 66.7 s under that load against its own limit of 60 s: not a #101 test,
reported in the G3 follow-up entry.

**AC-11 (#106; G2 written 2026-12-21, red until the code):** the vertical
alignment of a picture of the folio row (`page.rowVerticalAlign`: `top`,
`center`, `bottom`; built-in `bottom`). Source of truth: AC-11 of the story
(owner decisions 2026-12-21, D1 to D4). Numbers measured with Typst CLI 0.14.2
(Libertinus Serif, A5 print, 10 pt body) at G0 and G2 (scratch
`~/Documents/Scratch/rpg-publisher/issue-106/`): the picture's top and foot
against the folio's baseline (`top`: 5.92 above, h − 5.92 below; `center`: half
the cap height; 2 lines 17.694 pt, 3 lines 29.466 pt), cap height 0.658 em
(5.9220 pt at 9 pt, 7.106 pt at 10.8 pt), E = Typst bottom margin − D − (bleed
+ slug) − 3 mm read from the PDF: 26.68 pt (25 mm with 3 mm bleed), 8.82 pt
(16 mm), **35.18 pt (25 mm without bleed: AC-11's computed row, measured at G2,
as computed)**, 25.49 pt (25 mm, 12 pt). Helpers: `tests/support/rpgp-issue-106.ts`
(PDF side) and `…-106-measures.ts` (pure, readable from the root tests, builds
on #101's), checked against AC-11's numbers in
`unit/…-issue-106-row-vertical-align` (SCAR-028).

| AC-11 part | Where | What is measured |
| --- | --- | --- |
| Helpers against the story | `unit/…-row-vertical-align` | D and E of the three geometries, `bottom`/`top`/`center` maxima (27.18 / 32.60 / 48.44; 19.53 / 14.74 / 23.56; 27.18 / 41.10 / 48.44), the lines that fit (2.8, 3.2, 2.1, 1.7, 2.4, 3.9), the reach of 2 and 3 lines, the story's message example (controls, green) |
| The key | `unit/…-row-vertical-align` | `top`, `center`, `centre` read as `center`, `bottom`; `"middle"`, `"baseline"`, `1`, `true`, `""`, `"Top"`, `[]` refused with path, message and line; null unset; the Defaults |
| The chain | `unit/…-row-vertical-align`, `unit/us-008-presets`, `unit/us-019-folios-headers` | built-in `bottom`; preset › Defaults › built-in; never reaches the page geometry (SCAR-001); `builtinValue`, `effectiveValue` |
| Typst text | `unit/…-row-vertical-align` | marks as at 1.4.2, the value changes the preamble only, three values three texts, `centre` = `center`, nothing set = `bottom`, no declarations or folios off write the same text, names for the template check, one writer (SCAR-011, SCAR-017) |
| The collection | `unit/…-row-vertical-align` | once per declaration, the fewest lines names the side, rounded down, the lower-side and no-room texts in the three source forms, AC-10's texts unchanged for a fact without a side (assumed interface: fact `{line, lines, side}`, setting `{lines, source, align}`) |
| Row | `plugin/…-issue-106-rows`, `plugin/us-029-layout`, `plugin/us-029-settings-tab`, `tests/integration/us-012-settings` | label *Row alignment beside a picture*, path, dropdown Top / Centre / Bottom, after *Chapter row position*, empty with the hint, saved to the Defaults, a preset's value shown and not editable, Details table, settings index, preview source |
| Where it stands | `integration/…-row-vertical-align-pdf` | 2 and 3 lines under each alignment, 300 × 200 and 200 × 300 px at 1 to 4 lines, 12 pt body, facing (right and left page) and single, the same distances on every page |
| The text never moves | `integration/…-row-vertical-align-pdf` | every footer run, every body run, footer text, header, the picture's x and the page count equal to `bottom` at 2 and 3 lines under `top` and `center`; the 1-line picture identical under all three (SCAR-021) |
| Limits | `integration/…-row-limits-pdf` | AC-11's table at 25 mm, 16 mm and 25 mm without bleed, 3, 4 (5 under `center`) lines and the default 2: height, reach, one message at the declaration's line, the side named; 12 pt; the edges (equal, 0.003 pt over, 0.04 pt over) under `top`, `center` lower and `center` upper; no room (6 mm) under `top` and `center`; a 40 : 1 banner scaled with the text; D and E measured in the PDF against the formulas |
| Composed | `integration/…-row-composed-pdf` | AC-9 example under `top` and `center`, a row of text, ornament and two pictures (words on the baseline), two columns, blank pages, roman `viii`, unnumbered front matter, entries chapter with overflow page and a creature's picture page, a template footer, page numbers off, the running header at level 1 and 3 untouched |
| Forms of the output (SCAR-046) | `integration/…-row-composed-pdf`, `tests/integration/rpgp-issue-106-routes` | compileBook, Book's export and the exported Typst compiled again; Book preview and Publish Game (A5 print 14 mm with bleed: lower side, preset named; A4 screen 22 mm: fits) with its exported folder compiled again, the preview's count after its compile |
| G3 follow-up (2026-12-22) | `integration/…-row-limits-pdf`, `…-row-vertical-align-pdf`, `plugin/…-issue-106-rows`, `unit/…-row-vertical-align` | F1 bleed 5 mm, slug 4 mm alone and both (E measured 21.01 / 23.84 / 9.67 pt; limits under `top`, `center`, `bottom`); F2 the key × `marginaliaAlign` beside, left, center, right (runs and picture x equal to `bottom`, only y follows the rule); F3 DejaVu Sans Mono 8 pt (cap 5.4703 pt, D 26.730, E 27.128; heights, reach, messages at 25 and 16 mm); F4 Typst margin 9.06 / 9.07 / 9.08 mm under `top` (0.97 and 0.99 pt: no picture, 1.01 pt: drawn at 1.009 pt, 0.5 lines) and a 1-line picture with E below zero (`top`, `center` omit it, `bottom` prints); F5 `center`, 4 lines at 20.20 / 20.21 / 20.22 mm (lower, lower, upper by the 0.01 pt tolerance); F6 the 40 : 1 banner on single pages, `MARGINALIA_SMALL` unchanged by the key, a 4-line banner over its limit; F7 the reset icon the row draws (draw, change, use); F8 the helper check titled as a control; F9 the preamble compared from the first heading or mark on |
| Controls | all | `bottom` set and built-in at the positions of 8bb6176 (golden numbers read from that build), text-only rows and a book without declarations unchanged, `bottom` at 16 mm and 6 mm gives AC-10's message (no trim edge), page numbers off prints and warns nothing |

G4 (2026-12-22, code written; five measuring corrections, none weakening an
AC-11 sentence): where a 3-line picture is cut under `bottom` (D) and fits or
is cut elsewhere under `top` and `center`, the pictures differ in height, so in
width (aspect kept), and the words of the row stand apart by that width
(measured 3.43 pt at A5 print 25 mm). "The text never moves" is therefore
compared in full (every run's x too) only where the pictures are equally high,
otherwise by text, size, baseline and the folio's x
(`…-row-vertical-align-pdf`, "the text never moves", and the routes control);
the F2 cases (row position × alignment) use 2 lines, which are equally high
under all three at 25 mm; the roman/unnumbered composed case reads the folio
`1` of the page after an unnumbered front matter page (not `index + 1`); the
refused-value preview test reads `result.error` (JSON escapes the quotes); the
shared `exportBook` support hands `align` to `runExport` as `prepare-note.ts`
does; `us-029-layout` counts 39 built-in paths.

Changed existing tests (the new row and key): `us-008-presets` (both built-in
objects gain `rowVerticalAlign: 'bottom'`), `us-019-folios-headers` (the
`MARGINALIA` object), `us-029-layout` (the Page numbers rows, 43 default rows,
the Details order), `us-029-settings-tab` (the gear's rows and the dropdown
saved), root `us-012-settings` (index snapshot, a prediction to be confirmed at
the code).

Not tested here: "the page with the fewest lines names the side" of AC-11's
Warning as a case where pages differ (pages of a book share their geometry, so
the one limit is the same on every page; asked in the G2 report), the Typst
helper text itself, a real export at 200 ppi (SCAR-025, G4), the desktop look
of the row (G4), and the running header drawing the key (#107). An SVG picture
is drawn as paths and cannot be read by `footerImages`: every picture is a PNG.

**G3 assignment (2026-12-16):** each of the 23 cases belongs to one ticket.

| Ticket | Scope                                | Cases | Expected failures |
| ------ | ------------------------------------ | ----- | ----------------- |
| #75    | Settings, heading ornaments, rules   | 3     | 2                 |
| #76    | Marginalia declarations, placement   | 5     | 4                 |
| #77    | Fitting to the folio row, images     | 6     | 6                 |
| #78    | Compile and Publish Game handoff     | 4     | 3                 |
| #79    | Drop caps                            | 3     | 2                 |
| #80    | Callout margin icons                 | 2     | 2                 |
| #81    | Combined verification and whole gate | 0     | 0                 |

Each ticket also lists the cases to add before its code.

**#75 coded (2026-12-16):** its three assigned cases pass. Added:
`unit/rpgp-us-021-decoration-settings.test.ts` (reading, refused values with
their line, the preset's window, the Typst, the missing glyph),
`integration/rpgp-us-021-headings-pdf.test.ts` (two levels, wrapped headings
with three numberings, contents and bookmarks, rule width in a column, a
16-step sweep each for page and column ends, a template's own heading) and
`plugin/rpgp-us-021-decoration-export.test.ts` (preset note to export). The
registry list of US-015 and the name list of US-016 gained one entry each.
The whole gate has 8,425 passes; its 17 failures are the cases of #76–#80.

**#76 coded (2026-12-16):** its five assigned cases pass. Added:
`unit/rpgp-us-021-marginalia.test.ts` (both declaration forms, precedence,
misplaced and repeated ones with their line, code, the missing glyph) and
`integration/rpgp-us-021-marginalia-pdf.test.ts` (folio position and size
against the undeclared book, picture, blank, padding, contents, front matter
and creature pages, hidden back notes, literal text, a 16-step sweep of a
chapter start with and without heading decoration, body unchanged at a page
edge). The PDF reader gained `footerRuns`. The whole gate has 8,472 passes;
its 13 failures are the cases of #77–#80.

**#77 coded (2026-12-16):** its six assigned cases pass. Added:
`integration/rpgp-us-021-marginalia-fit-pdf.test.ts` (both edges of the fitted
row, its gap, one scale per chapter, 16 lengths, roman folios with other
margins, small pictures, SVG and names with blanks, one copy for footer and
body, missing and unreadable files) and image cases in
`unit/rpgp-us-021-marginalia.test.ts`. The PDF reader gained `footerImages`,
and `footerRuns` gives sizes as drawn. The exported Typst, compiled again,
gives the same footer. `MARGINALIA_SMALL` (a row shrunk below
6 pt) is tested in export, strict mode and preview count. Two publish cases of
#78 pass with it. The whole gate has 8,518 passes; its 5 failures are the cases of #78 (1), #79 (2), #80 (2).

**#78 coded (2026-12-16):** its four assigned cases pass. Added:
`parts/compile/tests/integration/rpgp-us-021-marginalia-block.test.ts` (the
carried block, values, images, section, wrapped, quoted and starting notes,
the comment form), `rpgp-us-021-marginalia-assets.test.ts` beside it (the
plugin's own asset write on a disk-backed vault), the carried block in Book's
`unit/rpgp-us-021-marginalia.test.ts`, and in
`tests/integration/us-021-decoration-publish.test.ts` a book through Compile
against a direct export, page by page. The publish rig now copies the assets
Compile registers instead of staged bytes. The whole gate has 8,563 passes;
its 4 failures are the cases of #79 (2) and #80 (2).

**#79 coded (2026-12-16):** its three assigned cases pass. Added:
`unit/rpgp-us-021-drop-caps.test.ts` (which openings get a cap, 24 kinds that
do not, the Typst and its width, the line map),
`integration/rpgp-us-021-drop-caps-pdf.test.ts` (levels, line starts and
baselines, formatted, quoted and accented openings, every length from one
word, a 32-step sweep each for page and column ends, narrow columns, long
words, tails, templates with justified, indented, tight and two-column text,
kept passages, recompiled Typst) and the preset forms in
`plugin/rpgp-us-021-decoration-export.test.ts`. The registry list of US-015
and the name list of US-016 gained their entries. The whole gate has 8,628
passes; its 2 failures are the cases of #80.

**#80 coded (2026-12-16):** its two assigned cases pass, the outer one
tightened to the space between text area and trimmed edge. Added:
`unit/rpgp-us-021-callout-icons.test.ts` (reading, refused values, the chain
of the styles, unchanged Typst without a glyph, the missing glyph),
`integration/rpgp-us-021-callout-icons-pdf.test.ts` (left, right and single
pages, bleed and slug, both columns of a spread, a 32-step sweep each for a
short, a filling and no title near a column end, 20 steps each across a page
break, nested and kept callouts, a centring template, recompiled Typst) and
the preset forms in `plugin/rpgp-us-021-decoration-export.test.ts`. The name
list of US-016 gained one entry and the page geometry of US-008 its bleed.
The whole gate has 8,665 passes and no failures.

**#81 coded (2026-12-16):** no assigned cases. Added:
`tests/integration/us-021-combined.test.ts` with the invented book of
`tests/support/decorated-book.ts`: all decorations in one book, through
Publish Game, a direct export, the written Typst compiled again and the
preview, page by page, with facing and with single pages, and the same book
without settings and declarations. In
`integration/rpgp-us-021-callout-icons-pdf.test.ts`: callouts in creature
entries (beside and below a statblock, beside a slim picture) and a glyph from
a fallback font in two columns. Both found a fault: the icon stood in the
margin beyond a picture, and a glyph taller than the title was always inline
in a column. The test of the centring template now reads places, not runs.
Desktop check: [M15](manual-checks/M15.md).
The whole gate has 8,685 passes and no failures.

## US-022 (#47) Book matter from notes

G2, 2026-12-17: tests before code, red by design. The Book part has an old
US-022 of its own (Obsidian2Typst), so every file is named `rpgp-us-022-…` in the parts and `us-022-…` at the root
(SCAR-011). Test data is the invented *Lantern Coast* book of
`tests/support/book-matter.ts` (SCAR-035); no case writes a fixed folder
(SCAR-047: the publish rig uses a private temporary folder). "Control" and
"guard" cases describe what exists today or must stay and are green now.
Every case that depends on Compile runs with Normalise headings off and on
(SCAR-019). Reader of every output: Book (this plugin) for the
`o2t-book-part` block, Typst 0.14.2 for the PDF and the exported Typst
(SCAR-040). Files:

Count at G2 (amended 2026-12-17): 176 cases, 123 red (feature missing), 53 green (controls,
guards and route parity that holds today and must stay).

| Short name | File |
| --- | --- |
| C-block | `parts/compile/tests/integration/rpgp-us-022-book-part-block.test.ts` |
| C-entries | `parts/compile/tests/integration/rpgp-us-022-glossary-entries.test.ts` (warnings of AC-5/6; since #90 also the `o2t-glossary-entries` block Compile hands to Book: entry text with a link to another marked note, embedded and linked once, the number rule for the term, `[[Glossary#Gambit]]`, `true` without a paragraph, the first paragraph rule; since #93 the `notes` of footnotes the text calls and the picture warning) |
| B-entries | `parts/book/tests/unit/rpgp-us-022-glossary-entries-convert.test.ts` (#90: the block as `convert` reads it: placement, sort, duplicates, `GLOSSARY_NO_SECTION`, invalid lines, a quoted block, a keep region, no block = unchanged; since #93 the footnotes of an entry: unique labels, undefined call, invalid `notes`) |
| B-convert | `parts/book/tests/unit/rpgp-us-022-book-part-convert.test.ts` |
| B-pdf | `parts/book/tests/integration/rpgp-us-022-book-matter-pdf.test.ts` |
| I-matter | `tests/integration/us-022-book-matter.test.ts` (Compile and Book) |
| I-routes | `tests/integration/us-022-book-matter-routes.test.ts` (publish, direct, Typst again, preview) |
| I-notes | `tests/integration/us-022-glossary-notes.test.ts` (#93, AC-5: footnotes kept and pictures dropped in an entry, Compile and Book, Normalise off and on) and `us-022-glossary-notes-routes.test.ts` (the PDF read back, Typst again, preview) |
| R-manual | `tests/unit/us-022-manual.test.ts` |
| B-footnotes | `parts/book/tests/integration/rpgp-us-022-footnote-pages-pdf.test.ts` (#94; reader: `parts/book/tests/support/footnote-pages.ts`) |
| B-carried | `parts/book/tests/integration/rpgp-issue-102-carried-footnotes-pdf.test.ts` (#102; same reader) |
| B-before | `parts/book/tests/integration/rpgp-issue-103-footnote-before-mark-pdf.test.ts` (#103; same reader); routes: `tests/integration/rpgp-issue-103-routes.test.ts` |
| B-repair | `parts/book/tests/integration/rpgp-issue-104-block-after-footnote-pdf.test.ts` (#104: kinds, heading, mark position, two footnotes, picture, controls), `rpgp-issue-104-places-pdf.test.ts` (heading-plus-block fit, too tall, callouts, columns, table, keep, entry bodies and surrounding prose, nested list, newly early second-pass warning, line map, exported Typst), `rpgp-issue-104-settings-pdf.test.ts` (8 and 12 pt, template costs); helpers: `parts/book/tests/support/rpgp-issue-104.ts`; routes: `tests/integration/rpgp-issue-104-routes.test.ts` (Publish Game, preview) |
| B-stranded | `parts/book/tests/integration/rpgp-issue-105-stranded-headings-pdf.test.ts`; routes in `tests/integration/rpgp-issue-104-routes.test.ts` (AC-12, #105) |

#104 desktop check: [M19](manual-checks/M19.md). The automated G4 run and the real-book export are recorded there and in the G4 record.

#105 desktop check: [M20](manual-checks/M20.md). The automated G4 run, synthetic exports and desktop check passed.

| Criteria | Automated checks (test names start with the AC id) |
| --- | --- |
| AC-1 | C-block (amended 2026-12-17: empty value invalid, the starting note warns `has no heading to give the role`): the block and its role for the three values, case and trailing blanks, twice embedded, five refused values with the story's message at the first line, quote and section embed carry no role, order with `typst-break`/`keep`/`columns`. B-convert: the direct export reads the note's own `book-part`; `BOOK_PART_IN_CONTAINER` (quote, callout, list) and `BOOK_PART_NO_HEADING` at the block (SCAR-041); colophon, back-notes and glossary roles from the block, printed heading, `HEADING_RULE_NO_TERMS`, joined (`BOOK_PART_JOINED`), empty (`BOOK_PART_EMPTY`), and the SCAR-039 guards (other text, no role, empty, longer fence = code block). |
| AC-2 | B-convert: controls (`# Colophon`, `# Back notes`, `# Glossary`, a mapped heading), agree (built-in rule and mapping), `BOOK_PART_CONFLICT` at the heading with the exact message and the block winning (three role pairs), a rule mapped to `none` plus a block: no warning. |
| AC-3 | I-matter (amended: any role note keeps its structure): the Imprint/Credits example for colophon and back notes (heading rule and property), the Lantern glossary note with Normalise off and on (no warning, run-in terms, no numbered term headings), one level deeper in the book, no headings below gives `HEADING_RULE_NO_TERMS`, control with Normalise on. B-convert: terms of a block glossary at a deeper level, the section end. The SCAR-017 search: below. Entries chapter: #86, not here. |
| AC-4 | B-pdf: contents and bookmarks read `1 Rules`, `Glossary`, `2 Tides` (heading rule and block), pattern `I.1` (SCAR-019), a glossary inside a chapter, printed colophon and back-notes headings, controls (hidden headings out of the contents, `headingNumbering: none`). I-routes: the contents of the whole book. Manual only: the release notes say that a numbered `# Glossary` is now unnumbered (SCAR-027), checked when the release notes are written (G4 of the release). |
| AC-5 | B-entries (#90). C-entries: `false` and empty text, number and list refused (`must be text or true`, first line), no first paragraph (story message), property not in the frontmatter. I-matter (end to end through Book, Compile's entry format is not pinned): bold in the text form, the term with number removed and capital, `true` without a heading. |
| AC-6 | C-entries: no link-target warning for a linked marked note (wiki and markdown link), none for an unlinked one, control: a link to an unmarked note still warns. I-matter: the link resolves with a page number as for a hand-written term, `[[Gambit]]` and `[[Glossary#Gambit]]`, not-linked note not printed. |
| AC-7 | B-entries (#90). I-matter, on Book's output and warnings (Book places the entries): sorted together (Ä beside A, case ignored, the story's example), control: hand-written order kept, duplicate with a hand-written term and between two marked notes (first in book order wins, exact message), `GLOSSARY_NO_SECTION` once with the count, several sections, the built-in `# Glossary` heading and a preset rule `Glossar: glossary` as the section. |
| AC-8 | B-entries (#90: label unique against a heading). B-convert: controls and the block case for anchors unique against every heading (SCAR-011). I-matter: an entry whose anchor equals a heading's. B-pdf and I-routes: "Gambit — explanation", no number, not in the contents or bookmarks, never in the running header. |
| AC-9 | I-routes: Publish Game (Compile) against a direct export of the hand-written equivalent, run by run; the written Typst compiled again; the preview of the compiled note; in both presets, facing and single pages; contents read from the PDF (SCAR-015, SCAR-046). B-pdf: the Typst compiled again. |
| AC-10 | R-manual: the property, unnumbered matter and `BOOK_PART_CONFLICT` in `book/book-structure.md` and `book/glossary-and-heading-rules.md`; `compile/` names `book-part` and `glossary:`; the warning tables list the new code and every new message; the registry `parts/book/docs/technical/warning-codes.md` lists the code. |
| AC-11 | B-footnotes (#94): reader guard; the story example on facing and single pages (1 and 2 on the shared page, 1 on a later page); a chapter over three pages; two columns with marks in both and the exported Typst compiled again; a sweep of a note across the page break (every page's marks and foot numbers read 1..k, both one-page and two-page cases seen, SCAR-021); control: a book with one footnote per chapter and a page per chapter. Unit and Typst cases in `parts/book/tests/unit/us-005-tables-footnotes-tasks.test.ts` (the rule, the preamble, no footnotes = the old line) and `parts/book/tests/integration/us-005-footnote-numbers-pdf.test.ts`. Corpus: 68 files, 16 with footnotes differ by that one line. | #102 (carried footnotes), B-carried: sweeps of a mark in a list item at the foot (facing and single pages; the receiving page reads 1 carried, 2 own), the mark's page keeping a footnote of its own (1, 2 / 2, 3), two carried onto one page, a footnote longer than a page, quotes, callouts, numbered lists, two columns and a glossary entry on facing and single pages, carried onto left and right pages, the exported Typst compiled again; each sweep checks per page: every mark has its text's number, texts unique and rising, own marks continue after the highest carried number. #103 (footnote text before its mark), B-before: sweeps of a callout with and without title, kept, kept with the previous paragraph and with a margin icon, and of a list item and a paragraph in two columns, on facing and single pages: one `FOOTNOTE_BEFORE_MARK` per footnote read before its mark in the PDF, with its number, both PDF pages and the mark's line, none otherwise; the plain callout and the column sweeps assert the case occurred; strict mode; the exported Typst compiled again; controls paragraph, list item, quote (no early text, no warning); Publish Game (both presets, one chapter per lead) and the Book preview (its warning count). #104 (repair of a block moved after its footnote), B-repair (red until #104, G2 2026-12-20): a paragraph, a list item and a quote, with and without a heading, mark in the first or the last-but-one line, single and facing pages: the footnote text on the mark's page, the heading on the page of the block, no `FOOTNOTE_BEFORE_MARK`, what stands before the block not moved, at most one page more; two footnotes in one block (the first text on its mark's page, none before its mark); the #104 case with a tall picture after the block; a nested list (the item that holds the mark, with the heading); body sizes 8 and 12 pt; a template with `text(costs: …)` (orphan 300 % and widow 300 %, orphan 0 %; both 0 % removes the case: nothing changed); controls (green): a sweep of 51 positions per kind where the Typst written and the page runs without the warning are those of the plain layout and the compile count is 1, and 2 where it fires; a book without footnotes; a footnoted paragraph before and one after the repaired block keep their Typst line; the places left alone, warning kept with its line and the layout and Typst as before: a block of about 85 lines, a callout, two columns (list item and paragraph), a table cell, the body of an entry (3 layouts); measured and pinned: a kept region (never early on single pages, early on facing pages), a kept region taller than a page, a paragraph of an entries chapter, the first paragraph of an entry (never early); a callout still warned beside a repaired paragraph (the row's line is the callout mark's); the exported `.typ` compiled again (paragraph, list item, quote); routes: Publish Game (A5 facing and A4 single, chapters on pages of their own) and the Book preview (sweep of 51, facing and single: texts on the mark's pages, no warning counted).
| AC-12 | B-stranded: A5 boundary sweeps and shipped Typst recompile, too-tall fallback, failed repair compile, final-pass warning, late footnote mark, configured page break, repeated unnumbered headings, mixed-result selection and one compile shared with AC-11. The planner unit test covers a break emitted between a heading and paragraph. Preview in both page modes and Publish Game in A5 facing and A4 single. |

### SCAR-017 search (AC-3): readers of levels relative to a note's own heading

Searched in `parts/book/src/core` and `parts/compile/plugin/src` for every
`depth`, `level` and "ends at a heading of the same or a higher level" rule
that reads the compiled text. With Normalise off the sub-headings of an
embedded note stand at the level of the note's own heading, so a rule that
reads "the headings one level below" or "until a heading of the same or a
higher level" sees the wrong levels. Verified with the in-memory Compile
compiler and Book's `convert` (2026-12-17):

| Finding | Where | Same failure with Normalise off? | Test |
| --- | --- | --- | --- |
| Glossary terms: `depth === level + 1`, section end `depth <= level` | `parts/book/src/core/markers/glossary.ts:202`, `:212` | yes: `## Glossary` and `## Gambit`, `HEADING_RULE_NO_TERMS` (the defect of AC-3) | I-matter AC-3 |
| Colophon and back-notes sections: same function, same section end | `glossary.ts:202`, `:245` (and `parts.ts` arranges them) | yes: `# Colophon` with `## Credits` listed last: *Credits* stays in the body; likewise a back-notes note's sub-heading | I-matter "AC-3: a colophon note…", "…a back-notes note…", "…the same two notes with the book-part property" |
| Entries chapter: chapter end `depth <= chapter.depth` | `parts/book/src/core/markers/entries.ts:732`, `:737`, `:741` (`placeEntries`) | yes: *Fen Hare* beside *Menagerie* gives `ENTRY_OUTSIDE_CHAPTER`; an entry's own sub-heading is a numbered chapter heading | none: documented in the manual, no code change (owner, 2026-12-17, #86) |
| Entry body: until the next heading of the entry's level | `entries.ts:674`, `:675` (`entryBlocks`); `emit/entry-chapters.ts:145` | yes (same cause: observed with the entries chapter) | covered by the entries case above |
| `typst-columns` section end (note property, US-018) | `markers/columns.ts:199`, `emit/columns.ts:163` | yes: the section ends at the note's first sub-heading (*Moves* leaves the column section) | none: documented in the manual, no code change (owner, 2026-12-18, #97) |
| `typst-keep` section end (US-9.9) | `markers/keep.ts:295`, `:310`; `emit/blocks.ts:697`, `:756`, `:1202` | yes (2026-12-17, #97): the keep region ends before *Moves* | none: documented in the manual, no code change (owner, 2026-12-18, #97) |
| Region markers of images | `markers/images.ts:193`, `:205` | yes (2026-12-17, #97): the picture under *Moves* is an ordinary figure | none: documented in the manual, no code change (owner, 2026-12-18, #97) |
| Absolute levels, no finding: first H1 of the body (chapter), contents place, drop-cap levels, link page level | `convert/parts.ts:71`, `:152`; `emit/drop-cap.ts:164`; `emit/inline.ts:448` | no: they read the level as written in the book, not relative to a note's heading | none needed |
| Chapter marginalia (US-021 AC-9, #100): headings of level 1 to 3 take a declaration; Compile's property goes to the first own heading of level 1 to 3 | `markers/marginalia.ts` (`scanMarginalia`, `planMarginalia`); `parts/compile/plugin/src/marginalia-block.ts` (`firstOwnChapter`) | no: the level is read as written in the book, after Compile has shifted an embedded note's headings (AC-9 says so); a section embed stays at level 1 only | US-021 AC-9 (table above) |
| Compile: the heading depth of an embedded note | `parts/compile/plugin/src/compiler.ts:1514` (`fileDepth`) | writes the levels the readers above see; not a reader | n/a |

The colophon and back-notes cases are in scope (AC-3, amended 2026-12-17) and
fail with Normalise off. The entries chapter is #86. `typst-columns`,
`typst-keep` and image regions are listed here only.

### SCAR-044: whole-tree checks and when they can be green

| Check | State at G2 | Green after |
| --- | --- | --- |
| `npm run typecheck`, `typecheck:shell`, `typecheck:parts` | green (new files type-check; no import of a missing module: Compile is loaded by dynamic import or by existing entry points) | stays green; any ticket that renames a tested export breaks it |
| `npm run lint`, `lint:parts`, `lint:obsidian` | green (new tests are prettier- and eslint-clean) | stays green |
| `npm run build` | green (no source change) | stays green |
| `npm test` (root unit) | red: `us-022-manual` only | the manual ticket (AC-10) and the registry row of the Book ticket |
| `npm run test:compile` / `:integration` | red: C-block and C-entries | the Compile tickets (block and `book-part`; entry collection), each file as its ticket lands |
| `npm run test:book` / `:integration` | red: B-convert and B-pdf | the Book tickets (block role and conflict; unnumbered matter) |
| `npm run test:integration` (root) | red: I-matter and I-routes | the last of the Compile and Book tickets (I-matter needs block, entries and Book roles; I-routes needs all and the numbering) |
| `parts/book/tests/unit/us-015-warning-registry.test.ts` | green now; turns red as soon as `BOOK_PART_CONFLICT` exists in `src/core` without its row in `parts/book/docs/technical/warning-codes.md` | the Book ticket that adds the code adds the row in the same change |
| C-nfc (#95, AC-6) | `parts/compile/tests/integration/rpgp-issue-95-unicode-names.test.ts` (49) and `parts/compile/tests/unit/rpgp-issue-95-link-resolver.test.ts` (3): links, embeds, glossary links and entries, `[[Glossary#term]]`, duplicates, folders, in NFC and NFD both ways |
| C-keys (#98) | `parts/compile/tests/integration/rpgp-issue-98-unicode-keys.test.ts` (24): entry marker, exclude and image keys, detail keys and the encounter callout type in NFC and NFD both ways, one block key per pair, the text check that `.normalize(` is nowhere in Compile |
| B-keys (#98) | `parts/book/tests/unit/rpgp-issue-98-unicode-keys.test.ts` (41): statblock, details and encounter keys, track labels, tags, parts of a preset, font families in both forms; callout and kind names are ASCII-only (guard); text check |
| K-names (#98) | `parts/cards/tests/unit/rpgp-issue-98-unicode-names.test.ts` (20): skill property names, creature headings, scheme tags, `notesNamed`, folder suggestions, text check |
| S-names (#98) | `tests/unit/rpgp-issue-98-shell-names.test.ts` (24): `findByName` for a game note link, the disk's clash of two forms (plan, publish folder), one `.normalize(` in the repository |
| B-nfc (#95, AC-6/AC-7) | `parts/book/tests/unit/rpgp-issue-95-unicode-names.test.ts` (8): heading rule keys, links to headings and images in both forms |
| Coverage | no coverage script in `package.json`; none gated | n/a |

Tickets must mark the cases that wait for a later ticket (SCAR-044): the
files above are the unit of assignment; the G3 ticket list names, per ticket,
the files it turns green.

## US-023 (#107) Configurable header and footer — AC-to-test map (G2, 2026-12-22)

Status 2026-12-22: written at G2 and implemented by #108–#111 (closed; the
tests are green, M24 passed by the owner); the one hint test group is amended
by #112 (below). Plan:
[test-plan.md, US-023](test-plan.md). Part files are under `parts/book/tests/`
(`unit/`, `integration/`, `plugin/`), the root file under `tests/integration/`;
all names are `rpgp-us-023-…`. Support: `support/rpgp-us-023.ts` (chain, role
book, scenarios, readers), `support/rpgp-us-023-measures.ts` (pure measures),
`support/rpgp-us-023-golden.json` (today's furniture of 72 scenarios and the
Typst labels of four, generated from `b758d8d`, SCAR-027); `support/pdf.ts` got
`headerRuns`, `headerImages`, `headerFills`, `footerFills` (tried in
`unit/…-reader-measures`, SCAR-028). Red = fails at an assertion; control =
green today and named so.

| AC | Tests (plan case) |
| --- | --- |
| AC-1 keys, E1 | `unit/…-keys` (1 to 3: kept forms, `centre`/`center`, `none`, `[]`), `integration/…-slots-pdf` (11), `…-typst-text` (escaping of `text`) |
| AC-2, AC-6 slots, order, gap, room, wrap | `integration/…-slots-pdf` (11 to 14: E2 at facing and single, nine geometries, 9 / 8 / 12 pt, room and wrap numbers of the story, footer wrap measured) |
| AC-3 built-in reproduces today (controls) | `integration/…-builtin-pdf` (7, 9, 10, 30: 72 scenarios against the golden file, every role, facing and single, roman or not, single-page room, templates, `MARGINALIA_SMALL`), `unit/…-reader-measures` |
| AC-3 written out, AC-4 conflicts | `integration/…-written-out-pdf` (8: slots written as the old keys equal today's output), `unit/…-keys` (`PAGE_FURNITURE_CONFLICT`, old keys), `tests/integration/…-routes` |
| AC-4 counting | `integration/…-slots-pdf` (page labels follow the items, not `page.folios`) |
| AC-5 style | `integration/…-pictures-pdf` (size, colour, `colour`, font on the built-in half, gap at 12 pt), `unit/…-keys` (refused values) |
| AC-7 marginalia item | `integration/…-items-pdf` (15: explicit slots with and without a number, built-in coupling kept, oracle compile against the shorthands, `rowVerticalAlign`) |
| AC-8 running header item | `integration/…-items-pdf` (16: every slot and level, hiding rules, "(continued)") |
| AC-9 pictures | `integration/…-pictures-pdf` (17 to 20: height, place, header limits table at 16 / 21 / 26 mm and 21 mm no bleed, edges 0.003 / 0.04 pt, no room, default 2 lines at 17.4 / 17.6 mm, footer limits), `tests/integration/…-routes` (copied, missing, shrunk texts) |
| AC-10 mirroring | `integration/…-mirror-pdf` (21) |
| AC-11, AC-12 parts, overrides | `integration/…-parts-pdf` (22 to 24: eleven parts on facing and single, replace rule, E3, cover at the body baselines) |
| AC-13 two roles | `integration/…-parts-pdf` (24 to 26: the examples of the story, separate halves, global slots reach body pages) |
| AC-14 template | `integration/…-template-pdf` (25), controls in `…-builtin-pdf` (30) |
| AC-15 errors | `unit/…-keys` (every message with its line, the first problem shown), `tests/integration/…-routes` (preview and publish refuse) |
| AC-16 routes | `tests/integration/…-routes` (27: Publish Game, exported folder compiled again, Book preview and its count), `unit/…-typst-text` (one row drawing) |
| AC-17 settings | `plugin/…-hints` (29: no new row, the second sentence of the hint, redraw with another preset, Defaults refuse the keys) |
| AC-18 stability, markers | `integration/…-stability-pdf` (28), `unit/…-typst-text` (6: labels against the golden file, one marker per part) |
| AC-19 documented | `unit/…-manual` (31, text half; the E1 to E5 examples from the manual and the real export are G4) |

Run before the implementation (2026-12-22): 15 new files, 9 + 97 + … see the
G2 section of `docs/state/30_scar_checks.md` for the counts. Controls
(7, 9, 10, 30, reader and golden checks) are green; every red is an assertion.

### US-023 (#107) G3 additions and the ticket assignment (2026-12-22)

Status 2026-12-22: all four tickets #108–#111 are done and closed; the "red"
column below is the state at G3, not today's. After the
owner's G2 answers (G2-1 to G2-5, story AC-11 "Open pages" and AC-17):

| Test (file) | What it checks | Red / control |
| --- | --- | --- |
| `integration/…-parts-pdf`, `G2-1` | the blank after the glossary is `addedBlank`'s (facing, one-page glossary, fixture pinned by its page texts) | red |
| `…-parts-pdf`, `G2-2` (facing, single) | colophon, contents, back notes are not `chapterOpening` pages; they print their own override | red |
| `…-parts-pdf`, `G2-3` (`fullImageHeader` off, on) | the full-image page is not an `entriesChapter` page | red |
| `…-parts-pdf`, `G2-4` (facing, single); `EXPECT.entriesChapter` and `EXPECT.chapterOpening` | the page after the last entry is `entriesChapter`'s, not `chapterOpening`'s | red |
| `…-parts-pdf`, "a page number only in a part override counts" | AC-4 × AC-12: `pageNumber` in part overrides alone counts as page numbers on (iii, iv, 1) | red |
| `plugin/…-hints`, `G2-5` (four keys, `setDefaults`, the settings file) | the Defaults refuse `page.header`, `page.footer`, `page.parts`, `page.mirror` with `page.<key> can be set in a preset note only`; the old keys stay Defaults keys | red (control for the old keys) |
| `unit/…-keys`, "AC-1, AC-17 (G2-5)" | replaces the G2 control "the Defaults ignore the new keys" (it pinned the opposite of G2-5) | red |
| `integration/…-pictures-pdf`, "the path of a picture is classified like marginIcon" | AC-9 Missing, SCAR-033: eight path classes found or not as for `marginIcon`, `PAGE_PICTURE_MISSING` once, the text beside it printed | red |

Support: `GLOSSARY_BLANK_SOURCE` in `support/rpgp-us-023.ts`, `MSG.presetOnly`
in `support/rpgp-us-023-measures.ts`. After G3: 549 tests, 201 green
(controls) and 349 red, every red an assertion. Per ticket (G3; the lists are
in the ticket drafts): T1 107 (keys 98, Defaults 6, routes 3), T2 142
(slots 41, pictures 39, written-out 22, items 14, typst-text 9, mirror 8,
stability 7, routes 2), T3 63 (parts 51, template 8, typst-text 2, slots 1,
stability 1), T4 37 (manual 27, hints 5, routes 5).

### US-023 (#107) T4 (#111): routes, hints, manual, M24 (G4, 2026-12-22)

Status 2026-12-22: #111 is closed and checked; the one test reported as wrong
(routes, A4) was rewritten by Jeeves, routes 10/10; the owner passed M24. The
37 tests assigned to #111 turn green; new tests and one support fix:

| Test (file) | What it checks | Red / control |
| --- | --- | --- |
| `tests/integration/…-routes` (5 + 5) | AC-16: Publish Game, the exported Typst folder compiled again and the preview show the same headers and footers; the preview's count is the export report's; A5 copies the one lantern once | green except A4 "no picture is copied" (reported: the A4 book's chapter row prints the same picture, so one copy is needed) |
| `plugin/…-hints` (20, 31 since #112) | AC-17: the second sentence on *Page numbers*, *Chapter row position*, *Running header*; goes with the keys | green (amended by #112, below); `support/book-rig.ts` `rowsRig` now looks a row up among the rows its own call drew (two rigs in one test) |
| `plugin/…-panel-hint` (2, 3 since #112) | the sentence in the real style panel: comes and goes when the preset note changes, no closing | control |
| `unit/…-manual` (27) | AC-19: the manual names every key, part, message and the hint sentence | green |
| `unit/…-manual-examples` (12, new) | AC-19: every `page:` example of the manual is a valid preset note; the five messages of the table are the real ones | control |
| `unit/…-identical` (6, new) | AC-9, AC-16: one picture reached by two paths (Compile's copy beside the compiled note and the vault path) is found by its bytes and copied once; nothing is read for a note at the vault root | control |

Manual check: M24 (`manual-checks/M24.md`). The Book part's index
(`parts/book/docs/technical/manual-checks.md`) has an M24 of its own, so it
gets no row for this one.

### US-023 (#112) the hint follows an explicit half (G4, 2026-12-22)

The G5 review found that the second hint sentence also showed for a half
that only sets style keys, which AC-1 says is not explicit; the tests fed
the hint a shape the parser never makes (SCAR-023). Now the fields of every
hint test are what `parsePreset` makes of the note text
(`parsedFields` in `support/book-rig.ts`).

| Test (file) | What it checks | Red / control |
| --- | --- | --- |
| `plugin/…-hints`, "the hint follows an explicit half" (8 cases, each over both halves: 3 rows) | style keys only, `{}` → no sentence; a slot, `none`, `[]`, the whole half `none`, a slot with style keys → the sentence, old hint first | red for style only (2 cases) |
| `plugin/…-hints`, "the cases above checked every row" | 8 cases × 3 rows were checked (SCAR-023) | red with them |
| `plugin/…-hints`, "the parser makes the shapes" | `size: 8` → `{slots: {}, style}`; `{}` → no key; `none` → `{slots: {right: []}}` | control |
| `plugin/…-hints`, "with only style keys in the footer the old key still rules" | `folios: true` + `footer: {size: 8}` prints the number at 8 pt (PDF), and the hint has no sentence | red at the hint |
| `plugin/…-panel-hint`, "style keys only do not make a half explicit" | the real panel: style only, `{}`, `none`, `[]` + style, back to style only | red |
| the old `…-hints` and `…-panel-hint` tests | same intent, fields parsed from note text instead of `{footer: {right: ['pageNumber']}}` | green before and after |

## #116 (G2 2026-12-23, green at G4) — last check through Publish Game

AC-to-test map for the Book part is in `parts/book/docs/technical/tests.md` ("#116 — last check…"). Root test `tests/integration/rpgp-issue-116-routes.test.ts` (4): US-053 AC-20..22 through Publish Game — release PDF has no empty body page (red), written break list shorter than the measured five (red, proxy), written `.typ` recompiled with the Typst CLI gives the same pages (SCAR-046; red), control that the release exists. Green since #116 G4 (2026-12-23): the Publish Game book was replaced (D3 cured the G2 input): passes only 16 pages with page 15 empty and four breaks (8, 64, 172, 204); with the check 14 pages and three breaks; the proxy now reads "fewer than four breaks stand and not 204". Manual check [M25](manual-checks/M25.md) (invented vault, owner) is prepared, not run.

G3 (2026-12-23): the preview is no route of US-053 AC-21 (AC-16 amended: one compile without keep passes), so no root preview test is planned.

## #117 (G2 2026-12-23, green since G4 2026-12-23) — late crossers through Publish Game

AC-to-test map for the Book part is in `parts/book/docs/technical/tests.md` ("#117 — late crossers"). Root test `tests/integration/rpgp-issue-117-routes.test.ts` (27, all green since G4: the 20 reds of G2 and the 7 controls): Book US-053 AC-23 through Publish Game — three books of the first sweep (a column book with two late crossers, a column book with a page more, a footnote book) and three of the second (two books of all four sources of a kept region, one book with both later passes): the release `.typ` lists a break for each late crosser (red), every kept region stands on one spread in the release PDF (red), the page count (red), the exported folder recompiled with the Typst CLI 0.14.2 gives the same pages with every region whole (SCAR-046; red); controls: the release is written with its break list and no keep warning. The publish route reproduces the Book harness books (same pages and split regions, measured 2026-12-23). G3 (2026-12-23) added no root test; the Book part's counts for #117 are 650 tests, 301 red, 349 green (`parts/book/docs/technical/tests.md`).

## #118 (G2 2026-12-23, green since G4) — equal margins on single pages through Publish Game

AC-to-test map for the Book part is in `parts/book/docs/technical/tests.md` ("#118 — equal margins …"). Root test `tests/integration/rpgp-issue-118-routes.test.ts` (6): Book US-009 AC-15 through Publish Game — the vault's `A4 Lantern Screen` preset set to A4 single pages 20/20/20/20 (built-in `A4 digital` values) and, in a second publish, to bottom 20.01 mm (the reference): publish completes (red), release PDF written (red), pages of every heading, paragraph and picture, picture sizes and columns at 20 / 107.5 mm as the reference (red), the exported folder recompiled with the Typst CLI 0.14.2 gives the same pages and text (SCAR-046; red); two green controls (the reference publish, its CLI recompile). The failing preset writes no PDF and the publish reports `complete: false` (measured 2026-12-23).

G3 (2026-12-23, SCAR-009): the contexts and values G2 had not tried are in the Book part (`parts/book/tests/integration/us-009-equal-margins-contexts-pdf.test.ts`, 14: 9 red, 5 green); no root test was added. All of #118: 35 red, 35 green.

G4 (2026-12-23): all six root tests green (the four reds and the two controls); all of #118: 115 tests green (Book part: helper contract 27, structure 10, extras 8 added). Manual check [M26](manual-checks/M26.md) (invented vault, owner) is prepared, not run.

## #119 (G2 and G3 2026-12-24; green since G4) — late crossers on single pages through Publish Game

AC-to-test map for the Book part is in `parts/book/docs/technical/tests.md` ("#119 — late crossers on single pages"). Root test `tests/integration/rpgp-issue-119-routes.test.ts` (27: 14 red, 13 green controls): Book US-053 AC-24 through Publish Game on single pages — four books with a late pair (after the footnote repair; pushed on after the column balancing; a pair in a column stretch that its break does not settle; one book with both later passes and a page more) and the column region over the page foot: the release `.typ` lists as many breaks as the Book part's export writes for the book (red; the lines differ from the Book harness's because the release's notes are Vault Compiler's output: the same books give the same pages and the same split pairs, measured 2026-12-24), the pairs stand together in the release PDF (red; a control for the book whose pair stays split), the page count, the release's export report holds `KEEP_NOT_SETTLED` with the neutral text for the pair that still crosses and for the column region (red; matched by the text without a line number), the exported folder recompiled with the Typst CLI 0.14.2 gives the same pages (SCAR-046); controls: the release is written with its break list and no failed re-compile, a placed pair warns nothing, the column region has no break and its words stand in one column over the page foot in the release PDF. The preview is not a route of AC-24 (no keep passes, AC-16).

G3 (2026-12-24): no root test added or changed (27: 14 red, 13 green; green against the scratch reference of AC-24). Book part: 7 books added to the integration test (386 tests of #119 in all, 181 red, every one an AssertionError). Manual check [M28](manual-checks/M28.md) (invented vault, planned, not built).

G4 (2026-12-24): all 27 root tests green (the 14 reds and the 13 controls), none changed; all of #119: 390 tests green (Book part: unit 31, plugin 27, integration 305; the mutation run added 4 Book tests). Whole gate green: root unit 312, root integration 390 passed and 4 todo. Manual check [M28](manual-checks/M28.md) built and confirmed headlessly, not run by the owner.

AC-25 (2026-12-24, code step): root `rpgp-issue-119-routes.test.ts` 31 tests (27 + 4): the column-pair book's release lists one break (its expectation changed, was two: the layout from before the check stands), every pair book's release PDF has no text over text (`textOverTextPages`, a new test for each of the four books; red with AC-24 for the column-pair book), and `resultOf` of the Book part's facts gives the release's pages, split pairs and warnings. Red before the code: 2 (the break count, the text over text); the other tests of the file unchanged and green. Whole gate in the Book README / `parts/book/docs/technical/tests.md` (AC-25 paragraph).

## #113 (G2 and G4 2026-12-24) — whose vault folder is refused

US-005 AC-5. `us-005-paths.test.ts`: nothing set (3); every reason of the AC-5 table for a value of *Vault copy folder* and of the Compile output folder (23 each), Windows paths (5), the value without its spaces, the story's whole text; the same 23 values in the game note keep their AC-2 text (control). `us-005-game-note.test.ts`: the two lines of a fresh install; an inherited folder judged against the vault's own path. 58 red before the code, every one an AssertionError; 167 green in the two files with it. One old test replaced: "a Compile output folder at the vault root is refused as the root" (all three empty) expected `name a folder, not the vault root`, now item 1. Old and new code compared on 219,975 distinct generated inputs on three platforms (scratch): same values accepted, same folder, same text for a value in the game note. Manual check [M29](manual-checks/M29.md): not run (owner, 2026-12-24).

## #115 (G2 and G4 2026-12-24) — sizes before bytes for a shared header picture

US-023 AC-9 *Copied once*. `parts/book/tests/unit/rpgp-us-023-identical.test.ts` (6 old, 9 new): the examples of the criterion with their read counts, sizes not known, another extension, an empty picture, two slot pictures, a note at the vault root, and 2,000 generated vaults where the result with and without sizes is the same. `parts/book/tests/plugin/rpgp-issue-115-sizes.test.ts` (3, new): Obsidian's file record gives the size, and the preparation shared by export, preview and Publish Game passes it on; control: another picture of the same size is copied beside it. Red before the code: the read counts and the size of the file record. Each of seven broken variants of the code fails at least one test. No manual test (owner): nothing visible changes.

## #114 (G2 and G4 2026-12-24) — the chapter row beside the centre, as slots

US-023 AC-6 *Beside the centre*, AC-2, AC-15, AC-19. `parts/book/tests/unit/rpgp-issue-114-beside.test.ts` (37): what is read in the header, the footer and the eleven parts, the three messages with their lines, the manual's example and messages. `parts/book/tests/integration/rpgp-issue-114-beside-pdf.test.ts` (44): the 29 single-page scenarios of the golden file written with `beside`, over `marginaliaAlign: left`, print the built-in; the place (facing pages, a header, a part, any order); the end of a long row against the right text edge, the words and a picture of the right slot; the warning down to 0.0 pt; the built-in's own row beside a part's words. 79 of the 81 were red before the code (the other two are controls). Each of nine broken variants of the code fails at least one test. No manual test (owner).

## #124 (G2 and G4 2026-12-24) — the A4 sheet's icons in a book without a block (US-036 AC-5)

Written red first (15 of 23 new checks failed with false `ASSET_INVALID`, no icons in the sheet PDF, strict mode stopping), green with the one-condition change in `parts/book/src/core/convert/index.ts`.

| Case | Test |
|---|---|
| Plain note, a block only inside a quote (entry, encounter), a chapter without entries: A4 file on, no warning, all five icons in the sheet source and read once each; entry and encounter notes unchanged; one icon missing: one `ASSET_MISSING`, four printed; one broken: one `ASSET_INVALID`, four printed; A4 file off, or only the page in the book: no warning, no sheet, icons not read | `parts/book/tests/unit/us-036-sheet-icons.test.ts` (14) |
| The finished sheet PDF through the plugin's compiler: 75 pictures (5 icons in the key and in each of 14 rows) for a plain note, a quoted block and an encounter note; 60 with one icon missing; the picture counter is first shown on a known sheet and on one made without icons (SCAR-028) | `parts/book/tests/integration/us-036-sheet-icons-pdf.test.ts` (5), reader `readPdfPictureCount` in `parts/book/tests/support/pdf.ts` |
| Both real Book routes (`exportNoteAt` with `directBookRoute`; `exportBookForPublish` with `publishBookRoute`), bundled engine: plain note exported with the sheet's icons equal to an encounter note's, no `ASSET_` in the report; strict mode exports both files (before the fix it stopped: `aborted`, "3 warnings") | `parts/book/tests/integration/us-036-sheet-icons-routes.test.ts` (4) |

### US-024 · Native Typst for Book exports (#120)

| Criterion | Automated check | Desktop and release check |
|---|---|---|
| AC-1 · Opt in | Machine-local read/write port, bundled default on a second machine, stale check result, selection snapshot and no silent fallback in `parts/book/tests/plugin/US-024-native-book.test.ts`. | [M30](manual-checks/M30.md), keyboard operation, vault sync and real settings. |
| AC-2 · Validate | Path table, approved version formats, version mismatches, missing executable or directory, permission failure and timeout in the same file. | M30 on Windows, macOS and Linux. |
| AC-3 · Shared Book flow | Direct Book runner in the plugin test and real Publish Game Book runner in `parts/book/tests/integration/US-024-native-typst-parity.test.ts`. Independently validate text, embedded PNG, both bookmark destinations, two pages, spread mode and the written Typst and asset. Existing keep, column, image fit, footnote and encounter-sheet suites cover the layout runner. | M30 validates the actual Obsidian routing, composed content, both modes, sheet and unaffected preview/Cards. |
| AC-4 · Isolation and diagnostics | Staged root, source, fonts and assets, rejected targets, failed stages, timeout, source line mapping, cancel/exit order, cleanup and native version report in the plugin test. | M30 verifies cancellation in the live app and checks preservation of the prior PDF. |
| AC-5 · Offline | Unit checks for scoped package directories and proxy environment. The real CLI control exercises local compile/query and literal/computed missing package imports against a loopback proxy that refuses without forwarding. | M30 adds platform checks with actual Native routing. |
| AC-6 · Validate and release | Native-only integration tests find Typst through PATH. The `native` job of `release.yml` runs `npm run test:book:native` with `RPGP_REQUIRE_NATIVE_TYPST=1`, so an absent or different compiler is a failure. The ordinary Book tests run without native Typst. | M30 must run before advertising an OS/architecture. Existing release gate owns the unchanged three-file package check. |

The native process helpers and Book runner use a separate temporary directory per test. The tests keep their future backend contract collectable through G2 and G3. Until the implementation exists, dependent tests stop at the missing entry point. The real CLI controls can pass independently.

#### US-024 T1 · #121 native compile service

On Apple Silicon, the native service passed real package-miss tests through its own rejecting sink in both CLI verbs, with literal and computed imports and inherited proxy bypass values. The checks inspect package and cache directories, and a separate failed-bind case requires zero compiler calls. Local template and PNG imports, native PDF output, shared layout facts, final Typst and asset copies, timeout, cancellation, session reuse, path validation and staging cleanup are covered in the tests above. Four machine-local selection/report assertions were assigned to #122 and are green there (see below).

G4 (2026-12-24): final type-checks, lint and build passed. Book unit/plugin/tooling 4,987 passed (five existing skips, four #122 skips, one existing todo). Book integration 3,278 passed with one expected optional-version skip and one existing timing check that exceeded 30 seconds in the concurrent run. The entire timing test file passed in isolation (8 checks, 9.52 s overall). Shell integration 394 passed with four existing todos; Shell unit 394, Compile 661 + 2,386, Cards 1,348 + 191 passed. Private failed-build replay produced a 302-page PDF and 610 bookmarks using all 155 staged assets; the existing convergence warning remained. #122 owns UI and routing; #123 owns the actual Obsidian and platform validation.

#### US-024 T2 · #122 machine-local opt-in and both Book routes

Source seams: `compiler/book-engine.ts` (settings object and `selectBookCompiler`), `compiler/book-native-capability.ts` (cells), `obsidian/book-engine.ts` (the plugin's ports over `app.loadLocalStorage`), `book-routes.ts` (the two routes), the engine hooks of `run-export.ts`, `warning-flow.ts` and `publish-export.ts`.

| Check | File |
|---|---|
| The four #121-excluded assertions: Bundled on an unset machine, stale Test result, one engine per book without fallback, report names Native 0.14.2 | `parts/book/tests/plugin/US-024-native-book.test.ts` |
| Storage key and second machine, damaged/stale records read as Bundled, Native unavailable without evidence and without a process, validation again at each artefact, **both routes** (direct and Publish Game): success, bundled word-gap scan and its failure outcome, the bundled version in the report comes from the compiler's answer (an injected 9.8.7 appears, also after a Typst error; no answer gives "Bundled Typst" without a number), font inventory bundled, failed preflight (notice only; no process after the version check, no fallback, previous PDF kept, no report, no file), failed native compile keeps the previous PDF, competing request refused without a child, mode switched during a long run, plugin unload and direct Cancel during the version, compile and query children (close before cleanup before lock release; no later pass; no later write), Cancel subscribed after the lock and before the first process | `parts/book/tests/plugin/US-024-book-routes.test.ts` (38) |
| Settings controls: Bundled default, picker then Test then Native offered, picker Cancel keeps the selection, new path clears the result and a late result for the old path does not return, unavailable build, restart with Bundled stored needs a new Test while a stored Native stays selected | `parts/book/tests/plugin/US-024-book-settings.test.ts` (6) |
| Composed vault Coast Watch → Signal Tower through the real direct route (`exportNoteAt`) and the real Publish Game Book route (`exportBookForPublish`), bundled and native (pinned Typst), single-page and facing presets: sentence of the embedded chapter, captioned map drawn, bookmark depths and destination pages, footnote mark/note order, kept block on one page, two balanced columns without overlap, viewer preference, encounter-sheet PDF and its headings, report names the engine, no owned directory left; the written Typst of each engine recompiled in pinned Typst gives the same page texts; native and bundled agree on page count, page texts and written Typst | `parts/book/tests/integration/US-024-composed-routes.test.ts` (16 with Typst 0.14.2, 8 without) |
| The bundled version read at run time (worker asks through its own source): real wasm for success, Typst error, no-session compile, PDF and facts unchanged, a book file at the version path, book source untouched, and the check that the bundled `sys.version` equals `NATIVE_TYPST_VERSION` (message says what to revalidate); scripted wrong/missing answer and crash; injected version | `parts/book/tests/integration/US-024-bundled-version.test.ts` (10) |
| Community build has no validation override; the candidate differs by one line | `tests/integration/us-009-build.test.ts` |

#### US-024 T3 · #123 release for macOS / Apple Silicon

| Check | File |
|---|---|
| Native offered on `darwin-arm64` and nowhere else; the `native` job covers exactly the offered cells, proves its own computer, installs the official Typst by checksum, cannot be skipped or allowed to fail, and is needed by the release; every named test file exists; manual page, links, setting names, checksum and README disclosure | `tests/unit/us-024-native-release.test.ts` (10) |
| The built `main.js` opens that one cell; a candidate is made only for a cell without evidence | `tests/integration/us-009-build.test.ts` |
| Live Obsidian on macOS / Apple Silicon | [M30](manual-checks/M30.md), results |
| The generator of the M30 vault | `parts/book/tests/tooling/us-024-coast-watch-vault.test.ts` |

The text checks of `us-012-panel-behavior` and `us-012-request` now read `book-routes.ts` and `run-export.ts`, where the export hooks and `compileFonts` call moved (SCAR-017).

Not covered by these tests and left to #123 and M30: the live Obsidian routing, the file picker, the keyboard path in the real app, a second computer, Windows and Linux, and the reading-size inspection. The map of the fixture has a caption (story AC-3: "a map with a caption"; decision 2026-12-24); the converter makes no Typst label from a block id.
