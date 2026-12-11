# User Stories

The source of truth for behaviour. One file per story; update this index when
a story is added or its status changes.

Order of work: US-001 → US-002 → US-003 → US-004 (the merge; after these the
plugin does exactly what the three did), then US-005 → US-006 (Publish Game).

## Index

| Story | Title | Status |
|---|---|---|
| US-001 | One plugin: everything the three plugins did, under one name | Ready (G1 2026-12-10) |
| US-002 | One Typst compiler for books, previews and cards | Ready (G1 2026-12-10) |
| US-003 | Settings carried over from the three plugins | Ready (G1 2026-12-10) |
| US-004 | One settings tab in four parts | Ready (G1 2026-12-10) |
| US-005 | The game note: what a release contains | Ready (G1 2026-12-10) |
| US-006 | Publish Game: one run from the vault to a release folder | Ready (G1 2026-12-10) |
| US-007 | Ready for the community directory | Ready (G1 2026-12-11) |

## Terms (used in every story)

- **Part**: one of the three things the plugin does — *Compile* (was the
  Vault Compiler), *Book* (was Obsidian2Typst), *Cards* (was Game Card
  Creator).
- **Old plugin**: one of `obsidian-vault-compiler`, `obsidian2typst`,
  `game-card-creator`.
- **Game note**: a note whose frontmatter has `rpg-publisher: game` (US-005).
- **Artefact**: one file a publish run produces or collects: the compiled
  text, a book PDF, an encounter-sheet PDF, a card PDF, an extra file.
- **Release folder**: `<publish folder>/<game> <version>/`, outside the vault.
- **Vault copy**: a second copy of an artefact in a folder inside the vault
  (US-006, the owner's addition of 2026-12-10).

All examples use invented names (the *Lantern Coast* game, SCAR-035); the
owner's vault is measured only as numbers.
