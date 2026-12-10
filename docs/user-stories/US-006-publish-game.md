# US-006 — Publish Game: one run from the vault to a release folder

**Status:** Ready (G1 2026-12-10) — D7–D11 decided 2026-12-10 (D7 and D8 with the owner's changes)

**As** the author **I want** one command that makes every file of a release
from my game note **so that** a release is complete, named the same way
every time, and ready to upload — and the files I link from my vault are
up to date there too.

Readers of the output: the buyer's PDF viewer and printer (books, cards,
extras), an unzip tool (the zip), the owner (the report, in Obsidian), the
HTML web export (the vault copies, linked from notes).

## The run

1. Read and check the game note (US-005 AC-1, AC-2). Refuse before asking.
2. One confirmation (D8, D10): lists the release folder, whether it exists
   and will be replaced, and every vault copy that will replace a file.
   Buttons `Cancel`, `Publish`, `Publish, don't ask again`; focus on Cancel
   (SCAR-014). With nothing to replace, or with "Ask before replacing" off
   (AC-4), no confirmation.
3. **Compile** with the Compile settings, starting note from `compile.start`,
   writing where Compile writes today (its output folder in the vault — the
   Book part exports vault notes, so the compiled text must be in the vault).
   Before step 4 the run waits until Obsidian's index has the compiled note
   as written (the index's entry for the file matches the file's modified
   time and size), at most 10 s; otherwise books are skipped with the reason
   `compiled note not indexed in time` (closes the SCAR-022 gap; integration
   test: a sentence added to a source note just before publishing is in the
   book PDF).
4. **Books**: for each `books` entry, export the compiled note with that
   preset into `<release>/_build/book/<preset>/` (the `.typ`, assets,
   PDF, encounter sheet, warnings, as O2T writes them).
5. **Cards**: for each `cards` entry, a card run into
   `<release>/_build/cards/`, creature statblocks in the look of
   `cards-preset`.
6. **Extras**: each file copied as is.
7. The **release files** are put into the release folder root under their
   release names (D7); the **vault copies** written (AC-7).
8. The **zip** (AC-6), then the **report** (AC-8) and one notice.

## Acceptance criteria

- **AC-1 (release folder).** `<publish-folder>/<title> <version>/`, e.g.
  `/Users/x/Releases/Lantern Coast/Lantern Coast 1.2.0/`. `<title>` and
  `<version>` lose `/\:*?"<>|` and leading dots (as GCC's names). The
  publish folder must exist; the release folder is created.
- **AC-2 (release names, D7 as decided by the owner).** Names come from
  four templates in Settings → Publish:

  | Template | Default | Placeholders |
  |---|---|---|
  | `releaseBookName` | `<title> <version> - <preset>` | `<title>`, `<version>`, `<preset>` |
  | `releaseCardsName` | `<title> <version> - <deck> cards` | `<title>`, `<version>`, `<deck>` |
  | `vaultBookName` | `<title> - <preset>` | as `releaseBookName` |
  | `vaultCardsName` | `<deck> cards` | as `releaseCardsName` |

  Every placeholder is optional and may stand anywhere, in any order; the
  text between them is the author's. `<deck>` is the entry's `name`, else
  the deck note's name, else the folder's last part. `.pdf` is added; an
  encounter sheet is the book's name + ` - Encounter Sheet`; extras keep
  their file name. Refused when saving the field: an unknown placeholder
  (`<titel>` → `unknown placeholder <titel>; use <title>, <version>,
  <preset>`), a template that is empty or only spaces. Characters
  `/\:*?"<>|` and leading dots are removed from the result (AC-1), runs of
  spaces become one, and spaces at either end go. Non-default examples
  (SCAR-019):

  | Template | Result |
  |---|---|
  | `<version> <title> - <preset>` | `1.2.0 Lantern Coast - A5 Lantern Print.pdf` |
  | `<title> - <preset>` (no version) | `Lantern Coast - A5 Lantern Print.pdf` |
  | `<preset>` | `A5 Lantern Print.pdf` |
  | `<title> <version>` (no preset, two books) | refused at step 1: `books[2]: same file name as books[1] ("Lantern Coast 1.2.0.pdf"); add <preset> to the name template` |
  | vault `<deck> cards <version>` | `Spell Deck cards 1.2.0.pdf` (links then change with each version — the author's choice) |

  With the defaults, for the example game note of US-005:

  | Artefact | Release name |
  |---|---|
  | book, preset `A5 Lantern Print` | `Lantern Coast 1.2.0 - A5 Lantern Print.pdf` |
  | its encounter sheet, if the book has encounters | `Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf` |
  | book, preset `A4 Lantern Screen` | `Lantern Coast 1.2.0 - A4 Lantern Screen.pdf` |
  | cards, deck `[[Spell Deck]]` | `Lantern Coast 1.2.0 - Spell Deck cards.pdf` |
  | cards, folder `Cards/Creatures`, `name: Creatures` | `Lantern Coast 1.2.0 - Creatures cards.pdf` |
  | extra `Character Sheet - Lantern Coast.pdf` | `Character Sheet - Lantern Coast.pdf` (unchanged) |

  Two artefacts with the same release name are refused at step 1 (US-005
  AC-2), never numbered (SCAR-011).
- **AC-3 (`_build`).** Everything the parts write besides the release files
  stays in `<release>/_build/`: Typst sources, assets, each part's own
  warnings file. It is not in the zip.
- **AC-4 (existing release, D8).** If the release folder exists, step 2
  says `Lantern Coast 1.2.0 exists (from 2026-12-10 14:02) and will be
  replaced`. Publish deletes only that release folder's contents and that
  zip, nothing else in the publish folder (other versions stay).
  `Publish, don't ask again` publishes and turns the setting "Ask before
  replacing a release or vault copy" off; it is turned on again in Settings
  → Publish (US-004). While it is off, replacements still happen only after
  the refusals of step 1, and the report's first lines say what was
  replaced (`Replaced: Lantern Coast 1.2.0 from 2026-12-10 14:02; 2 vault
  copies`). This is the one setting a publish run may change (AC-10).
- **AC-5 (failures, D11).** A part that fails (compile error, a preset that
  fails to compile, a card run error) is reported and the other artefacts
  are still made (rule 8). The book exports need the compiled note: if
  Compile fails, books are skipped with that reason. If any artefact
  failed, **no zip** is written and the report's first line says
  `Incomplete: 2 of 6 artefacts failed`. Strict mode of the Book settings
  applies to publish exports as to normal exports.
- **AC-6 (zip).** `<publish-folder>/<title> <version>.zip` holds the release
  files at its root (no `_build`, no folder level), in name order, with a
  fixed file date (rule 7: same input, same zip bytes). Checked by listing
  the zip with the system's `unzip -l` (SCAR-040).
- **AC-7 (vault copies — owner's addition 2026-12-10, D10).** Every file of
  an entry with `vault: true` is **also** written to `vault-folder`, under
  its vault name (AC-2; by default **unversioned**, so links from notes stay
  valid across releases):

  | Artefact | Vault copy name (in `Out/`) |
  |---|---|
  | book, `A5 Lantern Print` | `Lantern Coast - A5 Lantern Print.pdf` |
  | its encounter sheet | `Lantern Coast - A5 Lantern Print - Encounter Sheet.pdf` |
  | cards, `[[Spell Deck]]` | `Spell Deck cards.pdf` (the name GCC writes today) |
  | extra `Character Sheet - Lantern Coast.pdf` | same name |

  - An existing file is replaced after the confirmation of step 2.
  - An extra whose source already **is** that vault copy (the file lives in
    `vault-folder`) is not copied onto itself; the report says `already in
    Out/`.
  - The vault-folder is created if missing (as Compile does).
  - The release folder never goes into the vault (SCAR-J-011's spirit:
    version history stays out of the synced vault); only the current
    vault copies do.
- **AC-8 (report).** `<release>/_build/publish report.md` and the same text
  as the vault note `<vault-folder>/<title> publish report.md` (replaced each
  run): first line complete/incomplete, then one row per artefact — name,
  part, pages, size, warnings count, link to that part's warnings (vault
  links use `obsidian://rpg-publisher-goto` where a line is known).
  Example row: `| Lantern Coast 1.2.0 - A5 Lantern Print.pdf | Book | 212
  pages | 38.4 MB | 3 warnings |`. The notice: `✅ Published Lantern Coast
  1.2.0: 6 files, 5 warnings. Report in Out/.`
- **AC-9 (content, SCAR-015).** The integration test publishes the fixture
  game and checks inside each PDF a known sentence, the fonts and the page
  count, and in the zip the exact file list — not only "no error".
- **AC-10 (nothing else changes, D11).** Publishing leaves every setting as
  it was: the active book preset, `lastExportFolders`, the saved card
  selection, the Compile starting file (test: `data.json` byte-equal before
  and after a publish). Only exception: `publish.confirmReplace` set to off
  by `Publish, don't ask again` (AC-4; test: only that key differs).
- **AC-11 (one at a time, progress, cancel).** One publish at a time, and
  not while a book export or card run is running. Progress in the existing
  progress tab, one line per step; Cancel stops after the current artefact
  and writes the report (incomplete, no zip).
