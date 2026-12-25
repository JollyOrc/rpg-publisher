# User Stories

The source of truth for behaviour. One file per story; update this index when
a story is added or its status changes.

Order of work: US-001 → US-002 → US-003 → US-004 (the merge; after these the
plugin does exactly what the three did), then US-005 → US-006 (Publish Game).

## Index

| Story | Title | Status |
|---|---|---|
| US-001 | One plugin: everything the three plugins did, under one name | Done (1.0.0, 2026-12-11) |
| US-002 | One Typst compiler for books, previews and cards | Done (1.0.0, 2026-12-11) |
| US-003 | Settings carried over from the three plugins | Done (1.0.0, 2026-12-11) |
| US-004 | One settings tab in four parts | Done (1.0.0, 2026-12-11) |
| US-005 | The game note: what a release contains | Done (1.0.0, 2026-12-11); AC-5 (whose vault folder is refused, #113) done 2026-12-24, M29 not run, released in 1.5.1 |
| US-006 | Publish Game: one run from the vault to a release folder | Done (1.0.0, 2026-12-11) |
| US-007 | Ready for the community directory | Done (1.0.0, 2026-12-11) |
| US-008 | Statblocks for other game systems | Done (1.1.0, 2026-12-12, #19–#24, M5) |
| US-009 | Reproducible, attested releases | Done (1.1.0, 2026-12-12, #25–#28) |
| US-010 | Book's views ready for pop-out windows (#15) | Done (1.1.1, 2026-12-12, #29–#32) |
| US-011 | What the plugin does, said plainly; a contributing guide (#18) | Done (1.2.0, 2026-12-12, #34) |
| US-012 | Find RPG Publisher settings in Obsidian (#16) | Done (1.2.0, 2026-12-12, #35–#39) |
| US-013 | Book export errors point to Markdown (#46) | Done (1.3.0, 2026-12-14) |
| US-014 | Report Typst variable-font warnings (#45) | Done (1.3.0, 2026-12-14) |
| US-015 | Resolve wiki block links in compiled Markdown (#42) | Done (1.3.0, 2026-12-14) |
| US-016 | Keep sized images within their containers (#43) | Done (1.3.0, 2026-12-14) |
| US-017 | Keep a preceding paragraph with its callout (#44) | Done (1.3.0, 2026-12-14); AC-5 (title with its first picture, #116) done 2026-12-23, released in 1.5.1 |
| US-018 | Two-column sections (#40) | Done (1.4.0, 2026-12-15, #58–#63, M12) |
| US-019 | Full-page and full-bleed pictures (#48) | Done (1.4.0, 2026-12-16, #64–#70, M13) |
| US-020 | [Wide tables across a spread](US-020-wide-tables-across-a-spread.md) (#41) | Done (1.4.0, 2026-12-16, #71–#74, M14) |
| US-021 | [Book decoration](US-021-book-decoration.md) (#49) | Done (1.4.0, 2026-12-16, #75–#81, M15); AC-8 (#99, 2026-12-20, M18), released in 1.5.0; AC-9 (#100, 2026-12-21, M21), released in 1.5.0; AC-10 (#101 first step, 2026-12-21, M22), released in 1.5.0; AC-11 (#106, 2026-12-22, M23), released in 1.5.0 |
| US-022 | [Book matter from notes](US-022-book-matter-from-notes.md) (#47) | Done (1.4.0, 2026-12-17, #87–#94, M16); AC-11 repair implemented (#104, 2026-12-20); G4 complete (M19 passed); AC-12 implemented (#105, G4 complete, M20 passed); #102–#105 released in 1.5.0 |
| US-023 | [Configurable header and footer](US-023-configurable-header-and-footer.md) (#107) | Done (1.5.0, 2026-12-22, #108–#112, M24); AC-9 *Copied once* (sizes before bytes, #115) and AC-6 *Beside the centre* (#114) done 2026-12-24, released in 1.5.1 |
| US-024 | [Native Typst for Book exports](US-024-native-typst-for-book-exports.md) (#120) | Built and checked on Macs with Apple silicon (M30, 2026-12-24), released in 1.6.0 (2026-12-25); Windows, Linux and Intel Macs deferred |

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
