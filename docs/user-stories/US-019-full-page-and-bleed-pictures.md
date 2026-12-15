# US-019 Full-page and full-bleed pictures

Related issue [#48](https://github.com/JollyOrc/rpg-publisher/issues/48).
Origin: Obsidian2Typst #101 ("Image rules").

Status: Draft (2026-12-15). G2 tests written (2026-12-15). G0 closed with the owner's answers of
2026-12-15. D1–D7 accepted as proposed (owner, 2026-12-15, "go"). G1
measurements 2026-12-15 (below); D8 and the test plan accepted (owner, 2026-12-15).

As a game author, I want to give a picture a page of its own, either inside
the margins or printed edge to edge into the bleed, and to mark many
pictures at once, so that plates and full-page art look like a printed game
book without hand-made page breaks.

## Decisions

The owner's answers, 2026-12-15 (G0 questions Q1–Q7 and the Q6 follow-up):

1. Two placements, written as pieces in the picture's reference, like
   `min N%` and `kind <name>` (US-048): `page` (one page, inside the
   margins) and `bleed` (one page, edge to edge into the bleed).
2. A placed picture is **deferred**: the text after it keeps filling the
   current page, and the picture takes the next page. No gap is left. Left
   or right page is not chosen (that waits for #41, spreads).
3. `bleed` fills the trim size and the bleed and is cropped around its
   centre, as the cover is, with the cover's crop warning threshold. `page`
   fits inside the margins and is never cropped.
4. A placed picture's page has no running header and no page number, as the
   cover; the page still counts.
5. `page` prints the caption under the picture. `bleed` has no caption;
   caption text there gives a warning.
6. Many pictures are marked in two ways besides their own pieces: a kind in
   `images.kinds` may carry the placement, and a comment region
   `%% images … %%` … `%% /images %%` (or the same marker on a heading)
   applies pieces to every picture inside it. File-name rules are dropped.
7. Inside a callout, quote, list, table cell, creature entry or the back
   notes, a placement has no effect and warns; the picture is set as today.
   In a two-column section the picture still gets its own page, and the
   columns continue around it.

## Acceptance criteria

The examples use the A5 test book (148 × 210 mm trim, bleed 3 mm, a
437 × 612 pt PDF page; text width 113.0 mm, 10 pt body text, facing pages,
page numbers and the running header on) and invented *Lantern Coast*
pictures. "Page n" is the PDF page.

- **AC-1. The pieces.** `page` and `bleed` are recognised as whole pieces
  of the reference, in both forms and in any order with the other pieces:
  `![[harbour.png|bleed]]`, `![[chart.png|page|The harbour chart]]`,
  `![The harbour chart|page](assets/chart.png)`,
  `![[chart.png|kind diagram|page]]`. Case-insensitive (`Bleed`). A
  recognised piece never appears in the caption. `pages`, `full page`,
  `bleed 3` are not pieces and stay caption text. With both `page` and
  `bleed`, the last one wins and the export warns `IMAGE_PLACE_CONFLICT`
  at the picture's line.

- **AC-2. Deferred placement.** A placed picture at the top level of the
  body goes to the top of the next page that has room for a page of its
  own; the text after it fills the current page first.

  Example (measured): `# Harbour`, six paragraphs, `![[harbour.png|bleed]]`,
  eight paragraphs. The PDF has 2 pages: page 1 the heading and all
  fourteen paragraphs (298 words); page 2 only the picture, no text.
  Without the piece the picture follows the sixth paragraph on page 1
  (today's fit).

  Example (measured): with level-one headings breaking the page, `# Tides`
  then the picture then eight paragraphs: page 2 holds "Tides" and the
  eight paragraphs, page 3 the picture. Anything printed on the page above
  the picture (here the heading) makes the picture wait for the next page.

  Example (measured): two placed pictures in a row (`bleed` then `page`)
  after six paragraphs: page 1 text, page 2 the `bleed`, page 3 the `page`
  picture; the eight paragraphs after them are all on page 1.

  Stability (measured): 0 to 34 paragraphs before a `bleed` picture, six
  after, one compile each: in all 35 books every paragraph is printed once,
  the picture page holds no text, and it is the page after the page where
  the text around it runs (pages 2, 3 or 4).

- **AC-3. `bleed` fill and crop.** The picture covers the whole PDF page
  (trim plus bleed on all four sides; inside the slug when there is one,
  as the cover, US-009 AC-11), keeps its proportions, is centred and
  cropped. When more than `cover.cropWarningPercent` of the picture is cut
  off, the export warns `IMAGE_BLEED_CROPPED` with the share, the picture's
  size in pixels and the page size, at the picture's line.

  Example (measured 2026-12-15): a 300 × 200 px picture on the A5 page is
  drawn 918 × 612 pt and cropped to 437 pt wide: 52.5 % cut off →
  `IMAGE_BLEED_CROPPED` with 5 % (built-in); none with
  `cropWarningPercent: 60`. (Corrected at #65: the first number, 52.4 %, was
  worked out from the rounded points 437 / 918; the sheet of 154 × 216 mm
  gives 52.47 %, rounded by the cover's rule to 52.5 %.)

- **AC-4. `page` fit.** The picture and its caption fit the text area of
  the page (inside the margins), centred horizontally and vertically, at the
  largest size that fits, never enlarged (D3), never cropped.

  Example (measured): a 300 × 200 px picture without caption on the A5 page
  is drawn 300 × 200 pt (its natural size), centred. A 200 × 300 px picture
  with the caption "The harbour chart" is drawn 200 × 300 pt with the
  caption under it. Larger pictures are scaled down: 800 × 400 px to
  320 × 160 pt (the text width), 600 × 900 px with that caption to
  313 × 469 pt, all inside the text area. (Corrected at #66, owner
  2026-12-15: the first numbers, 320 × 214 and 313 × 469 pt for the two
  small pictures, came from a probe that enlarged them, against D3.)

- **AC-5. The placed picture's page.** No running header, no page number;
  the page counts. The next page's number is one more than if the picture's
  page had a number. Contents, bookmarks and the running header of the
  pages around it are unchanged.

  Example (measured): picture page 2 shows no "2" and no header; page 3
  shows "3". Without the switch-off the folio "2" printed over the picture
  (guard case kept for G2).

  With a slug (measured, 5 mm, page 465 × 641 pt): the `bleed` picture
  covers trim plus bleed inside the slug (clip 14 pt from each edge,
  437 × 612 pt, drawn 918 × 612 pt); the slug stays empty, as the cover's.
  (Corrected at G2: the first G1 number, 408 × 584 pt, came from a probe
  that set the slug without resolving the page size.)

- **AC-6. Caption.** `page`: the caption prints under the picture, as for
  any picture. `bleed`: no caption; caption text in the reference warns
  `IMAGE_BLEED_CAPTION` with the text, at the picture's line.

- **AC-7. Kinds carry placement.** A kind in `images.kinds` may be a group
  with `place` (`page` or `bleed`) and an optional `min`, beside today's
  number form:

  ```yaml
  images:
    kinds:
      diagram: 90
      plate:
        place: bleed
      map:
        place: page
        min: 80
  ```

  `![[harbour.png|kind plate]]` is placed as `bleed`. A number stays a min
  only (US-048 unchanged). Any other `place` value or key is a settings
  error naming the path (`images.kinds.plate.place`). Settings tab row: D2.

- **AC-8. Region marker.** `%% images <pieces> %%` on a line of its own
  opens a region; `%% /images %%` on a line of its own closes it. The same
  marker on a heading line applies to that heading's section (to the next
  heading of the same or a higher level) and prints without the marker.
  `<pieces>` are the reference pieces: `page`, `bleed`, `kind <name>`,
  `min N%`, separated by spaces (D5). Every picture in the region gets
  those pieces unless it has its own of the same sort.

  Example:

  ```markdown
  ## Creatures of the Shoals %% images kind plate %%

  ![[eel.png]]
  ![[crab.png|page]]
  ```

  `eel.png` is placed `bleed` (kind plate); `crab.png` is placed `page`
  (its own piece wins).

  Marker rules as for `%% keep %%` (US-052/US-053): a marker inside a
  callout, quote or list is not read and not printed
  (`IMAGES_IN_CONTAINER`); a marker in the middle of a line is not read
  (`IMAGES_NOT_ALONE`); a region inside a region is ignored, the outer
  one applies (`IMAGES_NESTED`); an unclosed region runs to the end of the
  note (`IMAGES_UNCLOSED`); an unknown piece in the marker warns
  `IMAGES_PIECE_UNKNOWN` and the rest applies.

- **AC-9. Precedence.** For each sort of piece (placement, kind, min):
  the picture's own piece → the region's piece → the kind's value → the
  preset (`images.minScale`; no placement). Example: in an
  `%% images bleed %%` region, `![[chart.png|kind map]]` is placed `bleed`
  (the region's placement is a placement piece, the kind's `place` comes
  after it — D6).

- **AC-10. Where a placement has no effect.** Inside a callout, quote, list
  item, table cell, link, heading, footnote, creature entry or the back
  notes, `page` and `bleed` (own, region or kind) have no effect; the
  picture is set as today. An own piece or a region piece warns
  `IMAGE_PLACE_IGNORED` with the place, at the picture's line; a kind's
  placement there gives no warning (the kind may be meant for elsewhere).
  The cover is never placed.

- **AC-11. Inside a two-column section (US-018).** A placed picture in a
  column section interrupts it as an entry does (US-018 AC-6): the columns
  above its place close balanced, the picture is deferred to its own page
  (AC-2), and two columns resume right below the close (D8, accepted 2026-12-15).

  Example (measured): `## Shoals %% columns %%`, six paragraphs, the
  `bleed` picture, ten paragraphs, `## Tides`. Page 1: "Shoals", the six
  paragraphs balanced 3 + 3, then the ten paragraphs resumed in two
  columns; page 2 the picture; page 3 the last two lines of the columns,
  then "Tides" full width. The same with a `page` picture after 20 and
  before 30 paragraphs: 5 pages, picture on page 3.

  Measured and refused: the picture's slot inside the columns (it stayed a
  column wide and the picture was drawn over text on page 1), and a
  parent-scope slot inside the columns (the picture page also held 66 words
  of text).

- **AC-12. Image fit, keep and checks.** A placed picture is not part of
  image fit (`images.minScale`, `min N%`): no `IMAGE_FLOATED`,
  `IMAGE_MOVED` or `IMAGE_FIT_UNSETTLED` for it. Inside a kept passage
  (US-052) it is ignored like a page break (D7). The print resolution check
  (`images.minDpi`) uses the drawn size (for `bleed`, the cropped size,
  918 pt in AC-3's example).

- **AC-13. Both forms and every route.** Book export (PDF and the exported
  `.typ`, which recompiles to the same pages), the preview and the book in
  Publish Game show the same placement and the same warnings.

- **AC-14. Books without placements are unchanged.** A book with no `page`
  or `bleed` piece, no region and no kind with `place` exports the same
  `.typ` byte for byte as before.

## Decisions D1–D8 (accepted 2026-12-15)

- **D1. Words.** `page` and `bleed`. A picture named only `page.png` is
  unaffected (the piece is after a `|`).
- **D2. Settings tab row "Image kinds".** Today `name: value` numbers. Proposal:
  the row also reads and writes `plate: bleed` and `map: page 80`; the preset
  note may use either form.
- **D3. `page` never enlarged.** Proposal: a small picture stays at its
  natural size, centred (as today's pictures), not blown up to the page.
- **D4. Placed picture before a page-breaking heading.** The picture's page
  comes before the break (the picture stays in its chapter). Measured:
  `# Harbour`, six paragraphs, picture, two paragraphs, `# Tides` (break
  `page` and `right`): page 1 text, page 2 picture, page 3 "Tides".
- **D5. Region pieces separated by spaces** (`%% images kind plate min 40% %%`)
  rather than `|`. Proposal: spaces.
- **D6. Precedence of a region's placement against a kind's.** Proposal as
  AC-9: the region's explicit `bleed`/`page` beats a picture's kind; a region
  with only `kind` changes nothing for a picture with its own kind.
- **D7. Placed picture inside a kept passage.** The placement is
  dropped with `KEEP_BREAK_DROPPED`, as a heading's page break is.
- **D8. Columns around a placed picture (accepted, owner 2026-12-15).** The only measured
  way that works closes the columns at the picture's place: the text above
  ends balanced (a short two-column block, like before an entry) and the
  text after starts new columns below it. So a reader reads left then right
  above the place, then left then right again below it. Proposal: accept
  this. Alternative: move the picture's reference yourself to the end of a
  column section if the break looks wrong (no plugin change).

## Measurements (2026-12-15, G0)

Bundled Typst 0.14.2 through Book's converter, probes in
`~/Documents/Scratch/rpg-publisher/image-g0/`:

- Typst's own `#page(margin: 0pt, header: none, footer: none)` gives an
  edge-to-edge page, but the text before ends its page (gap); refused inside
  callouts and column blocks. Not used.
- A full-text-height float as a slot plus a page background that draws the
  picture on the slot's page: no gap, edge to edge on the next page (short
  and long case). Header and folio print over it until switched off by the
  same page query (AC-5). (Changed at #66: the float draws the picture
  itself, shifted to the sheet's edge. A page background of ours would
  replace a template's own background on every page of the book.)
- 300 × 200 px picture: `bleed` drawn 918 × 612 pt; `page` 320 × 214 pt
  (enlarged by the probe; 300 × 200 pt since D3).

G1, 2026-12-15 (`g1.probe.ts` → `g1.txt`, PNGs read at full page):
header and folio switched off by the same page query in the header and the
footer (AC-5); `page` with and without caption (AC-4); two in a row and
the sweep (AC-2); page breaks `page`/`right` after the picture (D4); slug
5 mm (AC-5); columns (AC-11, D8). All single compiles, so the preview,
which compiles once, gets the same placement (AC-13).

Not measured: a placed picture together with image fit floats and settle
retries on the same pages; a placed picture as the very first thing on an
empty page; facing pages off; the dpi of a cropped picture. These go into
G2 tests.
