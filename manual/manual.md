# RPG Publisher — manual

RPG Publisher turns a game written in an Obsidian vault into its published
files: the compiled book text, the book PDFs, the card sheets and extra files
such as character sheets. **Publish Game** makes all of them in one run and
collects them into one versioned release folder and zip.

It is the merge of three plugins, and does everything they did:

| Was | Now the part | Its pages |
|---|---|---|
| Obsidian Vault Compiler | **Compile**: many notes into one book note | [Compile](compile/manual.md) |
| Obsidian2Typst | **Book**: a note into a print-ready PDF | [Book](book/manual.md) |
| Game Card Creator | **Cards**: notes into sheets of game cards | [Cards](cards/manual.md) |

The part pages were written for the old plugins and are kept as they were.
Where they name an old plugin, read the part's name: "Obsidian2Typst" is the
Book part, "the Vault Compiler" the Compile part, "Game Card Creator" the
Cards part. Their settings are all in one tab, **Settings → RPG Publisher**,
under the headings `Compile`, `Book`, `Cards` and `Publish`.

## Start here

- [Commands, menus and the ribbon](commands.md) — every command, with the
  old name it replaces.
- [Publish Game](publish-game.md) — the game note and one run from the vault
  to a release.

## Moving from the three old plugins

1. Install RPG Publisher. While any of the three old plugins is enabled,
   RPG Publisher waits and says which ones to switch off (they register the
   same note blocks).
2. Switch the old plugins off and RPG Publisher on again. It imports their
   settings once and says what it imported.
3. Your notes stay as they are: the same frontmatter keys, note blocks and
   presets folder. Old warnings notes keep their jump links.

The Book part's drawing API for your own vault views (`renderStatblock`,
`renderDetails`) is unchanged; it is now at
`app.plugins.plugins["rpg-publisher"].api` instead of
`app.plugins.plugins["obsidian2typst"].api`. Change that one line in each view
script (see [entries](book/entries.md) and [details](book/details.md)).

## Not available

- The Compile part on mobile: RPG Publisher runs on desktop only.
