# RPG Publisher

Turns a tabletop roleplaying game written in your Obsidian vault into its
published files: the compiled book text, print-ready book PDFs, sheets of game
cards, and extra files such as character sheets. **Publish Game** makes all of
them in one run and collects them into one versioned release folder and zip.

Requires Obsidian **1.13.0 or later** on desktop.

The project is the result of an exercise in vibe coding. None of the code here
is handcrafted, but instead completely written by Claude and ChatGPT. You can
check the tickets and user stories though, to learn what the code is supposed
to do, and how the tests verify this.

## What it does

- **Compile** many notes into one book note, following the links of a
  starting note, with chapters, headings and maps tidied for print.
- **Book**: turn a note into a print-ready PDF with presets for page size,
  fonts, colours, statblocks and detail boxes, with a live preview. Built on
  the [Typst](https://typst.app) typesetting engine, which is bundled. For very
  large books, a Mac with Apple silicon can use
  [its own Typst](manual/book/native-typst.md) instead.
- **Cards**: make sheets of game cards (spells, skills, creatures) from your
  notes or from a deck note.
- **Publish Game**: one note describes a release (its version, which book
  presets, which card decks, which extra files). One command makes every file,
  writes the release folder, a zip and a report, and can put copies into a
  vault folder so your notes can link to them.

## Getting started

1. Install RPG Publisher from Community plugins and enable it.
2. Open **Settings → RPG Publisher**. The settings are grouped under Compile,
   Book, Cards, Publish and Advanced. Search for a field such as **Map font**
   to open its editor directly. See [Finding settings](manual/manual.md#finding-settings).
3. Read the [manual](manual/manual.md), then [Publish Game](manual/publish-game.md)
   for the game note and a first release.

### Moving from Obsidian Vault Compiler, Obsidian2Typst or Game Card Creator

RPG Publisher is the merge of these three plugins by the same author and does
everything they did. Switch the old plugins off and RPG Publisher on: it
imports their settings once and says what it imported. Your notes, frontmatter
keys and presets stay as they are. Details:
[Moving from the three old plugins](manual/manual.md#moving-from-the-three-old-plugins).

## Privacy and files

- **Files outside your vault.** RPG Publisher writes files outside the vault
  only where you tell it to: the release folder of Publish Game, and any export
  or card folder you choose outside the vault. Publish Game replaces only an
  earlier run of the same version, and asks first (unless you switched the
  question off). This uses Node's file system access, which is why the plugin is
  desktop only.
- **Files inside your vault.** It writes the compiled book note, warnings
  notes, the publish report and the vault copies you ask for, in the folders
  you set. It changes your own notes only where a command says so.
- **Network.** RPG Publisher sends nothing. The only download: when a map is
  compiled with a font that your own CSS (a theme or snippet) loads from the
  web, that font file is fetched so it can be embedded in the map. This is
  the plugin's only network call. The Typst compiler has download code of
  its own; it is never used, because the plugin hands it the files it
  carries.
- **External program.** On a Mac with Apple silicon you can let Book exports
  use a Typst program that you installed yourself
  ([Native Typst](manual/book/native-typst.md)). This is off by default. The
  plugin runs only the file you chose, and only to check its version and to
  make a book. It never installs or updates Typst. The program works on
  copies of the book's text, pictures and fonts in a temporary folder, which
  is removed afterwards. Requests by Typst to download packages are
  refused on your computer. That is a setting for Typst, not a sandbox: a
  program that is not Typst could do anything your user account can, so
  choose only the official file.
- **No telemetry, no ads, no account, no payment.** *Copy debug info* in the
  settings copies versions and settings to your clipboard; nothing is sent.
  The plugin only writes to the clipboard and never reads it.
- **List of vault files.** It lists your vault's files to find the notes
  and images a game note links to, and to offer notes and images in its
  dialogs. The list stays on your computer.
- **WebAssembly.** It carries two WebAssembly modules from the
  [typst.ts](https://github.com/Myriad-Dreamin/typst.ts) project, licence
  Apache-2.0, version 0.7.0: the Typst compiler
  (`@myriaddreamin/typst-ts-web-compiler`) and the page renderer of the
  preview (`@myriaddreamin/typst-ts-renderer`). Both are built into
  `main.js` and run only on your computer.
- **Code generated at run time.** The Scorecard's `new Function` comes
  from the compiler's generated glue code (wasm-bindgen), not from RPG
  Publisher's own code. Nothing is downloaded and run.
- **Base64.** Base64 unpacks the compiler and the fonts built into
  `main.js`, and embeds fonts and map drawings when maps are compiled. It
  hides nothing.
- **Size.** The plugin is large (about 18 MB) because it carries the Typst
  compiler and the fonts it needs to typeset offline.
- **Obsidian Sync.** Its `main.js` is larger than the 5 MB file limit of the
  Sync Standard plan, so Sync Standard does not copy the plugin to your other
  computers. If it is missing or does not load on another computer, install
  it there from Community plugins. Sync Plus is not affected.

## Support and source

- Help: the [manual](manual/manual.md).
- Problems and ideas: [GitHub issues](https://github.com/JollyOrc/rpg-publisher/issues).
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).
- Licence: [MIT](LICENSE). Third-party components and their licences:
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- How it was built and tested: [docs/](docs/), starting with the
  [brief](docs/brief.md) and the [user stories](docs/user-stories/README.md).
