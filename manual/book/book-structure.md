# Book structure

[Back to the manual](manual.md)

These settings turn a long note into a book: chapters that start on a new or
a right page, a colophon and a table of contents at the front, notes at the
end, roman page numbers in the front matter, and a page count that fits the
printer's sheets.

All of them are off by default, so a note exports as a plain document until
you switch them on. They are set in a preset note or in the Defaults of the
settings tab, section **Page** or **Book** (except where noted).

## Contents

- [Page breaks before headings](#page-breaks-before-headings)
- [Two columns](#two-columns-columns)
- [Colophon and back notes](#colophon-and-back-notes)
- [Front matter and the first chapter](#front-matter-and-the-first-chapter)
- [Signatures](#signatures)
- [Table of contents](#table-of-contents)
- [A complete example](#a-complete-example)

## Page breaks before headings

`page.breakBefore` sets, per heading level, what happens before a heading:

| Rule | Effect |
| --- | --- |
| `none` (built-in) | no break |
| `page` | the heading starts a new page |
| `right` | the heading starts on the next right (odd) page |
| `left` | the heading starts on the next left (even) page |

```yaml
page:
  breakBefore:
    h1: right
    h2: page
```

In the settings tab these are the rows **Break before H1** to **Break before
H6**, under **Page → Page breaks** (`—` means not set).

- To reach a left or right page, a blank page may be added. It prints its
  page number (if page numbers are on) and nothing else.
- Without facing pages, `right` and `left` act like `page`.
- When headings follow each other with nothing between them, there is one
  break, before the first. The stronger rule wins: a side beats `page`; of
  two different sides, the first heading's counts. A heading that already
  starts a page gets no further break.

A single section can break on its own, whatever its heading level: the
section's note sets the property `typst-break` (`page`, `right` or `left`) in
its frontmatter, and the heading that note produces opens as the rule says.
When Vault Compiler compiles the book, it carries the key into the compiled
note as an `o2t-break` block at the top of the note's content; the same block
works in a hand-written note. Of two sides, the note's rule wins over the
level rule. A block whose text is not one of the three words, or that has no
heading after it, is dropped with a warning (`BREAK_RULE_INVALID`,
`BREAK_NO_HEADING`); inside a quote or callout it is not read
(`BREAK_IN_CONTAINER`).

```yaml
typst-break: right
```

- Only headings at the top level of the note break, not headings in callouts,
  quotes, lists or footnotes, and not glossary terms.
- The rule applies to the first heading of the note, too: a note that starts
  with `# One` and `h1: left` begins with a blank page.

## Keep-together (`%% keep %%`)

A kept passage stays together on one page — or on one spread when the preset
has facing pages on. There are four ways to mark one; the marks are never
printed.

**Marker lines.** Write `%% keep %%` and `%% /keep %%` each on a line of its
own. A marker line may follow a picture, a paragraph, a list, a table or a
callout directly, without a blank line:

```markdown
![](Assets/map.png)
%% keep %%
#### Sample Failures
| Roll | Result |
|---|---|
| 2 | Fizzle |
%% /keep %%
```

**A heading marker.** On a heading line, the marker keeps the heading itself
and everything up to the next heading of the same or higher level
(sub-headings included). The heading moves with its passage:

```markdown
## A section %% keep %%
Everything under this heading stays together.
```

A kept heading is a heading like any other: it keeps its number and its entry
in the contents, the bookmarks and the running header, with the contents on as
well as off.

**The note's property.** `typst-keep: true` in a note's properties keeps its
section. Exported directly, the note keeps its first heading's section. In a
book compiled by the Vault Compiler (0.29.0 or later), the compiler writes an
empty `o2t-keep` block before the note's heading, which keeps that heading's
section (the reading view shows it as a small grey "keep together" line):

````markdown
```o2t-keep
```

### Sample Skill
````

Any value other than `true` or `false` stops the export: `the property
typst-keep must be true or false`.

**A callout type.** `keep: true` in a callout style of the preset keeps every
box of that type — see [Keeping a box together](callouts.md#keeping-a-box-together).

Rules:

- Without facing pages, a kept passage moves to the next page as one piece.
- With `facingPages: true`, a passage may flow from a left page onto the right
  page of one spread (pages 2–3, 4–5, …; page 1 is a right page on its own).
  One that would cross into the next spread starts on the next left page
  instead.
- After each move the plugin compiles again, because a moved passage can push
  a later one across a page — or make a later move unnecessary: a passage
  that now fits its spread without its move is put back, so no right-hand
  page stays empty before it. It stops when nothing changes, after at most
  10 extra compiles. A passage still not placed then warns `KEEP_NOT_SETTLED`
  and may be split.
- One more check runs at the end. The column balancing and the footnote
  repair compile after the moves above and can push a passage across a
  spread that it did not cross before: that passage gets its move to the next
  left page too, with one more compile (two at most, once). A passage that
  still crosses then warns `KEEP_NOT_SETTLED` ("was moved by the column
  balancing or the footnote repair and could not be kept together"; "split"
  includes a box that runs over the page foot).
- The check also takes out moves that are no longer needed. If the text that
  then moves up pushes another passage across a spread, that passage gets its
  move instead.
- A move can leave the right-hand page before the passage without text. The
  export then warns `KEEP_PAGE_EMPTY` with the source line of the passage and
  the number of the empty page (counted from the first page of the PDF, so it
  can differ from the printed number). To fill the page, move a paragraph or
  a picture, shorten the passage, or remove its `keep`.
- The same check runs without facing pages, for a pair (a callout kept with
  the block before it, `keepWithPrevious`) and for a box kept inside a column
  section (a column region); a passage of the text is one block there that
  moves whole and is not checked. A pair that the column balancing or the
  footnote repair pushed across a page (or, in a column section, across its
  column) gets its move to the next page, with one more compile (two at most,
  once); one that its move pushes on gets the same move in that compile. A
  box in a column section that runs over the page foot cannot be moved: it
  warns `KEEP_NOT_SETTLED` and is left as it is. A pair in a column section
  that its move does not put in one column warns too. The check never prints
  text over text: if the moves would make a column section run over the text
  after it, the layout from before the check stays (the pair stays split, is
  warned with `KEEP_NOT_SETTLED`, and all text is readable). Each move can add a
  page (rarely two): the page before a moved pair ends early, as for any other
  move above.
- A passage taller than one page (or one spread) cannot be kept: the export
  warns `KEEP_TOO_LONG` at its first line and the passage breaks normally.
- Only marks at the top level of the note count. A marker or `o2t-keep` block
  inside a list, quote or callout is not read (`KEEP_IN_CONTAINER`); a marker
  in the middle of a line of text is not read (`KEEP_NOT_ALONE`). A callout of
  a kept type inside a list, quote, callout or creature entry is not kept.
- Kept passages do not nest: inside a kept passage another mark is ignored
  (`KEEP_NESTED`) and the outer passage is kept whole. A heading marker on a
  heading of the same or higher level ends the passage above and starts a new
  one. So does a `%% keep %%` line directly before such a heading (only blank
  lines or ordinary comments between) when the section above is kept by its
  heading, an `o2t-keep` block or `typst-keep`: it ends that section and keeps
  the heading up to its `%% /keep %%`, without a warning. A `%% keep %%` before
  text or a deeper heading stays nested.
- A page break cannot happen inside a kept passage: the break rule of a
  heading inside it is dropped (`KEEP_BREAK_DROPPED`). A passage that holds a
  creature entry is not kept (same warning).
- An unclosed `%% keep %%` runs to the end of the note (`KEEP_UNCLOSED`).

## Two columns (`%% columns %%`)

A section can be set in two columns, like the rules text of a printed game
book. The heading spans the page, the text under it runs in two columns, and
the next heading of the same or a higher level is full width again. Two ways
to switch it on; the marks are never printed.

**A heading marker.** Write `%% columns %%` on the heading line. The section
runs to the next heading of the same or a higher level, sub-headings
included; a marked level-one heading runs to the next level-one heading:

```markdown
## Rules %% columns %%
### Moves
Both sub-sections flow in two columns.
### Gear
## Tides
Back to one column.
```

**The note's property.** `typst-columns: true` in a note's properties sets
the note's section in columns. Exported directly, the note sets its first
heading's section. In a book compiled by the Vault Compiler, the compiler
writes an empty `o2t-columns` block before the note's heading, which marks
that heading (see [Compile](../compile/output-location.md)). The block and a
`%% columns %%` marker on the same heading make one section.

In a compiled book a note's opening heading is replaced by the note's name.
Its markers stay: `# Harbour %% columns %%` in `Ch.md` becomes
`## Ch %% columns %%`. The same goes for `%% keep %%` and
`%% images … %%`. The note's other headings keep the level they were written
at unless **Normalise headings** is on, so a `## Moves` in `Ch.md` ends the
section before *Moves*. See
[Columns, keep and images sections](../compile/headings.md#columns-keep-and-images-sections).

The contents, the bookmarks and the running header show the plain heading
text. The gap between the columns is **Column gap (mm)** in the page settings
(see [Page layout](page-layout.md#column-gap)); the built-in gap is 5 mm.
A book without a marker or block is exactly as before.

Rules:

- Only a heading carries the marker. A marker on a line of its own or in the
  middle of body text is not read and not printed (`COLUMNS_NOT_ON_HEADING`);
  inside a list, quote or callout, likewise (`COLUMNS_IN_CONTAINER`). In a
  code block or inline code it is text and prints as written.
- A marked heading inside a column section is ignored and stays in the outer
  section (`COLUMNS_NESTED`). A marked heading in the front matter (before the
  first chapter) is ignored (`COLUMNS_IN_FRONT_MATTER`).
- An `o2t-columns` block with no heading after it is dropped
  (`COLUMNS_NO_HEADING`). A block with text inside it is not the marker; it
  prints as a code block.
- A footnote in two columns can have its text printed on the page before
  its mark (a limit of the typesetter); the export warns
  `FOOTNOTE_BEFORE_MARK` (see [Footnotes](markdown-support.md#footnotes)).
- With `%% keep %%` on the same heading, the section is kept together
  (see above) and set in two columns.
- Some things interrupt the columns and are set across the full width: a
  creature entry (statblock layout), and a table whose natural width is more
  than one column (narrower tables stay in their column). The text above
  the interruption closes, the element is set full width, and two columns
  resume below it until the section ends.
- Page breaks before headings (the level rules above and a note's
  `typst-break`) are honoured inside a section: the columns close above the
  break, the page breaks, and the columns resume on the new page.
- A kept passage inside a column section is kept within one column; where it
  would otherwise break the page it breaks to the next column. The same holds
  for a kept callout and for a callout kept with the paragraph before it
  (`keepWithPrevious`). A passage taller than a column is not kept
  (`KEEP_TOO_LONG`).
- The last page of every column stretch is balanced: both columns end at
  about the same height, and the text after it starts below both. A stretch
  that runs over several pages fills the earlier pages fully and shares out
  only what is left on its last page. A picture or a kept passage cannot be
  split, so the columns beside it may end a little apart.
- Balancing can take up to three extra compiles per export. A stretch that
  is still not balanced after them is printed with the left column filled
  first, and the warnings name its heading (`COLUMNS_UNBALANCED`). Nothing
  is lost or overprinted either way. Footnotes in a column section take
  room at the page foot that balancing cannot see in advance; such a
  section is more often printed this way.
- The preview panel compiles only once, so it does not balance: it shows
  every column section with the left column filled first, as an export
  prints a section it could not balance. The exported PDF and Publish Game
  balance as described above.
- Pictures inside a column section fit the column. A picture with a size
  wider than the column is set at the column width (`IMAGE_WIDTH_CAPPED`).
  With `images.minScale` below 100 (see
  [Keeping images with their text](images-and-cover.md#keeping-images-with-their-text))
  a picture shrinks to the room left in its column; one that does not fit moves to the
  next column. Pictures inside the columns never float to the next page.

## Colophon and back notes

The **colophon** (imprint) is the page at the front with the title, credits
and copyright. The **back notes** are pages at the very end of the book.

Mark them with a property in the note (see [The note's property](#the-notes-property-book-part))
or with a heading. The built-in heading rules are:

```markdown
# Colophon

© 2026 The Author. Printed by …

# Rules
…

# Back notes

Notes for the game master.
```

Any other heading text works with a [heading rule](glossary-and-heading-rules.md)
in the preset:

```yaml
headingRules:
  Imprint: colophon
  Notes for the table: back-notes
```

The section runs from the heading to the next heading of the same or a higher
level. It is taken out of the body and placed:

- the colophon on the next right page at the front: after a cover, page 3
  (page 2, the back of the cover, stays empty);
- the back notes on a new page after the body, ending on the last page.

The headings are **hidden** by default: the text of the section is printed,
its heading is not. Set them to `printed` to show them. A printed heading is
**unnumbered** (it prints without a number) and is listed in the table of
contents without one; the next chapter is numbered as if it were not there:

```yaml
book:
  colophonHeading: hidden      # hidden or printed
  backNotesHeading: hidden
```

Links to a hidden heading still work. The colophon and the back notes print
their page number, but no running header.

Two sections of one kind are joined into one, with the warning
`BOOK_PART_JOINED`. A section with a hidden heading and no text is left out
(`BOOK_PART_EMPTY`).

If your note has a heading `Colophon` or `Back notes` that should stay where
it is, switch the rule off in the preset: `Colophon: none`.

### The note's property: `book-part`

When the colophon, the glossary or the back notes are notes of their own,
mark the note instead of naming its heading. Put the role in the note's
properties:

```yaml
---
book-part: colophon
---
# Imprint

Printed on the Lantern Coast, 2026.

## Credits

Maps by the harbour office.
```

The value is `colophon`, `glossary` or `back-notes` (capitals and trailing
blanks do not matter). List or embed `Imprint.md` anywhere in the starting
note, last if you like: the book moves it to the front and hides its
heading, as it does for a `# Colophon` section. The heading's own text does
not matter. With `book-part: back-notes` the note goes to the end;
`book-part: glossary` is described in
[Glossary and heading rules](glossary-and-heading-rules.md#a-note-with-book-part-glossary).

- A role note is part of the book only when the book lists or embeds it, as
  every other note is. The book does not look for role notes in the vault.
- A note that is only quoted (`> ![[Imprint]]`) or embedded as a section
  (`![[Imprint#Credits]]`) carries no role.
- **A role note keeps its sub-headings.** *Credits* stays inside the
  colophon, one level below *Imprint*, with Normalise headings on or off.
  A note that gets its role from its name alone (`Colophon.md`, or a heading
  rule) behaves as before: with Normalise headings off, its sub-headings end
  the section. Add the property to keep them.
- Another value, or an empty one, warns in Compile and carries nothing.
- Exported directly, without Compile, the note's own `book-part` property
  gives its first heading the role.
- A role and a heading rule on the same heading must agree. If they differ,
  the property wins and Book warns `BOOK_PART_CONFLICT`: *The heading
  "Imprint" has the rule colophon but its note says book-part: back-notes;
  the note wins*. A rule mapped to `none` gives way without a warning.
- The compiled note holds an `o2t-book-part` block before the heading. A
  block inside a quote, list or callout is not read (`BOOK_PART_IN_CONTAINER`),
  and a block with no heading after it is dropped (`BOOK_PART_NO_HEADING`).
  A block with any other text in it prints as a code block.

### Unnumbered book matter

A glossary heading and a printed colophon or back-notes heading print
**without a number** and are listed in the table of contents without one.
With `headingNumbering: "1.1"` and the chapters *Rules* and *Tides* with a
glossary between them, the contents read `1 Rules`, `Glossary`, `2 Tides`.
With `headingNumbering: none` nothing changes. A book that printed
`3 Glossary` before now prints `Glossary`.

A **sub-heading inside a colophon or back-notes section** (*Credits* in the
colophon, *Next season* in the back notes, at any depth) prints without a
number and is **not listed** in the table of contents, whether the section's
own heading is hidden or printed, with Normalise headings on or off. It
stays in the PDF bookmarks. The next chapter is numbered as if the
sub-heading were not there: `Credits` does not print as `0.0.1 Credits`, and
*Tides* stays `2`. Sub-headings of the chapters keep their numbers.

## Front matter and the first chapter

The **front matter** is everything before the first chapter: the colophon,
the table of contents (at its default place) and any text before the first
`#` heading. The **first chapter** is the first `#` heading of the body.

When the book has front matter, the first chapter starts on a new spread:

```yaml
book:
  firstChapter: left       # left (built-in) or right
  romanFrontMatter: false  # true: i, ii, iii in the front matter
```

`firstChapter` replaces the `breakBefore.h1` rule for that heading.

With `romanFrontMatter: true`, the front matter pages are numbered `i`,
`ii`, `iii`, … (counting from the first page, so the colophon after a cover
is `iii`) and the first chapter is `1`. With `false`, the front matter
pages print no number and the first chapter is `1`. A page reference to a
front matter page then prints the count of that page in the PDF, cover
included.

Example with a cover, a colophon and one page of contents, roman numbers on:

| Page | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| `firstChapter: left` | cover | empty | colophon `iii` | contents `iv` | blank `v` | chapter `1` |
| `firstChapter: right` | cover | empty | colophon `iii` | contents `iv` | chapter `1` | |

Without front matter (no colophon, no contents) these settings change
nothing.

## Signatures

A printed book is bound from sheets folded into **signatures** of 4, 8, 16 or
32 pages. Set the number of pages per signature, and the plugin adds blank
pages so that the total page count, cover included, is a multiple of it:

```yaml
book:
  signature: 16     # 0 (built-in, no padding), 4, 8, 16 or 32
```

The blank pages go before the back notes (which stay on the last pages), or at
the end when there are none. They print their page number only.

## Table of contents

```yaml
toc:
  depth: 2           # 0 (built-in, no contents) to 6
  title: "Contents"  # "" for no title
  pageNumbers: true
  dotLeaders: true   # dots between entry and page number
```

In the settings tab these are the rows **Contents depth**, **Contents
title**, **Contents page numbers** and **Contents dot leaders**, under **Book → Contents**.

The table lists the headings of the body down to `depth`, with their numbers
and pages; each entry is a link. It does not list glossary terms, headings
inside callouts, quotes or lists (they stay in the PDF bookmarks), or hidden
colophon and back-notes headings. The contents start on a new page and print
their page number but no running header.

### Where the contents go

By default the contents are front matter: on the page after the colophon, or,
without a colophon, on the next right page (page 3 after a cover).

To place them at a heading, click into a top-level `#` heading in the editor,
right-click, and choose **O2T: Table of contents before this heading** or
**O2T: Table of contents after this heading**. After the question this writes, into the
active preset:

```yaml
toc:
  heading: "Rules"
  position: before     # or after
```

If the depth is still 0, the same question also sets `depth: 2`. On the
heading and side already chosen, the item reads **O2T: Remove table of
contents placement**.

- `before`: right before that heading.
- `after`: after that heading's whole section, before the next `#` heading
  (or before the back notes, if it is the last).

Contents placed after the first chapter are part of the body and get arabic
page numbers. If the heading is not found, the contents go to the default
place with the warning `TOC_HEADING_MISSING`. `toc.heading` and
`toc.position` exist only in preset notes.

## A complete example

```yaml
---
schemaVersion: 1
page:
  breakBefore:
    h1: right
book:
  signature: 16
  romanFrontMatter: true
  firstChapter: right
toc:
  depth: 2
images:
  minScale: 70
---
```

With a cover image at the start of the note, a `# Colophon` section and
`# Back notes` at the end, this gives: the cover, an empty page 2, the
colophon on page iii, the contents on page iv (if they fit on one page),
every chapter on a right page
starting with chapter 1, blank pages to reach a multiple of 16, and the back
notes on the last pages.
