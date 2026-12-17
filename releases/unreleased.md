<!-- Draft of the next release notes. At release time: rename to vX.Y.Z.md,
add the title, the **Release date:** line and the row in RELEASES.md. -->

## Upgrading

- **A glossary heading is no longer numbered.** With a heading numbering on
  (`1.1`, `I.1`, ...), a `# Glossary` heading, or any heading a heading rule
  or an `o2t-book-part` block marks as glossary, printed as `3 Glossary`; it
  now prints as `Glossary`, in the table of contents and in the PDF
  bookmarks too, and the next chapter takes the number the glossary used to
  have (`1 Rules`, `Glossary`, `2 Tides`). Page numbers and page references
  are unchanged. The same holds for a printed colophon or back-notes heading
  (`colophonHeading: printed`, `backNotesHeading: printed`). Hidden headings
  stay out of the contents as before, and with `headingNumbering: none`
  nothing changes. A reference to a chapter number that counted the glossary
  (for example "see chapter 4" after the glossary) needs a second look.
  [#89](https://github.com/JollyOrc/rpg-publisher/issues/89)

- **Footnotes are numbered from 1 on every page.** Until now every `#`
  heading restarted the footnote numbers, so two footnotes on a page that
  holds the end of one chapter and the start of the next could both read 1.
  Now each page counts its footnotes from 1, in the order of their marks,
  for notes in the text and in glossary entries, in one and two columns, on
  single and facing pages, in the PDF, the exported Typst, the preview and
  Publish Game; a `#` heading no longer restarts them. Existing books with
  footnotes renumber: a footnote that was 3 in a long chapter is now 1, 2
  or 3 by its page. A book without footnotes is unchanged. A template that
  sets its own footnote numbering is overridden for numbers (not for the
  look of the mark). See
  [Markdown support](../manual/book/markdown-support.md#footnotes).
  [#94](https://github.com/JollyOrc/rpg-publisher/issues/94)

## New

- **Book matter as notes: `book-part`.** A note with `book-part: colophon`,
  `book-part: glossary` or `book-part: back-notes` in its properties is that
  part of the book, wherever the book lists or embeds it: a colophon moves to
  the front with its heading hidden, back notes go to the end, a glossary
  note's headings one level below its heading are the terms. Compile writes an
  `o2t-book-part` block before the note's heading. A role note keeps its
  sub-headings (*Credits* stays in the colophon) with Normalise headings on or
  off, unnumbered and out of the contents (still in the PDF bookmarks); a
  note that gets its role from its name alone behaves as before, so add
  the property. If a heading rule and the
  property disagree, the property wins and Book warns `BOOK_PART_CONFLICT`. A
  note quoted or embedded as a section carries no role. Other values warn in
  Compile; a block in a quote, list or callout, or without a heading, warns
  `BOOK_PART_IN_CONTAINER` and `BOOK_PART_NO_HEADING`. See
  [Book structure](../manual/book/book-structure.md#the-notes-property-book-part).
  [#87](https://github.com/JollyOrc/rpg-publisher/issues/87),
  [#88](https://github.com/JollyOrc/rpg-publisher/issues/88)
- **A glossary assembled from notes: the `glossary` property.** A note with the property `glossary`
  (`glossary: <text>` or `glossary: true` for its first paragraph) is a
  glossary entry. Compile adds each marked note the book embeds or links to,
  once, and no longer warns that a link to it is "not embedded". Book puts the
  entries into the first glossary section, sorted with the hand-written terms
  (case ignored, Ä beside A), and warns `GLOSSARY_TERM_DUPLICATE` and
  `GLOSSARY_NO_SECTION`. A glossary note with only an introduction receives the
  entries. A link to `[[Glossar#Gambit]]` where the heading comes from a preset
  rule is not resolved by Compile: link to the entry's note (`[[Gambit]]`).
  See [Glossary and heading rules](../manual/book/glossary-and-heading-rules.md#glossary-entries-from-notes).
  [#90](https://github.com/JollyOrc/rpg-publisher/issues/90)
- **Book matter: sub-headings and entry rows.** A sub-heading inside a
  colophon or back-notes section no longer prints as `0.0.1 Credits` or
  `2.1.1 Next season`: it has no number, is not in the table of contents and
  stays in the PDF bookmarks, and the next chapter keeps its number. The
  properties `glossary` and `book-part` are no longer rows of an entry block
  or of an encounter's creature data.
  [#92](https://github.com/JollyOrc/rpg-publisher/issues/92)
- **Glossary entries keep footnotes and drop pictures.** A footnote
  (`[^1]` with its definition in the same note, or `^[inline]`) in a
  `glossary` text or first paragraph prints on the glossary page and never
  mixes with a chapter's footnote of the same label. A picture in the
  explanation is left out and the text stays one paragraph; Compile warns
  once per note (*The glossary entry of "Gambit.md" holds a picture; it is
  left out*).
  [#93](https://github.com/JollyOrc/rpg-publisher/issues/93)
