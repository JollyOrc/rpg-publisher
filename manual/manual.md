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

Some examples use the original plugin names. See the [command list](commands.md)
for their RPG Publisher equivalents.

## Finding settings

Use Obsidian **1.13.0 or later on desktop**. Open **Settings → RPG Publisher**.
**Help** opens this manual. **Copy debug info** puts diagnostic information
on your clipboard. Review it before sharing. **About** shows the installed
version and the one-time import record.

Type a field name into Obsidian’s settings search. Choose the result under
the part you want. For example, **Output folder** appears in both Compile
and Cards. Use the back arrow to return to the parent page.

- **Compile** holds the starting file and output paths. Open **Maps** for
  **Map font**. The resolved path follows your draft while you type.
- **Book** holds the preset list and export defaults. **Page → Page setup**
  edits the default margins. Open a preset’s details to see which values
  it overrides. Edit those values in its note. Cover lives in the style panel.
- **Cards** shows readiness and directs you to the first problem. In
  **Titles**, choose a kind and enable **Equal title bars** to reveal its
  two size fields in the page and search.
- **Publish** sets folders, four file name templates and the replacement
  question. Preview a template while typing. **Reset to default** restores
  just that template. See [Publish Game](publish-game.md).
- **Advanced** controls debug logging.

The **More options** control in each compile, book export or card dialog
opens the matching group. Press Enter or leave a text field to save a
valid edit. Closing Settings also saves pending edits. Switches and
selections take effect immediately. In a section reset, **Cancel** has
focus. Press Escape to keep your values.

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
