# US-023 — Configurable header and footer

Status: Done (2026-12-22, #108–#112, M24; G5 review 2026-12-22), released in 1.5.0 · [#107](https://github.com/JollyOrc/rpg-publisher/issues/107), the rest of [#101](https://github.com/JollyOrc/rpg-publisher/issues/101) · Related: [#99](https://github.com/JollyOrc/rpg-publisher/issues/99), [#100](https://github.com/JollyOrc/rpg-publisher/issues/100), [#106](https://github.com/JollyOrc/rpg-publisher/issues/106), US-019, US-021 (AC-3, AC-9, AC-10, AC-11), US-026, US-032, US-033, US-004, US-012 · Released in 1.5.0 together with the eight earlier local commits (owner, D2).

Amended: 2026-12-24 AC-9 *Copied once* (#115; owner's decisions 2026-12-24; done 2026-12-24, no manual test; released in 1.5.1). 2026-12-24 AC-6 *Beside the centre*, with AC-2, AC-3 and AC-15 (#114; owner's decisions 2026-12-24; done 2026-12-24, no manual test; released in 1.5.1).

Numbering: Obsidian2Typst's own story `parts/book/docs/user-stories/US-023-templates-that-style-the-document.md` has the same number. Where this story means that one it says "the part's US-023"; the root tests are named `rpgp-us-023-…` (SCAR-011).

As a game author, I want to say what stands in the left, centre and right of the header and of the footer, in the whole book and on special pages, so that a cover, a chapter opening or an entries chapter can have its own furniture, without losing what my book prints today.

## Decisions (owner, 2026-12-22, "yes to all")

D1 a new story. D3 the slots are set in preset-note keys only; the settings tab keeps its rows as shorthands. D4 the old keys build the built-in slots; explicit slots win for their part; a preset that sets both warns with both lines. D5 one font role, size and colour per header and per footer. D6 no separator setting (a text item can be "◆"). D7 eleven overridable parts; an override replaces a slot or the whole part; `none` empties it. D8 a fixed, most-specific-first order for a page with two roles. D9 `page.mirror`, on by default on facing pages, no effect on single pages. D10 header pictures by the #99 line rule and `page.rowVerticalAlign`, the limits mirrored, shrink and warn with the same code naming header or footer. D11 the template's header or footer prints only where all Book slots of that part are empty globally; a per-part `none` prints nothing. D12 the marginalia item in explicit slots is independent of the page number; the built-in keeps today's coupling. (D2, the release timing, is not part of the story.) Where this text goes beyond a decision, the owner's answers to the open points of the G1 entry decide.

**G2 answers (owner, 2026-12-22, "yes to all"):** G2-1 the blank page a break adds after the glossary is an `addedBlank` page (AC-11, AC-13); G2-2 the colophon, contents and back notes pages are never `chapterOpening` pages (AC-11); G2-3 a creature's full-image page is its own part, `fullImagePage`, also when only `entriesChapter` is overridden (AC-11); G2-4 the pages after the last entry of an entries chapter belong to `entriesChapter` (AC-11); G2-5 the Defaults refuse the new keys with the preset-only message (AC-17). G2-6 and G2-7 (the warning's place in the unit test, the hint refresh and the stability tests) change no text of the story.

## Acceptance criteria

1. **Keys and shape.** Four new groups of keys under `page`, **in preset notes only** (the Defaults refuse them, unlike `cover`, which they ignore: G2-5, AC-17; D3):
   - `page.header` and `page.footer`: a group with the slots `left`, `centre` (`center` is accepted as the same name, as for `marginaliaAlign`) and `right`, each **a list of items** (AC-2), or the text `none`, or `[]`, which empty the slot; and the style keys `font`, `size`, `color` (AC-5). A slot that is not written is empty.
   - `page.mirror`: `true` or `false`, built-in **`true`** (AC-10).
   - `page.parts.<part>`: the overrides of AC-12, with the part names of AC-11.
   - Each of `header` and `footer` is *explicit* in a preset as soon as the note has the key with at least one slot written; then **the built-in of that half is not built at all** (AC-4): a footer written with only a `left` slot has no page number unless a `pageNumber` item says so. A group with no slot (`page.footer: {}`, or only style keys) is not explicit: the built-in is built, in that style (AC-5).
   - The keys travel with the preset through Book preview, export and Publish Game like the other page keys (SCAR-037: no value is dropped between the note and the Typst; a G2 test uses non-default values through the real compile).
   - Example (facing A5 book, *Lantern Coast*): `page.footer.left: [{text: "Lantern Coast"}]` and `page.footer.right: [pageNumber]` print the words at the inside edge and the number at the outside edge of every body page; no marginalia, because no `marginalia` item is written.

2. **Items.** A slot lists items; they stand in the written order on one baseline (AC-6). Five kinds:
   | Written | What it prints |
   | --- | --- |
   | `text: "Lantern Coast ◆"` | the text, as plain text: no Markdown, no wiki link, no placeholders; it passes through the one escaping function for Typst text (rule 6). An empty text is accepted and prints nothing. |
   | `picture: {path: "Layout/Icons/lantern.png", lines: 2}` | a vault picture, `lines` from 1 to 10 (fractions allowed, `1.5`), **default 2**; the height is the #99 line rule at the header's or footer's own size (AC-9). The path is classified like `marginIcon` (US-021 AC-8): a value ending in `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` or `.svg`, in any case; any other value is refused (AC-15). |
   | `pageNumber` | the page number as the folio prints it today: arabic, roman in the roman front matter, nothing on a page whose numbering is none (US-026 AC-3, AC-4). |
   | `runningHeader` | the running header of today, with all its logic (AC-8). |
   | `marginalia` or `marginalia: {lines: 3}` | the chapter marginalia of the page (AC-7), pictures `lines` high (default: the effective `page.marginaliaPictureLines`, built-in 2). With `beside: true` (centre slot only) the row hangs beside the centre: AC-6 *Beside the centre* (#114). |
   - Any item may stand in any slot of the header and of the footer, any number of times (a footer `right: [pageNumber, pageNumber]` prints it twice). The bare words are exact: `pagenumber` is not an item (AC-15).
   - A list item is either one of the three bare words or a group with **one** key among `text`, `picture`, `marginalia`; a group with two of them, or with another key, is refused (AC-15).

3. **The built-in reproduces today's output.** A preset and Defaults that set none of the new keys print **the same pages as the code at the start of #107 (`b758d8d`, #106 in)** on every role below, facing and single (SCAR-027): the same text runs, positions, pictures, page count and warnings (the Typst text may differ: one drawing code serves the built-in and the slots, SCAR-017). A5 print with 3 mm bleed, top 21 mm, bottom 25 mm, running header level 2, chapter marginalia "Watch" + a picture on *Harbour* (measured at G0, 2026-12-22, from the PDF; the two roles marked † are from code, not looked at):

   | Page role | Header | Footer |
   | --- | --- | --- |
   | Cover and its blank | none | none |
   | Colophon, contents, with roman front matter | none | folio iii, iv |
   | The same without roman front matter (`front: none`) | none | none |
   | Added blank (a break) | none | folio only |
   | Chapter opening (a level-1 heading starts) | none | folio + marginalia |
   | Chapter page | running title | folio + marginalia |
   | Glossary opening / next page | none / "Glossary" | folio |
   | Padding, back notes | none | folio only |
   | Entries chapter opener / entry pages | none (empty) | folio + marginalia |
   | Entry overflow page | "Fen Hare (continued)", bold | folio + marginalia |
   | Blank inside an entries chapter | none | folio only |
   | † Full-image creature page | none (with `entries.fullImageHeader`: the running header) | none (with it: folio, no marginalia) |
   | † Placed picture's page | none | none |

   - **Written out.** The built-in on **facing** pages with `page.marginaliaAlign: beside`, written as slots, is `page.header.centre: [runningHeader]` and `page.footer.right: [marginalia, pageNumber]` (with `page.mirror` on). That preset prints the same pages as the built-in on every row of the table (a G2 test compares the two PDFs). On single pages the built-in is **not** what that text gives: there the number is centred and the marginalia row hangs beside it; a single-page book written as slots puts the number where it says (AC-10's example). Since #114 the single-page built-in can be written out too: `page.footer.centre: [pageNumber, {marginalia: {beside: true}}]` (AC-6 *Beside the centre*).
   - **The single-page room.** In the built-in the marginalia row is a hanging item: it takes no width in the footer, and its room is measured from the text width, not from the slot it hangs on. On A5 (text width 320.31 pt) beside the number `12` (8.37 pt at 9 pt) the room is 302.9 pt on facing pages and 147.0 pt on single pages (US-021 AC-10, measured at #101 G2); the G0 probe of 2026-12-21 had a row hanging in a centre slot measure the slot and shrink, and that must not come back. A test reads the row's width and position on a single page: a 2 : 1 picture 35.4 × 17.7 pt stands at its AC-10 position, unscaled.
   - **Settings that shape the built-in** keep their meaning exactly: `page.folios`, `page.runningHeader`, `page.runningHeaderLevel`, `page.marginaliaPictureLines`, `page.marginaliaAlign` (four values, US-021 AC-10), `page.rowVerticalAlign` (AC-11), and the existing warnings with their texts (`MARGINALIA_SMALL`, `MARGINALIA_PICTURE_SHRUNK` in its footer texts, `MARGINALIA_IGNORED`).

4. **Old keys and explicit slots (D4).** The old keys are **shorthands**: they build the built-in slots, and nothing else reads them.
   - Which old key belongs to which half: `page.folios` and `page.marginaliaAlign` to the footer; `page.runningHeader` to the header. When a half is explicit (AC-1) its old keys no longer have any effect: the explicit slots win. `page.runningHeaderLevel` (the level of a `runningHeader` item), `page.marginaliaPictureLines` (the default `lines` of a `marginalia` item) and `page.rowVerticalAlign` (every picture, AC-9) are **still read** by explicit slots; they are not overridden.
   - The chain is unchanged: an old key comes from the preset, else the Defaults, else the built-in. Explicit slots exist only in a preset note, so a Defaults value of `page.folios: false` does not touch an explicit footer and says nothing about it.
   - **Both set.** A preset that has an explicit half and also sets an old key of that half **in the same note** is valid and warns: `PAGE_FURNITURE_CONFLICT`, once per old key, at the explicit key's line, naming both lines: `page.footer (line 13) replaces page.folios (line 9) of preset "Book"; page.folios is not used` (the line of the `footer:` key, as E4). The same for `page.marginaliaAlign` and `page.footer`, `page.runningHeader` and `page.header`. No warning for `runningHeaderLevel`, `marginaliaPictureLines` and `rowVerticalAlign` (they still apply), and none when only a part override (AC-12) and an old key meet.
   - Example: a preset with `page.folios: false` and `page.footer.right: [pageNumber]` prints the number (the slots win) and warns once; the same preset with the footer removed prints no page number and no warning.
   - `pageNumber` anywhere (a slot of either half, a part override) counts as page numbers **on** for the book's page counting: `numbering`, the roman or `none` front matter and the cover's `numbering: none` (US-019 AC-3, US-026 AC-3 and AC-4) follow the items, not `page.folios`, in an explicit book.

5. **Style (D5).** One style per header and per footer, from three keys of the half: `font` (`body`, `heading`, `caption` or `code`: the font roles of `fonts`, with their family; built-in **`body`**), `size` (a number of pt greater than 0 and at most 200, as `fonts.<role>.size`; built-in **0.9 × the body size**, 9 pt at 10 pt), `color` (`#rrggbb`, `colour` accepted; built-in: the text colour). Every item of the half uses it, a part override (AC-12) too, and so does the built-in half when it is not explicit (`page.footer.font: heading` alone styles today's page number): no style per slot, per item or per part. The `(continued)` line stays bold. The height of a picture line (AC-9), the gap of AC-6 (1 em) and the 6 pt of `MARGINALIA_SMALL` are read at this size. Measured at G0 for 9 pt only: the header baseline (AC-9); other sizes, other fonts and the effect of `color` on pictures (none: a picture keeps its colours) are measured at G2. Refused values are problems of the preset (AC-15). With nothing set the output is the built-in's (AC-3).

6. **The row of a slot: order, gap, room, overflow.**
   - The items of a slot stand on **one baseline** in the written order, **1 em** apart (the gap of today's marginalia beside the folio: 9 pt at the built-in size). The left slot starts at the left text edge, the right slot ends at the right text edge, the centre slot is centred on the text area and never moves. The baseline of a header is the running header's today, of a footer the folio's today (AC-9).
   - **Room.** With the text width W and the gap g: where the centre has content its width is c and the left and the right slot each have (W − c)/2 − g; where the centre is empty a side has W − (the other side's width) − g, or W when the other side is empty too; the centre has W − 2 × (the wider side) − 2g. In the built-in (centre only in the header, one slot in the footer) the room is W, as today.
   - **Overflow.** Text (static text, running header, page number) never shrinks; a text wider than its room **wraps** in the room, as the running header does today (measured at G1, A5 print, top 21 mm: a title wider than the text width gives two lines at 29.90 and 41.67 pt from the page top, 11.77 pt apart, the last on the header baseline). A slot with a picture or the marginalia item keeps its text rows unwrapped: the marginalia row and each picture are scaled to the room left in the slot (aspect kept, about the baseline), as US-021 AC-3 does for the row; a marginalia row shrunk below 6 pt warns `MARGINALIA_SMALL` as today (naming the slot when the slot is explicit), a static picture shrunk to fit warns `MARGINALIA_PICTURE_SHRUNK` (AC-9). Wrapped lines of the footer (measured at G2, A5 print, bottom 25 mm, 9 pt): the first line stands on the footer baseline (568.60 pt from the page top) and the further lines **below** it, 11.77 pt apart, the opposite of the header, whose last line is on the baseline and whose lines go up.
   - **Beside the centre (#114; owner, 2026-12-24).** `marginalia: {beside: true}` in the `centre` slot of a header or a footer, globally or in a part, is the hanging row of the single-page built-in (AC-3):
     1. **Place.** The row starts 1 em to the right of the centre's other items, takes no width and never moves them. Its place in the list does not matter. It is on the right on every page: `page.mirror` does not change it. It can be combined with `lines`.
     2. **Room.** The row has the room from there to the right text edge. Where the right slot prints something, the row ends 1 em before it. Too long a row is scaled as in *Overflow*, with `MARGINALIA_SMALL` below 6 pt. The left slot does not change its room. Words in the right slot keep their size; if they fill the whole side, no room is left and the row is not visible (the warning says 0.0 pt).
     3. **Written out.** On single pages `page.footer.centre: [pageNumber, {marginalia: {beside: true}}]` prints the same pages as the built-in with `page.marginaliaAlign: beside` or `center`, wherever the page has a number. On a page without one the row still prints, as every marginalia item in a slot does (AC-7); the built-in prints none there.
     4. **Refused.** In a `left` or `right` slot, twice in one slot, and with a value that is not `true` or `false` (AC-15). `beside: false` is the same as not writing it.
     5. **The built-in too.** Rule 2 also holds for the built-in's own hanging row when a part writes the right slot. In 1.5.0 a long row printed over those words. No other page of a preset without `beside` changes.
     - Examples (A5 print, single pages, page 12, footer 9 pt, x from the page's left edge; measured at G0 and G1 with the rules simulated). *Short*: *Watch* with a 2 : 1 picture. *Long*: *Watch by the Lantern Coast Guild of Keepers and Wardens*. Footer centre `[pageNumber, {marginalia: {beside: true}}]`:

       | Row | Also written | Number at | Row at | Row size |
       |---|---|---|---|---|
       | short | nothing | 221.2 | 238.5 | 9 pt, as the built-in |
       | short | `right: [{text: "Lantern Coast"}]` (at 333.6) | 221.2 | 238.5 | 9 pt |
       | long | nothing | 221.2 | 238.5 | 6.09 pt, as the built-in |
       | long | `left: [{text: "Lantern Coast"}]` | 221.2 | 238.5 | 6.09 pt |
       | long | `right: [{text: "Lantern Coast"}]` (at 333.6) | 221.2 | 238.5 | 3.57 pt, `MARGINALIA_SMALL` |
       | long, built-in footer, page 1 | `page.parts.chapterOpening.footer.right: [{text: "Lantern Coast"}]` | 223.3 | 236.5 | 3.65 pt, `MARGINALIA_SMALL` (1.5.0: 6.18 pt, over the words) |

       The warning of the fifth row: `The chapter marginalia are printed at 3.5 pt to fit in page.footer.centre (under 6 pt); shorten them`.
   - Example (A5 print, W = 320.31 pt, header 9 pt, 3 mm bleed, top 21 mm; widths measured at G1 in Typst 0.14.2, Libertinus Serif): `left: [{text: "Lantern Coast"}]` 51.90 pt, `centre: [runningHeader]` with the title *Harbour Watch* 57.14 pt, `right: [{picture: {path: "Layout/Icons/lantern.png"}}]` a 300 × 200 px picture at the default 2 lines 17.69 × 26.54 pt. The sides have (320.31 − 57.14)/2 − 9 = 122.59 pt, the centre 320.31 − 2 × 51.90 − 18 = 198.51 pt. A title of 200.24 pt (*Harbour Watch by the Lantern Coast Guild of Keepers*) is 1.73 pt too wide for that centre and wraps onto two lines; in the built-in header (centre only, room 320.31 pt) it stands on one. These numbers are computed from measured widths; the positions are measured at G2.

7. **Page number and marginalia items (D12).**
   - `pageNumber` prints in any slot (AC-2); on a page whose numbering is none (`front: none`) it prints nothing, while other items of the slot print.
   - `marginalia` prints the text of the section the page lies in, by the resolver of US-021 AC-9 used **unchanged** (`o2t-marginalia(p)`: levels 1 to 3, inheriting, clearing, the last section starting on the page, ended by the start of the contents, the colophon, the back notes or the padding, none on a page added by a break and on a creature's full-image page). **In an explicit slot it prints wherever it has a value, with or without a page number**: with `page.folios` off, with no `pageNumber` item in the book, on a page with `front: none` when the resolver gives a value, in a header. In the **built-in** it keeps today's coupling: beside the folio, only where the folio prints, none with `page.folios` off (US-021 AC-3, AC-10).
   - The row stands in its slot as an item of the row (AC-6): `page.marginaliaAlign` does not apply to it (the slot is the place), `page.rowVerticalAlign` does (AC-9). A text-only row, ornaments and pictures keep their source order on one baseline (US-021 AC-10 *Composed*), also in a header and in two columns (the furniture is the page's, the room is the text area's width). `MARGINALIA_SMALL` and `MARGINALIA_IGNORED` keep their codes and texts.
   - Example: footer `left: [marginalia]`, `right: [pageNumber]`, `page.folios` not set: *Harbour* (declaration *Watch*) prints *Watch* at the left text edge and its page number at the right edge; with `right: []` it prints *Watch* alone, where the built-in would print nothing for a book without folios.

8. **The running header item.** `runningHeader` prints what today's header prints on the page, whatever slot it stands in and at whatever level `page.runningHeaderLevel` says (built-in 2): the title of the page by US-019 AC-5 (none on a page where a level-1 heading starts; else the first heading of the level on the page; else the last heading before it of that level or higher), without footnote calls (US-019 AC-6, AC-7); in an entries chapter the section title, "" on the opener page and the tail titles after the last entry (US-033 AC-7, US-036 AC-6); the bold `<heading> (continued)` on an entry's overflow page (US-032 AC-8, which stays inside the item: no extra part, D7); nothing on an added blank page and on the colophon, contents, back notes and padding ranges (US-025 AC-6, US-026 AC-6). One implementation for header and footer slots (SCAR-017). Other items of its half are not affected by the item's hiding rules: a `text` next to it prints on the same pages as anywhere else.
   - Example: in a header `left: [{text: "Lantern Coast"}]`, `centre: [runningHeader]`, the colophon page prints *Lantern Coast* at the left and nothing in the centre; the page after a chapter opening prints both.

9. **Pictures (D10).** A static `picture` and the pictures of a `marginalia` item are placed by one rule in the header and in the footer:
   - **Height.** N lines are N × cap height + (N − 1) × leading, at the half's own font and size (US-021 AC-8, AC-10: Libertinus Serif, 9 pt: cap 5.92 pt, leading 5.85 pt; 1 line 5.92 pt, 2 lines 17.69 pt, 3 lines 29.46 pt), aspect and colours kept, enlarged or reduced to that height.
   - **Place** by `page.rowVerticalAlign` (US-021 AC-11; built-in `bottom`): `bottom` the foot on the baseline, `top` the top at the capitals' top (the picture hangs h − cap below the baseline), `center` the middle at half the cap height above it; the text of the slot never moves. The same distances in the header and in the footer.
   - **Limits.** A picture stays at least 3 mm inside the trim edge (the edge less bleed and slug; the page edge without bleed) and does not reach into the text area. **Footer:** the limits of US-021 AC-10 and AC-11, unchanged (D, E; `bottom` ≤ D, `top` ≤ E + cap, `center` the smaller of 2D − cap and 2E + cap). **Header, mirrored:** the header baseline stands 0.7 × the Typst top margin from the page edge (measured at G0, Typst 0.14.2, 9 pt: 16 / 21 / 26 mm → 31.75 / 41.67 / 51.59 pt); let U be the room from that baseline up to 3 mm inside the trim edge and T the room down to the text area's top. `bottom` ≤ U (it grows toward the trim edge), `top` ≤ T + cap (it grows toward the text), `center` the smaller of 2U − cap and 2T + cap. A height equal to the limit, or above it by less than 0.01 pt, fits.

     | Typst top margin (bleed 3 mm) | baseline | U | T | `bottom` max | `top` max | `center` max |
     | --- | ---: | ---: | ---: | ---: | ---: | ---: |
     | 16 mm (13 + 3) | 31.75 | 14.74 | 13.60 | 14.74 pt = 1.7 lines | 19.53 pt = 2.1 | 23.56 pt = 2.4 |
     | 21 mm (18 + 3) | 41.67 | 24.66 | 17.86 | 24.66 pt = 2.5 | 23.78 pt = 2.5 | 41.64 pt = 4.0 |
     | 26 mm (23 + 3) | 51.59 | 34.58 | 22.11 | 34.58 pt = 3.4 | 28.03 pt = 2.8 | 50.14 pt = 4.7 |
     | 21 mm, no bleed | 41.67 | 33.17 | 17.86 | 33.17 pt = 3.3 | 23.78 pt = 2.5 | 41.64 pt = 4.0 |

     `bottom` and `top` limits are the G0 numbers (U and T from the measured baselines, 3 mm = 8.50 pt); `center` and the no-bleed row are computed from them and are **measured at G2**, as is every size other than 9 pt (body 10 pt), other fonts, and a slug. Lines are rounded down to 0.1, so a limit never reads as more than it is. Reading the table: at 21 mm the default 2 lines (17.69 pt) fit under all three alignments; 3 lines (29.46 pt) are printed 24.66 pt high (2.5 lines) under `bottom` and 23.78 pt (2.5 lines) under `top`, and fit under `center`. At 16 mm 2 lines fit under `top` and `center` but are printed at 1.7 lines under `bottom`, the built-in alignment. **With the default 2 lines**, a `bottom`-aligned header picture shrinks whenever U < 17.69 pt, that is a Typst top margin under 17.5 mm with 3 mm bleed (0.7 × margin − 17.01 pt; under 13.2 mm without bleed: 0.7 × margin − 8.50 pt): a book with so small a top margin and a header picture gets the warning (computed, G2 measures it).
   - **Warning.** A picture that did not fit is drawn at its limit (aspect kept, narrower) and warns **`MARGINALIA_PICTURE_SHRUNK`** once per picture item (per declaration for the marginalia item, as US-021 AC-10), at its line, with the fewest lines on any page, rounded down to 0.1, naming the half and the side that ran out. In the **built-in footer** the texts are those of US-021 AC-10 and AC-11 unchanged. In **explicit slots and in the header**:
     - text side: `The header picture "Layout/Icons/lantern.png" is set to 3 lines (page.header.right[1] of preset "Book") but only 2.5 lines fit between the header and the text; it is printed at 2.5 lines`;
     - trim side, header: `… but only 2.5 lines fit below the trim edge with page.rowVerticalAlign "bottom" (3 mm are kept clear for the cut); it is printed at 2.5 lines`; footer: `… above the trim edge with …` as US-021 AC-11;
     - the marginalia item names itself `The chapter marginalia picture in the header` / `in the footer`; the origin parenthesis names the item's path (`page.footer.left[2] of preset "Book"`) or, for a `marginalia` item without `lines`, the three forms of US-021 AC-10;
     - no room (the limit under 1 pt): `… but no room is left …; it is not printed (a larger top margin gives it room)` (`bottom margin` in a footer); the rest of the slot is printed. Where pages differ the page with the fewest lines names the side; at the same lines the text side.
   - **Missing.** A path that is not found, is outside the vault or is not a picture gives `PAGE_PICTURE_MISSING`, once per path and export: `Header picture "Layout/Icons/lantern.png" (page.header.right[1]) was not found; it is not printed` (or `is not an image`); the rest of the slot is printed. The path goes through the same asset resolver and has the same outcomes as `marginIcon` (US-021 AC-8; SCAR-033: it is never joined as text).
   - **Carried.** The picture is copied into the export like `icon` and the marginalia images: Book preview and export, the exported Typst folder (compiled again it draws the picture) and Publish Game.
   - **Copied once (amended 2026-12-24, #115).** A slot picture that lies outside the folder of the exported note is not copied a second time when that folder, or a folder below it, already holds a file with the same extension and the same bytes (Compile's copy for a chapter row): the first such file by name is used for both.
     1. **Sizes first.** The file sizes the vault knows are compared before anything is read. A file of another size is not read; nor is a slot picture of which no file with its extension has the size. Where a size is not known the file is read, as before.
     2. **Memory.** A file that is no match is let go before the next one is read: at most the slot picture and one other file are held.
     3. **Same result.** Which file is found, the copied files and the pages stay as in 1.5.0; a file that cannot be read is no match.
     4. **Not covered (owner, 2026-12-24).** A note at the vault root, and a slot picture inside the note's own folder: both files are copied, the pages are the same. The manual says so.
     - Examples: `Compiled/Book.md`, slot picture `Layout/lamp.png` (200,000 bytes).

       | PNG files below `Compiled/` | Files read | Copied |
       |---|---|---|
       | 91 files of other sizes (130 MB) | 0 (before: 92) | `assets/_external/lamp.png` |
       | the same and `assets/lamp.png`, the same bytes | 2 (before: up to 93) | `assets/lamp.png` |
       | the same and `assets/coast.png`, 200,000 other bytes | 2 | `assets/_external/lamp.png` |
       | `assets/coast.png` (200,000 other bytes) and `assets/lamp.png` (the same bytes) | 3 | `assets/lamp.png` |
       | note `Book.md` at the root, `assets/lamp.png` with the same bytes | 0 | `Layout/lamp.png` and `assets/lamp.png` |

       "Files read" counts this search only; the picture check of every used file (its first bytes) is not part of it.
   - Example: footer `left: [{picture: {path: "Layout/Icons/lantern.png", lines: 3}}]` on A5 print, 25 mm bottom (D = 27.18 pt): printed 27.18 pt high = 2.8 lines (US-021 AC-10's number) with the warning; header `right: [{picture: {path: "Layout/Icons/lantern.png"}}]`, top 21 mm, `bottom`: 17.69 pt high, its foot on the baseline 41.67 pt from the page top, its top 23.98 pt from the page top, which is 6.97 pt below the 17.01 pt line (trim edge + 3 mm); a 300 × 200 px picture is 26.54 × 17.69 pt.

10. **Mirroring (D9).** `page.mirror`: built-in `true`, read only with `page.facingPages` on; single pages are never mirrored (US-021 AC-10).
    - **On, facing pages:** on a left-hand (even) page the `left` and `right` slots swap sides **and the order of the items inside them reverses**, so `left` is the inside and `right` the outside on every page (US-021 AC-10); the `centre` slot is not changed. `right: [marginalia, pageNumber]` therefore prints *marginalia, number* on a right-hand page and *number, marginalia* on a left-hand page: the number is outermost on both, which is the built-in of AC-3.
    - **Off:** every page prints the slots as written; `right: [pageNumber]` is at the right edge of every page. The built-in with `page.mirror: false` prints its number at the right edge of every page, and `marginaliaAlign: left` is the left text edge on every page (instead of the inside).
    - Example (A5, W = 320.31 pt): footer `left: [{text: "Lantern Coast"}]`, `right: [pageNumber]`: on a right-hand page the words start at the left text edge and the number `12` ends at the right edge; on a left-hand page (mirror on) the words end at the right text edge (the inside) and the number starts at the left text edge; mirror off: both pages like the right-hand one; a single-page book: like the right-hand page, whatever `page.mirror` says.

11. **Parts (D7).** Eleven pages' roles can be overridden, with these names in `page.parts` and these page ranges (a role is told by markers the layout reads; AC-18):

    | Part | Pages | Today's header / footer (AC-3) | How it is told today |
    | --- | --- | --- | --- |
    | `cover` | the cover and its blank page (`cover.blankPageAfter`); no back cover exists (`cover.back` is ignored) | none / none | its own `page` rule |
    | `colophon` | the colophon pages (US-022) | none / number | shared part range |
    | `contents` | the contents pages (US-027) | none / number | shared part range |
    | `chapterOpening` | a page where a level-1 heading starts | none / number + marginalia | the heading |
    | `addedBlank` | a page added by a break rule | none / number | `o2t-blank` |
    | `padding` | the padding pages before the back notes (signature, US-026) | none / number | shared part range |
    | `glossary` | the pages from the glossary's opening to the next chapter | running title / number + marginalia | **no marker today** |
    | `entriesChapter` | the pages of an entries chapter, opener included (US-033) | "" / number + marginalia | `o2t-chapter-start/end` |
    | `backNotes` | the back notes pages (US-022) | none / number | shared part range |
    | `placedPicture` | the page of a picture placed on a page of its own (US-019 AC-5) | none / none | `o2t-placed-on` |
    | `fullImagePage` | a creature's picture page of an entries chapter (`full-image`, US-032 AC-6) | none / none (with `entries.fullImageHeader`: the global header and footer) | the `o2t-entry` fact |

    - The overflow page of an entry is not a part: its "(continued)" line stays inside the `runningHeader` item (AC-8).
    - Colophon, contents, back notes and padding share one range marker today and the glossary has none: **a part needs its own marker** before it can be overridden alone, and a new marker must not be read by the marginalia lookup, which reads `o2t-part-start` and ends a chapter at the contents, the colophon, the back notes and the padding as it does now (SCAR-039; US-021 AC-9 *Pages*). Pages of the glossary are told from the glossary's heading to the end of its pages; the exact end is measured at G2 on an invented book with a glossary before and after other chapters.
    - The page of a part keeps every structural rule it has today unless an override says otherwise: with no override a cover, a placed picture's page and a full-image page without `entries.fullImageHeader` have no header and no footer, **also when global slots are written** (AC-13).
    - **Open pages, decided (G2 answers).** (a) The **blank page a break adds after the glossary** (before the next level-1 heading) is an `addedBlank` page; with `glossary` and `addedBlank` both overridden it prints `addedBlank`'s slots and not `glossary`'s. (b) The **colophon, contents and back notes** pages are never `chapterOpening` pages, whatever heading the page starts with: a `chapterOpening` override does not reach them and they keep the global slots (or their own part's override). (c) A creature's **full-image page** belongs to `fullImagePage` only, never to `entriesChapter`: with only `entriesChapter` overridden it has no header and no footer (with `entries.fullImageHeader`: the global slots), exactly as with no override. (d) The **pages after the last entry** of an entries chapter (the quick reference, the encounter sheet page, anything later written there; US-033 AC-7, US-036 AC-6) belong to `entriesChapter`, a page of them where a level-1 heading starts excepted (`chapterOpening`, AC-13).

12. **Overrides (D7).** `page.parts.<part>` is `none` (both halves empty), or a group with `header` and/or `footer`; each of those is `none` (the half empty), or a group of slots written as in AC-1.
    - **A written slot replaces that slot** of the global header or footer on the pages of the part; the slots not written there **stay as the global ones** (an override with only `right` keeps the global `left` and `centre`). `none` or `[]` on a slot empties it; `none` on a half empties the whole half; a half not written is the global one. So an override **replaces a slot or the whole part**; it never merges items into a slot.
    - The global ones are the explicit slots when the half is explicit, else **the built-in's slots for the page's facing setting**: facing: header `centre: [runningHeader]`, footer `right: [marginalia, pageNumber]` (with the shape of `page.marginaliaAlign`: `left` → `left: [marginalia]`, `right: [pageNumber]`; `center` → `centre: [marginalia]`, `right: [pageNumber]`; `beside` and `right` as written in AC-3); single: header `centre: [runningHeader]`, footer `centre: [pageNumber, marginalia]` with the marginalia hanging beside the number (`left`: `left: [marginalia]`, `centre: [pageNumber]`; `right`: `centre: [pageNumber]`, `right: [marginalia]`; `center` as `beside`). An override of the `centre` footer slot on a single page replaces the number **and** the hanging row; an override of `right` leaves them.
    - Examples (*Lantern Coast*, A5 print, facing, built-in elsewhere):
      - `page.parts.cover: none` changes nothing (a cover has no furniture today); `page.parts.cover.footer.centre: [{text: "Lantern Coast"}]` prints those words on the cover and its blank page where a body page's footer baseline stands (the cover page has no margin: measured at G2, over the picture).
      - `page.parts.addedBlank.header: none` is today's header on added blank pages with nothing else changed.
      - `page.parts.chapterOpening` with `footer: {centre: [{text: "◆"}, pageNumber, {text: "◆"}], right: none}` and `header: none`: a chapter opening prints *◆ 12 ◆* centred, no outer number and no marginalia; every other page is unchanged.
    - A part named in `page.parts` that has no page in the book changes nothing and warns nothing.

13. **A page with two roles (D8).** One fixed order, most specific first, documented in the manual: `placedPicture`, `fullImagePage`, `cover`, `addedBlank`, `padding`, `chapterOpening`, then `colophon`, `contents`, `backNotes`, `glossary`, `entriesChapter` (in that order within the tier), then the global slots. The first part of the order that is **overridden** for that header or footer and that the page belongs to decides the half; a part with no override for that half is skipped (so the half falls through to the next role and in the end to the global slots).
    - Examples with a distinct text per part: the opening page of a glossary that has `glossary` and `chapterOpening` overrides prints `chapterOpening`'s; the opener of an entries chapter (a level-1 heading starts there) prints `chapterOpening`'s, the next entry page `entriesChapter`'s; a creature's full-image page inside an entries chapter prints `fullImagePage`'s; an added blank inside an entries chapter prints `addedBlank`'s; a padding page after the back notes prints `padding`'s; with only a `backNotes` override, a padding page that lies in the same range prints the global slots, not `backNotes`'s.
    - Examples for the open pages (AC-11): the facing role book with a glossary of one page followed by a blank (the next level-1 heading is on a right-hand page) and `glossary` and `addedBlank` overrides prints `glossary`'s text on the glossary's page and `addedBlank`'s on the blank; a book with only a `chapterOpening` override prints it on the openings of *Harbour*, the glossary, *Pier* and the entries chapter and **not** on the colophon, the contents and the back notes (their footers are those of a book without the override); an entries chapter with only an `entriesChapter` override prints it on the opener, the entry pages, the overflow page and the page after the last entry, and prints nothing on a creature's full-image page (the global slots there with `entries.fullImageHeader`).
    - The header and the footer of a page are decided separately (a `chapterOpening` override of the footer alone does not change that page's header).
    - **Global slots reach every body page**: `page.header` and `page.footer` print on a page of any part that has no override, including added blanks, the colophon, the contents, the padding and the back notes, where the author uses `none` overrides to stop them. They do not reach a cover, a placed picture's page or a full-image page without `entries.fullImageHeader` (AC-11).

14. **A template's header or footer (D11).** Today Book's footer wins over a template's where page numbers are on and the template's footer prints only with page numbers off; the header likewise with the running header off (the part's US-023 AC-3; measured at #101 G0). With slots: Book writes a header (footer) rule **only when some Book slot of that half has content** — a global slot or a part override. When **all Book slots of that half are empty globally** (`page.header: none`, or the built-in with `page.runningHeader: false`; the footer with `page.folios: false` or with the global footer written with no item) **and no part override gives it content**, the template's own header (footer) prints on every body page (the cover and its blank page and a full-image creature page stay clean, as today: owner, 2026-12-22). As soon as Book writes that half, it replaces the template's on every page, and a page whose slots are empty prints **nothing**, not the template's. **A per-part `none` prints nothing** there and never falls back to the template's.
    - Example: a template `set page(header: [MU HEADER BAR])` with `page.runningHeader: false` and `page.footer.right: [pageNumber]`: *MU HEADER BAR* on every body page (not on the cover or a full-image page) and the number at the right; the same book with `page.parts.cover.header.centre: [{text: "Lantern Coast"}]`: Book writes the header (only the cover has content), so *MU HEADER BAR* is gone and the body pages have no header (open point 9).
    - A template that sets its own header position or font is not covered by the numbers of this story (SCAR-024; US-021 AC-10).

15. **Errors.** Every problem with the new keys is a problem of the preset: the preset is invalid, the message is `<message> (line <n>)` with the line of the offending key or list item and the preset's name, as every preset problem is shown today (US-008 AC-4; the first problem is the one shown). Nothing is guessed. The list of messages (the owner reads the texts, open point 12):
    - an unknown item (a bare word that is not one of the three, a group with another key or with two item keys): `page.footer.right[2] is not an item: use pageNumber, runningHeader, marginalia, text or picture` (`pagenumber`, `{page: 1}`, `{text: "a", picture: {…}}`);
    - a bad slot name: `page.footer.middle is not a slot: use left, centre or right`; any other key of a header or footer group that is not a slot or a style key is refused the same way (typos are not ignored); a slot that is not a list or `none`: `page.footer.left must be a list of items or none`; a half that is not a group or `none`: `page.header must be a group of slots or none`;
    - a bad part name: `page.parts.frontcover is not a part: use cover, colophon, contents, chapterOpening, addedBlank, padding, glossary, entriesChapter, backNotes, placedPicture or fullImagePage`; a part value that is not `none` or a group: `page.parts.cover must be none or a group with header and footer`; a name in it that is not `header` or `footer`: `page.parts.cover.top is not a half: use header or footer`;
    - a bad path: `page.footer.left[1].picture.path must be a picture (png, jpg, jpeg, gif, webp, svg) written as a vault path` for `"rune.bmp"`, `"Layout/Icons"`, `""` and a value that is not text (a missing `path` too);
    - a size out of range: `page.footer.left[1].picture.lines must be a number from 1 to 10` (and `….marginalia.lines …` for the marginalia item): `0`, `0.5`, `11`, `10.01`, `.nan`, `.inf`, `"big"`, `true` and a quoted `"2"` are refused; `1`, `1.5` and `10` are accepted;
    - `text` that is not text: `page.footer.left[1].text must be text`;
    - `beside` (#114) in a side slot: `page.footer.right[1].marginalia.beside can be used in the centre slot only`; a second one in the same slot: `page.footer.centre[3].marginalia.beside is written twice in this slot; write it once`; another value (`"yes"`, `1`): `page.footer.centre[2].marginalia.beside must be true or false`;
    - `page.mirror must be true or false`; `page.header.font must be "body", "heading", "caption" or "code"`; `page.header.size must be a number of pt greater than 0 and at most 200`; `page.header.color must be a colour written #rrggbb`.
    - In the Defaults (the settings file, `setDefaults`) `page.header`, `page.footer`, `page.parts` and `page.mirror` are refused (AC-17, G2-5): `page.footer can be set in a preset note only` (the key's own path, as above). Like any refused Defaults value (US-008 AC-4) the whole `page` group of the new Defaults is refused and the previous Defaults stay. The owner reads this text too (open point 12).
    - A missing or non-image picture **file** is not a problem of the preset; it is the warning of AC-9.

16. **Book preview, export and Publish Game (SCAR-046).** The same pages come out of Book's preview (its PDF and its count of warnings), Book's export (the PDF), the exported Typst folder compiled again with its copied assets, and Publish Game (the book PDF of a release). Everything the slots need is written into the Typst of the export (the helpers, the constants for the limits and the style, the markers); pictures are copied as in AC-9. Preset problems show where today's do (the preview's error with its line, the export's and publish's refusal of the preset), the warnings of AC-4 and AC-9 in every route with the same code and text (the preview counts them after its compile). One emitter, one row drawing for header and footer (`o2t-folio-row` today; SCAR-017).

17. **Settings tab and search (US-004, US-012).** The tab gets **no new row**: slots, parts, `mirror` and the style keys are preset-note keys only (D3; the Defaults and the settings file (`data.json`) never hold them: **G2-5**, a value of one of the four keys in the Defaults is refused with the message of AC-15, `setDefaults` returns it and keeps the previous Defaults, and a settings file that holds one is read without its `page` group of the Defaults, with the usual "settings were reset" notice, as for any invalid Defaults value (US-008 AC-8)). The existing rows stay exactly as they are, with their labels, hints, order, gears, Defaults and details pop-up and their settings-search hits: *Page numbers*, *Running header*, *Running header level*, *Chapter picture height (lines)*, *Chapter row position*, *Row alignment beside a picture*; they stay the shorthands of AC-4. Added (in the style panel, not in the settings tab; amended at G5, 2026-12-22, #112: the hint follows *explicit* as AC-1 defines it, at least one slot written, `none` and `[]` included, so a half that only sets style keys is not explicit and its rows keep their hints): where the active preset makes a half explicit, the hints of the rows that no longer apply to it (*Page numbers*, *Chapter row position* for an explicit footer; *Running header* for an explicit header) get a second sentence, `Not used while this preset sets page.footer.` (`page.header`), and lose it when the active preset changes or the keys are removed: the hint follows the state of now (SCAR-016; a G2 test changes the preset after the row is drawn). The settings search finds the same rows for the same words as before. No dialog, nothing destructive (SCAR-013, SCAR-014).

18. **Stability, determinism and markers.** The furniture reads where markers fell and changes no layout: **the page count, the line breaks and the position of every body text run are the same with and without any header and footer setting** (SCAR-021), including a tall picture, a wrapped header and a part override on the page before a break. Same input and settings give the same output (rule 7). New markers are zero-height, belong to one part each, are written only where the book has that part, and are not read by the steps they were not meant for (the marginalia lookup, the contents, the page references; SCAR-039). A book that sets none of the new keys and whose pages are those of AC-3 may differ in Typst text only by what the one drawing code needs (the check is on the PDF).

19. **Documented.** The manual says all of the above where the owner reads it: `book/page-layout.md` (header and footer, slots, items, parts, the order of AC-13, mirroring, the template rule), `book/presets.md` (the keys, the errors of AC-15), `book/warnings.md` (the codes `PAGE_FURNITURE_CONFLICT`, `PAGE_PICTURE_MISSING`, the header and explicit-slot texts of `MARGINALIA_PICTURE_SHRUNK`), the settings page for the hints of AC-17. The release notes say that a book's pages do not change, that the new keys are preset-note keys, and where `beside` cannot be written as slots. (The note's wording is the release's; D2.)

## Not in this story

Separators as a setting (D6); a style per slot, item or part (D5); a slot editor in the settings tab (D3); items such as the book title, the preset's name or the date (the `text` item is static); a different font for the page number than for the rest of its half; a back cover (unsupported, `cover.back` is ignored).

## Examples

*Lantern Coast*, A5 print, bleed 3 mm, top 18 mm + 3, bottom 22 mm + 3 (Typst 21 / 25 mm), body 10 pt, facing pages, running header level 2.

**E1 — the built-in (nothing set; written out, facing pages):**

```yaml
page:
  folios: true
  runningHeader: true
  runningHeaderLevel: 2
  marginaliaAlign: beside
  marginaliaPictureLines: 2
  rowVerticalAlign: bottom
  mirror: true
# the same, written as slots (facing pages; AC-3 "Written out"):
page:
  header:
    centre: [runningHeader]
  footer:
    right: [marginalia, pageNumber]
```

**E2 — a header with text, the running header and a picture (AC-6, AC-9):**

```yaml
page:
  header:
    left:
      - text: "Lantern Coast"
    centre:
      - runningHeader
    right:
      - picture:
          path: "Layout/Icons/lantern.png"
          lines: 2
    size: 9
    color: "#444444"
  footer:
    right: [marginalia, pageNumber]
  rowVerticalAlign: bottom
```

On a right-hand page: *Lantern Coast* at the left text edge, the running title centred, the 26.54 × 17.69 pt lantern at the right text edge with its foot on the baseline 41.67 pt from the page top; on a left-hand page the words and the lantern swap sides. With `lines: 3`: 24.66 pt high (2.5 lines), warning `The header picture "Layout/Icons/lantern.png" is set to 3 lines (page.header.right[1] of preset "Book") but only 2.5 lines fit below the trim edge with page.rowVerticalAlign "bottom" (3 mm are kept clear for the cut); it is printed at 2.5 lines`.

**E3 — overrides per part (AC-11 to AC-13):**

```yaml
page:
  parts:
    cover: none
    addedBlank:
      header: none
    chapterOpening:
      header: none
      footer:
        centre: [{text: "◆"}, pageNumber, {text: "◆"}]
        right: none
    contents:
      footer: none
```

Chapter openings print *◆ 12 ◆* centred and nothing else; added blank pages have no header; the contents have no footer; the rest of the book is as E1 or E2 says.

**E4 — both set (AC-4):**

```yaml
page:
  folios: false          # line 9
  footer:                # line 13
    right: [pageNumber]  # line 14
```

Prints the page number at the right edge; one warning `PAGE_FURNITURE_CONFLICT` at line 13: `page.footer (line 13) replaces page.folios (line 9) of preset "Book"; page.folios is not used`.

**E5 — what is refused (AC-15):** `page.footer.right: [pagenumber]` → `page.footer.right[1] is not an item: use pageNumber, runningHeader, marginalia, text or picture (line 14)`; `page.header.middle: [runningHeader]` → `page.header.middle is not a slot: use left, centre or right (line 12)`; `page.parts.frontcover: none` → `page.parts.frontcover is not a part: use cover, colophon, contents, chapterOpening, addedBlank, padding, glossary, entriesChapter, backNotes, placedPicture or fullImagePage (line 20)`; `picture: {path: "rune.bmp"}` → `page.footer.left[1].picture.path must be a picture (png, jpg, jpeg, gif, webp, svg) written as a vault path (line 16)`; `picture: {path: "a.png", lines: 11}` → `page.footer.left[1].picture.lines must be a number from 1 to 10 (line 17)`.

## Measured (G0 and G1, 2026-12-22; Typst CLI 0.14.2, Libertinus Serif, A5 print)

- The role table of AC-3, read from the PDF of the G0 probe (`~/Documents/Scratch/rpg-publisher/issue-107/g0/roles.json`); the two † rows are from code.
- The header baseline: 0.7 × the Typst top margin from the page edge (`typst query` of `here().position()` in the header, 16 / 21 / 26 mm → 31.75 / 41.67 / 51.59 pt); the header limits of AC-9 are computed from it, the 200 ppi look is due at G2 (SCAR-025).
- A three-slot grid `(1fr, auto, 1fr)` reproduces today's facing header and footer exactly; on single pages a hanging item measured the slot's room instead of the text width and shrank (G0, #101 G0).
- G1: widths at 9 pt: *Lantern Coast* 51.90 pt, *Lantern Coast ◆* 60.15 pt, *Harbour Watch* 57.14 pt, `12` 8.37 pt, *Harbour Watch by the Lantern Coast Guild of Keepers* 200.24 pt; cap height 5.92 pt, leading 5.85 pt; a title wider than the text width wraps and its last line stays on the header baseline (scratch `~/Documents/Scratch/rpg-publisher/issue-107/g1/`).
- **Measured at G2 (2026-12-22, Typst CLI 0.14.2, today's header and footer read from the PDF at `b758d8d`):** the header baseline is 0.7 × the Typst top margin from the page edge for every body size (8, 10, 12 pt), for DejaVu Sans Mono, at 13 mm without bleed (25.80 pt), at 5 mm bleed with 4 mm slug and with a slug alone: it does not depend on the half's size, font or the bleed. The footer baseline is the page height − 0.7 × the Typst bottom margin + 0.658 × the half's size (Libertinus Serif: 567.42 / 568.60 / 569.78 pt at 7.2 / 9 / 10.8 pt on A5 print 25 mm; 569.52 pt for DejaVu Sans Mono at 9 pt). A wrapped footer text: first line on the baseline, the further lines below it, 11.77 pt apart. The `center` and no-bleed rows of the header table of AC-9 hold as computed (U, T and the maxima from these baselines; no value changed). A Typst page with `margin: 0pt` (the cover) puts Typst's own header baseline at 0 and its footer baseline at 619.24 pt on a 612.28 pt page, that is off the page: an override of the cover must be drawn at the body baselines by the implementation. With `page.folios: false` today's page labels are continuous 1..n and shown on every page (with folios on, the cover pages are not shown and a chapter restarts at 1).
- **Not yet measured (after G2):** the glossary's page range (the tests assume the pages from the glossary's opening to the next chapter and leave the other end open); the width formula's positions; the look at 200 ppi.
