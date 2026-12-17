# Entries: creatures, spells and items with data

[Back to the manual](manual.md)

Some books describe many things of one kind (creatures, spells, items), each
with numbers: a creature's strength, its attacks, its picture. You keep these
numbers as the note's **properties**, and the typesetting plugin
**Obsidian2Typst** (0.12.0 or later) prints them as a statblock. This plugin
carries the properties into the document for it.

## Contents

- [Turning it on](#turning-it-on)
- [What an entry looks like in the document](#what-an-entry-looks-like-in-the-document)
- [The picture](#the-picture)
- [Which notes get the block](#which-notes-get-the-block)
- [Each entry once](#each-entry-once)
- [Notes that never made it into the book](#notes-that-never-made-it-into-the-book)
- [Warnings](#warnings)

## Turning it on

In the settings (section **Entry data**), put the property names that mark an
entry into **Entry marker keys**, for example
`vigour, attacks, illustration, layout`. A note that has at least one of them
is an entry. With the setting empty (the default), nothing changes: all
properties are left out.

| Setting | Default | Meaning |
| --- | --- | --- |
| Entry marker keys | empty | Properties that make a note an entry. |
| Entry exclude keys | `aliases, cssclasses, publish` | Properties never written into the block. |
| Entry image keys | `illustration` | Properties that name a picture to copy. |
| Expect compiled folders | empty | Folders whose notes must all be in the document. |

## What an entry looks like in the document

A note `Fen Hare.md` with these properties:

```yaml
vigour: 11
might: 4
attacks:
  - "Kick: 2d6"
skills:
  - "[[Quick Step]]"
tags:
  - beast
illustration: "[[hare.png|Drawn by A. Nobody]]"
aliases:
  - Hare
```

becomes, right under its heading:

````markdown
### Fen Hare
```o2t-entry
vigour: 11
might: 4
attacks:
  - "Kick: 2d6"
skills:
  - Quick Step
tags:
  - beast
illustration: "![Drawn by A. Nobody](assets/hare.png)"
```
Fen hares are quick and shy. …
````

- **Every property is kept**, `tags` included, except those in **Entry
  exclude keys** (`aliases` above). Names are written in lower case, in your
  order.
- **Keys match however they are typed.** A key of the settings (marker,
  exclude, image and detail keys) finds the property of a note without regard
  to case or to how an accent is stored (`é` as one character or as `e` and a
  combining accent). The block holds the key as the note spells it.
- **Obsidian2Typst's own properties are never rows**: any property whose
  name starts with `typst-` (`typst-break`, `typst-preset`, `typst-keep`,
  `typst-columns`) is an instruction for the export, not part of the entry,
  and is left out whatever **Entry exclude keys** says. The same goes for
  `chapter-marginalia`, and for `glossary` and `book-part`, which tell the
  book what a note is (a glossary entry, a colophon) and are never rows. The
  creature data of an [encounter](encounters.md) leaves them out as well. (Before 0.29.1,
  `typst-break` and `typst-preset` were printed as rows.)
- **Links become plain text** (`[[Quick Step]]` → `Quick Step`): the
  statblock never has links. Bold and italic stay.

In Obsidian, the block shows as a statblock when Obsidian2Typst is installed,
and as a code block otherwise.

## The picture

The picture named in an **Entry image key** (`illustration`) is copied into
`assets/` like an embedded picture, and its credit is kept.

- Write it as `[[picture.png|Credit]]`: Obsidian then updates the property
  when you rename or move the picture.
- Other forms (`![[…]]`, `![Credit](path)`, a plain path) work too, but
  Obsidian does not update them.
- A number such as `|300` is a size, never a credit.

## Which notes get the block

- Only notes brought in **whole** (listed or embedded) get the block; a
  section embed (`![[Fen Hare#Signs]]`), a quote and the starting note do not.
- The entries must sit inside their chapter's heading. The simplest way is to
  turn **Normalise headings** on: each note then nests below the heading
  above it, with its own sub-headings. See [Headings](headings.md).
- With **Normalise headings** off (the default), an entry note's title takes
  the level its file name gives (`## Fen Hare` for a plain name,
  `### Fen Hare` for `1.1.1 Fen Hare`), and its other headings keep the level
  you wrote. Then two things must hold:
  - The entry's title is deeper than the chapter's heading. With plain file
    names the entries are level 2, so the chapter must be level 1: a note
    named `1 Menagerie`, or `# Menagerie` in the starting note. A
    `## Menagerie` with plain-named entries puts them beside the chapter,
    and Book warns `ENTRY_OUTSIDE_CHAPTER`.
  - The entry's sub-headings are deeper than its title: `### Habits` under a
    plain-named entry. A `## Habits` ends the entry and prints as a numbered
    heading.
- Either way, write a note's sub-headings below its own title (`## Habits`
  under `# Fen Hare`, not `# Habits`). A sub-heading at the title's level ends
  the entry, also with Normalise headings on.
- A note that has both an entry marker key and a
  [detail](details.md) marker key is an entry; it gets only the entry block.

## Each entry once

When two lists bring in the same entry note (a creature tagged into two
groups), it appears only the first time. The second place holds a hidden
note, `<!-- repeat of "Fen Hare" omitted -->`, and the warnings file lists
*Duplicate entry omitted*. Notes that are not entries still appear as often
as they are listed.

## Notes that never made it into the book

Put the folders that hold your entries into **Expect compiled folders**, for
example `Notes/Creatures`. After each compilation, every note in them (and in
their subfolders) that is not in the document as a whole note is listed in
the warnings file: *Not compiled*, or *Not compiled (section embed only)* /
*(quoted only)* when it appears only that way. The notice at the end says how
many, for example *… 1 duplicate entry omitted, 2 notes not compiled: see
warnings_….md.*

Folder names are case-sensitive; a folder that does not exist gives
*Folder not found in the vault: …*.

## Warnings

| Warning | What it means | How to fix it |
| --- | --- | --- |
| Duplicate entry omitted | An entry note is listed a second time. | Usually fine; remove the second listing if you do not want the warning. |
| Not compiled (also *section embed only*, *quoted only*) | A note in an *Expect compiled folders* folder is not in the document as a whole note. | List or embed it, or check the tags that should bring it into a list. |
| Folder not found in the vault: … | A folder in *Expect compiled folders* does not exist. | Check the spelling, and use `/` between folders. |
| Entry image is not a local image (…) | The picture property holds a list, a web address, a note or a file that is not a picture. | Write one picture link, e.g. `[[picture.png\|Credit]]`. |
| Entry keys differ only in case: … / … | The note has two properties such as `Might` and `might`. | Keep one of them; the first one is used. |
| Entry keys differ only in case or Unicode form: … / … | The note has two properties whose names differ only in case or in how an accent is stored. | Keep one of them; the first one is used. |
| Frontmatter is not valid YAML | The properties block cannot be read, so the note cannot be an entry. | Open the note's properties in source mode and fix the line named. |
