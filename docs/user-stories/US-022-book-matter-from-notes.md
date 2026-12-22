# US-022 Book matter from notes

Related issue [#47](https://github.com/JollyOrc/rpg-publisher/issues/47).
Origin: Obsidian2Typst #102 and #103.

Status: Done (2026-12-17, #87–#94, M16), released in 1.4.0; amendments #102–#105 released in 1.5.0. AC-5 amended 2026-12-17 after G5 (footnotes kept, pictures dropped;
owner), ticket #93. G1 story approved (owner, 2026-12-17), D5–D7 included. Amended
2026-12-17 after G2 (owner: colophon and back-notes sub-headings in scope,
entries chapter split off as #86; wording gaps found by the tests). G2
tests written (2026-12-17, `f981d8f`). G3 tickets #87–#91 (2026-12-17). AC-4 amended for sub-headings of book
matter and entry keys (owner, 2026-12-17), fix ticket #92. AC-11 amended 2026-12-20
(owner, #104): repair of a block moved after its footnote. Code and G4 complete, including the M19 desktop check (2026-12-20).

As a game author, I want to keep my colophon, glossary and back notes as
separate notes, and to mark single notes as glossary entries, so that the
book places, numbers and assembles its matter from my vault without my
arranging it by hand.

## Decisions

The owner's answers, 2026-12-17 (G0 in the Jeeves vault, RPG Publisher /
Book matter G0):

1. Scope: A (a note sets its own role; a glossary note works with either
   heading setting) and B (a glossary assembled from marked entry notes).
   A generated subject index and a title page are dropped. They are not
   carried as separate stories.
2. A note gets its role from a property in the note, not from a picker.
   A role note is part of the book only when the book lists or embeds it,
   as every other note is.
3. Book matter is unnumbered and stays in the table of contents.
4. A glossary entry is marked by a property on a note whose name is the
   term.

Proposed by Jeeves within these decisions, open to the owner's review:

5. Hand-written glossary terms and assembled entries are sorted together,
   alphabetically, case ignored, Ä beside A (Unicode root collation). A
   glossary without assembled entries keeps its hand-written order.
6. Assembled entries need a glossary section to go into. A book with
   marked entries and no glossary section warns and adds none.
7. An assembled entry includes every marked note that the book **embeds or
   links to**. A marked note that is linked from nowhere in the book is not
   included.

## Acceptance criteria

The examples use invented *Lantern Coast* notes and the A5 test book. Each
AC holds with **Normalise headings** off (the default) and on (SCAR-019).

- **AC-1. Role by property.** A note with `book-part: colophon`,
  `book-part: glossary` or `book-part: back-notes` in its properties is
  compiled with an `o2t-book-part` block right before the note's heading,
  holding the role, at every place the note is embedded. This is how
  `typst-columns` writes `o2t-columns` (US-018 AC-2). Book gives the heading
  after the block that role, whatever its text.

  Example: `Imprint.md` with `book-part: colophon`, listed last in
  `Book.md`, becomes `## Imprint` after the block. Book moves it to the
  front, with its heading hidden, as a `# Colophon` section is today. With
  no property, `## Imprint` stays in the body.
  - The value is matched without case and trailing blanks. Any other value
    makes Compile warn `The property book-part of "<note>.md" must be
    colophon, glossary or back-notes; not carried` at the note's first line,
    and write nothing.
  - An empty value (`book-part:`) is an invalid value (warning above).
  - A note embedded as a quote (`> ![[Imprint]]`) carries no role, as for
    `typst-columns`. A note embedded as a section (`![[Imprint#Credits]]`)
    carries no role either. This is unlike `typst-columns`: part of a note
    is not the colophon.
  - The starting note has no note-name heading. A `book-part` property on it
    makes Compile warn `The property book-part of "<note>.md" has no heading
    to give the role; not carried`, and Compile writes nothing.
  - Exported directly, without Compile, a note's own `book-part` property
    gives its first heading the role, as `typst-columns` does.
  - A block inside a quote, list or callout is not read
    (`BOOK_PART_IN_CONTAINER`). A block with no heading after it is dropped
    (`BOOK_PART_NO_HEADING`). Both warn at the block (SCAR-041).
  - The block holds the role and nothing else. A block with any other text
    is not the marker and prints as a code block (SCAR-039).
  - With `typst-break`, `typst-keep` or `typst-columns` on the same note,
    the blocks come in the order already fixed for those three, with
    `o2t-book-part` first.

- **AC-2. Heading rules still work.** A `# Colophon`, `# Glossary` or
  `# Back notes` heading, and a heading mapped by `headingRules`, keep
  their role as today. A block and a heading rule on the same heading
  agree when they name the same role. When they differ, the block wins and
  Book warns `BOOK_PART_CONFLICT` at the heading: `The heading "<text>" has
  the rule <rule> but its note says book-part: <role>; the note wins`. When
  a heading rule maps the text to `none`, the block applies without a
  warning.

- **AC-3. A role note keeps its structure.** In a note with any
  `book-part` role, Compile writes the note's own headings so that their
  levels relative to the note's first heading stay as written, with
  Normalise headings on or off. A glossary note's terms are then the
  headings one level below the note's heading. A colophon or back-notes
  note keeps its sub-headings inside its section.
  - Only a note with the `book-part` property (owner, 2026-12-17). A note
    that gets its role from its name alone (`Colophon.md`, a heading rule)
    keeps today's behaviour: with Normalise headings off its sub-headings
    end the section. The manual says to add the property.

  Example: `Glossary.md` holds `# Glossary`, `## Gambit` and
  `## Tidal Basin`. With Normalise headings off, today's book gives
  `## Glossary` and `## Gambit` at the same level, the warning
  `HEADING_RULE_NO_TERMS`, and *Gambit* printed as a numbered heading
  (measured 2026-12-17). With this AC, *Gambit* and *Tidal Basin* are
  run-in terms under the glossary, with no warning, with the setting off
  and on.
  - A glossary note with no headings below its first heading changes
    nothing and gives `HEADING_RULE_NO_TERMS`, as today.
  Example: `Imprint.md` with `book-part: colophon` holds `# Imprint` and
  `## Credits`. With Normalise headings off, today's book leaves
  *Credits* in the body. With this AC, *Credits* moves to the front with
  the colophon, with the setting off and on.
  - SCAR-017: the G2 search (docs/technical/tests.md) found the same
    pattern in the entries chapter. That fix is #86, not this story.
    `typst-columns`, `typst-keep` and image regions read levels the same
    way. They are listed there and are not in this story.

- **AC-4. Book matter is unnumbered.** A glossary heading and a printed
  colophon or back-notes heading (`colophonHeading: printed`,
  `backNotesHeading: printed`) print without a number. They are listed in
  the table of contents without a number. The next body heading is
  numbered as if they were not there.

  Example: with `headingNumbering: "1.1"`, chapters *Rules* (1) and *Tides*
  (2) and a glossary between them: the contents read `1 Rules`,
  `Glossary`, `2 Tides`. With `headingNumbering: none` nothing changes.
  - This changes existing books: a `# Glossary` that printed as `3
    Glossary` now prints as `Glossary`. The release notes say so
    (SCAR-027).
  - Hidden colophon and back-notes headings stay out of the contents, as
    today.
  - Sub-headings inside a colophon or back-notes section (AC-3) print
    without a number and are not listed in the contents, whether the
    section's heading is hidden or printed, with Normalise headings off
    and on. They stay in the PDF bookmarks. The next body heading is
    numbered as if they were not there. Amended 2026-12-17 (owner), after
    M16 preparation showed `0.0.1 Credits` and `2.1.1 Next season`.

  Example: `Imprint.md` with `book-part: colophon` holds `## Credits`. The
  colophon page shows *Credits* without a number; the contents read
  `1 Harbour`, `Glossary`, `2 Tides`.

- **AC-5. A marked glossary entry.** A note with a `glossary` property is
  a glossary entry. Its term is the note's name as Compile writes it
  (number removed, first letter a capital). Its explanation is:
  - `glossary: <text>`: the text, read as one paragraph of inline Markdown
    (bold, italic, links);
  - `glossary: true`: the note's first paragraph after its first heading
    (or from the top, without a heading).
  - Any other value (a number, a list): Compile warns `The property
    glossary of "<note>.md" must be text or true; not added`.
  - `false`, an empty text, or no first paragraph: the note is not an
    entry. With `true` and no first paragraph, Compile warns `The note
    "<note>.md" is marked as a glossary entry but has no first paragraph;
    not added`.

  Example: `Gambit.md` with `glossary: A move you may make twice per
  round.` gives **Gambit** — A move you may make twice per round.
  - **Footnotes in the explanation are kept** (owner, 2026-12-17). A
    footnote reference (`[^1]`) in the text form or in the first paragraph
    takes its definition from the marked note; an inline footnote
    (`^[text]`) is kept as written. The footnote prints on the page of the
    glossary entry. Its label is made unique against every footnote of the
    book, so `[^1]` in `Gambit.md` and `[^1]` in a chapter are two
    footnotes. A reference whose definition the note does not hold warns as
    a footnote in the body does.

    Example: `Gambit.md` with `glossary: true` and the first paragraph
    `A move[^1] you may make.` and `[^1]: Twice per round.` gives
    **Gambit** — A move¹ you may make, with footnote 1 *Twice per round.*
    on the glossary page.
  - **Pictures in the explanation are dropped** (owner, 2026-12-17). An
    embedded or Markdown image in the text is left out of the entry; the
    text around it stays one paragraph. Compile warns once per note: `The
    glossary entry of "<note>.md" holds a picture; it is left out`.
  - The `glossary` and `book-part` keys are instructions, never rows of an
    entry's `o2t-entry` block (as `typst-` keys and `chapter-marginalia`
    are not). Amended 2026-12-17 (owner).

- **AC-6. Which entries are assembled.** Compile adds an entry for each
  marked note that the compiled book embeds or links to (D7). An entry is
  added once, however often it is linked. A marked note that is neither
  embedded nor linked is not added. Notes, links and the glossary term of
  `[[Glossary#term]]` compare in Unicode NFC (amended 2026-12-17, #95): a
  link typed `Éclat` finds the note stored as `E` + U+0301 and the reverse;
  the entry's term is printed as the note's file name is spelled (Compile
  US-3.1 "Unicode forms"; Book compares terms in NFC, AC-7).
  - A marked note that is embedded keeps its place in the body. It is also
    an entry.
  - A link to a marked note that is not embedded points to its glossary
    entry. The warning `link target … not embedded in compiled output` is
    no longer given for it, and the link gets a page number as other links
    to terms do.

- **AC-7. Where the entries go.** Compile hands the assembled entries to
  Book, and Book places them in the book's glossary section: the first
  section with the glossary role. That is a `book-part: glossary` note,
  the built-in `Glossary` heading or a heading rule from the preset. Book
  places them because Compile cannot see the preset's heading rules. They are sorted
  together with the hand-written terms there (D5).

  Example: the glossary note holds *Tidal Basin* and *Anchor*; the book
  links to the marked notes *Gambit* and *Éclat*. The glossary reads
  *Anchor*, *Éclat*, *Gambit*, *Tidal Basin*.
  - A marked note whose term equals a hand-written term or an earlier
    marked note's term (case ignored) is not added. Book warns
    `GLOSSARY_TERM_DUPLICATE`, quoting the term as already in the glossary
    and the note's file name as written: `The glossary already has the term
    "Gambit"; "2 Gambit.md" not added`.
  - No glossary section in the book: no entries are added. Book warns once
    (`GLOSSARY_NO_SECTION`): `2 glossary entries found but the book has no
    glossary section; add a note with book-part: glossary` (D6).
    With one entry the message reads `1 glossary entry found but …`.
  - The first glossary section receives the entries even when it has no
    hand-written terms (a note with only an introduction). It then prints
    as a glossary with terms (AC-4, AC-8); `HEADING_RULE_NO_TERMS` is given
    only when the section ends up with no terms at all.
  - A link to `[[Glossar#Gambit]]`, where the glossary's heading comes from
    a preset heading rule that Compile cannot see, is not resolved by
    Compile. Link to the entry's note instead (`[[Gambit]]`).
  - Several glossary sections: entries go into the first. The others keep
    their own terms only.

- **AC-8. Assembled entries are glossary terms.** An assembled entry
  prints as a hand-written term does: bold term, dash, explanation; no
  number; not in the contents or bookmarks; never a running header. A link
  to it, `[[Gambit]]` or `[[Glossary#Gambit]]`, resolves to the entry.
  Two terms with the same anchor are made unique against every heading
  of the book, not only against other terms (SCAR-011).

- **AC-9. One book, every reader.** Book preview, Book export (PDF and
  exported Typst), and Publish Game give the same colophon placement,
  glossary terms and order, and numbering for the same compiled book.
  The PDF is checked for content: the term text, its explanation and the
  contents line (SCAR-015, SCAR-046). The reader of the `o2t-book-part`
  block is Book in this plugin; of the PDF and exported Typst, Typst
  0.14.2 (SCAR-040).

- **AC-10. Manual.** `book/book-structure.md` and
  `book/glossary-and-heading-rules.md` describe the property, the
  unnumbered book matter and the assembled glossary. `compile/` describes
  `book-part`, `glossary` and the new warnings. The warning tables list
  every new code and message.

- **AC-11. Footnote numbers restart on every page** (owner, 2026-12-17,
  after M16). Footnotes are numbered from 1 on each page, in the order of
  their marks on that page; a `#` heading no longer restarts them. This
  holds for body footnotes and glossary-entry footnotes alike, in one and
  two columns, on facing and single pages, in the PDF, the exported Typst,
  the preview and Publish Game. It replaces the rule "Numbering starts
  again at 1 with every `#` heading" (manual, markdown-support.md); the
  release notes say so.

  Example: the A5 test book, where *Harbour* (footnote *Cast in bronze.*)
  and the glossary (footnote *Said of a lamplighter…*) share a page: the
  page shows footnotes 1 and 2. A footnote on the next page is 1 again.
  Ticket #94.

  **Carried footnotes** (owner, 2026-12-19, #102). When the text of a
  footnote does not fit under its page, the compiler prints it on a later
  page while its mark stays (measured with Typst 0.14.2: a mark in a list
  item; a mark in a plain paragraph moves to the next page with its text).
  A carried footnote keeps the number of its mark. On the page that
  receives it, the footnotes whose marks are on that page continue after
  the highest carried number, so no two footnote texts on a page share a
  number and every mark has the number of its text. A page that receives
  nothing starts at 1 as before. Same scope as above (body and glossary
  footnotes, containers, columns, facing and single pages, all routes);
  the manual says so.

  Example (A5): page 21 ends in a list whose last item holds a mark; its
  footnote does not fit and prints on page 22. Before: page 22 shows ¹
  (carried) and ¹ (its own). Now: ¹ (carried) and ² (its own). If page 21
  also keeps a footnote of its own, page 21 shows marks ¹ and ², and page
  22 shows ² (carried) and ³ (its own).

  **Footnote text before its mark** (owner, 2026-12-19, #103). Typst can
  print a footnote's text on a page before its mark. Measured with Typst
  0.14.2, two places:
  - *Callouts:* the box's bottom padding. When the box's last line fits on
    the page and its padding does not, the box moves on and its footnote
    text stays behind.
  - *Two columns:* Typst's own `columns()` does this, also in a document
    without the plugin's code (upstream typst#5314).
  The plugin does not change the layout (owner, option 2: a fix of the
  callout padding was measured and dropped, because it let large paddings
  draw over the footnotes and the folio and moved kept passages). The
  export warns instead: `FOOTNOTE_BEFORE_MARK`, once per footnote whose
  text prints on an earlier page than its mark, at the mark's line, naming
  the footnote's number and both PDF pages. It is read after the compile
  (strict mode does not stop), on every route, for any place it happens.
  The manual (warnings, footnotes, two-column sections) says so and how to
  avoid it: move the footnote, or its sentence, a little.

  Example (A5): a callout ends at the foot of page 1 with a footnote mark
  in its last line; the box does not fit and moves to page 2, its footnote
  text stays at the foot of page 1. The export warns "Footnote 1 prints on
  PDF page 1, before its mark on PDF page 2; move the footnote or its
  sentence a little" at the mark's line.

  **Repair: a block moved after its footnote** (owner, 2026-12-20, #104). A
  third place, measured with Typst 0.14.2: a paragraph, a list item or a
  quote whose mark is in its first line (or its last-but-one) near a page
  foot. Typst places the line and its footnote on the page, then its
  orphan and widow control moves the block, with a heading directly before
  it, to the next page; the footnote text stays behind (upstream
  typst#5314; a picture after the block plays no part: measured with and
  without). Here the plugin repairs the layout: where the export finds
  `FOOTNOTE_BEFORE_MARK` for a mark in such a block, it keeps that block,
  with the heading directly before it, together on one page and compiles
  once more. The footnote text then prints on the mark's page, and nothing
  else in the book is set differently, apart from what follows the block
  moving with it (the book can grow by a page). The repair is made only
  where the warning is found, never ahead. Every route (PDF, exported
  Typst, preview, Publish Game); the manual says so. In detail (owner,
  2026-12-20, after G2):
  - *Several footnotes in one block:* after the repair no footnote text
    prints before its mark; a later footnote of the block may still be
    carried to the next page, after its mark, as above.
  - *Nested lists:* the block is the outer list item that holds the mark,
    with the heading directly before the list.
  - *Fits on one page:* the heading and the block together. If they would
    not fit, nothing is kept together and the warning stays.
  - *Second compile:* the warning is read from the second compile. Where
    the repair moves something else (for example a later callout) into
    the same trouble, that place is warned.
  - *Warning only:* callouts and two columns (as above), a kept passage on
    facing pages, a footnote further down a creature entry's text (the
    entries layout sets it, not a block the plugin can keep together), a
    table cell, and any other place the repair does not reach or does not
    fix. There the warning stays, as above.

  Example (A5, single pages): `### Cove`, then a paragraph whose first
  sentence ends in a footnote mark, at the foot of page 1. Before: heading
  and paragraph on page 2, footnote text on page 1, one warning. Now:
  heading and paragraph on page 2 with the footnote text at the foot of
  page 2, no warning. Measured on a sweep of 882 exports (one family, A5,
  single and facing; the repair simulated on the exported Typst): 68 such
  places, 68 repaired; the other 814 layouts unchanged; 12 of the 68 books
  one page longer.

- **AC-12 — Keep a heading with the start of its footnoted paragraph (#105).**
  In Book PDF export, Book preview and Publish Game, when a printed heading
  directly precedes a paragraph containing a footnote in the same flow, compare
  the page with the heading to the page with the paragraph's first line.
  A later page for the first line means the heading is stranded. A footnote
  mark or later line appearing on a later page does not by itself trigger
  repair. An explicit page or spread break between the blocks takes precedence.

  When a stranded heading and its paragraph fit together on a page with the
  required footnote space, keep them together and compile once more. Share
  that repair compile with AC-11 when both defects occur in the same export.
  Leave the source Markdown alone. The Typst 0.14.2 source shipped alongside
  the PDF reproduces the selected layout when recompiled.

  If the pair is too tall, the repair fails, or a covered heading is
  stranded in the final layout, report the heading at its source line
  with the heading page and the paragraph's first page from the selected
  result. Keep a usable output if the repair compile fails. A new orphan
  found on the repair compile is reported without a third repair attempt.

  If the shared repair introduces a new footnote that prints before its
  mark, keep the first compile, even if the repair fixes a stranded
  heading. If the repair fixes an early footnote and strands a heading
  without introducing any new early footnote, keep the repair and warn
  at the newly stranded heading. If there is no new early footnote, a
  repaired heading can justify selecting the repair on its own. The PDF,
  exported Typst and warnings always come from the same selected compile.

  Example: in A5, the first PDF puts `### Cove` at the foot of page 1 and
  its footnoted paragraph begins on page 2. After repair both start on
  page 2, and the report has no stranded-heading warning for Cove.
  If they cannot be kept together on one page, the report points to the
  `### Cove` line and gives pages 1 and 2, if that is the final placement.

  This criterion covers directly adjacent heading and paragraph pairs in
  the ordinary page flow, with single and facing pages. Containers with
  their own layout, including columns, kept passages, entry layouts,
  lists, quotes, callouts and tables, retain their AC-11 behaviour.

## Out of scope

- A generated subject index and a title page (owner, 2026-12-17).
- Finding role notes anywhere in the vault: a role note must be listed or
  embedded.
- Moving the glossary: it stays where the book lists it.
- A glossary entry marked inline around any text (`%%glossaryterm=…%%`):
  dropped by the owner (2026-12-17), because markers would have to stand
  at paragraph boundaries to be cheap.

## G0 evidence

Synthetic probe, 2026-12-17: the in-memory Compile compiler and Book's
convert (the harness of the #84 tests). A `Colophon` note listed last moved
to the front with its heading hidden, with Normalise headings off and on.
A `Glossary` note gave terms only with Normalise headings on. Scope: Compile
and Book's Typst source only. The PDF, the preview and Publish Game were
not measured (SCAR-032).
