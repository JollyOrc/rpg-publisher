# Contributing to RPG Publisher

Thank you for helping. RPG Publisher is a small project with one
maintainer, so the steps below keep things easy for both of us.

## Issues

- **A bug:** open a [GitHub issue](https://github.com/JollyOrc/rpg-publisher/issues)
  with the steps that show it, what you expected and what happened. Paste
  the text of *Copy debug info* (RPG Publisher's settings): it holds the
  versions and settings, nothing from your notes.
- **An idea:** open an issue and describe what you want to do with it.
- Leave out real notes from your vault. A few invented lines that show the
  problem are best.

## Changes

A change starts as an issue, so we can agree on it before you write code.
Pull requests without an issue may wait a long time.

## Build and test

You need Node.js (the version in `.nvmrc`) and npm.

```sh
npm ci
npm run build
```

`npm run build` writes `main.js` and `styles.css` to the repository root;
copy them with `manifest.json` into a test vault's
`.obsidian/plugins/rpg-publisher/`.

The full check, run before every commit:

```sh
npm run typecheck:shell && npm run typecheck:parts
npm run lint && npm run lint:parts
npm run lint:obsidian
npm run build
npm test && npm run test:integration
npm run test:compile && npm run test:compile:integration
npm run test:book && npm run test:book:integration
npm run test:cards && npm run test:cards:integration
```

## How work is done

Each change goes through the same steps: a user story with its acceptance
criteria (`docs/user-stories/`), then the tests, then tickets (GitHub
issues), then the code. What was learned from past mistakes is kept in
`scars/`; `scars/AGENT-RULES.md` describes the process in full. The
[brief](docs/brief.md) explains how the plugin is built.

## Test data

Tests, examples and manual checks use invented data only: invented notes,
names and games. Never put a real vault, or anything copied from one, into
the repository.

## Licence

By contributing you agree that your contribution is published under the
[MIT licence](LICENSE).
