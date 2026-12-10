# Open questions — decisions for the owner

**Decided 2026-12-10:** the owner edited D7 and D8, then "yes to all the
answers written in there now". Every row below is the decision. Written into
the stories at G1 (2026-12-10).

| # | Question | Decision | Story |
|---|---|---|---|
| D1 | Plugin id and name | id `rpg-publisher`, name "RPG Publisher" (confirmed 2026-12-10) | US-001 AC-1 |
| D2 | Ribbon | one icon with a menu (Publish game…, Compile…, Export book…, Create cards…, style panel, presets), instead of three icons | US-001 AC-3 |
| D3 | Old jump links `obsidian://obsidian2typst-goto` in existing warnings notes | keep answering them (your vault has one such note) | US-001 AC-7 |
| D4 | Old public API `app.plugins.plugins.obsidian2typst.api` | drop it; only Game Card Creator used it, and that is now inside | US-001 AC-8 |
| D5 | Old plugins still enabled | RPG Publisher pauses with a notice naming them until they are disabled; settings imported once, on first start; old plugins' files never touched (you uninstall them when happy) | US-001 AC-9, US-003 |
| D6 | How a release is described | frontmatter of a game note (`rpg-publisher: game`), example in US-005 | US-005 |
| D7 | File names | Configurable, default for release: `<title> <version> - <preset>.pdf`, `<title> <version> - <deck> cards.pdf`, extras unchanged; each `<..>` part can be optional, order can be swapped; vault copies without the version (see D10) | US-006 AC-2 |
| D8 | Publishing a version that exists | ask, then replace that version only (Cancel is the default, add a "do not ask again" button, that is then the preset that can be cleared in the settings again) | US-006 AC-4 |
| D9 | Creature card look | from `cards-preset` in the game note, else the active book preset (as today) | US-005 |
| D10 | Vault copies (your addition) | per entry `vault: true`; into `vault-folder` (default: the Compile output folder — `Export` in your vault); **unversioned names**, so `Combat cards.pdf` keeps its name and your links stay valid; replaced after the one confirmation; release folders themselves never inside the vault | US-006 AC-7 |
| D11 | When something fails | make everything else, report it, but write **no zip**; publishing never changes your settings (active preset, last folders, card selection) | US-006 AC-5, AC-10 |

Not asked now (later stories): uploads to itch.io / DriveThruRPG; retiring
the old plugins; the community submission; unifying how the three parts'
settings fields save.
