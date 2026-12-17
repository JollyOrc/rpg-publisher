# Glossary and heading rules

[Back to the manual](manual.md)

A **heading rule** gives a section of your note a special role, chosen by the
heading's text. There are four rules:

| Rule | What it does | Built-in heading |
| --- | --- | --- |
| `glossary` | The headings one level below become glossary entries. | `Glossary` |
| `colophon` | The section becomes the colophon at the front of the book. | `Colophon` |
| `back-notes` | The section goes to the very end of the book. | `Back notes` |
| `entries` | The section is an entries chapter: each entry gets a page or a spread. | none |

This guide covers the glossary and how to set up heading rules. The colophon
and back notes are described in
[Book structure](book-structure.md#colophon-and-back-notes), the entries
chapter in [Entries](entries.md#the-entries-chapter).

## Contents

- [Setting heading rules](#setting-heading-rules)
- [Which headings match](#which-headings-match)
- [The glossary](#the-glossary)
- [A note with book-part: glossary](#a-note-with-book-part-glossary)
- [Glossary entries from notes](#glossary-entries-from-notes)
- [Using the menu](#using-the-menu)

## Setting heading rules

Heading rules are set in preset notes only, under `headingRules`. Each line
maps a heading text to a rule, or to `none` to switch a rule off:

```yaml
headingRules:
  Glossar: glossary          # a German glossary heading
  Imprint: colophon
  Notes for the table: back-notes
  Glossary: none             # switch the built-in glossary rule off
```

The built-in rules `Glossary: glossary`, `Colophon: colophon` and
`Back notes: back-notes` always apply unless the preset maps the same text
to something else. A heading text may appear only once (compared without
case and trailing blanks).

## Which headings match

A heading matches when its visible text equals the key, ignoring case,
formatting, extra blanks and the way an accent is stored (`É` as one character
or as `E` and a combining accent):

| Heading in the note | Matches `Glossary`? |
| --- | --- |
| `# Glossary` | yes |
| `# glossary` | yes |
| `## **Glossary**` | yes (formatting is ignored) |
| `# ![x](i.png) Glossary` | yes (image text is ignored) |
| `# Glossary:` | no |
| `# The Glossary` | no |

Any heading level from 1 to 5 can match. Only headings at the top level of the
note count, not headings inside a callout, quote or list.

## The glossary

Under a matched heading of level *n*, every heading of level *n* + 1 is a
**term**. The section ends at the next heading of level *n* or higher.

```markdown
# Glossary

Terms used in this book.

## Gambit

A thing you can do. Two per round.

## Tidal Basin

The pool of dice.

# Index
```

In the PDF:

- `Glossary` prints without a number and is listed in the table of contents
  without one (see [Book structure](book-structure.md#unnumbered-book-matter)).
- `Terms used in this book.` stays a paragraph (text before the first term is
  an introduction).
- Each term is printed in bold at the start of its first paragraph, followed
  by a dash: **Gambit** — A thing you can do. Two per round.
- `# Index` ends the glossary and is a normal heading.

Terms are not headings in the PDF: they have no number, no entry in the table
of contents or the PDF bookmarks, and the next heading is numbered as if they
were not there. They are never used in the running header.

More details:

- **A term without a first paragraph** (its explanation starts with a list,
  table, image, callout, or is empty) is printed in bold on its own line, kept
  with what follows, without a dash.
- **Links to terms** keep working: `[[#Tidal Basin]]` or
  `[Tidal Basin](#tidal-basin)` from anywhere in the note jump to the term,
  with a page number as described in
  [Page layout](page-layout.md#page-numbers-after-links). Every link inside a
  term's explanation gets a page number.
- **A deeper heading inside a term** (`###` under `## Gambit`) is printed as
  a heading without number and contents entry, with the warning
  `HEADING_IN_TERM`.
- **A glossary heading with no terms** below it changes nothing and gives
  `HEADING_RULE_NO_TERMS`.
- A note can have several glossary sections.
- Page breaks before headings (see [Book structure](book-structure.md)) do not
  apply to terms; the glossary heading itself breaks by its level.

## A note with book-part: glossary

A glossary kept as a note of its own needs no heading rule. Put the role in
the note's properties:

```markdown
---
book-part: glossary
---
# Glossary

Terms of the coast.

## Tidal Basin

The pool of dice.

## Anchor

Held fast.
```

List or embed the note in the starting note. Its first heading is the
glossary heading, whatever its text (`# Glossar` works), and the headings
one level below are the terms. This holds with Normalise headings off and
on. If the note has no heading below its first, the glossary has no terms and
Book warns `HEADING_RULE_NO_TERMS`.

A heading rule and the property on the same heading must agree. If they
differ, the property wins and Book warns `BOOK_PART_CONFLICT`
(see [Book structure](book-structure.md#the-notes-property-book-part)).

## Glossary entries from notes

You can also keep each term as a note of its own and mark it with the
property `glossary`:

```markdown
---
glossary: A move you may make twice per round.
---
# Gambit

An essay on gambits, not printed in the glossary.
```

- `glossary: <text>`: the text is the explanation, one paragraph of inline
  Markdown (bold, italic, links and footnotes work; pictures are left out,
  see below).
- `glossary: true`: the note's first paragraph after its first heading (or
  from the top, without a heading) is the explanation.
- `glossary: false`, an empty text, or no property: the note is not an entry.
  With `true` and no first paragraph Compile warns that the note is marked as
  a glossary entry but has no first paragraph; any other value (a number, a
  list) warns that the property must be text or true.
- The **term** is the note's name as Compile writes it: the number in the
  file name removed, the first letter a capital. `2 gambit.md` is *Gambit*.

**Footnotes are kept, pictures are dropped.** A footnote reference in the
explanation (`A move[^1] you may make.`) takes its definition from the same
note (`[^1]: Twice per round.` anywhere in the note's text), and the footnote
prints on the page of the glossary entry. An inline footnote
(`A move^[Twice per round.] you may make.`) is kept as written. A footnote
text is one paragraph; a definition with several paragraphs or a list is
joined into one. A footnote's label only has to be unique in its own note:
`[^1]` in *Gambit* and `[^1]` in a chapter are two footnotes, and neither takes
the other's text. A reference that the note does not define warns as in the
body (`FOOTNOTE_UNDEFINED`: *Footnote "1" has no definition*) and is left out.
A picture (`![[pic.png]]` or `![a lamp](pic.png)`) in the explanation or in a
footnote is left out, and the text around it stays one paragraph. Compile
warns once for the note: *The glossary entry of "Gambit.md" holds a picture;
it is left out*. The picture file is not copied for the entry (it still is if
a chapter embeds it).

**Which notes count.** The compiled book gets an entry for each marked note
that it **embeds or links to**, once however often it is linked. A marked
note that is neither embedded nor linked is not added. An embedded marked
note keeps its place in the body and is also an entry. A link to a marked note
that is not embedded (`[[Gambit]]`) jumps to its glossary entry, with a page
number, and Compile no longer warns that the target is not embedded.

**Where they go.** Compile hands the entries to Book, which puts them into
the book's first glossary section: a `book-part: glossary` note, a
`# Glossary` heading or a heading rule. Entries and hand-written terms are
**assembled** into one list and sorted together, alphabetically, with
capitals ignored and Ä beside A: *Anchor*, *Éclat*, *Gambit*,
*Tidal Basin*. A glossary without assembled entries keeps its hand-written
order. Several glossary sections: the entries go into the first.

Entries print like hand-written terms: bold term, dash, explanation, no
number, not in the contents or the bookmarks, never in the running header.
`[[Gambit]]` and `[[Glossary#Gambit]]` both reach the entry.

Things to know:

- **A duplicate.** A marked note whose term is already in the glossary
  (hand-written, or an earlier note's; capitals ignored) is not added, and
  Book warns `GLOSSARY_TERM_DUPLICATE`: *The glossary already has the term
  "Gambit"; "2 Gambit.md" not added*.
- **No glossary section.** Without a glossary section the entries are not
  added and Book warns once, `GLOSSARY_NO_SECTION`: *2 glossary entries
  found but the book has no glossary section; add a note with book-part:
  glossary*.
- **A glossary note with only an introduction** receives the entries and
  prints as a glossary with terms.
- **A link to `[[Glossar#Gambit]]`** where the glossary's heading comes from
  a preset heading rule is not resolved by Compile, which cannot see the
  preset. Link to the entry's note instead: `[[Gambit]]`.
- A line of the entries block that is not an entry is dropped with
  `GLOSSARY_ENTRY_INVALID`; you only see it if something else writes the
  block.

## Using the menu

Instead of editing the preset, click into a heading line in the editor,
right-click, and choose **O2T: Use as glossary section**. After the question
(for example `Add "Glossar" → glossary to the heading rules of preset
"A5 print"?`) the rule is written into the active preset. On a heading that
already is a glossary, the item reads **O2T: Stop using as glossary section**.

The item is offered on headings at the top level of the note that are not
inside a glossary section. The plugin writes the smallest change: for
example, stopping the built-in `Glossary` rule adds `Glossary: none`, and
starting it again removes that line.
