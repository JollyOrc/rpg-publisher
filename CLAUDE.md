# CLAUDE.md — RPG Publisher

RPG Publisher is an **Obsidian plugin** (desktop) that merges Obsidian Vault
Compiler, Obsidian2Typst and Game Card Creator and adds **Publish Game**:
one command from a game written in a vault to a versioned release. See
`README.md`; the stories are in `docs/user-stories/`.

## Shared rules

The development process (steps 0 to 4), code style and agent rules are
shared with the sibling plugins:

@scars/AGENT-RULES.md

## Where things are

- `docs/state/*.md` — the working state (rules 9 and 10), git-ignored. Read it first.
- `docs/user-stories/README.md` — the stories, the source of truth for behaviour.
- GitHub issues with the label `ticket` (+ `US-NNN`) — the tickets.
- `docs/technical/architecture.md` (layout, how the parts start, the checks),
  `tests.md` (AC-to-test map), `dependencies.md`, `test-plan.md`.
- `parts/` — the three old plugins, each its whole repository; their own
  `CLAUDE.md`/docs describe them as they were.

## What the shared rules mean here

- Rule 2: the plugin changes the user's notes only where the old parts did
  (US-001 AC-10); publish writes only the release folder, the vault copies
  and the report.
- Test data is invented (*Lantern Coast*); no real notes, names or book text.
- `src/core/**` is pure (lint rule); decisions are made there and tested.

## Quality gate

```bash
npm run typecheck:shell && npm run typecheck:parts   # + npm run typecheck from #5
npm run lint && npm run lint:parts
npm run lint:obsidian   # US-007: the community review's rules, 0 errors
npm run build
npm test && npm run test:integration                 # red by design until #5 / todos
npm run test:compile && npm run test:compile:integration
npm run test:book && npm run test:book:integration
npm run test:cards && npm run test:cards:integration
RPGP_REQUIRE_NATIVE_TYPST=1 npm run test:book:native  # needs Typst 0.14.2 on PATH
```

No known baseline failure: Obsidian2Typst's `us-000-test-build-version`
(#158 C1/C3) is green since 2026-12-12 (US-009 #26: manual check M49 names
Obsidian2Typst's version first). The gate must be green in CI (US-009 AC-8).

## Release

US-009 (#27): every release is built by `.github/workflows/release.yml`
from the tagged commit; nothing is built or uploaded by hand.

1. Local gate green (above), on a clean tree.
2. Release notes `releases/vX.Y.Z.md` with its `**Release date:**` line, and
   the row in `releases/RELEASES.md`.
3. Version `X.Y.Z` in `manifest.json`, `package.json` (and its lockfile
   entry) and a `versions.json` entry `"X.Y.Z": "<minAppVersion>"`.
   `node build/release-check.mjs X.Y.Z <folder with the three built files>`
   must say "ready".
4. One release commit: `git add` of each file by name `&&` `git commit`;
   read `git show --stat` before anything else.
5. The tag `X.Y.Z` (no `v`) and its push, and the push of the commit: only on
   the owner's word.
6. The release workflow runs the gate and build on Linux and the Native Typst
   suites on a Mac with Apple silicon (US-024 AC-6), checks and attests
   `main.js`, `manifest.json`, and `styles.css`, then creates a **draft**
   with those files and the notes. A red run makes no release; fix, and tag
   only a new version. If the Mac job is red with "not acquired by Runner",
   GitHub had no free Mac: re-run the failed job, the tag stays.
   Cross-platform build comparison runs separately when dependencies, build
   tooling or bundled assets change, and can also run on demand.
7. The owner reads the draft and publishes it on GitHub.
8. Download the published `main.js` and compare its SHA-256 with a local
   build of the tag; `gh attestation verify <file> --repo JollyOrc/rpg-publisher`
   for each of the three files. Record both in the release's ticket.

Before the first tag after a change to the workflow: run it by hand
(Actions → Release → Run workflow) and read the run.
