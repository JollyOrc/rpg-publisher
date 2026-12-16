# US-050 — Heading paths in links, and headings inside quotes

**Status:** Done (0.24.0, 2026-12-04; M42 + book run passed 2026-12-04 — LINK_UNRESOLVED 6 → 0, HEADING_LEVEL_SKIPPED 1 → 0 on the book)
**Introduced:** 0.24.0
**Implemented:** 0.24.0 (#219–#221)
**Supersedes:** US-004 AC-2's "the target is the text after the last `#`"
(AC-3 here); US-002 AC-6's "headings inside quotes … count in document order"
for quotes and callouts (AC-8 here). Everything else of US-002 and US-004 is
unchanged.

---

## Story

**As a** book author whose compiled note has two headings with the same text,
**I want** a link that names the heading by its path (`#Two#Intro`) to reach
the heading the path describes, and headings that are only shown inside a
quote or callout to stay out of the heading-level check,
**so that** these links work in the PDF instead of going nowhere or to the
wrong heading, and the export reports only real jumps in my outline.

Source: issue #151 (seen in a private book with 0.13.0: 6 path links dead, 1
`HEADING_LEVEL_SKIPPED` caused by a quoted heading — numbers only); G0 of
2026-12-04 and the owner's answers of the same day
(`docs/state/30_scar_checks.md`). Every name below is invented.

Terms used here:
- **Heading path** — a link target with two or more parts separated by `#`,
  e.g. `Two#Intro` in `[x](#Two#Intro)` or `[[#Two#Intro]]`. The last part
  names the target heading; the parts before it name its parents, farthest
  first.
- **Quoted heading** — a heading inside a blockquote or a callout (a callout
  is a blockquote in the parse tree), at any depth, also when the quote sits
  in a list item.
- **Parents of a heading** — walking back from the heading through the
  headings before it: the nearest one with a smaller level, then from there
  the nearest one with a smaller level again, and so on. Quoted headings are
  never parents (AC-5). A heading at the same level is not a parent.
  Example: in `# Book` / `## Part B` / `### Ch` / `#### Intro`, the parents
  of `Intro` are `Ch`, `Part B`, `Book` (nearest first).

---

## Acceptance criteria

### Heading paths (#151 part 1)

- **AC-1 (a path finds the heading below its parents):** A link target that
  no heading matches as a whole (AC-2) and that contains `#` is a heading
  path. It finds the first heading, in document order, that the last part
  matches and whose parents contain every earlier part, in order: the
  second-to-last part among its parents, the part before that further up,
  and so on. Parents may be skipped. Each part is matched with the rules of
  US-004 AC-8b (text, slug, leading number removed; case ignored), and a
  part's leading and trailing blanks are ignored. _(Amended 2026-12-16,
  RPG Publisher US-018 AC-12: when no part fits as the headings are shown, the
  path is tried once more with the words of the `%% … %%` comments of the
  headings as spaces.)_ Example note
  (`Lantern.md`, labels in brackets):
  ```
  # Lantern        <h-lantern>
  ## One        <h-one>
  ### Intro     <h-intro>
  ## Two        <h-two>
  ### Intro     <h-intro-2>
  ```
  ```
  md : [x](#Two#Intro)      typ: #link(<h-intro-2>)[x]
  md : [[#Two#Intro]]       typ: #link(<h-intro-2>)[Intro]
  md : [[#two#intro]]       typ: #link(<h-intro-2>)[intro]
  md : [x](#Lantern#Intro)     typ: #link(<h-intro>)[x]            (first fit, AC-4)
  md : [x](#Lantern#Two#Intro) typ: #link(<h-intro-2>)[x]
  ```
  No warning for the first three and the last; the fourth warns
  `LINK_AMBIGUOUS` (AC-4). A skipped parent: in `# Book` / `## Part A` /
  `### Ch` / `#### Intro` / `## Part B` / `### Ch` / `#### Intro`,
  `[x](#Part%20B#Intro)` → the second `Intro` (`<h-intro-2>`), no warning.

- **AC-2 (the whole target is tried first):** Before a target is split, it is
  matched whole, exactly as today. A heading whose text contains `#` stays
  reachable: with `## C# basics` and `## Basics`, `[x](#C%23%20basics)` (decoded `C# basics`) →
  `#link(<h-c-basics>)[x]`, not a path `C` / `basics`. Only when the whole
  target matches nothing is it read as a path.

- **AC-3 (every link form uses the path):** Wikilinks, `#anchor` links and
  links to `.md` files go through the one resolver (US-004 AC-8b). The
  target of a wikilink with an anchor is the whole anchor (`Two#Intro` in
  `[[Lantern#Two#Intro]]`), no longer only the text after the last `#`; the
  file part is ignored as today. The shown text of a wikilink without alias
  is still the last part. Percent-encoding is decoded first, as for single
  anchors (US-004 AC-3). Examples with the note of AC-1:
  ```
  md : [[Lantern#Two#Intro]]             typ: #link(<h-intro-2>)[Intro]
  md : [x](Lantern.md#Two#Intro)         typ: #link(<h-intro-2>)[x]
  md : [x](#Two%20#Intro)             typ: #link(<h-intro-2>)[x]   (blank trimmed, AC-1)
  md : [x](Lantern.md#Chapter%20Two#Intro) with `## Chapter Two` in place of `## Two`
                                      typ: #link(<h-intro-2>)[x]
  ```
  Today `[[#Two#Intro]]` goes to the first `Intro` with `LINK_AMBIGUOUS`;
  after this story it goes to the second without a warning.

- **AC-4 (several fits):** When the path fits more than one heading, the
  first in document order is used and `LINK_AMBIGUOUS` is reported with
  today's text: `"#Lantern#Intro" matches 2 headings; the first is used`
  (owner's answer 3, 2026-12-04).

- **AC-5 (quoted headings in paths):** A quoted heading is never a parent,
  but it can be the target. In `# Lantern` / `## Two` / `> ### Intro`:
  `[x](#Two#Intro)` → the quoted `Intro` (its parents are `Two`, `Lantern`). In
  `# Lantern` / `> ## Two` / `> ### Intro` / `## One` / `### Intro`:
  `[x](#Two#Intro)` → `LINK_UNRESOLVED` (`Two` is quoted, so no `Intro` has a
  parent `Two`). A heading inside a list item (not in a quote) is a parent
  like any other heading (unchanged: it is a heading of the document,
  US-002 AC-5).

- **AC-6 (no fit):** A path that fits nothing stays as today: the link text
  only, and `LINK_UNRESOLVED` with the target as written:
  `[x](#Three#Intro)` → `x`, warning `No heading matches "#Three#Intro"`. A
  path whose last part starts with `^` is a block reference and unresolved,
  as today (US-004 AC-4). Empty parts (`#Two##Intro`) are skipped.

- **AC-7 (composed):** A path link behaves like any resolved link wherever a
  link may stand:
  - inside a heading, a callout, a list item, a table cell and a footnote,
    with the same label as in AC-1;
  - with page references on (`withPageRef`), the reference names the found
    heading (`<h-intro-2>`);
  - a heading of a part that is not written (US-026 AC-8) is no target, as
    today; a hidden part heading (US-026 AC-2) and a glossary term
    (US-017) are targets and parents like any heading with a label;
  - a heading left out as empty (US-002 AC-7) is neither target nor parent.

### Quoted headings and the level check (#151 part 2)

- **AC-8 (quoted headings are not checked and set no level):** A quoted
  heading never gets `HEADING_LEVEL_SKIPPED`, and the next heading outside
  quotes is measured from the previous heading outside quotes (owner's answer
  2, 2026-12-04). Headings in list items keep counting (US-002 AC-6). The
  quoted heading is still written, numbered and labelled as today (US-002
  AC-5, US-027 AC-3). Examples:
  ```
  # A / ### B                       → HEADING_LEVEL_SKIPPED line 2 (1 to 3)   (unchanged)
  # A / > ### B                     → no warning                              (was 1 to 3)
  ### A / ##### B / > ### Notes / ##### C   → B: 3 to 5 only                (was also C: 3 to 5)
  # A / > ### B / ### C             → C: 1 to 3                               (measured from A)
  # A / > [!note] / > ### B         → no warning                              (callout)
  # A / - ### B                     → B: 1 to 3                               (list item, unchanged)
  # A / - > ### B                   → no warning                              (quote in a list item)
  ```

- **AC-9 (docs):** US-002 AC-6 and US-004 AC-2 get a pointer to this story
  where their text changes; `manual/warnings.md` (`HEADING_LEVEL_SKIPPED`,
  `LINK_AMBIGUOUS`) and the manual's links page describe heading paths and
  quoted headings; `docs/technical/warning-codes.md` unchanged in codes and
  texts.

---

## Notes

- **The rule's source.** The path rule is the Vault Compiler's US-2.3 AC-6
  (#85), which measured Obsidian's behaviour (C2–C4: parents may be skipped;
  E7: several fits open the first; E8: parts ignore case). Not re-measured
  here (SCAR-024). Whether Obsidian treats `> ##` and `- ##` as headings at
  all is not measured; AC-5/AC-8 follow the owner's answers, not Obsidian.
- **Vault Compiler.** VC #117 (write paths for every duplicated heading text)
  waits on this story; once both are out, the book's `LINK_AMBIGUOUS` from
  plain names can go away.
- **Readers of the changed rules (SCAR-027):** US-002 AC-5/AC-6 text; US-004
  AC-2 (wikilink target) and AC-8b/AC-10; US-017 (~lines 163, 240, on
  `HEADING_LEVEL_SKIPPED`); `src/core/parse/links.ts` (`resolveHeading`,
  `matchTarget`, `wikilinkTarget`, `classifyHref`), `src/core/parse/headings.ts`
  (`indexHeadings`, `HeadingInfo.skippedFrom`), `src/core/emit/inline.ts`
  (`internalLink`, `wikilinkTokens`), `src/core/emit/blocks.ts` (the
  `HEADING_LEVEL_SKIPPED` warning), `src/core/markers/glossary.ts` (reads the
  index); tests `tests/unit/us-002-headings.test.ts`,
  `us-004-links.test.ts`, `us-017-heading-rules.test.ts`,
  `us-015-conversion-pipeline.test.ts`,
  `tests/integration/us-002-numbering-pdf.test.ts`; `manual/warnings.md`.
  Each is checked at G2; tests asserting the old 1→3 for a quoted heading
  change with a pointer to AC-8.
- **Check on the real book (G4, SCAR-045):** the 6 path links resolve, the one
  quoted-heading `HEADING_LEVEL_SKIPPED` is gone, no other warning count
  changes.
- **Decided at G3 (owner, 2026-12-04, with "go for G3"):** `[[A#B#Tessera]]` with only `# Tessera` in the note is unresolved (strict rule; until now it went to Tessera).
- **Open for the owner at review:** none of his answers is left open. Jeeves's
  own choices, to confirm: blanks around parts are trimmed (AC-1); empty parts
  are skipped (AC-6); a hidden part heading counts as a parent (AC-7).

---

## Related tickets

- #151 — the issue this story comes from.
- [#219](https://github.com/JollyOrc/Obsidian2Typst/issues/219) — quoted headings out of the level check; `quoted` mark on the index (AC-8).
- [#220](https://github.com/JollyOrc/Obsidian2Typst/issues/220) — heading paths in links (AC-1 … AC-7).
- [#221](https://github.com/JollyOrc/Obsidian2Typst/issues/221) — docs and pointers (AC-9).
