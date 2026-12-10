# US-046 — Contract samples shared with the sibling plugins

**Status:** Ready (2026-12-02; the author: copied samples plus a hash check)
**Introduced:** —
**Implemented:** —
**Supersedes:** —

Written for the plugin review of 2026-12-02 (contract guards between the
plugins). Two contracts cross this plugin's border:

- **Vault Compiler → this plugin:** the `o2t-entry`, `o2t-details` and
  `o2t-encounter` blocks of the compiled book. Their format is this plugin's
  (US-030, US-038, US-043; `docs/technical/entry-block.md`). The Vault
  Compiler keeps a sample of what it really writes (its US-9.7).
- **This plugin → Game Card Creator:** the answer of `api.statblockTypst`
  (US-039). Its format is written in the reader's story, Game Card Creator
  US-004 AC-3.

**Today (checked 2026-12-02):** no test here reads the Vault Compiler's real
output; the block tests write the blocks by hand. Game Card Creator's test
copy of the statblock answer was taken from 0.15.2; compared with today's
answer for the same input, `data` and `credit` are equal and the `prelude`
differs (US-044's filled band). Nothing noticed the difference.

---

## Story

**As** the author of the book,
**I want** each contract between the plugins kept as one real sample that the
writer's tests regenerate and the reader's tests read,
**so that** a change on either side fails a test before it reaches the book or
the cards.

---

## Acceptance criteria

- **AC-1 The Vault Compiler's sample is read.**
  `tests/fixtures/contract/vc-o2t-sample.md` is a byte-identical copy of the
  Vault Compiler's file of the same path (its US-9.7). Converted as a book
  is — US-030's example `entries` with its icon files present, a `details`
  group with the items `pace` (label for `brisk`: `Brisk`) and `kind` (label
  for `craft`: `Craft`), and `Creatures` an entries chapter (US-031) — it
  gives **no warnings**, one statblock (`Fen Hare`), one details row (`Brisk`, `Craft`)
  and one encounter list whose rows are `Fen Hare` (2, with its statblock
  data) and `Lost Pilgrim` (1).
- **AC-2 The statblock answer is kept.**
  `tests/fixtures/contract/o2t-statblock-answer.json` is the answer of
  `api.statblockTypst` for US-039's Fen Hare example (the input of
  `tests/support/us-039-answer-cli.ts`), written as JSON with two-space
  indentation; each file's bytes are written as `{"base64": "…"}`. A test
  computes the answer and compares it with the file, byte for byte. Game Card
  Creator keeps an identical copy and reads its answer from it.
- **AC-3 Copies are compared.** The control project's `scripts/check-env.sh`
  compares the sha256 of each sample with its copy in the other plugin and
  reports a difference. A change to a sample is a change to the contract: the
  copy is updated in the same session, and the other plugin's tests must pass
  with it.
- **AC-4 One name per block (review PR-21).** The plugin registers and reads
  the blocks by the constants `ENTRY_BLOCK_LANG` and `DETAILS_BLOCK_LANG`
  (`core/markers`), not by the literal names: in `src/plugin` no
  `registerMarkdownCodeBlockProcessor` call names a block by a string and no
  string holds a fence of one (```` ```o2t-entry ````). The Typst labels
  `<o2t-entry>` and `<o2t-entry-end>` that the compile reads back are other
  names (US-032) and stay as they are (amended at G4 #198, 2026-12-02: the
  first reading counted `read('o2t-entry')`, a Typst label).

---

## Notes

- The samples are synthetic (SCAR-035): Fen Hare, Reed Weaving, Mire Hollow,
  Lost Pilgrim are the invented names of the tests.
- Not measured (SCAR-024): Game Card Creator's cards drawn with the new copy's
  prelude; its own tests say so.

---

## Related tickets
