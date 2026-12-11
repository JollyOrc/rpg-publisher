# RPG Publisher — the brief (2026-12-10)

The owner's brief and the plan of the first round, kept as written; the
user-facing description is the [README](../README.md).

An Obsidian plugin (desktop only) that turns a game written in a vault into
its published files: the compiled book text, the book PDFs, the card sheets
and extra files such as character sheets, collected into one versioned
release by one command, **Publish Game**.

It replaces three plugins by the same author and keeps everything they do:

| Was | Becomes the part | Last version merged |
|---|---|---|
| Obsidian Vault Compiler (`obsidian-vault-compiler`) | Compile | 0.30.0 |
| Obsidian2Typst (`obsidian2typst`) | Book | 0.27.2 |
| Game Card Creator (`game-card-creator`) | Cards | 0.7.0 |

## Brief (owner, 2026-12-10)

- **Why:** one install, one Typst compiler instead of two copies, one step
  from vault to release; later uploads to itch.io and DriveThruRPG. Replaces
  the plan to rename the three plugins for the community list.
- **What (this round, steps 1–3 of the proposal):**
  1. the three plugins merged into one, everything they do kept, settings
     imported;
  2. a *game note* that describes a release;
  3. *Publish Game*: compile → books → cards → extras → one versioned
     release folder and zip, with one warnings report — and, for every
     artefact, the option to have it **also** in a vault folder (the owner's
     `Export` folder), so the HTML web export can link to it.
- **Not now:** uploads (itch.io via butler, DriveThruRPG), retiring the old
  plugins, the community submission.
- **Accepted loss:** the Vault Compiler no longer runs on mobile (owner,
  2026-12-10: "I'm not using it there anyway").

Proposal and estimate: the owner's notes (Proposal 2026-12-10).

## Status

Stories US-001 … US-006 **Ready** (G1, 2026-12-10; decisions in
[OPEN-QUESTIONS.md](OPEN-QUESTIONS.md)). Tests written (G2):
[technical/tests.md](technical/tests.md). Tickets (G3) are the
GitHub issues with the label `ticket`, in this order of work:

| Issue | Ticket | Gate after it |
|---|---|---|
| #1 | Bring the three code bases into one repository and one build | old suites green, build green |
| #2 | The shell: commands, ribbon menu, menus, views, jump links, pause | + `us-001-shell` |
| #3 | Settings: import once, one store, one tab | + `us-003-004-settings` |
| #4 | One Typst compiler | + same-output checks; manual check M1 |
| #5 | Publish core | **whole tree green** (SCAR-044) |
| #6 | Publish Game in the plugin | + publish integration; manual check M2 |
| #7 | One manual; Cards using Book directly | release candidate |

#1–#7 done 2026-12-11; US-007 (community directory) is #8–#12.
