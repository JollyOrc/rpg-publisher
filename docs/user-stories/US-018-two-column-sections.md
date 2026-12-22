# US-018 Two-column sections

Related issue [#40](https://github.com/JollyOrc/rpg-publisher/issues/40).
Origin: Obsidian2Typst #100, story C.

Status: Done (2026-12-15), released in 1.4.0. D1–D5 accepted as proposed, D6
decided (owner, 2026-12-15). G2 tests written (2026-12-15). G3 tickets
#58–#63 (2026-12-15), all closed. AC-8 amended for the preview (owner,
2026-12-15, #63). Manual check M12 passed (2026-12-15).

As a game author, I want to set chosen sections of my book in two columns,
so rules text reads like a printed game book while chapter openings,
statblocks and the contents keep the full page width.

## Decisions

The owner's answers, 2026-12-04 (Obsidian2Typst #100) and 2026-12-15:

1. Columns are switched per section. No free-standing column-break marker.
2. A heading carries the switch: `## Rules %% columns %%`. A note property
   `typst-columns: true`, carried by Compile, does the same for the note's
   section.
3. Always two columns. The gap is a Page setting with a preset key.
4. The marked heading spans the full width above the columns.
5. Level-one headings, the contents, front matter, entries and the cover
   stay full width. Body images fit the column. Wide tables span both
   columns.
6. An entry or wide table inside a column section interrupts it: the
   columns above it close balanced, the element is set full width, and two
   columns resume below it.
7. The last page of every column stretch is balanced: both columns end at
   about the same height, and the text after it starts below both.

## Acceptance criteria

The examples use the A5 test book (text width 113.0 mm, 10 pt body text)
and invented *Lantern Coast* text.

- **AC-1. Heading marker.** `%% columns %%` on a heading line switches that
  heading's section to two columns. The section runs to the next heading of
  the same or a higher level. The heading itself spans the full width above
  the columns and prints without the marker. The contents, bookmarks and
  running header show the plain heading text.

  Example: in a note with `## Rules %% columns %%`, `### Moves`, `### Gear`,
  `## Tides`, the heading "Rules" spans the page. "Moves", "Gear" and
  their text flow in two columns, with the left column filled before the
  right column and the right column filled before the next page. "Tides"
  and its text are full width in one column. A `# Rules %% columns %%`
  runs to the next level-one heading.

- **AC-2. Note property.** A note whose properties hold
  `typst-columns: true` (YAML boolean, an Obsidian checkbox) is compiled
  with an `o2t-columns` block right before the note's heading, at every
  place the note is embedded, as `typst-keep` writes `o2t-keep` (US-053).
  Book marks the heading that follows the block (AC-1).
  - `false` or no property: nothing is written. Any other value: Compile
    warns `The property typst-columns of "<note>.md" must be true or false;
    not carried`, at the note's first line, and writes nothing.
  - With `typst-break` and `typst-keep` on the same note, the blocks come in
    the order `o2t-break`, `o2t-keep`, `o2t-columns`, then the heading.
  - A note embedded inside a quote: the block is skipped without a warning,
    as for `typst-keep`.
  - The starting note: carried when its text begins with a heading; if not,
    Compile warns `The property typst-columns of "<note>.md" has no heading
    to set in columns; not carried`.
  - A property and a `%% columns %%` marker on the same heading make one
    section.
  - In Book, no heading after the block: `COLUMNS_NO_HEADING`, with the
    block's line, and no section.
  - The exported note's own property marks its first top-level heading;
    `false` marks nothing.
  - `typst-columns` never reaches the output frontmatter.

- **AC-3. Where the marker is read.** The marker uses the keep marker's
  reader (US-052, US-053):
  - In a callout, quote or list item: not read, not printed,
    `COLUMNS_IN_CONTAINER` with its line.
  - On a line of its own, or inside a line of body text:
    `COLUMNS_NOT_ON_HEADING` with its line, not printed.
  - In a code block or inline code: printed as written, no warning.
  - On a heading inside a column section (`### Gear %% columns %%` under
    `## Rules %% columns %%`): ignored, `COLUMNS_NESTED` with its line. Gear
    stays in the outer section's columns.
  - On a heading of the front matter (text before the first chapter):
    ignored, `COLUMNS_IN_FRONT_MATTER` with its line.
  - On a heading that also carries `%% keep %%`: the section is kept
    together (US-052) and set in two columns. It moves to the next page
    as a whole.
  - Other `%% … %%` comments behave as before.

- **AC-4. Column gap.** `page.columnGap` sets the gap in millimetres, with
  a default of 5. It is a preset key and a row in the Page settings beside
  Gutter. The column width is half of the text width less the gap:

  | `columnGap` | Each column |
  |---|---|
  | 0 | 56.5 mm |
  | 5 (default) | 54.0 mm |
  | 8 | 52.5 mm |
  | 73 (largest valid) | 20.0 mm |

  A negative value or text is refused as `page.columnGap must be a number
  of at least 0`. A gap that leaves a column narrower than 20 mm (74 in the
  test book) is refused as `Columns would be only 19.5 mm wide (minimum
  20 mm)`. Neither makes the preset invalid (D6): the gap falls back to
  the Defaults' gap, or to 5 mm when that is refused too, and the export
  warns `COLUMNS_GAP_REFUSED`, for example `Preset "Book", line 4: Columns
  would be only 19.5 mm wide (minimum 20 mm); the default 5 mm is used`.
  The settings row saves a typed value, shows a preset's value as set by
  the preset, and the Details pop-up shows the value in force when it is
  changed elsewhere (SCAR-016).

- **AC-5. Balancing.** The last page of each column stretch (a section's
  end, or the stretch before an interruption, AC-6) is balanced:
  - Example: two paragraphs of 4 lines each at column width, starting
    mid-page, are set 4 lines in each column. Typst alone sets all 8 lines
    in the left column. A section running onto a third page
    fills pages 1 and 2 fully and splits its remaining lines on page 3
    between the two columns.
  - The two columns end within two lines of each other unless an unbreakable
    block (an image, a kept region, a callout that may not break) prevents
    it. Then the shortest balanced height that holds everything is used.
  - The text after the stretch starts below the longer column.
  - Every word of the section is printed. No line falls below the page's
    text area or overlaps the text after it.
  - If balancing does not fit within the export's compile budget,
    the stretch is printed unbalanced (left column first, as Typst sets it)
    and `COLUMNS_UNBALANCED` names its heading's line.

- **AC-6. Full-width elements inside a column section.** An entry
  (statblock layout) or a wide table (decision D1) interrupts the columns:
  the stretch above it is balanced (AC-5), the element is set full width,
  and two columns resume below it until the section ends. Reading order is
  kept. A level-one heading always ends the section.

- **AC-7. Content inside the columns.**
  - Body images are fitted to the column width. An explicitly sized image
    is capped at the column width with `IMAGE_WIDTH_CAPPED` (US-016). For
    example, an image asking for 600 pt is set at 54.0 mm with the default
    gap. Image fitting and `images.minScale` work within the column.
  - Callouts, lists, quotes, headings and narrow tables take the column
    width.
  - A `%% keep %%` region, a kept callout and `keepWithPrevious` (US-017)
    inside a column section keep their content within one column. Where the
    rule would break the page, it breaks the column instead. Too tall for a
    column: the rule is dropped with `KEEP_TOO_LONG` (decision D2).
  - Footnotes (amended 2026-12-19, #103): Typst's `columns()` can print a
    footnote's text on the page before its mark (measured with Typst
    0.14.2, upstream typst#5314). The export warns `FOOTNOTE_BEFORE_MARK`
    (US-022 AC-11 "Footnote text before its mark").

- **AC-8. Both forms and every route.** Book export and the book in
  Publish Game give the same placement. The exported Typst, recompiled with
  its assets, gives the same pages, columns and image sizes.
  - Amended (owner, 2026-12-15, #63): the Book preview compiles once, so
    it does not balance. It sets every column section in two columns, left
    column first, as Typst fills them: every word printed, nothing running
    below its columns into the text after them. It counts no
    `COLUMNS_UNBALANCED`. Its Typst is the export's with one line changed,
    the line that switches balancing off (US-012 AC-10 otherwise holds).
    Measured: in 19 of 24 sweep books (#62's sweep, leads 0–11, plain and
    with extras) at least one section overflows its block in a single
    compile; the export repairs all 24.

- **AC-9. Books without the switch are unchanged.** A book with no marker
  and no property converts to the same Typst and the same page placement as
  1.3.0.

- **AC-10. The opening heading of an embedded note** (added 2026-12-16,
  [#82](https://github.com/JollyOrc/rpg-publisher/issues/82)). When Compile
  writes a whole embedded note's title in place of its opening heading, the
  title line keeps every marker Book reads: `columns`, `keep`, `/keep`,
  `images …`, `/images`, `spread` and `chapter-marginalia: …`, as `%% … %%`
  or `<!-- … -->`, in their order. The marker then does what it does in a
  direct export, and Book reports one that cannot be used there.

  Example: `Ch.md` begins with `# Harbour %% columns %%`. `![[Ch]]` under
  `# Book` gives `## Ch %% columns %%`.
  - It holds with "Normalise headings" on and off, for nested notes, and for
    a note that only embeds another one.
  - Any other comment on that line is dropped with the heading text, as
    before. A marker inside inline code is text and is dropped too.
  - A note whose text does not begin with a heading, and a quoted note, are
    written as before.
  - Links to the note find its title in the compiled note in Obsidian and in
    Book. Book leaves `%% … %%` and `<!-- … -->` out of a link's target when
    the target as written finds no heading (`<!-- … -->` since #84), so a link to any marked heading works. Titles
    that differ only in their markers count as the same title when Compile
    writes a link, so it names the parents.

- **AC-11. Links and section embeds to a heading with a marker** (added
  2026-12-16,
  [#83](https://github.com/JollyOrc/rpg-publisher/issues/83)). Obsidian
  writes a link to `## Pier %% columns %%` as `[[Ch#Pier columns]]` (`%%`
  becomes a space), and it finds a heading by comparing words: `#Pier columns`
  finds it, `#Pier` does not (read from the code of Obsidian 1.15.1, not tried
  in the app). Compile finds the same headings, for a link and for a section
  embed.

  Example: `Ch.md` is `# Harbour` / `## Pier %% columns %%` / `More.`, and
  `Book.md` is `# B` / `![[Ch]]` and the links below, each written once.
  - Found, no warning, the link goes to the heading: `[[Ch#Pier columns]]`,
    `[x](Ch.md#Pier%20columns)`, `[[Ch#Pier %% columns %%]]`,
    `[[Ch#Harbour#Pier columns]]`, and in `Ch.md` itself `[[#Pier columns]]`
    and `[x](#Pier%20columns)`. The link's text is the heading without its
    comments (`Pier`) when the link has no text of its own.
  - `![[Ch#Pier columns]]` and `![x](Ch.md#Pier%20columns)` embed the
    section of that heading, also as a quote, in a sentence and through a
    note that only holds the embed.
  - Not found, as before, with `Missing heading anchor`: `[[Ch#Pier]]`,
    `![[Ch#Pier]]`, `[[Ch#columns]]`.
  - It holds for any `%% … %%` on the heading (`columns`, `keep`, `todo`, a
    word of the author's), at the end or in the middle, with "Normalise
    headings" on and off. Several headings that differ only in the marker
    (`Pier %% columns %%`, `Pier %% keep %%`, `Pier`) are told apart by the
    link, each finds its own; the anchor is written as in AC-10.
  - `<!-- columns -->` is not read as a space by Obsidian (it keeps the
    `--`). The link Obsidian writes, `[[Ch#Pier <!-- columns -->]]`, is
    found as before; `[[Ch#Pier columns]]` is not found, as in Obsidian.
  - Other punctuation in a heading (`,`, `.`, `?`, `&` …) stays as US-2.3
    says: a link must give it. Obsidian's code compares more characters as
    spaces than Compile does; that is not changed here (#83, measured). For
    `#`, `:`, `|` and `^` in a section embed, see AC-12.
  - Book reads a heading without its comments, so a direct export of a note
    with `[[#Pier columns]]` gave `LINK_UNRESOLVED`; it finds `[[#Pier %%
    columns %%]]` and `[[#Pier]]`. Changed by AC-12 (#84): it finds
    `[[#Pier columns]]` too.

- **AC-12. Section embeds find the headings a link finds; Book finds a marked
  heading by the link Obsidian writes** (added 2026-12-16,
  [#84](https://github.com/JollyOrc/rpg-publisher/issues/84)). Obsidian writes
  `#`, `:`, `|` and `^` of a heading as spaces in a link, and `%%` as well
  (read from the code of Obsidian 1.15.1, not tried in the app). A link finds
  such a heading in Compile since US-2.3; a section embed did not, and a
  direct export of Book did not find a marked heading by its marker's words.

  - **Compile, section embeds.** `Dock.md` is `# Mole` / `## Night: noon` /
    `Text.` `![[Dock#Night noon]]` embeds the section of `## Night: noon`
    (before: `Missing heading anchor: Dock.md#Night noon`, the section was
    missing from the book). It holds for each of `#`, `:`, `|` and `^`
    (`## Up ^ down` is found by `#Up down`, `## A | B` by `#A B`, `## C# basics`
    by `#C basics`), for a heading that has a marker as well
    (`## Night: noon %% columns %%` is found by `#Night noon columns`), in
    the wiki and the markdown form (`![x](Dock.md#Night%20noon)`), as a
    quote, in a sentence, through a note that only holds the embed, and with
    "Normalise headings" on and off. The section ends where it ended before.
  - **What was found stays found.** The heading is first looked for as before
    (the text as written, AC-10, AC-11): `![[Dock#Night: noon]]` still finds
    `## Night: noon`. Only when that finds no heading is the anchor compared
    as a link compares it (US-2.3 AC-6): the heading's `#`, `:`, `|`, `^` and
    `%%` read as spaces, `**` and `[[ ]]` left out, runs of blanks one, case
    ignored. The anchor is the text of the embed, decoded once; it is not
    changed (`%3A` in an embed is decoded to `:`, so it finds `## Night: noon`
    as before and is not read as a space, as for a link).
  - **Several headings fit.** The heading whose text is as written wins,
    wherever it stands: with `## Night: noon` before `## Night noon`,
    `![[Dock#Night noon]]` embeds `## Night noon`. Otherwise the first heading
    in the note. A link to the same words goes to the first of the two and
    Compile names the duplicate; that is not changed.
  - **Guards, not found as before** (`Missing heading anchor`): `#Night`,
    `#noon`, `#Night noon more`, `#Pier` for `## Pier %% columns %%`, and an
    empty anchor. A heading path (`![[Dock#Mole#Night noon]]`) is not
    supported, as before.
  - **Book, a direct export.** A link whose target finds no heading by the
    rules of US-004 AC-8b (and the retry of AC-10 without the target's
    `%% … %%`) is tried again against the headings with the words of their
    `%% … %%` comments as spaces. `[[#Pier columns]]` and
    `[x](#Pier%20columns)` find `## Pier %% columns %%`, with or without
    text, in a heading path (`[[Ch#Harbour#Pier columns]]`), and for a
    markdown link to a note (`[x](Ch.md#Pier%20columns)`). A target that
    found a heading before finds the same heading: `[[#Pier]]` still goes to
    `## Pier %% columns %%`; with `## Pier columns` and `## Pier %% columns
    %%` both present, `[[#Pier columns]]` goes to `## Pier columns`.
    It holds for the markers Book itself takes out of a heading (`columns`,
    `keep`, `images …`, `spread`, `chapter-marginalia: …`) and for any other
    comment.
    `<!-- columns -->` is a comment, not a space, as in Obsidian: `[[#Pier
    columns]]` does not find `## Pier <!-- columns -->`. The words of a
    marker are never printed: the heading's text, its label, the contents
    and the bookmarks stay as before; a link shows the text it was written
    with, as every link does. Warnings are as before (`LINK_UNRESOLVED`,
    `LINK_AMBIGUOUS`). A compiled book resolves as before.
  - Not changed: other punctuation (`,`, `.`, `?` …), which Obsidian keeps in
    a link; heading paths in a section embed.

## Decisions D1–D6

D1–D4 accepted as proposed on 2026-12-15 (the owner's "go+").


- **D1. What is a wide table?** A table whose natural width is more than
  the column width spans both columns. Narrower tables stay in their
  column. Measured through the bundled compiler: `measure(table(…)).width`
  gives 70.6 pt for a two-column table and 399.5 pt for a six-column table,
  against a column of 153.1 pt.
- **D2. Keep inside columns.** Inside a column section, "kept together"
  means one column, and the facing-page spread rule (US-052) does not apply.
  Measured through the bundled compiler: Book's keep rule breaks with
  `#pagebreak(…, weak: true)`. Inside a column block Typst refuses every
  page break with "pagebreaks are not allowed inside of containers" and
  suggests `#colbreak()`, which works there. The keep rule therefore writes
  a column break inside a column section.
- **D3. Narrowest column.** 20 mm. A gap that leaves less is refused
  (AC-4).
- **D4. Compile budget.** At most three extra compiles for balancing per
  export, shared by every column section. The probe needed up to three
  (see below). Amended (owner, 2026-12-15, #62): a stretch still not
  balanced after them is printed unbalanced in one compile more (two in
  one measured case, when that pushed another stretch over); that is the
  only way to print it without overlapping text.
- **D5. Page breaks inside a column section.** Besides keep rules
  (D2), Book writes page breaks before headings: by level (US-025
  `page.breakBefore`) and from a note's `typst-break` (US-051). A sub-heading
  inside a column section can carry either, and Typst would refuse the
  break inside the column block. The break is honoured (owner, 2026-12-15):
  the column stretch above it is balanced, the page breaks (to the side the
  rule names), and the columns resume, as for an entry (AC-6).
- **D6. A refused gap falls back to the default** (owner, 2026-12-15).
  Unlike other page fields (US-008 AC-14), a refused `page.columnGap` does
  not make the preset invalid: the Defaults' gap is used, or 5 mm, with
  `COLUMNS_GAP_REFUSED` in the export warnings (AC-4).

## Measurements (2026-12-15)

Typst 0.14.2. Probes in `~/Documents/Scratch/rpg-publisher/layout-g0/`.

- With the Typst CLI: `columns(2)` starts mid-page and does not balance.
  `width: 100%` is the column width. A full-width element set between two
  column blocks keeps reading order. A parent-scope float moves it to the
  page top, ahead of earlier text.
- With the Typst CLI: a fixed-height column block splits its height over the
  pages it spans, so only the last page's columns shorten. Content that
  does not fit runs below the block. It overlaps the following text or runs
  off the page bottom.
- With Book's converter and bundled compiler: 3 column sections (2, 9 and
  26 paragraphs, with and without a sub-heading, list, callout and map
  image), started at 12 positions: 24 exports, 72 sections. A balanced
  height is worked out from each section's one-column height and its
  actual start. A section counts as fitting when its last line ends at
  least one line above the following text and inside the text area.
  - A first count used a weaker check (the following text merely below the
    last line's top) and a text width without the bleed (107.0 instead of
    113.0 mm). It reported all 72 fitting while two sections ran their last
    right-column lines down beside the following text. Corrected on
    2026-12-15; the numbers below are the corrected ones.
  - With repair compiles, each giving an overflowing section half its
    overrun plus half a line more, all 72 fitted. Compiles per export:
    1 (4 exports), 2 (12), 3 (5), 4 (2), 5 (1). With D4's three extra
    compiles, 23 of 24 exports balance every section; the last would print
    one section unbalanced with `COLUMNS_UNBALANCED`. The slowest compile
    took 192 ms.
  - Re-reading all positions on every pass instead did not settle within
    six compiles. It alternated between two layouts.
  - Space after a section: 12 to 125 pt, median 25 pt. The largest gaps
    came from sections whose map image cannot split.
- AC-5 example: the converter's two-paragraph filler, 4 paragraphs of lead
  text above, default A5 test book. Rendered from the bundled converter's
  Typst with the bundled fonts: 8 lines in the left column alone, 4 + 4
  balanced.

Measured at the tickets (bundled compiler, A5 test book; details in the
ticket G4 records):
- AC-5 tolerance (#62): every balanced section of the plain sweep ends
  within two lines.
- Image fitting, US-016 caps and US-017 inside a column (#61): covered by
  the AC-7 PDF tests.
- Footnotes and page furniture (#62): with furniture, 48 sweep exports all
  balanced. With a footnote in each section, 4 of 6 balanced; the other 2
  were printed unbalanced with the warning, nothing lost.
- Long book (#62): 12 chapters, 62 pages, 24 column sections: one extra
  compile, 989 ms against 403 ms without columns.
- Preview (#63): a single compile overflows a section in 19 of 24 sweep
  books; hence the AC-8 amendment.
- Not measured: timing on a real book (needs a checked snapshot of the
  owner's vault; offered at the story's close).

## Test plan (outline for G2)

Real-compiler PDF tests on synthetic notes. The PDF test reader needs a
column position per text run, checked on a known page first (SCAR-028).
Cases: each AC-1 to AC-3 example and warning, the four AC-4 gaps, a start
position sweep across a page edge for short, medium and long sections
(SCAR-021), every word present and no overlap (SCAR-015), an entry and a
wide table interruption, an image and a callout in a column, keep inside a
column, both output forms, Publish Game and the preview, and the AC-9
byte-identical guard. Compile's `entry-block.test.ts` uses
`typst-columns: 2` as a key that is left out of entry blocks. It stays a
valid test and gains a neighbour for the real key.
