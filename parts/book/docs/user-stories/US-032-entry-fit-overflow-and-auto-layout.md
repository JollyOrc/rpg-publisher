# US-032 — Entry fit, overflow and the automatic layout

**Status:** Done; amendment for RPG Publisher #128 Done 2026-12-26, not released (AC-2, AC-3, AC-11, AC-12). Before: amendment for #139 Done (0.13.0, released 2026-11-09; M25 passed 2026-11-09 and the user checked a real chapter of 30 spreads; AC-2, AC-4, AC-9, AC-12 — the portrait forms in the automatic choice and the fit, the grown landscape illustration, the space below it). Before: Done (M21 to M24 passed 2026-11-07; M21's findings and M23's changes merged without a re-run, the user's decision; G1 2026-11-06; decisions 1 and 2 answered the same day, G1 re-check)
**Introduced:** v0.12.0 (planned, with US-030 and US-031)
**Implemented:** v0.12.0 (released 2026-11-07), epic #121 (tickets #122 to #137); test builds `0.12.0-m21.1` (M21 to M24) and `0.12.0-m21.2` (their follow-ups); the amendment for #139 in v0.13.0 (released 2026-11-09), tickets #140 to #145, test build `0.13.0-m25.1` (M25)
**Supersedes:** US-031 AC-3's interim `auto` rule (decision 1 of US-031)

Epic #121, third of seven stories (see US-030). Drafts D-11, D-12, D-13 in
`docs/drafts/entry-layouts-tickets.md`.

---

## Story

**As an** author of a catalogue chapter,
**I want** entries without a chosen layout to get a sensible one, an entry
whose text is a little too long to shrink its illustration first, and an
entry that still doesn't fit to run on with a clear warning,
**so that** the chapter can be compiled before every entry is art-directed,
and the warnings tell me exactly which entries need trimming or a picture.

Decided by the user (G0 for #121, 2026-11-05; 2026-11-06), summarised:

- **Automatic choice (D6, BL-C6):** by the illustration's orientation and by
  whether the text fits one page with it — measured, not estimated from a
  word count; `full-image` is never chosen automatically; each choice is
  reported so the author can copy it into the note.
- **Too much text (BL-C5, G0-C5):** the illustration shrinks in steps down
  to `entries.image.minScale` (default 70 %, separate from US-028's
  `images.minScale`), silently; then the text runs on to the next page with
  a warning; a `full-image` illustration is never shrunk.
- **Near misses (D45):** a spread whose second page is mostly empty gives a
  warning; threshold `entries.emptyWarn`, default 50 %.
- **One compile (2026-11-06):** decisions are made inside the compile with
  `measure()`; warnings come from the real positions read after it.

Measured (SCAR-024; `docs/technical/spike-entry-measure.md`, 2026-11-06,
Typst 0.14.2 CLI and WASM with identical results; synthetic A5 entries,
built-in fonts):

- **Fit with an illustration:** `page-landscape` entries shrunk in 5 % steps
  from 100 % to `minScale`, choosing the largest scale at which `measure()`
  of the whole entry as laid out fits: 0 wrong predictions in 360 entries at
  `minScale` 10, 70 and 100 (163 that fit, 105 of them shrunk; 205 that
  overflow). Measuring the parts and adding them was wrong for up to 20 of
  30 entries (spacing missing), so the composed entry is what is measured.
- **"(continued)" line in the page header:** shown on exactly the overflow
  pages of every entry (0 wrong of 360 entries), no compile that did not
  converge; it lives outside the body, so it does not move the text.
- **Text-only fit** (2 000 entries): exact for one page; near the two-page
  boundary `measure()` is optimistic (5 of 1 000 entries with US-031's break
  rules needed a third page).
- **Not measured:** the portrait column and the full-page slot, and the
  right-page fill of a spread with an illustration.

---

## Acceptance criteria

Examples use the preset and outline of US-031 (A5, text area 105 × 165 mm,
facing pages, `headingRules: {Menagerie: entries}`) with
`entries.image.minScale: 70` and `entries.emptyWarn: 50` unless stated.

- **AC-1 (settings):** Two `entries` fields (US-030 AC-8's group, its
  messages, the Details view):

  | Field | Value | Built-in |
  |---|---|---|
  | `entries.image.minScale` | whole percent, 10 to 100 | 70 |
  | `entries.emptyWarn` | whole percent, 0 to 100; 0 = off | 50 |

  `images.minScale` (US-028) does not apply inside entries, and
  `entries.image.minScale` does not apply outside them. Example:
  `images.minScale: 40` with `entries.image.minScale: 90` → a body image
  outside the chapter may shrink to 40 %, an entry's illustration to 90 %.

- **AC-2 (the automatic choice, D6):** For `layout: auto` (or missing), and
  for a layout replaced by US-031 AC-4, the layout is chosen top to bottom:

  | Illustration | Fits one page (at some scale ≥ `minScale`) | Chosen |
  |---|---|---|
  | none | yes | `page-text` |
  | none | no | `spread-text` |
  | landscape (width ≥ height) | yes | `page-landscape` |
  | landscape | no | `spread-landscape` |
  | portrait | yes | `page-portrait` |
  | portrait | no | `spread-portrait` |

  "Fits one page" is decided by AC-4's measurement for the page layout of
  that row. For a portrait illustration (amended for #139, G0 answer 11) the
  page layout fits when either of US-031 AC-7b's two forms fits: the columns
  form at some scale ≥ `minScale`, or the stacked form (its illustration at
  least as large as the columns illustration at `minScale`). Example: a 1:2
  illustration whose text overflows the 45 % column at every scale but fits
  one page at full width with a stacked picture larger than the columns
  picture at 70 % → `page-portrait` (before #139: `spread-portrait`). `full-image` is never chosen. This replaces US-031 AC-3's interim
  rule. Each choice gives `ENTRY_AUTO "<heading>": <layout>` (the author
  copies it into the note to fix it). Example: an entry with a 3:2
  illustration whose text and illustration fit one page at 85 % →
  `ENTRY_AUTO "Marsh Owl": page-landscape`. AC-3 may then replace a chosen
  page layout by the spread layout (RPG Publisher #128).

- **AC-3 (a blank facing page takes the illustration; amended 2026-12-26, RPG
  Publisher #128, owner: "if the other page is otherwise blank, move"):** With
  facing pages, an entry whose layout AC-2 chose as `page-landscape` or
  `page-portrait` and whose right page would otherwise stay blank takes the
  spread layout of the same kind (`spread-landscape`, `spread-portrait`): the
  text stays on the left page, the illustration goes to the right page. It
  always moves, also when it does not get larger. Before the amendment the
  choice was never changed to avoid an unpaired entry.

  The rule follows the pairing of US-031 AC-8, from the first entry of a
  section to the last, so it depends on the order of the entries: when a
  partner is added, the entry has its page layout again. It adds no page, and
  the entries after it keep their pages. `ENTRY_AUTO` names the layout used,
  and `ENTRY_UNPAIRED` is not given for that entry.

  | The unpaired entry is followed by | Its right page today | Illustration |
  |---|---|---|
  | a spread-sized entry | blank | moves |
  | the end of the chapter (another chapter, the quick reference of US-033 AC-9, the end of the book) | blank | moves |
  | the next section's opener (US-033 AC-3) | used by the opener | stays |

  Example (A5, text area 113 × 170 mm, every entry `layout: auto`):

  | Entry | Illustration | Layout | Pages |
  |---|---|---|---|
  | Fen Hare | none | `page-text` | 2 |
  | Marsh Owl | none | `page-text` | 3 |
  | Reed Cat | 3:2, fits one page at 80 % (84 mm wide) | `spread-landscape` (113 mm wide) | 4 and 5 |
  | Bog Stag | 3:2, long text | `spread-landscape` | 6 and 7 |

  → `ENTRY_AUTO "Reed Cat": spread-landscape`, no `ENTRY_UNPAIRED`; before
  the amendment `page-landscape` on page 4 and page 5 blank. With a one-page
  entry `Eel` between Reed Cat and Bog Stag: Reed Cat `page-landscape` on
  page 4, Eel on page 5. With a 1:2 illustration: `spread-portrait`, 85 × 170
  mm on page 5 (before: 62 × 124 mm on page 4).

  Unchanged, with `ENTRY_UNPAIRED` as before: a page layout written in the
  block, and an entry without an illustration (`page-text`).

- **AC-4 (fit and shrink):** For an entry with an illustration, in a layout
  that has an illustration slot other than `full-image`, the scale is the
  largest of 100 %, 95 %, … down to `entries.image.minScale` at which the
  entry **as laid out** — heading, opening paragraph and statblock, body,
  the illustration at that scale with its caption — fits the pages of its
  layout (`page-*`: one page; `spread-*`: the two pages). The whole entry is
  measured at each step (`measure()` of the composed content), never the sum
  of its parts. Shrinking gives no warning. Examples (`page-landscape`, A5,
  3:2 illustration at most 66 mm high):

  | Text and statblock | `minScale` | Result |
  |---|---|---|
  | fits with the image at 100 % | 70 | 100 %, one page |
  | fits with the image at 85 % | 70 | 85 %, one page, no warning |
  | fits only at 60 % | 70 | 70 %, overflows (AC-5) |
  | fits only at 60 % | 10 | 60 %, one page |
  | any length | 100 | 100 %; no shrinking |

  Amended for #139: the scale found here is the smallest size the
  illustration is drawn at; in `page-landscape` and `spread-landscape` it
  then grows into the free space below the text (US-031 AC-7a), so the
  measured fit is unchanged and the drawn picture is never smaller. In
  `page-portrait` and `spread-portrait` the steps apply to the columns form;
  the stacked form has no steps (its picture fills the free space) and is
  compared by US-031 AC-7b.

- **AC-5 (overflow):** An entry that does not fit at `minScale` (or a
  text-only entry that does not fit its pages) runs on to the next page(s)
  with its illustration at `minScale`. The next entry starts on the next
  free page its own layout allows (US-031's parity breaks). Warning, from
  the real positions: `ENTRY_OVERFLOW "<heading>": <layout>, about <N> lines
  over`, where N is the body lines on the pages after the layout's own
  (rounded, at least 1). This includes the rare spread that `measure()`
  judged to fit but that needs a third page once laid out (decision 2: no
  safety margin; the warning names it). Example: `ENTRY_OVERFLOW "Cave Wyrm":
  spread-landscape, about 6 lines over`.

- **AC-6 (`full-image`):** The full-page illustration is never shrunk for
  text. Text that does not fit the left page runs on after the image page
  (the page after the spread), with `ENTRY_OVERFLOW`.

- **AC-7 (an overflowing page entry in a pair):** A page-sized entry that
  overflows (an explicit `page-*` layout with too much text) keeps its
  overflow page(s); the entry that would have been its partner starts on the
  next left page and pairs with the entry after it. The warning names both:
  `ENTRY_OVERFLOW "Fen Hare": page-text, about 4 lines over (partner "Marsh
  Owl" moved)`.

- **AC-8 ("(continued)", D31; decision 1):** On every page after an
  entry's own pages that the entry runs on, the page header shows
  `<heading> (continued)` in the sub-heading style of US-031 AC-11, in place
  of the running header for that page (the folio stays). It is not in the
  TOC and not a link target; links to the entry point to its first page
  (US-033).

- **AC-9 (near miss, D45):** After the compile, a `spread-text`,
  `spread-landscape` or `spread-portrait` entry (not `full-image`, whose
  right page is the image) whose right page leaves at least
  `entries.emptyWarn` % of the text height unused gives `ENTRY_SPREAD_EMPTY
  "<heading>": <layout>, right page <P> % empty – consider an illustration or
  trimming`, whether the layout was chosen or set. "Unused" is the text
  height below the entry's last element (text or illustration) on the right
  page, from the real end position. Amended for #139 (G0 answer 9): with a
  grown or stacked illustration centred in the free space, the space below
  the illustration counts as unused (the end position is the illustration's
  lower edge, caption included), the space above it does not. Examples: a `spread-text` entry of one
  page and 6 lines (right page about 85 % empty) → warning at 50, also at 80,
  none at 90; `emptyWarn: 0` → no warning ever.

- **AC-10 (warnings):** The codes of this story (`ENTRY_AUTO`,
  `ENTRY_OVERFLOW`, `ENTRY_SPREAD_EMPTY`) are in `warning-codes.md` with a
  source line, given once per entry and export (also when an entry is laid
  out twice in the preview), never stop an export (US-030 decision 4), and
  come from the compile's real positions (`metadata` at each entry's start
  and end, read with `world.query`; US-031 AC-14). Measuring an entry at its
  candidate layouts and scales (AC-2, AC-4) reports nothing and writes no
  `metadata`; only the placed entry does (SCAR-038: a measurement that also
  reported would repeat each warning once per candidate).

### Composed cases (SCAR-002)

- **AC-11 (with other rules):**
  - an overflowing last entry of a section followed by US-033's next
    section opener: the opener takes the next right page after the overflow
    (it never shares a page with the overflow);
  - `page.facingPages: false` (US-031 AC-15): overflow pages follow
    directly; no blank page; the "(continued)" line as on facing pages;
  - a nested entry (US-031 decision 3) is part of its parent's measured
    content and is never measured or reported on its own;
  - `layout: page-portrait` with a landscape image (US-031 AC-4) → the
    choice of AC-2, reported as `ENTRY_LAYOUT_CONFLICT` (not also as
    `ENTRY_AUTO`); AC-3 applies to it too (#128): beside a blank page →
    `ENTRY_LAYOUT_CONFLICT "Reed Cat": page-portrait → spread-landscape
    (image is landscape)`;
  - `page.facingPages: false`: AC-3 changes nothing (#128), there is no
    facing page;
  - two unpaired entries in one section, each before a spread-sized entry:
    both move (#128);
  - an illustration moved by AC-3 stands alone on its page, centred. AC-9
    applies to it: a 3:2 picture on A5 leaves 28 % below it, a 4:1 picture
    42 %, so there is no `ENTRY_SPREAD_EMPTY` at the built-in 50, and there
    is one for the 4:1 picture at `emptyWarn: 40`.

- **AC-12 (tests, SCAR-019):** `entries.image.minScale` at 10, 70, 95, 100;
  `entries.emptyWarn` at 0, 1, 50, 90, 100; illustration ratios 1:4, 1:2,
  1:1, 3:2, 4:1 in each slot; text lengths just under and just over each
  boundary (one page, two pages); an overflowing entry in each layout, as the
  first and the second of a pair, and as the last of a section. For #139:
  the automatic choice for a portrait illustration whose text overflows the
  column but fits stacked (above and below the `minScale` limit of US-031
  AC-7b); `ENTRY_SPREAD_EMPTY` for a `spread-landscape` right page with a
  centred picture (the space below it counted) at `emptyWarn` 0, 1, 50. For
  RPG Publisher #128 (AC-3): ratios 4:1, 3:2, 1:1, 2:3, 1:2; each row of the
  table of followers; the partner added and taken away; a written layout, no
  illustration and facing pages off as the unchanged cases; the page count
  and the pages of the later entries the same as before. The PDF
  tests read each entry's pages, the drawn size of each illustration, the
  header text of each page (the "(continued)" line) and the warnings as an
  exact list (SCAR-015, SCAR-038), on the generated fixture (US-024
  amendment, D-03).

---

## Decisions (answered by the user, 2026-11-06)

1. **"(continued)" line:** in the page header, in place of the running
   header on the overflow pages (AC-8). D31's "small heading at the top" is
   met by the header line; no heading is added to the body.
2. **Near the two-page boundary:** no safety margin; the rare spread that
   needs a third page overflows with `ENTRY_OVERFLOW` (AC-5).

---

## Notes

- AC-4's table values (85 %, 60 %) are examples of the rule; the fixture at
  G2 gives measured ones.

---

## Related tickets

<!-- Filled in at step 3. Drafts: D-11, D-12, D-13. -->
- #141 (AC-4, AC-9), #142 (AC-2, AC-4), #145; amendment for #139.
- [RPG Publisher #128](https://github.com/JollyOrc/rpg-publisher/issues/128) (AC-2, AC-3, AC-11, AC-12).
