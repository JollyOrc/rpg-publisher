# US-004 — One settings tab in four parts

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-10)

**As** the author **I want** one settings tab **so that** I find every
setting in one place, in the same groups I know.

## Acceptance criteria

- **AC-1 (layout).** One tab "RPG Publisher". At the top: "Help: the
  manual", "Copy debug info" (versions, the new `data.json`, enabled
  plugins; nothing sent), and "About" with the import record (US-003 AC-5).
  Below, four headings, each holding the old plugin's sections unchanged and
  collapsible as before:
  - **Compile** — Compile, Maps, Headings, Entry data (from VC);
  - **Book** — Page, Text, Book, Presets, Export, Cover (from O2T);
  - **Cards** — Output, Which note is which card, Note properties, Page and
    text size, Titles (from GCC), and its "Ready / Not ready" line;
  - **Publish** — the publish defaults of US-006: publish folder
    (`publishFolder`, default empty = must be set here or in the game
    note), vault-copy folder (`vaultFolder`, default empty = the Compile
    output folder), the four name templates (US-006 AC-2, each with a live
    example under the field, e.g. `→ Lantern Coast 1.2.0 - A5 Lantern
    Print.pdf`, and "Reset to default"), and the toggle "Ask before
    replacing a release or vault copy" (`confirmReplace`, default on; turned
    off by "Publish, don't ask again", US-006 AC-4). Fields save on Enter or
    leaving the field, as VC and O2T do.
- **AC-2 (behaviour kept per part).** Each part keeps how its fields save
  (VC and O2T: on Enter or leaving the field; GCC: on change), its section
  reset with the Cancel-first confirmation, and its dialogs. Unifying these
  is a later story, not this one (SCAR-027: users rely on them as they are).
- **AC-3 (deep links).** "More options" in the compile, export and card
  dialogs opens the tab scrolled to that part's heading.
- **AC-4 (one store).** All parts save into the one `data.json` under their
  part key; a part's save never rewrites another part's keys (test: change a
  Cards field, the Compile and Book keys are byte-equal before and after).
