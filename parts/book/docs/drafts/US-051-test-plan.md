# US-051 — test plan (plain language, G2)

Written 2026-12-05. Every note is invented. All new tests are red until the
code is written; the guards are green today and must stay green. Source of
truth: `docs/user-stories/US-051-section-break-from-note-frontmatter.md`.

## A. The `o2t-break` block in the core (unit, the real parser and converter)

One small note per case, converted with `run` (facing pages on unless said).

1. A block `right` before an h3: the US-025 break lines for `right`
   (`to: "odd"`) are written directly before the heading, and no trace of the
   block stays in the Typst. (AC-1)
2. Every rule: `page` → `#pagebreak(weak: true)`, `right` → `to: "odd"`,
   `left` → `to: "even"`. (AC-1)
3. Case and blanks: ` Right ` works as `right`. (AC-1)
4. A tilde fence and a four-backtick fence are read as the same block. (AC-1)
5. The block works before every heading level 1–6. (AC-1)

## B. Merge with the level rule (unit)

6. Preset `breakBefore: {h3: page}` + block `right` before the h3: one break,
   `to: "odd"` — the note rule wins the side tie. (AC-2)
7. Preset `breakBefore: {h3: right}` + block `page`: one break, `to: "odd"` —
   the strongest rule wins, whichever side it comes from. (AC-2)
8. Facing pages off: block `right` acts as `page` (no `to:`). (AC-2)
9. A run of two adjacent headings after one block (h2 then h3, preset h2:
   `page`): the merged run takes the strongest rule; one break. (AC-2)
10. Two blocks before one heading: `right` then `left` → `to: "odd"` (first
    side wins); `page` then `right` → `to: "odd"`. (AC-3)

## C. The warnings (unit)

11. Body `spread`: warning `BREAK_RULE_INVALID` at the block's first line, no
    break, no trace of the block. (AC-4)
12. Block at the end of the note, no heading after: warning
    `BREAK_NO_HEADING` at its line, no trace. (AC-5)
13. Block inside a blockquote and inside a callout: warning
    `BREAK_IN_CONTAINER` at its line, no trace, no break. (AC-6)

## D. Guards — green today, must stay green (AC-8)

14. A note without any block converts exactly as 0.24.0: no `#pagebreak(`
    appears without a level rule.
15. An ordinary code block (```text) is still printed as code; only the
    `o2t-break` block is taken out.
16. A note with a `typst-break` frontmatter key but no block (the converter
    does not read frontmatter, US-014): no break, key not printed.

## E. Against the real Typst compiler (integration)

17. A book note with block `right` before the second h1: three pages — One on
    p. 1, blank p. 2 with folio only, Two on p. 3 (the US-025 h1-right page
    table). (AC-1, AC-2)
18. Facing pages off, block `page` before an h2 after filler: the h2 starts
    the next page, no blank page. (AC-2)

## F. The exported note's own key (plugin, the export of the open note)

19. A note whose frontmatter holds `typst-break: right` is exported with the
    `right` break lines before its first heading; the key is read from the
    note's text at export start (not the metadata cache). (AC-7)
20. An invalid value (`typst-break: spread`) refuses the export with
    `the property typst-break must be page, right or left`; a non-text value
    (a list) is refused with `the property typst-break must be text`. (AC-7)
21. Without the key the export is unchanged (guard). (AC-8)

## G. Existing tests that change (SCAR-027)

22. None expected: no existing test writes an `o2t-break` block or a
    `typst-break` key. The US-025 tests must stay green unchanged (their notes
    hold no block).
