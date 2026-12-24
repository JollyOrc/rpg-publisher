# Page layout

[Back to the manual](manual.md)

This guide covers the page geometry, page numbers, the running header, page
numbers after links and heading numbering. Page breaks, the colophon and the
table of contents are in [Book structure](book-structure.md).

## Contents

- [Page size and margins](#page-size-and-margins)
- [Facing pages](#facing-pages)
- [Column gap](#column-gap)
- [Page numbers and running header](#page-numbers-and-running-header)
- [Chapter text beside the page number](#chapter-text-beside-the-page-number)
- [Your own header and footer](#your-own-header-and-footer)
- [Page numbers after links](#page-numbers-after-links)
- [Heading numbering](#heading-numbering)
- [Heading ornaments and rules](#heading-ornaments-and-rules)

## Page size and margins

All page values are in millimetres and live under `page` in a preset note or
in the Defaults of the settings tab (**Page → Page setup**).

```yaml
page:
  trimSize: A5          # or trimWidth and trimHeight
  margins:
    top: 18
    bottom: 22
    inside: 15
    outside: 15
  gutter: 5
  bleed: 3
  slug: 0
  facingPages: true
```

**Trim size** is the size of the finished, cut page. Named sizes:

| Name | Width × height |
| --- | --- |
| `A4` | 210 × 297 mm |
| `A5` | 148 × 210 mm (built-in) |
| `A6` | 105 × 148 mm |
| `US Letter` | 215.9 × 279.4 mm |

For any other size, set `trimWidth` and `trimHeight`; they win over
`trimSize`. In the settings tab, choose `Custom` in the Trim size dropdown and
enter both values; they are saved together, never one alone. Choosing a named
size again asks before it removes the custom values.

**Bleed** is extra area on all four sides that the printer cuts away;
pictures that should reach the edge of the page must reach into it. **Slug**
is a further empty strip outside the bleed for crop marks (the plugin does
not draw crop marks yet). The PDF page is the trim size plus twice the bleed
plus twice the slug. Example: A5 with bleed 5 gives a 158 × 220 mm PDF page.

Rules that make a value invalid:

- every value is a number of at least 0;
- trim width and height are at least 50 mm;
- the text area must stay at least 30 mm wide and 30 mm high, for example
  `Text block would be only 23 mm wide (minimum 30 mm)`.

## Facing pages

With `facingPages: true` (built-in) the book has left and right pages. Page 1
is a right page. The **inside** margin is at the binding, the **outside**
margin at the outer edge, and the **gutter** is added to the inside margin
for the binding.

With `facingPages: false` every page has `inside` on the left and `outside`
on the right, and the gutter is not used. In the settings tab the Gutter row
can only be edited while the Facing pages switch of the Defaults is on; the
switch shows the value in effect, also when the Defaults do not set it.

With facing pages on, the exported PDF asks a PDF viewer to open as spreads:
the file's page-layout setting is `TwoPageRight`, so a viewer's two-page view
shows page 1 alone on the right and then pages 2 and 3 side by side, 4 and 5,
and so on, the pairs a reader sees in print. Without facing pages the PDF is
left as it is. This is the view the document opens in: a viewer's own
setting, or a view it remembers for the document, may win, and the page-layout
choice you make in the viewer afterwards always does. The A4 encounter sheet is a single page and is never
changed. If the PDF cannot be set (it is not in the form the compiler
writes), the export reports `PDF_PAGE_LAYOUT_FAILED` and writes the PDF as it
was compiled.

Facing pages also decide where page numbers stand and whether pages can be
added to reach a left or right page (see [Book structure](book-structure.md)).

## Column gap

Sections set in two columns (see [Book structure](book-structure.md)) have
a gap between the columns: `page.columnGap` in a preset note, or the
**Column gap (mm)** row after Gutter in the settings tab. The built-in gap
is 5 mm. Each column is half of the text width less the gap; on an A5 page
with a 113 mm text width:

| `columnGap` | Each column |
|---|---|
| 0 | 56.5 mm |
| 5 (built-in) | 54.0 mm |
| 8 | 52.5 mm |
| 73 (largest) | 20.0 mm |

A gap must be a number of at least 0, and each column must stay at least
20 mm wide. Unlike the other page values, a gap that breaks a rule does not
make the preset invalid: the export uses the Defaults' gap instead, or 5 mm
when that one is unusable too, and warns `COLUMNS_GAP_REFUSED`, for example
`Preset "Book", line 4: Columns would be only 19.5 mm wide (minimum 20 mm);
the default 5 mm is used`.

## Page numbers and running header

```yaml
page:
  folios: true                  # page numbers, built-in true
  marginaliaPictureLines: 2     # chapter picture height, 1 to 10 lines
  marginaliaAlign: beside       # beside, left, center or right
  rowVerticalAlign: bottom      # a picture beside the text: top, center or bottom
  runningHeader: true      # chapter title at the top; built-in true
  runningHeaderLevel: 2    # 1 to 6; built-in 2
```

**Page numbers** (folios) are printed in the footer at 0.9 × the body size:
at the outer edge with facing pages (right on right pages, left on left
pages), centred without. Numbering starts at 1 on the first page of the body;
the cover and the blank page after it have no number.

**The running header** shows a title, centred, at the top of a body page. For
level 2 (the built-in) the rules are, in order:

1.  On a page where a level-1 heading starts: no header.
2.  Otherwise the first level-2 heading that starts on the page.
3.  Otherwise the last heading before the page with level 1 or 2.
4.  If there is none: no header.

With another level the same rules apply with that level. The title is the
heading text without its number. Glossary terms are never used as titles.

Example (level 2):

| Page | Header |
| --- | --- |
| `# Rules` starts here | empty |
| `## Combat` starts here | Combat |
| the page after, no new heading | Combat |
| `# Appendix` starts here | empty |
| the page after, no `##` yet | Appendix |

Pages added to reach a left or right page print their page number only. The
colophon, contents and back notes pages print no header. With both switches
off, nothing is printed in header or footer. A [template](templates.md) that
sets its own header or footer keeps it for each part you switch off.

## Chapter text beside the page number

Each chapter and section (a heading of level 1, 2 or 3) can print a short
text, an ornament or a small picture beside the page number. Write a comment
on its own line directly below or above the heading:

```text
# Harbour Watch

%% chapter-marginalia: Watch ◆ the east pier ![[lantern.svg]] %%
```

For the first heading of level 1 to 3 in the note you can use a property
instead (headings of level 4 to 6 before it are passed over). Put the text in
quotes:

```yaml
chapter-marginalia: "Watch ◆ the east pier"
```

- When you compile a book from several notes, or use Publish Game, every
  note can have the property. It goes with the note's heading if that heading
  ends up at level 1, 2 or 3; deeper, it is not used and reported (see
  [Output location](../compile/output-location.md)).
- A comment at the heading wins over the property. An empty comment,
  `%% chapter-marginalia: %%`, switches the property off.
- A comment between two headings belongs to the one above it; if that one
  has its own already, to the one below.
- The text belongs to its section: from its heading to the next heading of
  the same or a higher level. A section without its own text prints the text
  of the section it lies in; a chapter without one prints none. An empty
  comment prints none, also in the sections below it, unless they have their
  own:

  ```text
  # Rules            Watch    → Watch
  ## Combat                   → Watch
  ### Ranged         Bow      → Bow
  ### Melee                   → Watch
  ## Appendix        (empty)  → nothing
  ### Maps           Map      → Map
  ## Index                    → Watch
  ```

- Headings of level 4 to 6 neither start nor end a section.
- On a page where several sections start, the last one counts. A short
  section followed on the same page by the start of another one therefore
  does not show its text there.
- In a glossary, a term at level 2 or 3 is a section like any other: it can
  have its own comment, and its text shows from the page where the term
  starts. Entries added from notes with the `glossary` property print the
  glossary's text.
- By default the row stands on the inner side of the page number with facing
  pages and to its right on single pages. The page number stays in place.
- The text is printed without formatting: `*` and `#` stay as typed. As in the
  body, `--` becomes a dash, `...` an ellipsis and straight quotes curly ones.
- A picture, `![[lantern.svg]]` or `![](assets/lantern.svg)`, stands on the
  page number's baseline. The built-in height is two footer lines. Sizes and
  captions in the link are ignored. If a picture is missing or unreadable,
  the export reports the declaration's line and prints the rest of the row.
- Everything stays on one line. A row that is too wide scales down as a
  whole until it fits, with at least one em between it and the page number.
  On single pages the centred number leaves less than half a line of room.
  The export reports `MARGINALIA_SMALL` if fitting the row takes it below 6 pt.
- It is left out on pages without a number, blank pages, pages that hold only
  a placed picture, and the table of contents. With page numbers off
  (`page.folios`), nothing is printed.

A comment anywhere else, such as in a list or at a level-4 heading, is not
used. The export reports `MARGINALIA_IGNORED` with its line.

### Chapter picture height and row position

Open the gear next to **Page numbers** to set **Chapter picture height
(lines)**, **Chapter row position** and **Row alignment beside a picture**.
You can edit all three with page numbers switched off. A preset can set
`page.marginaliaPictureLines`, `page.marginaliaAlign` and
`page.rowVerticalAlign`. Unset values come from the Defaults, then the
built-ins.

The height accepts 1 to 10 lines, including fractions such as `1.5`. One
line is the height of a capital in the footer font. Each additional line
adds a capital height and the space between lines. The picture keeps its
proportions. A picture has two limits, and the one it reaches first shrinks
it, with its proportions kept (see **Row alignment beside a picture** below
for the second):

- **Upper limit:** the picture's top may not rise above the bottom of the
  text area. Book shrinks it to fit and reports `MARGINALIA_PICTURE_SHRUNK`
  with the number of lines that fit between the page number and the text.
- **Lower limit:** the picture's foot stays at least 3 mm inside the trim
  edge, the edge of the page after cutting (the page edge less bleed and
  slug). The message then says that the lines fit "above the trim edge", names
  `page.rowVerticalAlign` and reminds you that 3 mm are kept clear for the cut.

With less than 1 pt of room, Book prints the rest of the row and reports that
the picture was omitted, naming the side that ran out. A larger bottom margin
gives it room. The warning says how many lines fit before the row is scaled to
fit its width (see above); a row that is both too wide and too tall can give
both this warning and `MARGINALIA_SMALL`.

#### Row alignment beside a picture

When a picture is taller than the text of its row, **Row alignment beside a
picture** (`page.rowVerticalAlign`) says where it stands against the text:

| Value | The picture stands |
| --- | --- |
| `bottom` (built-in) | With its foot on the baseline of the page number, so it grows upwards |
| `top` | With its top at the top of the capitals, so it hangs below the baseline |
| `center` (`centre` also accepted) | With its middle at half the height of the capitals |

**The text never moves.** The page number, the words and the ornaments of the
row stay on the baseline of the page number whatever the setting; only the
picture moves. Page breaks, the place of the row and the number of lines you
asked for do not change. A picture one line high (the height of a capital)
stands in the same place under all three values. A book that sets nothing
prints as before (`bottom`). The setting applies to every picture in the
footer and, in the same way, to a picture you put in the header (see
[Your own header and footer](#your-own-header-and-footer)).

Under `top` and `center` the picture reaches below the baseline, so the lower
limit applies (the upper limit as well under `center`). With a 22 mm bottom
margin and 3 mm bleed on A5 you can print a picture of about 3.2 lines under
`top` and more than 4 under `center`, but only 2.8 lines under `bottom`; with
a 13 mm margin and 3 mm bleed `top` allows 1.7 lines where `bottom` allows 2.1.
Where both limits give the same height, within 0.01 pt, the message names the
upper side.

| Preset value | Facing pages | Single pages |
| --- | --- | --- |
| `beside` | Beside the number, towards the spine | Beside the number, on its right |
| `left` | At the inside text edge | At the left text edge |
| `center` (`centre` also accepted) | Centred on the text area | Beside the number, on its right |
| `right` | Beside the number at the outside edge | At the right text edge |

With page numbers on, the Book footer takes precedence over a template's
footer. With page numbers off, the template can supply the footer.

## Your own header and footer

Without any setting, a book has the running title at the top of the page and
the page number at the foot, as described above. If you want something else
there (the name of your game, a small picture, the page number in another
place), you can write the header and the footer yourself in a preset note.
These keys are for preset notes only. The Defaults of the settings tab do not
take them; a value there is refused with
`page.footer can be set in a preset note only`.

### Slots and items

The header and the footer each have three **slots**: `left`, `centre` (also
written `center`) and `right`. You write them under `page.header` and
`page.footer`. Each slot holds a list of **items**, or `none` for an empty
slot. A slot you do not write is empty. Use left, centre or right and nothing
else; a name such as `middle` is refused.

There are five kinds of item:

| You write | What is printed |
| --- | --- |
| `text: "Lantern Coast"` | The words, exactly as typed. No Markdown is read. |
| `picture: {path: "Layout/Icons/lantern.png", lines: 2}` | A picture from your vault. `lines` is its height, from 1 to 10, fractions allowed; built-in 2. |
| `pageNumber` | The page number, as the book prints it today (roman in the front matter, none where numbering is off). |
| `runningHeader` | The running title, with all its rules (see above). |
| `marginalia` | The chapter text and pictures of the page (see [Chapter text beside the page number](#chapter-text-beside-the-page-number)). `marginalia: {lines: 3}` sets the picture height; `marginalia: {beside: true}` hangs the row beside the centre (see [The chapter row beside the centre](#the-chapter-row-beside-the-centre)). |

Any item can stand in any slot of the header or the footer, any number of
times. Write the five words exactly: `pagenumber` is not an item.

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
  footer:
    right: [marginalia, pageNumber]
```

The items of a slot stand next to each other on one line, in the order you
write them, with a space of about one letter M between them. The left slot
starts at the left edge of the text, the right slot ends at the right edge and
the centre slot stays in the middle. Words that are too long for their room
wrap onto a second line. A picture, or the chapter row, shrinks to fit
instead, and its proportions stay.

**A half you write replaces the built-in half.** As soon as the header has at
least one slot, the running title is no longer printed unless you write
`runningHeader`. In the same way a footer with only a `left` slot has no page
number unless you write `pageNumber`. A group with no slot, or with only
`font`, `size` and `color`, does not count as written; the built-in is kept in
that style.

The built-in on facing pages, written out in slots, is
`header: {centre: [runningHeader]}` and `footer: {right: [marginalia,
pageNumber]}`; it prints the same pages as a preset with no such keys. On
single pages the built-in is different: the number is in the middle and the
chapter row hangs beside it. The next section shows how to write that.

### The chapter row beside the centre

`marginalia: {beside: true}` hangs the chapter row to the right of whatever
else stands in the centre slot. The number (or your words) stays exactly in
the middle. This is the built-in footer of single pages, with words of your
own at the left:

```yaml
page:
  footer:
    left:
      - text: "Lantern Coast"
    centre:
      - pageNumber
      - marginalia:
          beside: true
```

- It works in the centre slot only, once, in the header, the footer and the
  parts. The row is on the right on every page, also on left-hand pages.
- `lines` can be added: `marginalia: {beside: true, lines: 3}`.
- The row has the room up to the right edge of the text. If the right slot
  prints something, the row ends before it. A row that is too long is printed
  smaller; below 6 pt the export reports `MARGINALIA_SMALL`. If the right slot
  leaves no room at all, the row is not visible and the message says 0.0 pt.
  Shorten the row, or put your words in the left slot, which does not take
  room from it.
- On a page without a number the row is still printed. The built-in prints
  none there.

### Style: font, size and colour

The header has one style and the footer has one. Set it with three keys in
the half:

```yaml
page:
  header:
    centre: [runningHeader]
    font: heading     # body, heading, caption or code; built-in body
    size: 9           # points, above 0 and up to 200; built-in 0.9 × the body size
    color: "#444444"  # #rrggbb; built-in the text colour
```

Every item of that half, also in a part (see below), uses this style; there is
no style for a single slot or a single item. A picture keeps its own colours.

### Pictures

A header picture and a footer picture follow the same rule as the chapter
pictures: its height is the number of lines you ask for, counted at the size
of the header or footer. **Row alignment beside a picture** decides whether it
stands on, hangs below or is centred on the text line. A picture stays at
least 3 mm inside the edge of the cut page and does not reach into the text
area. If your number of lines is too tall for that room, the picture is
printed smaller, with its proportions kept, and the export reports
`MARGINALIA_PICTURE_SHRUNK`. A header picture needs room above the text: with
the built-in alignment, the top margin plus the bleed should be about 18 mm
for the default two lines.

The path is a path in your vault and the file must be a picture (`png`, `jpg`,
`jpeg`, `gif`, `webp` or `svg`). A picture that is not found is not printed
and the rest of the slot is; the export reports `PAGE_PICTURE_MISSING` once
for that path. A picture used both in a header and in a chapter row is copied
into the export once. If the exported note lies at the top of the vault, or the
picture lies in the note's own folder, the export folder holds two copies; the
pages are the same.

### Facing pages: mirroring

With facing pages, the slots are mirrored on left-hand pages: `left` becomes
the inside of the page and `right` the outside, and the order of the items in
the two slots is reversed. So `right: [marginalia, pageNumber]` prints the
chapter row and then the number on a right-hand page, and the number and then
the row on a left-hand page: the number is always at the outer edge. The
centre does not change. Single pages are never mirrored.

To print the slots as written on every page, set `page.mirror: false`; then
`right: [pageNumber]` is at the right edge of every page. The built-in is
`true`.

### The old settings and the slots

The settings you already know are shorthands for the built-in slots. Each
belongs to one half:

| Setting | Belongs to |
| --- | --- |
| **Page numbers** (`page.folios`), **Chapter row position** (`page.marginaliaAlign`) | the footer |
| **Running header** (`page.runningHeader`) | the header |

When a preset writes a half, these settings no longer have any effect on it:
the slots win. The other settings keep working in written slots:
`page.runningHeaderLevel` is the level of a `runningHeader` item,
`page.marginaliaPictureLines` is the height of a `marginalia` item that has no
`lines`, and `page.rowVerticalAlign` places every picture.

If the same preset note writes a half and also sets one of the old settings of
that half, the preset is valid, the slots win and the export reports
`PAGE_FURNITURE_CONFLICT` once for each such setting, with both lines:

```yaml
page:
  folios: false          # line 9
  footer:                # line 13
    right: [pageNumber]  # line 14
```

This prints the page number at the right edge and reports `page.footer (line
13) replaces page.folios (line 9) of preset "Book"; page.folios is not used`.
Without the `footer` key the same preset prints no page number and reports
nothing.

In the style panel, the rows that no longer apply say so. The hint shows only
when the active preset writes at least one slot of that half (`left`, `centre`
or `right`; a slot set to `none` or `[]` counts as written). While the preset
writes a slot of `page.footer`, the hints of **Page numbers** and **Chapter row
position** end with `Not used while this preset sets page.footer.`; while it
writes a slot of `page.header`, the hint of **Running header** ends with `Not
used while this preset sets page.header.` A footer or header that only sets
`font`, `size` or `color` writes no slot: the old rows still work, so their
hints stay as they are. The sentence goes when you choose another preset or
remove the slots. The rows themselves stay as they are.

### Parts of the book

You can give a kind of page its own header and footer. There are eleven kinds,
called **parts**:

| Part | The pages |
| --- | --- |
| `cover` | The cover and the blank page after it. |
| `colophon` | The colophon pages. |
| `contents` | The table of contents. |
| `chapterOpening` | A page where a heading of level 1 starts. |
| `addedBlank` | A page added by a page break rule to reach a left or right page. |
| `padding` | The pages added before the back notes to fill a signature. |
| `glossary` | The pages from the opening of the glossary to the next chapter. |
| `entriesChapter` | The pages of an entries chapter, the opening included. |
| `backNotes` | The back notes pages. |
| `placedPicture` | A page that holds only a placed picture. |
| `fullImagePage` | A creature's page with a full-page picture. |

Write them under `page.parts`. A part is `none` (nothing in its header or
footer) or a group with `header` and/or `footer`, each of them `none` or
slots written as above:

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

Here a chapter opening prints `◆ 12 ◆` in the middle of the foot and nothing
else, the added blank pages have no header, the contents have no footer, and
every other page is as the rest of the preset says.

- **A slot you write in a part replaces that slot** of the book's header or
  footer on the pages of that part. The slots you do not write there stay as
  the book has them. `none` empties a slot or a whole half. Items are never
  mixed into a slot.
- A part that the book has no page of changes nothing and gives no warning.
- The header and the footer of a page are decided one at a time.
- The book's own slots (`page.header`, `page.footer`) print on every body
  page, also on the colophon, the contents, the padding and the back notes;
  use `none` in a part to stop them there. They do not print on a cover, on a
  page that holds only a placed picture, or on a creature's full-image page
  (unless `entries.fullImageHeader` is on). A `cover` override can write on
  the cover.

**When a page belongs to two parts.** A page can be in more than one part, for
example the first page of a glossary is both `glossary` and `chapterOpening`.
Book looks at the parts in this fixed order, **most specific first**:

1.  `placedPicture`
2.  `fullImagePage`
3.  `cover`
4.  `addedBlank`
5.  `padding`
6.  `chapterOpening`
7.  `colophon`, `contents`, `backNotes`, `glossary`, `entriesChapter`
    (in that order)
8.  the book's own slots

The page takes the first part of this list that it belongs to **and that you
have written** for that half. A part you did not write is skipped, so the
page falls through to the next one. Three cases that are easy to get wrong:

- The blank page a break adds after the glossary is an `addedBlank` page.
- The colophon, the contents and the back notes are never `chapterOpening`
  pages, whatever heading they start with.
- The pages after the last creature of an entries chapter belong to
  `entriesChapter`.

### Templates

A [template](templates.md) may print its own header or footer. Book writes a
half only when some slot of it has something to print, in the book's slots or
in a part. If every slot of a half is empty for the whole book (`page.header:
none`, the running header switched off, page numbers off, or a footer with no
items) and no part gives it anything, the template's own header or footer
prints on every body page. The cover, its blank page and a full-image page
stay clean. As soon as Book writes that half, it replaces the template's on
every page, and a page with nothing to print stays empty: it does not fall back
to the template. A part set to `none` also prints nothing.

If a preset note has a mistake in these keys, the preset is invalid and the
message names the key and the line; the messages are listed in
[Presets](presets.md#header-and-footer-keys).

## Page numbers after links

An internal link can print the page of its target, so the reader of the
printed book can find it:

```text
see Tessera (p. 42)
```

```yaml
linkPageNumbers: true   # built-in true
linkPageLevel: 2        # whole number 1 to 6; built-in 2
linkPageWord: "p."      # built-in "p."; for German "S."
```

A link gets the page number when:

1.  `linkPageNumbers` is on **and** page numbers (`page.folios`) are on;
2.  the link is not inside a heading;
3.  its target is a heading of level 1 to `linkPageLevel`, **or** the link
    stands in a glossary term's explanation (then always).

| `linkPageLevel` | Link to | In the body | In a glossary explanation |
| --- | --- | --- | --- |
| 1 | `# Rules` | (p. N) | (p. N) |
| 1 | `## Tessera` | — | (p. N) |
| 2 | `## Tessera` | (p. N) | (p. N) |
| 2 | `### Moss` | — | (p. N) |
| 3 | `### Moss` | (p. N) | (p. N) |

A link to a glossary term counts with the level of the term's heading in the
note. Links that cannot be resolved get no number.

The number is the page number as printed on the target's page. The built-in
preset `A4 digital` switches the numbers off, since a screen PDF has
clickable links.

## Heading numbering

`headingNumbering` holds a Typst numbering pattern; headings are numbered
automatically (you do not type the numbers in the note).

| Value | Result |
| --- | --- |
| `"1.1"` (built-in) | 1, 1.1, 1.2, 2, 2.1 |
| `"a.1"` | a, a.1, a.2, b |
| `"(1.1)"` | (1), (1.1) |
| `none` | no numbers |

A pattern needs at least one counting symbol (`1`, `a`, `A`, `i`, `I` and
others Typst accepts). A pattern without one, such as `"x"`, gives the notice
`Invalid heading numbering; "1.1" is used`.

Glossary terms and headings inside a glossary term are not numbered (see
[Glossary and heading rules](glossary-and-heading-rules.md)).

## Heading ornaments and rules

A preset note can put a mark after the headings of a level, a line below
them, or both:

```yaml
decoration:
  headings:
    1:
      ornament: "◆"
      rule: true
    3:
      rule: true
```

- The number is the heading level, 1 to 6. Other levels stay as they are.
- `ornament` is one character, set in the heading font. Book warns
  `FONT_GLYPH_MISSING` when that font does not have it.
- `rule` draws a thin line in the colour of the heading, as wide as the text
  area or, in a two-column section, as wide as the column.
- Headings inside a creature entry of an entries chapter keep their small
  form, without a mark or a line.

The mark and the line stay with the heading and the text after it. The
contents, the running header, the PDF bookmarks and links show the heading
without them.

If your template draws the headings of a level itself, a `rule` is added
below that drawing. An `ornament` replaces it with the ordinary heading.
The line takes a colour set with `show heading: set text(fill: …)`. When the
template wraps the heading in a coloured `text(…)` instead, the line keeps the
colour of the text.

A value that cannot be used is left out and the rest of the preset still
applies. Obsidian shows a notice when it reads the preset, and the export
reports `DECORATION_REFUSED` with the preset's name and line.

These settings are read from preset notes only. The settings tab has no rows
for them; the preset's window lists what the note sets.

## Drop caps

A preset note can start the first paragraph after a heading with a large
letter that is two lines high:

```yaml
decoration:
  dropCaps: true
```

`true` means level-one headings. For other levels, list them:

```yaml
decoration:
  dropCaps:
    levels: [1, 2]
```

The first two lines stand beside the letter; the rest of the paragraph uses
the full width of the text area or, in a two-column section, of the column.
Bold, italics, links and footnotes later in the paragraph are fine.

A paragraph gets the letter only when it comes directly after the heading and
begins with a capital letter in plain text. These openings stay as they are:

- a picture, list, quote, callout, table or code block;
- a paragraph that begins with a quotation mark, a number, a small letter, a
  link, or bold or italic text;
- a paragraph with a picture or a forced line break in it;
- a paragraph that is too short to reach a second line, or a column too
  narrow for the letter;
- the text of a creature entry, of a glossary term, or after a detail row.

There is no warning for an opening that stays as it is.
