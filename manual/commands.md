# Commands, menus and the ribbon

[Back to the manual](manual.md)

## Commands

Obsidian shows them in the command palette as `RPG Publisher: <name>`. Every
command of the three old plugins is here, with the same behaviour under a new
id. Hotkeys bound to the old ids must be bound again.

| Name | Id | Was |
|---|---|---|
| Publish game… | `publish-game` | new |
| Compile vault | `compile-vault` | `obsidian-vault-compiler:compile-vault` |
| Compile vault… | `compile-vault-dialog` | `obsidian-vault-compiler:compile-vault-dialog` |
| Cancel map rendering | `cancel-map-rendering` | new |
| Export current note as book | `book-export-current-note` | `obsidian2typst:export-current-note` |
| Export book… | `book-export-dialog` | `obsidian2typst:export-dialog` |
| Open book style panel | `book-open-style-panel` | `obsidian2typst:open-style-panel` |
| Check compiler (developer) | `check-compiler` | `obsidian2typst:check-compiler` |
| Create cards… | `cards-dialog` | `game-card-creator:create-cards-dialog` |
| Create cards from the saved selection | `cards-from-saved-selection` | `game-card-creator:create-cards-from-saved-selection` |
| Create cards from this deck note | `cards-from-deck-note` | `game-card-creator:create-cards-from-deck-note` |

**Cancel map rendering** appears while Compile is rendering maps. It skips
the remaining maps in active compiles and finishes the Markdown with a
placeholder for each skipped map.

## The ribbon

One icon, **RPG Publisher**, opens a menu: Publish game…, Compile vault…,
Export book…, Create cards…, Open book style panel, then the book presets as
a checked list (click one to make it the active preset).

## File and editor menus

The items of the old plugins, together in one section:

- on a note: Compile vault from this file, Compile target…, Book: Export to
  PDF, Book: Preview, Book: Preset for this note…, Create cards from this
  deck note; on a game note also **Publish this game…**;
- on a selection of files and folders: Create cards;
- on an image: Book: Use as cover;
- in the editor: the Book items for the glossary section, the table of
  contents and the cover.

Each item shows where the old plugin showed it.
