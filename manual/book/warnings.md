# Warnings and strict mode

[Back to the manual](manual.md)

When something in a note cannot be converted as written (a link without a
target, a missing image, a font that is not found), the plugin does not stop
and does not hide it: it converts what it can and reports a **warning** with
the line in your note.

## The warning report

After each export:

- The notice adds the count, for example
  `✅ Exported Book.pdf to /Users/me/Print, 2 warnings (see export-warnings.md)`.
- If the export ran long enough to open the
  [progress tab](manual.md#while-an-export-runs), the tab lists each warning
  as it is found: the code, the message and the line.
- `export-warnings.md` is written to the export folder.
- The same report is written as a vault note, `<note name> export
  warnings.md`, in the **Warnings note folder** (settings tab, section
  **Export**; empty = vault root). It is overwritten on every export, also with `No warnings.`, so it
  never shows problems you have already fixed.

The report starts with a summary (one row per warning code with its count),
followed by the details:

```markdown
# Export warnings

| code | count |
|------|-------|
| LINK_UNRESOLVED | 2 |
| ASSET_MISSING | 1 |

## Details

| code | message | source line |
|------|---------|-------------|
| LINK_UNRESOLVED | No heading matches "\[\[Nowhere\]\]" | 412 |
```

In the vault note, each line number is a link: click it to open your note at
that line. Warnings that belong to no line (fonts, templates) show `-`.

The style panel shows the number of warnings of the last preview compile.

Warnings are never printed into the PDF.

## Strict mode

**Settings → RPG Publisher → Book → Export → Strict mode** (off by default). With strict mode on, any conversion warning stops the export before
anything is written; the export folder stays as it was. The notice lists the
first five:

```text
❌ Export aborted: 2 warnings (strict mode)
line 412: LINK_UNRESOLVED
FONT_MISSING
```

A good way to work: leave strict mode off while you fix the warnings, then
switch it on so that no future export slips through with a problem.

The warnings found after the compile are an exception: they are known only
when the PDF exists, so they are reported but never stop an export. They are
`IMAGE_FLOATED`, `IMAGE_MOVED`, `IMAGE_FIT_UNSETTLED`, `IMAGE_FIT_OFF`,
`LAYOUT_NOT_SETTLED`, the
entries' layout warnings (`ENTRY_AUTO`, `ENTRY_LAYOUT_CONFLICT`,
`ENTRY_OVERFLOW`, `ENTRY_SPREAD_EMPTY`, `ENTRY_BLANK_PAGE`,
`ENTRY_UNPAIRED`, `SECTION_INTRO_OVERFLOW`), the image warnings
(`IMAGE_KIND_UNDEFINED`), the chapter text that became too small
(`MARGINALIA_SMALL`), a footnote printed before its mark
(`FOOTNOTE_BEFORE_MARK`), a stranded heading (`HEADING_STRANDED`),
the statblock's size warnings
(`STATBLOCK_VALUE_TOO_WIDE`, `STATBLOCK_TOO_TALL`), the print checks
(`IMAGE_LOW_DPI`, `TEXT_WIDE_GAP`, `TEXT_GAP_SCAN_FAILED`), the page-layout
warning of the PDF (`PDF_PAGE_LAYOUT_FAILED`) and the encounter
sheet's (`ENCOUNTER_SHEET_SMALL_BOXES`, `ENCOUNTER_SHEET_FAILED`). The
warnings of the entry blocks themselves (`ENTRY_*` of the block, `STAT_*`,
`TAG_UNMAPPED`, `ENCOUNTER_SHEET_EMPTY`) come from the conversion and do stop
a strict export.

## Typst errors

A Typst error stops the book PDF export. The notice shows the first error
with its Typst file, line and column. When Book can trace that line to
Markdown, the notice adds the note path and line:

```text
Typst error at Book.typ:41:8: unknown variable: foo (Markdown: Rules/Book.md:12)
```

Open the indicated note at line 12. Errors in a [template](templates.md) or
on an unmapped generated line show the Typst location alone. The export
keeps the generated `.typ` file and writes the warnings report.

Publish Game includes the diagnostic in its publish report. The Markdown
path refers to the compiled note used to build the book.

## All warnings

| Code | Meaning |
| --- | --- |
| `HTML_UNSUPPORTED` | An HTML tag other than `<u>`, `<span>`, `<br>` was dropped; its text is kept. |
| `COMMENT_DROPPED` | HTML comments were removed (one warning with the count). |
| `HEADING_LEVEL_SKIPPED` | A heading level was skipped, e.g. from 1 to 3. Headings inside a quote or callout are left out of this check. |
| `BREAK_RULE_INVALID` | An `o2t-break` block's text is not `page`, `right` or `left`; the block is dropped. |
| `BREAK_NO_HEADING` | An `o2t-break` block has no heading after it; the block is dropped. |
| `BREAK_IN_CONTAINER` | An `o2t-break` block inside a quote or callout; not read and not printed. |
| `KEEP_NESTED` | A `%% keep %%` marker, a heading marker or an `o2t-keep` block inside another keep region is ignored; the outer passage is kept whole. A `%% keep %%` line directly before a heading of the same or a higher level than the kept section above it is not nested: it ends that section and starts its own passage. |
| `KEEP_IN_CONTAINER` | A `%% keep %%` or `%% /keep %%` marker, or an `o2t-keep` block, inside a list, quote or callout; not read and not printed. |
| `KEEP_NOT_ALONE` | A `%% keep %%` marker in the middle of a line of text; it must stand on its own line. Not read and not printed. |
| `KEEP_UNCLOSED` | A `%% /keep %%` with no open keep region (the marker is dropped), or a `%% keep %%` with no `%% /keep %%` before the end of the note (the passage runs to the end). |
| `KEEP_BLOCK_INVALID` | An `o2t-keep` block is not empty; the block is dropped. |
| `KEEP_NO_HEADING` | An `o2t-keep` block has no heading after it; the block is dropped. |
| `KEEP_BREAK_DROPPED` | Something inside a kept passage cannot happen there and is dropped: a page break asked for by a heading's break rule or an `o2t-break` block, a picture's placement (`page`, `bleed` and the like), or, for a passage that holds a creature entry, the keep rule itself. |
| `KEEP_TOO_LONG` | A kept passage is longer than one page (or spread); the keep rule is dropped and the passage breaks normally. The message gives the first line. |
| `KEEP_NOT_SETTLED` | A kept passage could not be placed within the allowed number of passes, or was moved by the column balancing or the footnote repair; it may be split. The message gives the first line. |
| `KEEP_PAGE_EMPTY` | A kept passage starts on the next left-hand page and the page before it holds no text. The message gives the first line and the page. |
| `KEEP_RECOMPILE_FAILED` | A re-compile for the keep passes failed; the previous result is kept. The message adds what Typst said. |
| `HEADING_EMPTY` | A heading without text was left out. |
| `HEADING_RULE_NO_TERMS` | A glossary heading has no headings one level below it. |
| `HEADING_IN_TERM` | A deeper heading inside a glossary term is printed without number. |
| `ASSET_MISSING` | An image file was not found; a red placeholder is printed. |
| `ASSET_TYPE_UNSUPPORTED` | The image type is not PNG, JPEG, GIF, WebP or SVG. |
| `ASSET_INVALID` | The file's content does not match its extension, or it is empty. |
| `ASSET_REMOTE` | An image from a web address is not downloaded. |
| `ASSET_AMBIGUOUS` | Several vault files have the embed's name; the first is used. |
| `IMAGE_IN_HEADING` | An image in a heading is placed after the heading. |
| `IMAGE_FLOATED` | An image did not fit after its text; it was placed at the top of the next page. The message says how small it would have had to be (`It needs 52 % to fit there; minScale for this run is 70 %.` — or `minScale for this picture is 40 %.` when the picture has its own `min N%` or a `kind`), or that no allowed scale (10–100 %) fits; when the needed scale is not under the floor that applies (for example 100 % or more), the message has its first sentence only. |
| `IMAGE_MOVED` | An image did not fit after its text and moved to the next page; the space before it stays empty. The message adds the needed scale as for `IMAGE_FLOATED`, and leaves it out under the same rule. |
| `IMAGE_KIND_UNDEFINED` | A picture names a `kind` that is not in the preset's `images.kinds`: `Image "flow.png" names kind "diagramm", which is not defined in images.kinds (defined: diagram, flavour); using the preset minScale 70 %.` (no kinds defined: `(no kinds defined)`). The picture uses the preset minScale. |
| `IMAGE_FIT_UNSETTLED` | An image was kept where it is so that the layout settles; on its own it would sit elsewhere (the message says where). After such a result the export tries a few extra compiles (one per unsettled image, at most 8, plus one for the first neighbouring pair) and keeps a retry only when it settles with fewer such images (tie-break: fewer pages); if none helps, these warnings stay as they are. |
| `IMAGE_FIT_OFF` | Image fit could not settle the layout in N compiles (the message gives the number); the PDF was made without it (images at full size). |
| `LAYOUT_NOT_SETTLED` | Typst could not finish the layout; page numbers, running headers and image places may be wrong. Also counted in the preview. |
| `LINK_UNRESOLVED` | No heading matches a link; its text is printed without link. |
| `LINK_AMBIGUOUS` | Several headings match a link; the first is used. A heading path (`#Two#Intro`) names the one you mean. |
| `LINK_URL_NOT_SPELLED` | A web link inside a heading gets no address footnote. |
| `EMBED_NOTE_UNEXPANDED` | An embedded note (`![[Other note]]`) is not included; its name is printed. |
| `TABLE_SPREAD_IGNORED` | Book could not place the marked table across facing pages. The report gives the reason and source line. An existing table uses its ordinary layout. |
| `TABLE_ROW_LONG` | A table row has more cells than the header; the extra cells are cut. |
| `FOOTNOTE_UNDEFINED` | A footnote reference has no definition. |
| `FOOTNOTE_UNUSED` | A footnote definition is never used, or defined twice. |
| `FOOTNOTE_UNCLOSED` | An inline footnote `^[` is not closed; it is kept as text. |
| `FOOTNOTE_NESTED` | A footnote reference inside a footnote was left out. |
| `FOOTNOTE_BEFORE_MARK` | A footnote's text prints on the page before its mark (seen in callouts at the foot of a page and in two columns). The message gives the footnote's number and both PDF pages; the line is the mark's. Move the footnote or its sentence a little. |
| `HEADING_STRANDED` | A heading prints on an earlier page than the first line of its footnoted paragraph. The report gives both PDF pages and points to the heading in the source note. |
| `FONT_MISSING` | A font family was not found; another font is used. |
| `FONT_FOLDER_MISSING` | The font folder does not exist. |
| `FONT_ARCHIVE_IGNORED` | A `.zip` file in the font folder was not read. |
| `FONT_FILE_INVALID` | A font file could not be read. |
| `FONT_VARIABLE_UNSUPPORTED` | Typst warns that a variable font may render incorrectly and may suggest installing a static version. The PDF is still written. |
| `FONT_GLYPH_MISSING` | A font lacks characters the note uses. |
| `DECORATION_REFUSED` | A value under `decoration`, or a callout style's `marginIcon` (one character, a picture path or `"none"`) or `marginIconLines` (a number from 1 to 10), in the preset cannot be used and is left out. The message names the field and its line in the preset note. |
| `MARGINALIA_IGNORED` | A `chapter-marginalia` comment or property is not used: it is not next to a heading of level 1 to 3, the heading already has one, the property is not a text, or the note with the property has no heading of level 1 to 3 in this book. |
| `MARGINALIA_SMALL` | A chapter's `chapter-marginalia` row had to be printed below 6 pt to fit its available width. The message gives the size. Shorten the row. |
| `MARGINALIA_PICTURE_SHRUNK` | The chapter picture was too tall for its room. The message names the height setting and its source, then gives the smallest height used across the affected pages, and the side that ran out: **between the page number and the text** (the text area's foot), or **above the trim edge** (the picture's foot must stay 3 mm inside the cut edge; the message names `page.rowVerticalAlign`). If there is less than 1 pt of room, Book omits the picture and prints the rest of the row. A larger bottom margin gives the picture more room. A picture you put in a header or footer slot is named the same way: `The header picture "Layout/Icons/lantern.png" is set to 3 lines (page.header.right[1] of preset "Book") but only 2.5 lines fit below the trim edge with page.rowVerticalAlign "bottom" (3 mm are kept clear for the cut); it is printed at 2.5 lines`. A chapter row in a slot you wrote is named `The chapter marginalia picture in the header` or `… in the footer`. A header picture that has no room at all is not printed: `… but no room is left …; it is not printed (a larger top margin gives it room)`. |
| `PAGE_FURNITURE_CONFLICT` | A preset note writes `page.header` or `page.footer` and also sets an old setting of that half (`page.folios`, `page.marginaliaAlign` or `page.runningHeader`). The slots win and the old setting is not used. One warning for each old setting, at the line of the header or footer, naming both lines: `page.footer (line 13) replaces page.folios (line 9) of preset "Book"; page.folios is not used`. Remove one of the two. |
| `PAGE_PICTURE_MISSING` | A picture of a header or footer slot was not found, or is not an image. It is not printed and the rest of the slot is. Once for each path: `Header picture "Layout/Icons/lantern.png" (page.header.right[1]) was not found; it is not printed`. |
| `TEMPLATE_MISSING` | The template file does not exist. |
| `TEMPLATE_SHADOWS_BUILTIN` | The template redefines a Typst built-in. |
| `TEMPLATE_NAME_TAKEN` | The template defines a name the plugin defines. |
| `TEMPLATE_RULE_IGNORED` | A top-level `#set` or `#show` in the template does not apply. |
| `COVER_MISSING` | The cover image was not found. |
| `COVER_TYPE_UNSUPPORTED` | The cover image type is not supported, or the file is broken. |
| `COVER_CROPPED` | More of the cover image is cut off than `cropWarningPercent`. |
| `COVER_BACK_UNSUPPORTED` | `cover.back` is set, but a back cover is not supported yet. |
| `CALLOUT_TYPE_UNKNOWN` | A callout type has no style; the default box is used. |
| `CALLOUT_ICON_MISSING` | A callout style's icon was not found or is not an image. |
| `CALLOUT_MARGIN_ICON_MISSING` | A callout style's margin picture (`marginIcon`) was not found or is not an image; the box is drawn without a margin icon. Once per style and export; the message names the style. |
| `BOOK_PART_JOINED` | A second colophon or back-notes section was joined to the first. |
| `BOOK_PART_EMPTY` | A colophon or back-notes section is empty and was left out. |
| `BOOK_PART_CONFLICT` | A heading has a heading rule and its note says `book-part:` with another role. The note wins. The message reads `The heading "Imprint" has the rule colophon but its note says book-part: back-notes; the note wins`. |
| `BOOK_PART_IN_CONTAINER` | An `o2t-book-part` block inside a list, quote or callout; not read and not printed. |
| `BOOK_PART_NO_HEADING` | An `o2t-book-part` block with no heading after it; the block is dropped. |
| `GLOSSARY_TERM_DUPLICATE` | A glossary entry from a note has the term of a term already in the glossary; it is not added. The message reads `The glossary already has the term "Gambit"; "2 Gambit.md" not added`. |
| `GLOSSARY_NO_SECTION` | Glossary entries were found but the book has no glossary section; none is added. The message reads `2 glossary entries found but the book has no glossary section; add a note with book-part: glossary`. |
| `GLOSSARY_ENTRY_INVALID` | A line of an `o2t-glossary-entries` block is not an entry; the line is dropped. |
| `TOC_HEADING_MISSING` | The heading chosen for the table of contents is not in the note. |
| `ENTRY_YAML_INVALID` | An `o2t-entry` block is not valid YAML or not a list of keys; the entry has no statblock. |
| `ENTRY_ORPHAN_BLOCK` | An `o2t-entry` block does not stand directly under a heading. |
| `ENTRY_BLOCK_TWICE` | A heading has two `o2t-entry` blocks; the first is used. |
| `ENTRY_BLOCK_IN_CONTAINER` | An `o2t-entry` block sits in a quote, callout or list; it is not an entry. |
| `ENTRY_VALUE_NOT_TEXT` | A value of an entry is neither text, a number nor a list of them; it is left out. |
| `ENTRY_IN_GLOSSARY` | A block under a glossary term is not an entry and is not printed. |
| `DETAIL_YAML_INVALID` | An `o2t-details` block is not valid YAML or not a list of keys; no row. |
| `ENCOUNTER_YAML_INVALID` | An `o2t-encounter` block is not a map with a list of rows, or a row has no name; that block or row is left out. |
| `ENCOUNTER_KEY_UNKNOWN` | An `o2t-encounter` block has keys the reader does not know; they are ignored. |
| `ENCOUNTER_COUNT_INVALID` | A row's count is neither a number nor dice (`2`, `1d4`); that line gives no rows. |
| `ENCOUNTER_COUNT_CAPPED` | A count gives more than 99 rows; 99 are drawn. |
| `ENCOUNTER_BOXES_CAPPED` | A creature's box value is over 45; 45 boxes are drawn. |
| `ENCOUNTER_IN_CONTAINER` | An `o2t-encounter` block inside a quote, callout, list item or glossary term; not drawn. |
| `ENCOUNTER_NO_STATBLOCK` | The preset has no `entries.statblock`; the encounter rows are blank. |
| `DETAIL_ORPHAN_BLOCK` | An `o2t-details` block does not stand directly under a heading. |
| `DETAIL_BLOCK_TWICE` | A heading has two `o2t-details` blocks; the first is used. |
| `DETAIL_BLOCK_IN_CONTAINER` | An `o2t-details` block sits in a quote or callout; it is not read. |
| `DETAIL_IN_GLOSSARY` | An `o2t-details` block under a glossary term is not read and not printed. |
| `DETAIL_BLOCK_WITH_ENTRY` | A heading has an `o2t-entry` block and an `o2t-details` block; the entry is read, the details block is dropped. |
| `DETAIL_VALUE_NOT_TEXT` | A value of a detail is a list or a map; it is left out. |
| `DETAIL_VALUE_UNMAPPED` | A value is not in the item's `labels` or `icons`; it is printed as written. |
| `ENTRY_TRACK_UNKNOWN` | An entry names a track cell the preset does not have. |
| `ENTRY_NO_LEDE`, `ENTRY_LEDE_SHORT` | An entry starts with something other than a paragraph (a list, an image, …), or its opening paragraph has fewer than 10 words; it is still set beside the statblock. |
| `STAT_BOXES_MANY`, `STAT_BOXES_NOT_NUMBER` | The box value is over 45, or not a whole number; no boxes are drawn. |
| `TAG_UNMAPPED` | An entry's tag has no label in `entries.tagLabels`; it is left out. |
| `STATBLOCK_ICON_MISSING` | A track icon of the statblock was not found, when another plugin asks for the statblock as Typst (`api.statblockTypst`); its cell is empty. |
| `STATBLOCK_VALUE_TOO_WIDE` | A word in a statblock's table row is wider than its column even at 6 pt; it is printed as it is. The message names the entry and the column labels: `"Fen Witch": STR`. Also on creature cards. See [A table row](entries.md#a-table-row). |
| `STATBLOCK_TOO_TALL` | A statblock is taller than the page's text area; it is printed whole, past the bottom margin. See [A statblock taller than the page](entries.md#a-statblock-taller-than-the-page). |
| `STAT_SUM_MISMATCH` | The total of `entries.statblock.sum` does not equal the sum of its keys. |
| `STAT_ATTACK_NO_DICE` | An attack names no dice (`2d6`). |
| `ENTRY_OUTSIDE_CHAPTER` | An entry outside every entries chapter is printed as text with its statblock. In a compiled book the usual cause is the heading levels: with Normalise headings off, an entry note's heading stands at the level of its file name, often the same as the chapter's. See [Which notes get the block](../compile/entries.md#which-notes-get-the-block). |
| `ENTRY_NESTED_LAYOUT` | An entry inside another entry has a `layout`; it is printed inline. |
| `ENTRY_LAYOUT_UNKNOWN` | An entry's `layout` is not one of the layouts; `auto` is used. |
| `ENTRY_LAYOUT_CONFLICT` | A layout needs an illustration the entry lacks, or of another shape; another layout is used. |
| `ENTRY_AUTO` | The layout the automatic choice took, to copy into the block. |
| `ENTRY_OVERFLOW` | An entry runs past its page or spread. The message says why: the illustration ran on to its own page, or the portrait columns did not fit — each with the scale it would need (`It needs 62 % to fit; minScale for this run is 70 %.`, or `minScale for this picture is 40 %.` when the illustration has its own `min N%` or a `kind`) — or the text alone is longer than the layout's pages (no percentage). |
| `ENTRY_SPREAD_EMPTY` | A spread's right page stays mostly empty. |
| `ENTRY_UNPAIRED` | A page entry has no partner; its right page stays blank. It has no illustration, or its page layout is written in the block (with `auto` the illustration would move there). |
| `ENTRY_BLANK_PAGE` | A blank page was added before an entry or a section opener. |
| `SECTION_INTRO_OVERFLOW` | A section's intro runs over its opener page. |
| `IMAGE_WIDTH_CAPPED` | With image fitting off, a sized image was reduced to fit its container. The warning shows the requested and rendered widths. |
| `IMAGE_LOW_DPI` | An image prints below `images.minDpi`. |
| `TEXT_WIDE_GAP` | A justified line has a word gap wider than `entries.maxWordGap`. |
| `TEXT_GAP_SCAN_FAILED` | The word-gap scan could not read the PDF; no line was checked. |
| `PDF_PAGE_LAYOUT_FAILED` | A facing-pages PDF could not be set to open as spreads; it was written as compiled. |
| `ENCOUNTER_SHEET_EMPTY` | The encounter sheet is on, but the preset has no track and no box key. |
| `ENCOUNTER_SHEET_SMALL_BOXES` | The sheet's boxes shrank under 2.0 mm to fit the page. |
| `ENCOUNTER_SHEET_FAILED` | The A4 encounter sheet did not compile; the book was written. |
| `NODE_UNSUPPORTED` | An element the converter does not know; its text is kept. |
