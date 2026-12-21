# Output location

[Back to the manual](manual.md)

The document is saved as **Output filename** in **Output folder**, and its
`assets` folder is created next to it. Both are set in the compile window or
in the settings tab (section **Compile**); the **Resolved output path** row
and the grey line of the compile window show where the document will go, or
why the choice cannot be used.

## Contents

- [The output folder](#the-output-folder)
- [The file name](#the-file-name)
- [Choices that are refused](#choices-that-are-refused)
- [The output folder is never read](#the-output-folder-is-never-read)
- [A compile target in the starting note](#a-compile-target-in-the-starting-note)

## The output folder

- **Empty** (the default): the top level of the vault.
- **A folder in the vault**, such as `Exports` or `Exports/2026` (use `/`
  between folders). A folder that does not exist yet is created.
- **A folder outside the vault**, such as your Desktop or a synced Dropbox,
  iCloud or OneDrive folder: desktop app only. Pick it with **Choose
  folder…**, or type its full path. Folders outside the vault are never
  created, so it must exist already.

Give each book its own folder, so their `assets` folders stay apart.

## The file name

Just the name, without folders, for example `My Rulebook.md`. The default is
`compiledtext.md`. An existing document of that name and its `assets` folder
are replaced; the compile window says so beforehand.

## Choices that are refused

To protect your vault, some choices are refused. The compile window shows the
reason in red and greys out **Compile**; the command **Compile vault** shows
*Compilation not started: …* with the reason. Nothing is written.

| What you entered | Why it is refused | What to do instead |
| --- | --- | --- |
| A folder starting with `~` (e.g. `~/Desktop`) | `~` shortcuts are not understood | Use **Choose folder…**, or type the full path, e.g. `/Users/yourname/Desktop` |
| A folder containing `..` | it could point anywhere | Use **Choose folder…** |
| `Exports\Sub` (backslash, inside the vault) | vault folders use `/` | Write `Exports/Sub` |
| `.obsidian` or a folder inside it | that is Obsidian's own settings folder | Choose a normal folder |
| A folder outside the vault that does not exist | folders outside the vault are never created | Create the folder first, or use **Choose folder…** |
| A folder outside the vault on a phone or tablet | only the desktop app can write outside the vault | Use a folder inside the vault |
| A file name containing `/` or `\` | the file name must be just a name | Put folders into **Output folder** |
| An empty file name | — | Type a name such as `Book.md` |
| The same path as the starting note | it would overwrite your starting note | Choose a different name or folder |

## The output folder is never read

Files in the output folder (and its subfolders) are left out when the plugin
looks for linked notes and pictures: they are earlier results, not sources.
So a picture copied to `Exports/assets/` by an earlier run is never mistaken
for the original, and never makes a picture name ambiguous. This holds for
the folder in the settings and for a folder you type for one run. When the
output folder is the top level of the vault (empty), nothing is left out.

## A compile target in the starting note

A starting note can say where its own compile goes, in two properties:

```yaml
---
compile-folder: Sheets
compile-file: keep-sheets.md
---
```

When you compile from that note (from the file menu, the compile dialog or
**Compile vault**), the output goes there, and your settings' output folder
and file name stay as they are, so a rulebook and an adventure's sheets can
each keep their own target. A property you leave out falls back to the
setting. The same rules as above apply; a refusal names the property, for
example `Property compile-folder: Output folder "../out" must not contain "..".`
The compile dialog shows the note's values and says `Output from the note's
properties`; a change there applies to that compile only.

Set or clear the two properties with **Compile target…** in the file menu of
a note: a small dialog with the folder (and **Choose folder…**) and the file
name; **Save** checks them first, an empty field removes its property,
**Clear** removes both. Only these two properties are written; the note's
other properties and text stay as they are. This is the one change the plugin
makes to a note of yours, and only when you ask for it; a compile still only
reads your vault.

If the starting note has the property `typst-preset`, the compiled file starts
with that one property, so Obsidian2Typst (0.19.0 or newer) exports it with
that preset.

Any note — the starting note or an embedded one — can set the property
`typst-break` (`page`, `right` or `left`). The compile carries it into the
compiled note as an `o2t-break` block at the top of that note's content, so
Obsidian2Typst (0.25.0 or newer) opens that section on the page or side the
rule names. Another value warns and is not carried.

A note can also set `typst-keep: true`. The compile writes an empty
`o2t-keep` block before the note's heading (after its `o2t-break` block, if
any), so Obsidian2Typst (0.27.0 or newer) keeps that section — the heading
and everything under it — on one page, or one spread with facing pages.
Obsidian2Typst 0.26.0 or older prints the block as an empty code block.

- Whole-note embeds, list expansions and section embeds carry it, every time
  the note appears; a note quoted inside a quote or callout does not (a
  quotation is never kept apart from its surroundings).
- The starting note carries it only when its text begins with a heading;
  otherwise the warning *The property typst-keep of "…" has no heading to
  keep; not carried*.
- `false`, an empty value or no property: nothing. Any other value (`yes`,
  `"true"` in quotes, a number) warns and is not carried.
- The property never reaches the compiled note's properties or a creature
  entry's property rows.

A note can also set `typst-columns: true`. The compile writes an empty
`o2t-columns` block before the note's heading (after its `o2t-break` and
`o2t-keep` blocks, if any), so Book sets that section in two columns: the
heading spans the page, the text under it runs in two columns (see
[Book structure](../book/book-structure.md)). It follows the same rules as
`typst-keep`:

- Whole-note embeds, list expansions and section embeds carry it, every time
  the note appears; a note quoted inside a quote or callout does not.
- The starting note carries it only when its text begins with a heading;
  otherwise the warning *The property typst-columns of "…" has no heading to
  set in columns; not carried*.
- `false`, an empty value or no property: nothing. Any other value (`yes`,
  `"true"` in quotes, `2`) warns and is not carried.
- With **Normalise headings** off, the section of either property ends at the
  note's first sub-heading that is not deeper than the note's heading in the
  book. See
  [Columns, keep and images sections](headings.md#columns-keep-and-images-sections).
- The property never reaches the compiled note's properties or a creature
  entry's property rows.

A note can also set `book-part: colophon`, `book-part: glossary` or
`book-part: back-notes`, to say what the note is in the book. The compile
writes an `o2t-book-part` block holding the role before the note's heading
(after the `o2t-break`, `o2t-keep` and `o2t-columns` blocks, if any), so Book
moves a colophon to the front and a back-notes note to the end, and reads a
glossary note's sub-headings as terms (see
[Book structure](../book/book-structure.md#the-notes-property-book-part)).

- The value is matched without capitals and trailing blanks. An empty value or
  any other word warns (*The property book-part of "…" must be colophon,
  glossary or back-notes; not carried*) and writes nothing.
- Whole-note embeds and list expansions carry it, every time the note
  appears. A note quoted inside a quote or callout does not,
  and neither does a section embed (`![[Imprint#Credits]]`): part of a note is
  not the colophon.
- The starting note never carries it: it has no note-name heading to give
  the role. Compile warns *The property book-part of "…" has no heading to
  give the role; not carried*, even when the note begins with a heading.
- **A role note keeps its structure.** With `book-part` set, the note's own
  headings stay at the levels they have under the note's first heading, with
  Normalise headings on or off, so a glossary note's terms are the headings
  one level below its heading and a colophon keeps its sub-headings. A note
  that gets its role by its name alone (`Colophon.md`) is written as before;
  add the property to get this.
- The property never reaches the compiled note's properties or a creature
  entry's property rows.

A note can also set `glossary`, to be a glossary entry. The compile adds an
entry for each such note that the book embeds or links to, in an
`o2t-glossary-entries` block at the end of the compiled note, and Book places
it in the glossary (see
[Glossary and heading rules](../book/glossary-and-heading-rules.md#glossary-entries-from-notes)).

- `glossary: A move you may make twice per round.` gives that text as the
  explanation; `glossary: true` takes the note's first paragraph after its
  first heading. `false` or an empty text: no entry. A footnote in the
  explanation is kept, with its definition from the same note; a picture in
  it is dropped, and the compile warns once per note.
- The term is the note's name as the compile writes it (number removed, first
  letter a capital). An entry is added once, however often it is linked.
- Any other value warns (*The property glossary of "…" must be text or true;
  not added*); `true` with no first paragraph warns too.

A chapter note can also set `chapter-marginalia: "Watch ◆ ![[lantern.svg]]"`,
the text beside the page number (see
[Page layout](../book/page-layout.md#chapter-text-beside-the-page-number)).
The compile writes it into an `o2t-marginalia` block before the note's
heading:

````markdown
```o2t-marginalia
Watch ◆ ![](assets/lantern.svg)
```

# Harbour Watch
````

- Its pictures are copied to `assets/` and linked there, like those of a
  `%% chapter-marginalia: … %%` comment. A missing picture is left out, with
  the warning *Missing asset* at the property or comment. All other text stays
  as you wrote it, links included.
- Every whole-note embed and list expansion carries it. A section embed
  carries it only where the section becomes a level-1 heading. A note whose
  heading lands at level 4 to 6 carries it too, but Book does not use it and
  reports `MARGINALIA_IGNORED`. A note quoted
  inside a quote or callout does not.
- A note that only embeds another one gives its text to that note's heading,
  unless that note has its own.
- The starting note gives it to its first own heading of level 1 to 3,
  passing headings of level 4 to 6. Without one: the warning *The property
  chapter-marginalia of "…" has no heading of level 1 to 3 to belong to; not
  carried*.
- An empty value or no property: nothing. A number is taken as written. A
  list warns and is not carried.
- The property never reaches the compiled note's properties or a creature
  entry's property rows.

