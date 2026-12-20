# Markdown support

[Back to the manual](manual.md)

The plugin converts one note. Everything that is printed comes from that
note; other notes are not pulled in. Special characters in your text are
always printed as written (a `#`, `*` or `$` in the text never turns into
Typst code).

## Contents

- [Text](#text)
- [Headings](#headings)
- [Lists, quotes and code](#lists-quotes-and-code)
- [Tables](#tables)
  - [Wide tables across facing pages](#wide-tables-across-facing-pages)
- [Footnotes](#footnotes)
- [Links](#links)
- [Images and callouts](#images-and-callouts)
- [Left out or not converted](#left-out-or-not-converted)

## Text

| In the note | In the PDF |
| --- | --- |
| `**bold**` | **bold** |
| `*italic*`, `_italic_` | *italic* |
| `~~gone~~` | struck through |
| `==marked==` | highlighted in the highlight colour (built-in `#ffeb3b`, setting `highlightColor`) |
| `` `code` `` | in the code font |
| `<u>text</u>` | underlined |
| two spaces or `\` at the end of a line | a line break |
| `---` between paragraphs | a horizontal line |
| `#tag` | printed as the text `#tag` |

## Headings

`#` to `######` become headings, numbered automatically (see
[Page layout](page-layout.md#heading-numbering)). Every heading is a link
target. Two headings with the same text are both printed; a link to that
text goes to the first one (`LINK_AMBIGUOUS`), unless the link names it by a
heading path (see [Links](#links)).

A skipped level (`#` then `###`) is kept and reported
(`HEADING_LEVEL_SKIPPED`). Headings inside a quote or a callout are printed
as usual but left out of this check: they neither get the warning nor count
as the level the next heading is measured from. An empty heading is left out (`HEADING_EMPTY`).
A heading under a glossary heading may become a glossary term, see
[Glossary and heading rules](glossary-and-heading-rules.md).

## Lists, quotes and code

- Bulleted, numbered and nested lists are converted with their nesting.
- Task lists (`- [ ]`, `- [x]`) print ☐ and ☒ if the body font has them,
  else `[ ]` and `[x]`.
- Quotes (`>`) become indented quote blocks; they can hold lists, tables and
  further quotes.
- Code blocks keep their content exactly, in the code font.

## Tables

Tables keep their column alignment (`:---`, `:---:`, `---:`). Cells can hold
formatting, links and images. A row with more cells than the header is cut
(`TABLE_ROW_LONG`); missing cells are left empty.

### Wide tables across facing pages

Put `%% spread %%` on its own line before the table. Book applies it to the
next top-level table in reading order and hides the marker in the output.

```markdown
%% spread %%

| Harbour | Distance | Anchorage | Hazard | Notes |
| --- | ---: | --- | --- | --- |
| Beacon | 40 miles | East quay | Waves | Keep watch |
| Shoals | 2 miles | None | Sand | Cross at high tide |
```

With a [facing-pages preset](page-layout.md#facing-pages), Book sets
the first three columns of this example on the next even page and the
last two on the facing odd page. The matching rows stay aligned when a
cell wraps. The inside margins leave clearance at the fold. The text
after the table starts on the next page, resuming a two-column section
if the table interrupted one.

A single-page preset, a one-column table, a table too tall for the spread
or a table inside a container or kept passage uses the ordinary layout
and reports `TABLE_SPREAD_IGNORED`. Book also reports an unused marker.
Preview applies the selected preset and shows the warning count. Publish
Game applies each book preset independently, so a print PDF can contain
the spread while a single-page PDF keeps the table together.

## Footnotes

`[^1]` with its definition `[^1]: text`, and inline footnotes `^[text]`,
become footnotes at the bottom of the page. Numbering starts again at 1 on
every page, in the order of the marks on that page, in one column and in two,
on single and facing pages; a `#` heading does not restart it, so a page
that holds the end of one chapter and the start of the next numbers its
footnotes 1, 2, 3 across both. A footnote whose text does not fit under its
page is carried to the next page and keeps the number of its mark; that
page's own footnotes continue after it, so no number appears twice on a
page. Example: a list at the foot of page 21 ends in a mark ¹ whose text
moves to page 22. The first mark on page 22 is then ².

Typst can place the footnote text on the page before its mark. For a
paragraph, list item or quote, Book retries the layout once, keeping the
block with its preceding heading when they fit on a page. This applies to
PDF export, exported Typst, preview and Publish Game. A later footnote in
the block may carry forward.

For callouts, columns, creature-entry text, table cells and kept passages on
facing pages, or when the repair cannot fix the layout, Book reports
`FOOTNOTE_BEFORE_MARK` with both PDF pages and the mark's source line.

If a heading is left at the foot of a page and its footnoted paragraph
starts on the next page, Book attempts to keep them together in the same
repair pass. If they still print apart, `HEADING_STRANDED` gives both PDF
pages and points to the heading in the source. If that repair would
introduce an early footnote, Book keeps the first result. Moving the
footnote or its sentence a little can clear either warning.
Other footnote warnings include `FOOTNOTE_UNDEFINED`, `FOOTNOTE_UNUSED`,
`FOOTNOTE_UNCLOSED` and `FOOTNOTE_NESTED`.

## Links

**Web links** stay clickable. Because a reader of the printed book cannot
click, the address is also printed as a footnote:
`[Site](https://example.org)` prints `Site¹` with the footnote
`https://example.org`. Switch this off with **Footnotes for external links**
(`externalLinkFootnotes: false`). A link whose text is the address gets no
footnote.

**Internal links** point to headings of the same note and become links in the
PDF, optionally with the page number (see
[Page layout](page-layout.md#page-numbers-after-links)):

| In the note | Goes to |
| --- | --- |
| `[[Tessera]]`, `[[#Tessera]]`, `[[Rules#Tessera]]` | the heading `Tessera` |
| `[[Tessera\|fighting]]` | the heading `Tessera`, shown as `fighting` |
| `[x](#tessera)` | the heading `Tessera` |
| `[x](Other%20note.md#Tessera)` | the heading `Tessera` in this note |

**Heading paths.** When two headings have the same text, a link can name the
one it means by the headings above it, separated by `#` — as Obsidian and
the Vault Compiler write it. In a note with `## One` / `### Intro` and
`## Two` / `### Intro`, `[[#Two#Intro]]` and `[x](#Two#Intro)` go to the
second `Intro`. Headings in between may be skipped (`#Part B#Intro` finds an
`Intro` two levels below `Part B`), a heading at the same level is not "above",
and case does not matter. A heading inside a quote or callout can be the
target of a heading path, but never one of the headings above it. A path that
fits several headings goes to the first (`LINK_AMBIGUOUS`); one that fits
none is printed as text (`LINK_UNRESOLVED`). A heading whose own text
contains `#` is still found by its whole text first.

**Headings with a marker.** A heading such as `## Pier %% columns %%` is
printed as `Pier`, and `[[#Pier]]` finds it. Obsidian writes a link to it as
`[[#Pier columns]]` (it reads `%%` as a space), and Book finds it by that too,
with `[x](#Pier%20columns)` and in a heading path. This is tried last: a link
that finds a heading as written keeps it, so with both `## Pier columns` and
`## Pier %% columns %%` in the note, `[[#Pier columns]]` goes to the first.
The words of the marker are never printed. A marker written `<!-- columns -->`
is a comment, not a space, as in Obsidian.

Links to other notes are looked up as headings **of this note**. This suits a
note that was compiled from several notes, where each note became a heading.
A link that matches no heading is printed as plain text with
`LINK_UNRESOLVED`; block references (`[[Note#^id]]`) are never resolved.

**Links to other files** (for example a PDF in the vault) print their text
with the path as a footnote; the file is not copied.

## Images and callouts

See [Images and the cover](images-and-cover.md) and
[Callout styles](callouts.md).

## Left out or not converted

| In the note | What happens |
| --- | --- |
| Frontmatter (properties) | left out; `typst-preset` chooses the preset ([Presets](presets.md#a-preset-for-one-note)), `typst-break` sets a section break ([Book structure](book-structure.md)); `book-part` gives a note its role as colophon, glossary or back notes ([Book structure](book-structure.md#the-notes-property-book-part)) |
| HTML comments `<!-- -->` | left out, with one `COMMENT_DROPPED` warning |
| Other HTML tags | the tag is dropped, the text kept (`HTML_UNSUPPORTED`) |
| `![[Other note]]` | not included; the note's name is printed (`EMBED_NOTE_UNEXPANDED`) |
| Math (`$…$`) | not converted yet; printed as written, dollar signs included |
