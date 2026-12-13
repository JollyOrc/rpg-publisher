# US-001 — One plugin: everything the three plugins did, under one name

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-10) — D1–D5 decided by the owner 2026-12-10

**As** the author of a game **I want** one plugin that does what the Vault
Compiler, Obsidian2Typst and Game Card Creator did **so that** I install,
update and learn one thing, and my vault keeps working unchanged.

Scope: the shell — name, commands, menus, views, the markers in notes, how
the parts call each other. The compiler is US-002, settings US-003/US-004.

**Rule of this story (SCAR-027):** what users rely on is listed from the
three plugins' contracts (surveyed 2026-12-10: VC 0.30.0, O2T 0.27.2, GCC
0.7.0), and every item is either kept (an AC below) or named as dropped with
its reason. The old plugins' tests come along unchanged where they test
`core/`; they are the regression net (US-002 AC-6).

## Acceptance criteria

- **AC-1 (manifest, D1).** `id: rpg-publisher`, `name: RPG Publisher`,
  `isDesktopOnly: true`, `minAppVersion: 1.6.6` (the highest of the three:
  VC and GCC 1.6.6, O2T 1.5.0). Version starts at `0.1.0`.
- **AC-2 (commands).** Every old command exists with a new id and the same
  behaviour. Names get the part where the old name alone would be unclear in
  one plugin. Obsidian shows them as `RPG Publisher: <name>`.

  | Old id | New id | New name |
  |---|---|---|
  | `obsidian-vault-compiler:compile-vault` | `compile-vault` | Compile vault |
  | `obsidian-vault-compiler:compile-vault-dialog` | `compile-vault-dialog` | Compile vault… |
  | new | `cancel-map-rendering` | Cancel map rendering |
  | `obsidian2typst:export-current-note` | `book-export-current-note` | Export current note as book |
  | `obsidian2typst:export-dialog` | `book-export-dialog` | Export book… |
  | `obsidian2typst:open-style-panel` | `book-open-style-panel` | Open book style panel |
  | `obsidian2typst:check-compiler` | `check-compiler` | Check compiler (developer) |
  | `game-card-creator:create-cards-dialog` | `cards-dialog` | Create cards… |
  | `game-card-creator:create-cards-from-saved-selection` | `cards-from-saved-selection` | Create cards from the saved selection |
  | `game-card-creator:create-cards-from-deck-note` | `cards-from-deck-note` | Create cards from this deck note |
  | — (new, US-006) | `publish-game` | Publish game… |

  Measured 2026-12-10: the owner's vault binds no hotkey to any old command,
  so no hotkey is lost. Other vaults: the manual lists the table above.
- **AC-3 (ribbon, D2).** One ribbon icon `book-open-check`, title "RPG
  Publisher", opens a menu: Publish game…, Compile vault…, Export book…,
  Create cards…, Open book style panel, then the book presets as a checked
  list (as O2T's ribbon menu did). The three old icons (`combine`, `printer`,
  `layout-grid`) are dropped.
- **AC-4 (file and editor menus).** All old items stay, in one menu section
  `rpg-publisher`, with the part as prefix where O2T used "O2T: ":
  - note: "Compile vault from this file", "Compile target…", "Book: Export
    to PDF", "Book: Preview", "Book: Preset for this note…", "Create cards
    from this deck note"; a game note (US-005) also "Publish this game…";
  - any selection: "Create cards";
  - image: "Book: Use as cover";
  - editor line items of O2T (glossary section, table of contents, cover)
    with the prefix "Book: ".
  The conditions for each item (only `.md`, not inside the presets folder,
  exactly one note …) are those of the old plugin, unchanged.
- **AC-5 (views).** View types `rpg-publisher-style-panel` and
  `rpg-publisher-export-progress`. A workspace that still holds an old view
  type shows Obsidian's empty view; reopening it from the command works.
  Dropped: the old view ids (they belonged to the old plugin).
- **AC-6 (markers in notes — unchanged).** The plugin reads and writes the
  same names as before, because notes and compiled books contain them:
  frontmatter `typst-preset`, `typst-break`, `typst-keep`, `compile-folder`,
  `compile-file`; fenced blocks `o2t-entry`, `o2t-details`, `o2t-encounter`,
  `o2t-keep`, `o2t-break` (reading-view processors for the first two and the
  muted line for the last two, as before); `%% keep %%` markers;
  `[!encounter]` callouts; the presets folder default
  `Obsidian2Typst/presets` (changed by US-007 AC-12: new vaults get
  `RPG Publisher/presets`; vaults that used Obsidian2Typst keep theirs). Example: a note compiled by VC 0.30.0 and one
  compiled by RPG Publisher from the same vault are byte-equal
  (contract fixture `vc-o2t-sample.md`, both copies hash-equal).
- **AC-7 (jump links, D3).** New warnings notes link with
  `obsidian://rpg-publisher-goto?file=…&line=…`. The plugin also answers the
  old `obsidian://obsidian2typst-goto?…`, so existing warnings notes (the
  owner's vault has one) keep working.
- **AC-8 (Cards uses Book directly, D4; amended 2026-12-11).** Creature
  cards get their statblock from the Book part inside the plugin, not through
  `app.plugins.plugins['obsidian2typst'].api`. The answer
  (`{ok, prelude, data, files, credit, warnings}` or `{ok:false, reason}`)
  is unchanged; the contract fixture `o2t-statblock-answer.json` becomes an
  internal test. Dropped: the warning `CREATURE_API_UNAVAILABLE` (the Book
  part is always there). **Kept (owner 2026-12-11):** Book's drawing API
  (`renderStatblock`, `renderDetails`, `statblockTypst`, …), unchanged, now
  at `app.plugins.plugins["rpg-publisher"].api` — the premise "no other
  plugin uses it" held for plugins, but three Dataview views in the owner's
  vault call it (statblock, skill details, encounter tracker); each changes
  one line. A publish card run uses the game note's `cards-preset` for the
  statblock look (US-006 step 5); other card runs use the active preset.
- **AC-9 (old plugins enabled at the same time, D5).** On load, if any old
  plugin is enabled in this vault, RPG Publisher registers nothing and shows
  the notice `RPG Publisher is paused: disable Obsidian2Typst, Game Card
  Creator first (they register the same note blocks).` — naming exactly the
  enabled ones. After they are disabled, "Reload app without saving" or
  re-enabling RPG Publisher starts it. *Not measured:* what Obsidian does
  when two plugins register the same code-block language; the pause avoids
  depending on it (SCAR-024).
- **AC-10 (writes).** Every place an old plugin wrote stays the only place
  that part writes (VC: its output file, `warnings_*.md`, `assets/`; O2T: the
  export folder, the warnings note, preset notes after a confirm, the
  `typst-preset` key, `o2t-check.md`; GCC: its output folder). One writer per
  target root, with a text check that no other write call exists (SCAR-033,
  SCAR-017). The plugin never changes the old plugins' files.
- **AC-11 (manual).** One manual with a part per old manual (VC 12 files,
  O2T 15, GCC 8 pages), a front page, and the command table of AC-2. The old
  manuals' contents are moved, not rewritten, in this story.

## Dropped (with reason)

- Running the Vault Compiler on mobile (owner, 2026-12-10).
- The three old ribbon icons (AC-3), view ids (AC-5) and
  `CREATURE_API_UNAVAILABLE` (AC-8). The public API moved, not dropped
  (AC-8, amended 2026-12-11).
