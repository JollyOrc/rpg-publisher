# Tests

`npm test` runs the quick tests (`tests/unit`), `npm run test:integration`
the full ones. Until the code tickets, the quick tests are **red by design**
(their modules do not exist) and the full ones are named todos.

## AC-to-test map (SCAR-003), G2 2026-12-10

| Story | AC | Test | State |
|---|---|---|---|
| US-001 | AC-2, AC-3, AC-7, AC-9 | `tests/unit/us-001-shell.test.ts` (commands, ribbon, jump links, pause) | red until code |
| US-001 | AC-4, AC-6, AC-8, AC-10 | `tests/integration/merge.test.ts` | todo (merge ticket) |
| US-002 | AC-1, AC-2, AC-5, AC-6 | `tests/integration/merge.test.ts` (+ the old suites) | todo (merge ticket) |
| US-003 | AC-3, AC-4, AC-5 | `tests/unit/us-003-004-settings.test.ts` | red until code |
| US-003 | AC-1, AC-2 | `tests/integration/merge.test.ts` | todo |
| US-004 | AC-4 | `tests/unit/us-003-004-settings.test.ts` | red until code |
| US-004 | AC-2, AC-3 | `tests/integration/merge.test.ts` | todo |
| US-005 | D6, AC-1, AC-2 (refusals, defaults) | `tests/unit/us-005-game-note.test.ts` | red until code |
| US-005 | AC-2 (path tables) | `tests/unit/us-005-paths.test.ts` | red until code |
| US-005 | AC-3, AC-4 | integration (publish ticket) | to be written at G3 with the menu code |
| US-006 | AC-2 (names, templates) | `tests/unit/us-006-names.test.ts` | red until code |
| US-006 | AC-1, AC-2, AC-7 (plan, clashes) | `tests/unit/us-006-plan.test.ts` | red until code |
| US-006 | step 2, AC-4, AC-5, AC-7, AC-8, AC-11 | `tests/unit/us-006-run.test.ts` (fake parts) | red until code |
| US-006 | AC-6, step 3 | `tests/unit/us-006-zip-index.test.ts` (`unzip -l/-p/-t`) | red until code |
| US-006 | AC-6, AC-9, AC-10, AC-11, step 3 | `tests/integration/publish.test.ts` | todo (publish ticket) |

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
