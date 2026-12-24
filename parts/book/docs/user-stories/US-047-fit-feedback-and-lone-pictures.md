# US-047 — Fit feedback ("needs N %") and a picture alone on its page grows

**Status:** Done (M39 + book run passed 2026-12-03; released 0.21.0)
**Introduced:** 0.21.0
**Implemented:** 0.21.0 (#208–#211)
**Amended:** 2026-12-22 AC-20 (RPG Publisher #116: no "needs N %" when the picture fits at its allowed scale; owner's answers 2026-12-22; released in 1.5.1)
**Supersedes:** — (amends the warning texts of US-028 AC-5 and US-032 AC-5;
extends US-031 AC-7a growth to the run-on page)

---

## Story

**As a** book author who exports long notes with many pictures,
**I want** a picture that moved because it did not fit to tell me how small
it would have had to be, and a picture that ends up alone on a page to fill
that page,
**so that** I can decide myself whether to lower `minScale`, and no page
holds a small picture with empty space around it.

Source: the owner's decisions of 2026-12-03 (R1-1 … R3-24, kept in the
owner's private notes, story B1); G0 in `docs/state/30_scar_checks.md`.
Seen in a private book (a `spread-landscape` entry, the illustration alone
and small on the run-on page); every name and number below is invented.

Terms used here:
- **Start size** — the size a scale of 100 % refers to: for a flow picture
  its Obsidian size or natural size, capped to the text width and height
  (US-028 AC-7); for an entry illustration its slot at scale 100 (US-031).
- **Needed scale** — the largest whole percentage of the start size at which
  the picture would have fitted where it was, rounded **down**.
- **Lone run-on page** — the page after an entry's own pages that holds only
  the entry's illustration (with its credit) and the running header and
  footer.

---

## Acceptance criteria

### Fit feedback

- **AC-1 (flow pictures):** `IMAGE_FLOATED` and `IMAGE_MOVED` (US-028 AC-5)
  get a second sentence with the needed scale and the run's minScale. The
  needed scale is `floor(100 × (room − caption) / h)` with `room`, caption
  height and `h` (start height) as `fit-flow` measures them where the picture
  stood. Examples (`images.minScale: 70`, a picture 100 mm high at start
  size, 52.4 mm of room, no caption):
  - before: `Image "map.png" did not fit after its text; placed at the top of the next page`
  - after: `Image "map.png" did not fit after its text; placed at the top of the next page. It needs 52 % to fit there; minScale for this run is 70 %.`
  - `IMAGE_MOVED` the same, its first sentence unchanged: `…; moved to the next page, the space before it stays empty. It needs 52 % to fit there; minScale for this run is 70 %.`

- **AC-2 (below the lowest setting):** A needed scale under 10 (the lowest
  minScale a preset accepts) is not printed; the sentence reads `It does not
  fit there at any allowed scale (10–100 %).` Example: 6 mm of room for a
  100 mm picture → needed 6 → that sentence.

- **AC-3 (where flow pictures are fitted):** AC-1/AC-2 hold wherever US-028
  fits a picture: the body and the colophon (float or move), and callouts,
  quotes, list items and the back notes (shrink only, so `IMAGE_MOVED`). In
  those containers `room` is measured with the container's reserve (US-028
  AC-2). Example: a picture in a callout, `minScale: 50`, needed 31 →
  `IMAGE_MOVED … It needs 31 % to fit there; minScale for this run is 50 %.`
  Pictures that US-028 never fits (tables, cover, footnotes, links,
  headings, entry bodies) get no new warning. With `images.minScale: 100`
  (the built-in: fit off) nothing changes.

- **AC-4 (settle loop):** In an export with several compiles (US-028
  AC-15 … AC-20) the sentence is taken from the compile that is exported,
  from the same decision record as the warning (one record, one warning).
  A pinned picture (`IMAGE_FIT_UNSETTLED`) keeps that warning unchanged; it
  gets the new sentence only if it also floated or moved.

- **AC-5 (entry illustration runs on):** An entry with a `page-landscape` or
  `spread-landscape` layout whose illustration does not fit under its text
  at `entries.image.minScale` (US-031 AC-7a fallback) is reported as
  `ENTRY_OVERFLOW "<heading>": <layout>, the illustration runs on to its own
  page. It needs N % to fit; minScale for this run is M %.` — the needed
  scale from the free space under the text against the slot at scale 100.
  This replaces the "about N lines over" text for this case (the picture is
  not lines). Example (`entries.image.minScale: 70`, slot at 100 = 90 mm
  high, 55.9 mm free under the text): `ENTRY_OVERFLOW "Glass Mantis":
  spread-landscape, the illustration runs on to its own page. It needs 62 %
  to fit; minScale for this run is 70 %.` Under 10: `It does not fit there
  at any allowed scale (10–100 %).` (Amended 2026-12-03, AC-17: a run-on
  happens only when `minScale`'s slot does not fit the drawn space, so on
  every run-on `need` is under `min`.)

- **AC-6 (portrait columns over):** A `page-portrait` or `spread-portrait`
  entry whose columns do not fit at `minScale` (US-031 AC-7b, `over`) keeps
  `ENTRY_OVERFLOW "<heading>": <layout>, about N lines over` and adds the
  largest scale step (5 % steps from minScale down to 10, then 10) at which
  the columns would fit: `… about 4 lines over. It needs 45 % to fit;
  minScale for this run is 70 %.` None fits down to 10 → AC-2's sentence.

- **AC-7 (the text alone is too long):** When the entry's text alone (head
  and body, no illustration) does not fit the layout's own pages, no
  percentage is given: `ENTRY_OVERFLOW "<heading>": <layout>, the text alone
  runs over by about N lines.` (N as US-032 AC-5 counts it, the text's lines
  only). Example: `ENTRY_OVERFLOW "Cave Wyrm": spread-landscape, the text
  alone runs over by about 6 lines.` A text-only layout (`page-text`,
  `spread-text`) and `full-image` (picture never shrunk, US-032 AC-6) keep
  today's text `about N lines over`, unchanged. (Amended 2026-12-03, AC-19:
  "text alone" is decided from where the text ends as drawn, so every
  landscape overflow gets one of the three texts.)

- **AC-8 (the partner text):** The `(partner "<heading>" moved)` ending of
  US-032 stays at the end of the first sentence:
  `ENTRY_OVERFLOW "Fen Hare": page-landscape, the illustration runs on to its own page (partner "Marsh Owl" moved). It needs 40 % to fit; minScale for this run is 70 %.`

### A picture alone on its page grows

- **AC-9 (growth on the lone run-on page):** In AC-5's case the illustration
  is drawn on the lone run-on page at the largest size that fits the text
  area (text width × text height less the credit), keeping its proportions,
  centred horizontally and vertically, and **capped** so that it prints at
  no less than `images.minDpi` (width ≤ pixel width ÷ minDpi inches;
  `minDpi: 0` = no cap). It is never drawn smaller than today (the slot at
  minScale). A run-on happens only in the landscape layouts, which take only
  landscape or square pictures (US-031: a taller picture gets a portrait
  layout), so the text width limits the growth first. Examples (text area
  120 × 180 mm, slot at 100 = 120 × 90 mm, `entries.image.minScale: 70`):
  | picture | minDpi | today | drawn |
  |---------|--------|-------|-------|
  | 1600 × 1200 px | 300 | 84 × 63 mm | 120 × 90 mm (text width; 339 dpi) |
  | 1200 × 1200 px | 300 | 63 × 63 mm | 101.6 × 101.6 mm (cap: 1200 px ÷ 300 dpi = 4 in) |
  | 1200 × 1200 px | 0 | 63 × 63 mm | 120 × 120 mm (text width) |
  | 800 × 600 px | 300 | 84 × 63 mm | 84 × 63 mm (cap 67.7 mm is under today's size: today's size kept) |
  | 1600 × 1200 px | 2400 | 84 × 63 mm | 84 × 63 mm (cap 16.9 mm: today's size kept) |
  (Corrected at G2, 2026-12-03: the first draft had portrait pictures in
  this table; the test showed they never reach a landscape layout.)

- **AC-10 (no warning for the cap):** Growth stopped by the cap gives no
  warning. `IMAGE_LOW_DPI` (US-034) keeps judging the drawn width as today
  (the 800 px example still warns at 242 dpi, as before).

- **AC-11 (credit):** An illustration with a credit grows only so far that
  the credit fits below it; the credit keeps its size; picture and credit
  are centred together. With the landscape and square pictures of AC-9 the
  text width limits first, so the credit does not change the picture's
  size: 1600 × 1200 px at minDpi 300 with a one-line credit is drawn
  120 × 90 mm, the credit directly below it, the pair centred in the text
  area. (Corrected at G2: the first draft's 900 × 1600 px example cannot
  reach a landscape layout.)

- **AC-12 (only pages that are already alone):** No layout decision changes:
  the same entries run on, on the same pages; only the size of the picture on
  the lone run-on page changes, so the page count of an export stays the
  same. Today's growth (US-031 AC-7a under the text and on a free right page,
  the portrait `stacked` form, `full-image`) is unchanged and keeps ignoring
  `minDpi` (owner, G0 2026-12-03). Flow pictures never grow (they share
  their page with the text that follows).

- **AC-13 (facts):** The compile's records carry the numbers; the
  warnings are built from them in TypeScript (`fitDecisionWarnings`,
  `entries/report.ts`):
  - `<o2t-fit-decision>` gets `need` (the needed scale, whole, rounded down,
    may be under 10) and `min` (the run's minScale, whole %);
  - `<o2t-entry-end>` gets `runOn: "image"` and `need`, `min` for AC-5;
    `need`, `min` beside `overflowLines` for AC-6; `textLines` (whole) for
    AC-7; `overflowLines` stays as today.
  A record without `need` (an older engine) gives today's text unchanged.
  The entry helper receives `min-dpi` (the run's `images.minDpi`) and the
  picture's pixel size as today (`w`, `h`, read from the original file at
  conversion, so the preview's downsampled copy does not change the cap).
  The settle loop reads only its named fields (`settle.ts`), so the new
  fields do not change settling. The `<o2t-entry>` fact keeps
  `grown: false` for the run-on case; its `scale` records the drawn scale
  (AC-18, amended 2026-12-03).

- **AC-14 (preview):** The preview (US-012) shows the same growth and the
  same warnings as the export (same helpers; one compile, so AC-4 does not
  apply there).

### Composed cases (SCAR-002)

- **AC-15:** Each case below is a note built by its test from invented
  text and generated pictures (as US-031's and US-028's tests do; not the
  sample vault) and has an end-to-end test on the real compiler, except
  case 8, tested with a scripted compiler and in the book run (G4):
  1. `spread-landscape` run-on (the case seen in the book), facing on;
  2. `page-landscape` run-on, facing off;
  3. run-on illustration with a credit;
  4. run-on as the last entry of a section (the next heading is not an
     entry);
  5. flow picture that floats (body), and one that moves in a callout;
  6. flow picture whose needed scale is under 10;
  7. portrait columns over (AC-6) and an entry whose text alone runs over
     (AC-7);
  8. a settled export with a pinned picture (AC-4);
  9. (amendment, AC-17/AC-18) a `spread-landscape` whose estimated scale's
     slot does not fit the drawn free space but a smaller step ≥ minScale
     does: the picture is drawn under the text at that step, `scale` records
     it, no run-on, no warning; and one where no step ≥ minScale fits (a
     true run-on, `need` < `min`);
  10. (amendment, AC-19) a landscape entry whose text is measured under the
     layout's own pages but does not fit them as drawn: the AC-7 text
     (`textLines`), not today's plain `about N lines over`.

### Documentation

- **AC-16:** `manual/warnings.md` (the `IMAGE_FLOATED`, `IMAGE_MOVED`,
  `ENTRY_OVERFLOW` rows), `docs/technical/warning-codes.md` and the manual's
  image-fit and entry-layout pages say: the needed scale holds for that
  picture in this run's layout (lowering minScale can move other pictures);
  a picture alone on its run-on page grows up to `minDpi`.

### Amendment of 2026-12-03 (G0 answered; ticket #211) — the run-on fallback gap found preparing M39

A `spread-landscape` illustration ran on although a scale ≥
`entries.image.minScale` fit: `scale-of` picks the scale from the estimate
(`spread-fits`), the drawn free space is smaller, and the `grow()` fallback
ran on at that scale without trying smaller ones (measured in
`Gits/scratch/m39/`, n 1–40; spread-landscape only — page-landscape and the
portrait layouts measure clean). Pre-existing in US-031 AC-7a; made visible
by AC-5's number.

- **AC-17 (the fallback tries down to minScale; amends US-031 AC-7a):** In
  `page-landscape` and `spread-landscape`, when the drawn free space under
  the text is smaller than the slot at the estimated scale, the illustration
  is drawn under the text at the largest step of the scale list (100, 95, …,
  `entries.image.minScale`) whose slot fits the drawn free space (credit
  included, as AC-5 measures it). Only when no step down to `minScale` fits
  does the illustration run on to its own page — then AC-5's warning and
  AC-9's growth apply, and `need` is under `min`. Example (invented; minScale
  70): the estimate picks 95, the drawn free space fits the slot at 75 →
  drawn at 75 % under the text, no run-on, no `ENTRY_OVERFLOW`.
- **AC-18 (the fact's `scale` is the drawn scale):** `<o2t-entry>`'s `scale`
  records the scale the illustration is drawn at, read where it is drawn (as
  `grown` is), not the estimate's choice: the example above records 75, not
  95. AC-13's "a record without `need`" rule applies the same way (an older
  engine's record is unchanged).
- **AC-19 (AC-7 from the drawn end of the text):** "the text alone runs
  over" is decided from where the text ends as drawn — a marker after the
  text, read by `context`/`query`, as the end fact reads its position — not
  from the measured height against the page count. Every landscape overflow
  then gets exactly one of the three texts: run-on illustration (AC-5),
  portrait columns over (AC-6), text alone (AC-7). The probe's n 16 case
  (text measured under the layout's two pages but not fitting them as
  drawn) gets `textLines` and the AC-7 text, not today's plain
  `about N lines over` with no `runOn`/`need`.

### Amendment of 2026-12-22 (RPG Publisher #116, owner D2) — a warning never names a scale at which the picture fits

Found in a real book export: `IMAGE_MOVED … did not fit after its text; moved to the next page, the space before it stays empty. It needs 183 % to fit there; minScale for this run is 60 %.` The sentence says the picture did not fit and, in the same breath, that it fits at 183 %. Cause (read in `fit-flow`, `emit/image.ts`, lines `use`, `d` and `need`; not yet reproduced with invented data, SCAR-024; the real book showed the sentence above): in a pinned compile (US-028 AC-15 to AC-20) the decision `d` that gives the warning is the **pinned** one from an earlier layout, while `need` is read afresh from the layout that is exported, where the picture has moved to a place with room. Two records of two layouts in one sentence.

- **AC-20 (the sentence is left out when the picture fits; owner D2).** `IMAGE_FLOATED` and `IMAGE_MOVED` carry the second sentence of AC-1 (and the `does not fit at any allowed scale` sentence of AC-2) only when the needed scale `N` is **under the record's `min`** (the run's `images.minScale`, or the picture's own floor when `minOf` is `"picture"`; owner 2026-12-22: N ≥ minScale, which includes every N ≥ 100). For `N` at or above `min` the message is its first sentence alone, unchanged in its words and **without a full stop at its end** (as AC-1 and AC-13 write it: the full stop belongs to the joint `. ` of the second sentence; owner 2026-12-23): the sentence is left out, not replaced (owner 2026-12-22, option A). One function writes both texts (`fitDecisionWarnings`), so Book export, Book preview and Publish Game (their reports `export-warnings.md` and the release report) show the same text. `ENTRY_OVERFLOW` (AC-5 to AC-7) is not changed (owner 2026-12-22: its record is fresh, not pinned, so N ≥ min is not expected there; read in the code, not measured). Examples (`images.minScale: 60`, picture `grid.png`, line 12):
  - `need` 183: before `Image "grid.png" did not fit after its text; moved to the next page, the space before it stays empty. It needs 183 % to fit there; minScale for this run is 60 %.` After: `Image "grid.png" did not fit after its text; moved to the next page, the space before it stays empty`
  - `need` 100: the same as 183 (the boundary is in: a picture that fits at 100 % fits).
  - `need` 99 with `minScale` 60: left out as well (99 ≥ 60): `Image "grid.png" did not fit after its text; moved to the next page, the space before it stays empty`
  - `need` 60 with `minScale` 60: left out (the boundary is in).
  - `need` 59 with `minScale` 60: unchanged: `… It needs 59 % to fit there; minScale for this run is 60 %.`
  - `need` 75 with `minScale` 80: unchanged: `… It needs 75 % to fit there; minScale for this run is 80 %.`
  - `IMAGE_FLOATED`, `need` 183 (SCAR-017, the same pattern): `Image "grid.png" did not fit after its text; placed at the top of the next page`
  - A record with `minOf: "picture"` (US-048 AC-6): the same rule; the sentence `minScale for this picture is 40 %` goes with the rest.
  - A record without `need` (an older engine): today's text, as AC-13 says.
  The manual (`manual/book/warnings.md`, `manual/book/images-and-cover.md`), `docs/technical/warning-codes.md` and the AC-16 text are changed with it: the needed scale is printed only when it is below the minScale that applies. Users of today's texts (SCAR-027), changed with their tests at the code step: `tests/unit/us-047-fit-feedback.test.ts:56,61,78,92`, `tests/unit/us-048-per-picture-minscale.test.ts:181,195`, `tests/plugin/us-028-fit-warnings.test.ts:183`, `tests/plugin/us-028-settle-export.test.ts:656`, `tests/integration/us-047-flow-need-pdf.test.ts:91`, `tests/integration/us-048-ac14-pdf.test.ts:145`. Each keeps a case with `need` under `min` (text as before) and gets cases at `need` = `min`, between `min` and 100, 100 and 183 (SCAR-019: `minScale` 60 and 99, as AC-1 lists settings).

---

## Notes

- **Decisions (amendment G0, owner, 2026-12-03, all as proposed):** (1) the
  fallback draws at the largest 5 % step whose slot fits the drawn space; it
  runs on only when `minScale` does not fit (AC-17). (2) The fact's `scale`
  records the drawn scale (AC-18). (3) AC-7 is decided from where the text
  ends as drawn, a marker after the text (AC-19). (4) Amend US-047 — new
  ACs AC-17 to AC-19, a new ticket (#211); M39 after the code.
- **SCAR-027 readers (amendment, listed at G1):** `<o2t-entry>.scale` —
  written in `emit/breaks.ts` (`mark`, read where drawn per AC-18), read by
  `tests/support/entries-pdf.ts` and asserted in
  `tests/integration/us-032-fit-pdf.test.ts:114-168`,
  `tests/integration/us-031-grow-pdf.test.ts:158`,
  `tests/integration/us-047-lone-picture-pdf.test.ts:366`; no plugin-side
  reader. `textLines` — written in `emit/breaks.ts` (`fin`), read in
  `src/core/entries/report.ts`, asserted in
  `tests/unit/us-047-fit-feedback.test.ts` and
  `tests/integration/us-047-lone-picture-pdf.test.ts:509` via
  `tests/support/entries-pdf.ts`. Each changes with its test at the code
  step.
- **Decisions (owner, 2026-12-03):** warning, no extra lower limit below
  minScale (R1-1, R1-2); "alone" = picture, credit, header and footer only
  (R1-3); largest fit, centred, capped by `minDpi` (R1-4, R2-12, R2-13);
  no new lone pages (R2-14); text alone → no percentage (R2-15); rounding
  down (R3-20); credit room (R3-22); preview = export (R3-23); manual
  (R3-24); one new story (G0 Q1); cap only for the new growth (G0 Q2);
  the class of AC-1/3/5/6, not `full-image` (G0 Q3); the number's scope
  (G0 Q4).
- **Open for the owner at G1 review:** AC-5 replaces "about N lines over"
  for the run-on illustration (the grown picture would otherwise count as a
  page of lines). Proposed; not yet decided.
- R2-11 (an Obsidian size stops growth) has no case in B1: flow pictures
  never grow here; it applies with B2.
- Users of today's texts and behaviour (SCAR-027), each changed with its
  test: `tests/unit/us-028-image-fit.test.ts:318,324` and
  `tests/plugin/us-028-fit-warnings.test.ts:40,42` (exact
  `IMAGE_FLOATED`/`IMAGE_MOVED` texts → AC-1); `tests/unit/us-032-fit.test.ts:127,142`
  (exact `ENTRY_OVERFLOW` texts: "Cave Wyrm" spread-landscape, "Fen Hare"
  page-text → check which case each is: AC-5, AC-7 or unchanged);
  `tests/plugin/us-032-entry-report-export.test.ts:96` (`"Marsh Owl":
  page-landscape, about 3 lines over` → AC-5 if its overflow is the run-on
  picture); `tests/integration/us-032-full-image-end.test.ts` (`full-image`,
  unchanged by AC-7); `manual/warnings.md:103-104`; US-028 AC-5 and US-032
  AC-5 texts (amendment notes pointing here).
- Read, not measured (SCAR-024/032): the run-on page holds the picture
  alone because the next entry always starts with a page break
  (`emit/breaks.ts`, entry loop); entry `img.w`/`img.h` are pixels
  (`emit/blocks.ts:132`). Both get a test at G2.
- Settings examples (SCAR-019): `images.minScale` 10, 50, 70, 99, 100;
  `entries.image.minScale` 10, 70, 100; `minDpi` 0, 300, 2400 (AC-9 table).

---

## Related tickets

- #208 — flow pictures: the needed scale in `IMAGE_FLOATED` / `IMAGE_MOVED` (AC-1 to AC-4, AC-13).
- #209 — entries: `ENTRY_OVERFLOW` names the run-on illustration, the columns or the text alone (AC-5 to AC-8, AC-13).
- #210 — entries: the illustration alone on its run-on page grows, capped by `minDpi`; docs (AC-9 to AC-14, AC-16). Depends on #209.
- RPG Publisher #116 — AC-20 (the amendment of 2026-12-22); tickets at G3.
- #211 — the amendment of 2026-12-03: the run-on fallback tries down to `minScale` (5 % steps, drawn space), `scale` = drawn, AC-7 from the drawn text end (AC-17 to AC-19, AC-13).
