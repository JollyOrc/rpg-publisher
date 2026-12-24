# Publish Game

[Back to the manual](manual.md)

Publish Game makes every file of a release from one note, the **game note**:
it compiles the book text, exports each book preset to PDF, makes the card
sheets, copies the extra files, and puts them all into one versioned release
folder and a zip, with one report. The examples below use an invented game,
*Lantern Coast*.

- [The game note](#the-game-note)
- [Publishing](#publishing)
- [What a release holds](#what-a-release-holds)
- [Copies in the vault](#copies-in-the-vault)
- [Publishing the same version again](#publishing-the-same-version-again)
- [When something fails](#when-something-fails)
- [Settings](#settings)

## The game note

Any note whose frontmatter has `rpg-publisher: game` is a game note:

```yaml
---
rpg-publisher: game
title: Lantern Coast
version: "1.2.0"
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

| Field | Needed | Meaning | Without it |
|---|---|---|---|
| `rpg-publisher` | yes | must be `game` | — |
| `title` | no | the game's name in file names | the note's name |
| `version` | yes | in quotes, e.g. `"1.2.0"`, `"1.2.0-beta"` | — |
| `compile.start` | no | the note the book is compiled from | the Compile setting *starting file* |
| `books` | no | a list; each `preset` (a book preset's name), optional `vault` | no books |
| `cards` | no | a list; each a `deck` (a link to a deck note) **or** a `folder` (all its notes), optional `name`, optional `vault` | no cards |
| `cards-preset` | no | the book preset whose statblock look creature cards use | the active book preset |
| `extras` | no | a list; each `file` (a link to any vault file), optional `vault` | no extras |
| `publish-folder` | no | an absolute folder **outside** the vault for the releases | Settings → Publish → *Publish folder* |
| `vault-folder` | no | a vault folder for the copies in the vault and the publish report | Settings → Publish → *Vault copy folder*, else the Compile output folder |

Write the version in quotes: `version: 1.10` without quotes is a number and
would become `1.1`, so it is refused. A game note needs at least one book,
card entry or extra.

Publishing never changes the game note. To make a new release, raise the
version yourself.

## Publishing

- On the game note: the file menu → **Publish this game…**, or
- the command **Publish game…**: with a game note open it publishes that one;
  otherwise it lists the game notes of the vault (type to filter, Enter to
  choose, Escape to cancel).

Everything in the game note is checked first, and every problem is listed at
once, naming the field, for example `version: required`,
`books[1].preset: no preset "A5 Nope"` or `publish-folder: must be an absolute
folder outside the vault`. Nothing is written until the note is in order.

Every run needs a vault folder, because the publish report is saved there. If
the game note has none and the settings have none either, the notice says
`vault-folder: not set (…)`. If the folder comes from a setting and cannot be
used, the notice names that setting and its value, for example `vault-folder:
the Compile output folder "/Users/x/Desktop/Out" is outside the vault; set a
folder in the game note or Settings → Publish → Vault copy folder`.

The run then shows one line per step in the progress tab: compile, each book,
each card entry, each extra, the release files, the zip, the report. **Cancel**
stops after the current item. At the end one notice sums up, for example
`✅ Published Lantern Coast 1.2.0: 6 files, 8 warnings. Report in Out/.`

The books are made with the compiler chosen under **Book export compiler**; see
[Native Typst for large books](book/native-typst.md). The cards always use the
bundled one.

Only one publish runs at a time, and not while a book export or card run is
running.

## What a release holds

The release folder is `<publish-folder>/<title> <version>/`, for example
`/Users/x/Releases/Lantern Coast/Lantern Coast 1.2.0/`:

| File | From |
|---|---|
| `Lantern Coast 1.2.0 - A5 Lantern Print.pdf` | the book with that preset |
| `Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf` | its encounter sheet, if the book's preset turns the A4 sheet on (also for a book without encounters) |
| `Lantern Coast 1.2.0 - A4 Lantern Screen.pdf` | the second book |
| `Lantern Coast 1.2.0 - Spell Deck cards.pdf` | the deck `[[Spell Deck]]` |
| `Lantern Coast 1.2.0 - Creatures cards.pdf` | the folder `Cards/Creatures`, named `Creatures` |
| `Character Sheet - Lantern Coast.pdf` | the extra, under its own name |
| `_build/` | what the parts write besides (Typst sources, pictures, warnings files) and `publish report.md` |

Next to the folder, `Lantern Coast 1.2.0.zip` holds the release files (not
`_build`), with a fixed date, so the same files give the same zip.

Book PDFs made by Publish Game carry no creation date, for the same reason.
The book settings apply as in a normal export, strict mode included.

## Copies in the vault

An entry with `vault: true` also puts its files into the vault folder, under
names **without the version**, so links from your notes (and from an HTML
export of the vault) stay valid from one release to the next:

| File | Copy in `Out/` |
|---|---|
| the A5 book | `Lantern Coast - A5 Lantern Print.pdf` |
| its encounter sheet | `Lantern Coast - A5 Lantern Print - Encounter Sheet.pdf` |
| the Spell Deck cards | `Spell Deck cards.pdf` |

The report is also written into the vault folder as
`Lantern Coast publish report.md`: its first line says whether the release is
complete, then one row per file with its pages, size, warnings and a link to
the part's warnings file. Release folders never go into the vault.

## Publishing the same version again

If the release folder or a vault copy already exists, one question lists what
will be replaced, for example:

```
Publish Lantern Coast 1.2.0 to /Users/x/Releases/Lantern Coast?
Lantern Coast 1.2.0 exists (from 2026-12-10 14:02) and will be replaced.
Out/Spell Deck cards.pdf will be replaced.
```

The buttons are **Cancel** (chosen when you press Enter or Escape),
**Publish**, and **Publish, don't ask again**. The last one turns off
*Ask before replacing a release or vault copy* in Settings → Publish; turn it
on there to be asked again. Only that release folder and its zip are
replaced; other versions stay.

## When something fails

A part that fails (for example a preset that does not compile) is reported
and the other files are still made. If the compile fails, the books are
skipped. Then **no zip** is written, and the report's first line says, for
example, `Incomplete: 1 of 5 artefacts failed`. After Cancel the report says
what was made; no zip and no vault copies are written.

## Settings

Settings → RPG Publisher → **Publish**:

- **Publish folder** and **Vault copy folder**: the defaults for
  `publish-folder` and `vault-folder`. With *Vault copy folder* empty, the
  Compile output folder is used; it must then be a folder in the vault.
- **Ask before replacing a release or vault copy**: on by default.
- Four **name templates** for the files, each with a live example:

  | Template | Default |
  |---|---|
  | Release book name | `<title> <version> - <preset>` |
  | Release cards name | `<title> <version> - <deck> cards` |
  | Vault copy book name | `<title> - <preset>` |
  | Vault copy cards name | `<deck> cards` |

  `<title>`, `<version>`, `<preset>` (books) and `<deck>` (cards) may stand
  anywhere. Two files that would get the same name are refused before the
  run, with a hint which placeholder to add.
