# US-051 — A section opens on a new page or spread, set in its own note's frontmatter (`typst-break`)

**Status:** Ready (G4 done 2026-12-05: #222, #223, #224 all green; full gate 3161/0/1 + integration 766/766)
**Introduced:** 0.25.0
**Implemented:** 0.25.0 (code committed `87c21f4` 2026-12-05; release pending the owner's word)
**Extends:** US-025 (page breaks by heading level; the break lines, the side rules and the run merge are reused unchanged)
**Partner:** Obsidian Vault Compiler US-9.8 carries the key of every compiled note into the compiled note as an `o2t-break` block
**Control project:** Jeeves vault `Projects/Obsidian2Typst/Page Breaks and Structure Questions.md` (issue #100, story A; G0 closed 2026-12-04, owner's answers round 2: the break goes into the frontmatter of the section's own note, carried by Vault Compiler into the compiled note)

---

## Story

**As an** author whose book gives some sections their own note (every specially broken section has its own note),
**I want** to write in that note's frontmatter that its section opens on a new page, a right-hand page or a new spread,
**so that** a heading that is only h3 in the compiled book can still start a new spread, without a marker in the text and without a rule for a whole heading level.

Example (owner's, 2026-12-04): *General Skill Branches* and *Magic Skills* are their own notes in the vault and h3 in the book; each should open a new spread. The note holds `typst-break: right` in its frontmatter.

Terms used here:

- **The key** — the top-level property `typst-break` of a note's frontmatter, a text value, one of `page`, `right`, `left` (trimmed, case ignored), the same words as US-025 AC-1's `page.breakBefore` values except `none`.
- **The block** — the fenced code block ` ```o2t-break ` with the rule as its only line, which Vault Compiler US-9.8 writes as the first block of every note with the key into the compiled note.
- **The section heading** — the next top-level heading after the block in the compiled note (any level 1–6). A heading inside a quote, callout or list item is never a section heading (a page break there is a Typst compile error, measured at G0).

Measured at G0 (2026-12-04, Typst 0.14.2, scratch `Gits/scratch/us100-g0/`): a `pagebreak` inside a callout, quote or list is a compile error, so only top-level headings can break; US-025's break lines (`breakLines`, `core/emit/breaks.ts`) already handle the sides, `weak: true` and the facing-pages-off case.

---

## Acceptance criteria

- **AC-1 (the block is read and never printed).** A top-level `o2t-break` code block whose body, trimmed and case-folded, is `page`, `right` or `left` gives its rule to the next top-level heading after it (AC-2) and is removed from the output: no text of the block, no comment, nothing. The one reader of `o2t-break` code nodes is the marker module that collects them (SCAR-039); the block emitter never sees them. Example note (`Branches.md`, labels in brackets):
  ```
  ```o2t-break
  right
  ```
  ### General Skill Branches     <h-branches>
  text
  ```
  converts with the US-025 break lines for `right` before `<h-branches>` and no trace of the block:
  ```
  md : ```o2t-break / right / ```   typ: #metadata(none) <o2t-break-before> ⏎ #pagebreak(to: "odd", weak: true) ⏎ #metadata(none) <o2t-break-after> ⏎ = General Skill Branches <h-branches>   (facing pages on)
  ```

- **AC-2 (the rule merges with the level rule).** A heading with a note rule gets `mergeRules([noteRule, levelRule])` (US-025 AC-4): the strongest wins (`right`/`left` over `page` over `none`), and of two sides the **note rule** wins — it is the more specific one. With facing pages off, sides act as `page` (`breakLines` as today). A run of adjacent headings with no block between them takes the strongest of all rules in the run, note rules ordered before level rules for side ties (US-025 AC-4 extended). Example: preset `page.breakBefore: {h3: page}` and a block `right` before an h3 → the heading breaks `to: "odd"`; a block `page` before an h3 with the same preset → one `page` break (not two).

- **AC-3 (several blocks before one heading).** Two or more `o2t-break` blocks with only blanks between them and one heading after apply all their rules to that heading, in note order, merged as AC-2 (of two sides the first block's side wins).

- **AC-4 (an invalid rule).** A block whose body is not one of the three words (after trim and case-fold) is dropped with one warning `BREAK_RULE_INVALID` at the block's first line, e.g. `The o2t-break block says "spread", which is not page, right or left; the block is dropped`. No break, nothing printed.

- **AC-5 (no heading follows).** A block with no top-level heading after it (end of the note) is dropped with one warning `BREAK_NO_HEADING` at the block's line, e.g. `An o2t-break block with no heading after it; the block is dropped`. Nothing printed.

- **AC-6 (inside a container).** An `o2t-break` block inside a quote, callout or list item (any depth) is not read and not printed, with one warning `BREAK_IN_CONTAINER` at the block's line, e.g. `o2t-break block inside a quote or callout; not read and not printed` (the `o2t-entry` wording of US-030).

- **AC-7 (the exported note's own frontmatter).** When the note given to the export itself has the key `typst-break` (valid value), the rule applies to the note's first top-level heading, read from the note's text when the export starts, never from Obsidian's metadata cache (SCAR-022; the `typst-preset` pattern of US-045 AC-2). The frontmatter is still not printed (US-014). An invalid value refuses the export like US-045 AC-4's preset refusals: `the property typst-break must be page, right or left`. *(Jeeves's addition so a section note exported directly behaves the same — open for the owner.)*

- **AC-8 (nothing else changes).** A note without `o2t-break` blocks and without the key converts byte-identically to 0.24.0; US-025 level rules, US-026 book parts and US-027 contents lines are unchanged; the block does not count as a block between headings for the US-025 run merge (a heading run is broken by real content, not by a dropped block — AC-3 says the rules merge, the headings still form one run).

---

## Notes

- Warning codes `BREAK_RULE_INVALID`, `BREAK_NO_HEADING`, `BREAK_IN_CONTAINER` are named here; they are registered as `reserved` in `docs/technical/warning-codes.md` at G3 and become `active` with the code (as US-048's `IMAGE_KIND_UNDEFINED`).
- The carrier is the Vault Compiler's (US-9.8), because a compiled book is one note and the break belongs to a section inside it. A hand-written `o2t-break` block in a note also works (AC-1), so tests need no compiler.
- Out of scope (later stories of issue #100): keep-together (B), columns per section (C), wide tables on a spread (D). No free-standing `%%` break markers (owner, 2026-12-04).

---

## Related tickets

- #222 — read the `o2t-break` block (marker module + the three warnings; AC-1, AC-4 … AC-6)
- #223 — apply the block's rule before the next top-level heading, merged with the US-025 level rule (AC-2, AC-3, AC-8)
- #224 — the exported note's own `typst-break` key + manual (AC-7)
