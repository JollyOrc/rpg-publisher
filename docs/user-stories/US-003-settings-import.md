# US-003 — Settings carried over from the three plugins

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-10) — D5 decided 2026-12-10

**As** the author **I want** my settings from the three old plugins to be
there when RPG Publisher first starts **so that** nothing needs setting up
again.

## Acceptance criteria

- **AC-1 (once, on first start).** When RPG Publisher's own `data.json` does
  not exist, it reads, if present, each of
  `<config>/plugins/obsidian-vault-compiler/data.json`,
  `<config>/plugins/obsidian2typst/data.json`,
  `<config>/plugins/game-card-creator/data.json`
  (`<config>` = `app.vault.configDir`), and writes its own `data.json` with
  the parts `compile`, `book`, `cards`, `publish` and an `imported` record.
  It never imports again, even if an old file changes later.
- **AC-2 (read only).** The old files are never changed, moved or deleted
  (checked by checksum in the test, SCAR-018). GCC's
  `data-before-settings-screen.json` is not read.
- **AC-3 (mapping).** Each old file's keys go unchanged under its part;
  types are checked with the old plugin's own reader (VC's settings
  defaults, O2T `settings/data.ts` incl. `schemaVersion` 1, GCC
  `settings-file.ts`). Example with invented values:

  | Old | Key | Value | New |
  |---|---|---|---|
  | VC | `outputFolder` | `Out` | `compile.outputFolder` = `Out` |
  | VC | `entryMarkerKeys` | `grit, attacks` | `compile.entryMarkerKeys` = same |
  | O2T | `activePreset` | `A5 Lantern` | `book.activePreset` = same |
  | O2T | `lastExportFolders` | `{"A5 Lantern": "/Users/x/Desktop/LC"}` | `book.lastExportFolders` = same |
  | GCC | `kindRules` | `[{"folder": "Cards/Spells", "kind": "spell"}]` | `cards.kindRules` = same |
  | GCC | `outputFolder` | `/Users/x/Vaults/LC/Out` | `cards.outputFolder` = same |

  Book presets are notes in the vault (`Obsidian2Typst/presets` by default)
  and are not copied: `book.presetsFolder` points at the same folder, so the
  presets are simply there. (US-007 AC-12: the new default is
  `RPG Publisher/presets`; a vault holding `Obsidian2Typst/presets` keeps
  it when the old data.json does not name a folder.)
- **AC-4 (each case).**
  - no old file → that part gets its defaults, `imported.<part>: "none"`;
  - a valid file → imported, `imported.<part>: "<old id> <version from its manifest.json>"`;
  - an unreadable or invalid file → that part gets its defaults,
    `imported.<part>: "failed: <reason>"`, and the notice says so;
  - keys the old reader ignores → listed in the notice, not imported.
  One notice after the import, e.g. `RPG Publisher imported settings:
  Compile from Obsidian Vault Compiler 0.30.0, Book from Obsidian2Typst
  0.27.2, Cards: none found.`
- **AC-5 (shown).** The settings tab (US-004) shows the `imported` record
  under "About", with the date.
- **AC-6 (paths still valid).** Imported folders are checked with each
  part's own path rules when used, not at import (a folder that disappeared
  later is refused at the run, as before).
