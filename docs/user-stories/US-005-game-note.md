# US-005 — The game note: what a release contains

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-10) — D6, D7, D9, D10 decided 2026-12-10
**Amended:** 2026-12-24 AC-5 (#113: the refusal of an empty or inherited `vault-folder` names the setting; owner's decisions 2026-12-24; done 2026-12-24, M29 not run; released in 1.5.1)

**As** the author **I want** to describe a release once, in a note, **so
that** Publish Game (US-006) produces the same set of files every time and I
change a release by editing text.

## The format (D6)

A game note is any note whose frontmatter has `rpg-publisher: game`. Example
(invented game *Lantern Coast*):

```yaml
---
rpg-publisher: game
title: Lantern Coast
version: 1.2.0
compile:
  start: "[[Lantern Coast Book]]"
books:
  - preset: A5 Lantern Print
    vault: true
  - preset: A4 Lantern Screen
cards:
  - deck: "[[Spell Deck]]"
    vault: true
  - folder: Cards/Creatures
    name: Creatures
cards-preset: A5 Lantern Print
extras:
  - file: "[[Character Sheet - Lantern Coast.pdf]]"
publish-folder: /Users/x/Releases/Lantern Coast
vault-folder: Out
---
```

| Field | Required | Meaning | Default |
|---|---|---|---|
| `rpg-publisher` | yes | must be `game` | — |
| `title` | no | the game's name in file names | the note's name |
| `version` | yes | text, e.g. `1.2.0`, `1.2.0-beta` | — |
| `compile.start` | no | the starting note of the compile (link or path) | Compile setting `startingFile` |
| `books` | no | list; each `preset` (a book preset's name), optional `vault` | none |
| `cards` | no | list; each `deck` (a link to a deck note) **or** `folder` (vault folder, all its notes as for "Create cards" on a folder), optional `name`, optional `vault` | none |
| `cards-preset` | no | the book preset whose statblock look creature cards use (D9) | the active book preset |
| `extras` | no | list; each `file` (a link to any vault file), optional `vault` | none |
| `publish-folder` | no | absolute folder outside the vault where releases go | Publish setting `publishFolder` |
| `vault-folder` | no | vault folder for vault copies | Publish setting `vaultFolder`, which defaults to the Compile output folder |

`vault: true` on an entry asks for a vault copy of each file that entry
produces (US-006 AC-7); default `false`. A note with no `books`, `cards` or
`extras` is refused ("nothing to publish").

## Acceptance criteria

- **AC-1 (reading).** The fields are read from the file's text (as VC reads
  `compile-folder`, not from the metadata cache, SCAR-022), once, when
  Publish Game starts, and all checks of AC-2 run before anything is asked
  or written (SCAR-033).
  *Amended 2026-12-17 (#98): names compare in Unicode NFC (Compile US-3.1
  "Unicode forms"). A link (`compile.start`, a deck, an extra file) that
  Obsidian's own lookup does not find is looked up again among the vault's
  files with `é` precomposed and `e` + U+0301 as one name, case ignored, the
  exact spelling first, then the smallest path; the path used is the one the
  vault stores. A preset name (`books[].preset`) compares in NFC too. Not
  changed: a `folder` (a vault folder named in the other form is still
  "no folder"; not measured in Obsidian).*
- **AC-2 (refusals, each with the field in the message).** Examples:

  | Input | Result |
  |---|---|
  | no `version` | `version: required` |
  | `version: 1.2` or `1.10` (a YAML number) | refused: `version: write it in quotes ("1.10"), a number loses digits` — a YAML number turns `1.10` into `1.1`, so numbers are never accepted (G1 2026-12-10, closes the SCAR-024 gap) |
  | `books: - preset: A5 Nope` | `books[1].preset: no preset "A5 Nope"` |
  | `cards: - deck: "[[Gone]]"` | `cards[1].deck: no note "Gone"` |
  | `cards: - deck: … folder: …` | `cards[1]: deck or folder, not both` |
| a cards entry with neither | `cards[1]: deck or folder needed` |
| `folder: Cards/Gone` | `cards[1].folder: no folder "Cards/Gone"` |
| `cards-preset: Nope` | `cards-preset: no preset "Nope"` |
| `compile.start: "[[Gone Book]]"` | `compile.start: no note "Gone Book"` |
| `books: A5` (not a list) | `books: must be a list` |
| `vault: yes` | `cards[1].vault: true or false` |
| broken YAML | `frontmatter: <the parser's first line>` |
| no books, cards or extras | `nothing to publish (no books, cards or extras)` |
  | two cards entries giving the same file name | `cards[2]: same file name as cards[1] ("Lantern Coast 1.2.0 - Spell Deck cards.pdf"); set name:` (more clash cases in US-006 AC-2) |
  | `extras: - file: "[[Map.png]]"`, file missing | `extras[1].file: no file "Map.png"` |
  | `publish-folder: Releases` (relative) | `publish-folder: must be an absolute folder outside the vault` |
  | `publish-folder` inside the vault | same refusal |
  | `vault-folder: ../x`, `~`, `.obsidian/…`, absolute | `vault-folder: must be a folder inside the vault` |
  | `vault-folder: Out`, the Compile output folder | allowed (the owner's case: `Export`) |

  All problems are reported at once, in the order of the fields above.
  `vault-folder: ~` is YAML for "empty", so the default applies (G2).

  Full path table (SCAR-033), vault at `/Users/x/Vaults/LC`, config folder
  `.obsidian`. Paths are normalised (`.`/`..` resolved, trailing `/` dropped)
  **before** they are checked; "inside" is decided by whole path segments.

  `publish-folder` (game note, else the setting `publishFolder`):

  | Value | Result |
  |---|---|
  | empty in note and setting | `publish-folder: not set (game note or Settings → Publish)` |
  | `/Users/x/Releases/LC` | ok |
  | `/Users/x/Releases/LC/` | ok, same as without `/` |
  | `/Users/x/Releases/nope` (missing) | `publish-folder: folder does not exist` |
  | `/Users/x/Releases/LC/notes.txt` (a file) | `publish-folder: is a file` |
  | `Releases` | `publish-folder: must be an absolute folder outside the vault` |
  | `~/Releases` | same refusal (no `~` expansion; write the full path) |
  | `/Users/x/Vaults/LC` (the vault) | same refusal |
  | `/Users/x/Vaults/LC/Out` | same refusal |
  | `/Users/x/Vaults/LC/.obsidian/x` | same refusal |
  | `/Users/x/Releases/../Vaults/LC/Out` | normalised into the vault → same refusal |
  | `/Users/x/Vaults/LC-releases` (sibling, same name start) | ok |
  | `C:\Releases\LC` on Windows | ok; `\` is a separator on Windows only |
  | `/Users/x/Rel\eases` on macOS | `publish-folder: use / between folders` |

  `vault-folder` (game note, else `vaultFolder`, else the Compile output
  folder):

  | Value | Result |
  |---|---|
  | empty everywhere, Compile output folder `Export` | `Export` |
  | `Out` / `Out/` | `Out` |
  | `Out/Handouts` (missing) | ok, created at step 7 |
  | `Out/../Cards` or `../x` | `vault-folder: must be a folder inside the vault` (any `..` refused, not resolved) |
  | `/Out`, `/Users/x/Vaults/LC/Out` | same refusal (write it relative: `Out`) |
  | `~`, `~/Out` | same refusal |
  | `.obsidian`, `.obsidian/x` (the config folder, from `configDir`) | same refusal |
  | `.` or a value that ends at the vault root | `vault-folder: name a folder, not the vault root` |
  | `Out/Map.png` (an existing file) | `vault-folder: is a file` |
  | `Out\Sub` on Windows / macOS | `Out/Sub` / `vault-folder: use / between folders` |

  Non-default examples (SCAR-019): setting `vaultFolder: Handouts`, game
  note without `vault-folder` → copies go to `Handouts/`; the same game
  note with `vault-folder: Out` → `Out/`, the setting is ignored for this
  game. Setting `publishFolder: /Users/x/Releases`, game note
  `publish-folder: /Users/x/Desktop/Test` → the release goes to
  `/Users/x/Desktop/Test/Lantern Coast 1.2.0/`.
- **AC-3 (menu).** A note that is a game note gets "Publish this game…" in
  the file menu; the command "Publish game…" uses the active note if it is a
  game note, otherwise asks for one with a list of all game notes in the
  vault (fuzzy suggest, Enter chooses, Escape cancels, SCAR-013).
- **AC-4 (no writes to the game note).** Publishing never changes the game
  note (no "last published" field); the version is raised by the author.
- **AC-5 (whose value is refused; owner D1 and D2, 2026-12-24, #113).** The
  vault folder comes from the game note, else from Settings → Publish →
  *Vault copy folder*, else from the Compile output folder. A refusal says
  which of them it is about. Only texts change: what is accepted, what is
  refused, the order of the fallback and the folder used stay as in AC-2.
  1. **Nothing set** (all three empty; the fresh install):
     `vault-folder: not set (game note or Settings → Publish → Vault copy folder); the publish report is saved there`.
  2. **The value stands in the game note:** the texts of AC-2, unchanged.
  3. **The value is inherited from a setting:**
     `vault-folder: <source> "<value>" <reason>; set a folder in the game note or Settings → Publish → Vault copy folder`.
     `<source>` is `the setting Vault copy folder` or
     `the Compile output folder`; `<value>` is the setting as written,
     without spaces around it; `<reason>` is the first that applies:

     | Value of the setting | `<reason>` |
     |---|---|
     | has `\` (not on Windows) | `uses \, not / between folders` |
     | starts with `~` | `starts with ~` |
     | only `/`, `.` or a mix of them (`/`, `.`, `./`) | `is the vault root` |
     | an absolute path in the vault | `is an absolute path; it must start from the vault root` |
     | any other absolute path | `is outside the vault` |
     | has a `..` part | `has ".." in it` |
     | the config folder or a folder in it | `is in Obsidian's config folder` |
     | an existing file | `is a file` |

  4. The notice still lists every problem at once, one per line, in the order
     of the fields (AC-2); the text of `publish-folder` does not change.

  Examples (vault `/Users/x/Vaults/LC`, macOS, `vault-folder` not in the game
  note unless it says so):

  | Vault copy folder | Compile output folder | Line in the notice |
  |---|---|---|
  | empty | empty | the text of item 1 (before: `vault-folder: name a folder, not the vault root`) |
  | empty | `/Users/x/Desktop/Out` | `vault-folder: the Compile output folder "/Users/x/Desktop/Out" is outside the vault; set a folder in the game note or Settings → Publish → Vault copy folder` (before: `vault-folder: must be a folder inside the vault`) |
  | empty | `~/Out` | `vault-folder: the Compile output folder "~/Out" starts with ~; set a folder in …` |
  | `/Users/x/Vaults/LC/Out` | `Export` | `vault-folder: the setting Vault copy folder "/Users/x/Vaults/LC/Out" is an absolute path; it must start from the vault root; set a folder in …` |
  | `.` | `Export` | `vault-folder: the setting Vault copy folder "." is the vault root; set a folder in …` |
  | empty | `Export` | none: the folder is `Export` |
  | any | any; the game note says `vault-folder: .` | `vault-folder: name a folder, not the vault root` (as before) |

  With `publish-folder` empty too, a fresh install shows two lines: the
  `not set` line of `publish-folder` (AC-2), then the text of item 1.

## Notes

- **#113 G0 (2026-12-24, measured with the plugin's own check and default
  settings):** a fresh install was told not to name the vault root, although
  nobody had; a Compile output folder outside the vault, which Compile
  allows, was refused as if it stood in the game note. Both since 1.0.0.
- **The folder stays required (owner, 2026-12-24):** the publish report is
  written there on every run (US-006 AC-8), also when nothing has
  `vault: true`. Making it optional was offered and not chosen.
- **Users of today's texts (SCAR-027, #113):** `tests/unit/us-005-paths.test.ts`
  (l. 210–217: all empty → the vault-root text), the table of AC-2 (its rows
  are the texts for a value in the game note), `manual/publish-game.md`
  (the `vault-folder` row and *Settings*).
