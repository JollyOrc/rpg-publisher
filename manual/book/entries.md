# Entries: statblocks, layouts and the encounter sheet

[Back to the manual](manual.md)

An **entry** is a creature, an item or anything else with numbers: a heading,
a block of data under it, and its text. The plugin prints the data as a
**statblock** with the entry's text wrapped around it and, inside an **entries
chapter**, gives every entry a page or a spread of its own, with its
illustration. Obsidian shows the same statblock in reading view. A quick
reference table and a printable encounter sheet can follow each chapter.

## Contents

- [The entry block](#the-entry-block)
- [Setting up the statblock](#setting-up-the-statblock)
- [Statblocks for other game systems](#statblocks-for-other-game-systems)
- [The entries chapter](#the-entries-chapter)
- [Layouts](#layouts)
- [Openers, contents and the running header](#openers-contents-and-the-running-header)
- [The quick reference](#the-quick-reference)
- [The encounter sheet](#the-encounter-sheet)
- [Print checks](#print-checks)
- [The statblock in Obsidian](#the-statblock-in-obsidian)
- [The drawing API for your own views](#the-drawing-api-for-your-own-views)
- [Warnings](#warnings)

## The entry block

Put a fenced code block with the info string `o2t-entry` directly under the
entry's heading. It holds the entry's properties as YAML; it is data and is
never printed as it is.

````markdown
### Fen Hare
```o2t-entry
vigour: 11
might: 4
wits: 2
speed: 5
attacks:
  - "Kick: 2d6"
  - "**Bite**: 1d6"
skills:
  - Quick Step
  - Keen Nose
tags:
  - beast
illustration: "![Drawn by A. Nobody](assets/hare.png)"
layout: auto
```
Fen hares are quick and shy. They live in reed beds and flee at the first sound.
````

- Keys are compared without case (`Might` is `might`); how an accent is stored does not matter (`é` as one character or as `e` and a combining accent, as some backup and sync tools write file names). A key the preset does
  not use is ignored.
- A value is text or a number; `**bold**` and `*italic*` are printed as such,
  a link as its text.
- `attacks` is a list of `name: dice` items; `skills` and `tags` are lists.
- `illustration` is one image, `![credit](path)` or `![[path|credit]]`; the
  credit is printed as a small caption under the picture. The reference may
  also carry a `min N%` or `kind <name>` piece (as in
  [Images and the cover](images-and-cover.md#a-smallest-size-per-picture)):
  `illustration: "![[spider.png|kind flavour]]"`. The piece leaves the
  credit, and the picture's smallest size is its own `min N%`, else its
  kind's value in `images.kinds`, else `entries.image.minScale`.
- `layout` chooses the [layout](#layouts); missing means `auto`.
- One block per heading, never inside a quote, callout or list.

If you compile your book from separate notes with the Obsidian Vault
Compiler, it writes these blocks from each entry note's properties.

## Setting up the statblock

The statblock is configured in the preset note, in the group `entries`.
Without `entries.statblock.stats`, `rows` or `blocks` no statblock is
printed.

```yaml
entries:
  statblock:
    stats: [{key: might, label: Might}, {key: wits, label: Wits}, {key: speed, label: Speed}]
    traits: [{key: move, label: Move}, {key: guard, label: Guard}]
    boxes: vigour
    track:
      - {label: Fine, icon: "Icons/fine.svg"}
      - {label: Hurt, icon: "Icons/hurt.svg"}
      - {label: Down, icon: "Icons/down.svg"}
      - {label: Fading, icon: "Icons/fading.svg"}
      - {label: Gone, icon: "Icons/gone.svg"}
    trackKey: states
    trackLabel: STATE
    trackDefault: [Fine, Hurt, Down, Gone]
    sum: {total: vigour, of: [might, wits, speed]}
  tagLabels: {beast: Beast, magical: Magical}
colorMode: color
```

Unless the preset sets its own [order](#the-order-of-the-parts), the
statblock shows from top to bottom:

1. the **band** with the entry's heading, `◆ Fen Hare ◆`; a name too long for
   one line wraps between the two ◆ marks, which stand at the left and right
   ends of the band, level with the middle of the name (a word too wide to fit
   beside the marks drops them in the PDF);
2. the **box row**: the `boxes` key's value as tick boxes, 15 to a row in
   groups of five (at most 45);
3. the **state track**: one cell per `track` item with its SVG icon,
   recoloured to the frame colour. An entry lists its cells under
   `trackKey` (`states: [Fine, Down]`), `none` for no track; without it
   the cells of `trackDefault` are used;
4. the **attributes** (`stats`) and the **traits** in one line each,
   `Might 4 · Wits 2 · Speed 5`;
5. the **attacks**, name and dice;
6. the **skills**, `Skills: Quick Step, Keen Nose`;
7. the **tags**, by their labels from `tagLabels`.

A part without data is left out. With `sum`, the plugin checks that the
total equals the sum of the other keys and warns when it does not.

The look: `fill`, `frame` (`{color, width}`), `rules`, `boxFill`, `fonts`
(by role: `band`, `values`, `text`, `skills`, `tags`) and `sizes` (in pt:
`band`, `value`, `label`, `text`, `attacks`, `skills`), all under
`entries.statblock`. `colorMode: grayscale` draws the statblock in gray for
black-and-white printing.

A **filled name band**: `bandFill` puts the band on a colour that reaches
the frame, with a little room below the name and no rule under it;
`bandColor` is the colour of the name and its ◆ marks on it (without it, the
frame colour). Without `bandFill`, or with `bandFill: none`, the band is as
before. In grayscale a filled band is dark gray with white text. Example:
`bandFill: "#8A4A2A"`, `bandColor: "#F3EEE3"` (an umber band with parchment
text). The statblock is then 0.4 mm taller.

| Field | Built-in |
| --- | --- |
| `fill` | `none` |
| `frame` | `#000000`, 0.75 pt |
| `rules` | `#000000`, 0.4 pt |
| `boxFill` | `#ffffff` |
| `bandFill` | none (the band is not filled) |
| `bandColor` | the frame colour |
| `sizes` | band 11.5, value 11, label 5.5, text 7, attacks 7.5, skills 9 |

The statblock is never split across pages. The entry's text **wraps around
it**: it fills the column beside the statblock until the statblock ends,
then runs at full width. A paragraph that reaches the statblock's lower edge
is split there at a word (the rest continues below, not indented); a
sub-heading goes into the column only when two lines of what follows fit
there too; a picture, table, list, quote or callout goes beside the
statblock only when it fits whole, otherwise it starts below it. The same
holds for nested entries and entries outside an entries chapter.

## Statblocks for other game systems

Four more keys under `entries.statblock` shape the statblock for an OSR,
D&D-style or any other game: the skills line's label, more rows, named
blocks and the order of the parts. They are set in the preset note only;
the style panel has no rows for them. A ready-made example with a creature
is in [Example: an OSR statblock](example-osr-preset.md).

### The skills label

`skillsLabel` replaces the word `Skills` in front of the skills list:

```yaml
skillsLabel: Special
```

prints `Special: Herbalism +5, Stealth +4`. The plugin adds the colon and
the space. Without the key the line reads `Skills:` as before.

### More rows

`rows` adds lines of labelled values, drawn as the attributes and traits
lines are: labels and values joined with ` · `, centred. Each row has a
`name` (for the order) and its `fields`:

```yaml
rows:
  - name: defence
    fields:
      - {key: saves, label: Saves}
```

prints `Saves Wis +5, Con +3` for an entry with
`saves: "Wis +5, Con +3"`. A row whose values are all missing is not drawn.

### A table row

With the key `table` set to `true` (`table: true`) a row becomes a table: one column per field, the label
above, the value below, printed as written (the plugin computes nothing,
`16 (+3)` stays `16 (+3)`):

```yaml
rows:
  - name: abilities
    table: true
    fields:
      - {key: str, label: STR}
      - {key: dex, label: DEX}
      - {key: con, label: CON}
      - {key: int, label: INT}
      - {key: wis, label: WIS}
      - {key: cha, label: CHA}
```

The values are set as large as their columns allow: from the value size
(`sizes.value`, 11 pt) down to 6 pt in steps of 0.5 pt, all values of the
row at the size at which the widest fits on one line. Six columns on an A5
page take values such as `16 (+3)` at 9 pt. At 6 pt a value that still
does not fit wraps at a space (`18/00` over `(+3)`); a word wider than its
column even then is printed as it is and reported as
`STATBLOCK_VALUE_TOO_WIDE "Fen Witch": STR`.

### Named blocks

`blocks` adds lists under a heading of their own, such as spells or
special actions:

```yaml
blocks:
  - {key: spells, label: Spellcasting}
```

With

```yaml
spells:
  - "At will: mend, minor light"
  - "1/day each: fog cloud, sleep"
```

in the entry, the heading **Spellcasting** (bold, at the skills size) is
followed by one paragraph per item: the text up to the first `: ` in bold,
**At will:** mend, minor light. An item without `: ` is printed whole and
not bold; a single text instead of a list counts as one item; an entry
without items has no such block. `**bold**` and `*italic*` in an item are
kept.

### The order of the parts

`order` lists the parts in the order they are drawn, after the band, which
always comes first:

```yaml
order: [abilities, boxes, attributes, defence, attacks, skills, spells]
```

The names are `boxes`, `track`, `attributes` (the `stats` line),
`traits`, `attacks`, `skills`, `tags`, each row's `name` and each block's
`key`. Parts the list leaves out follow at the end in the built-in order
(above: `track`, `traits`, `tags`). Without `order` the built-in order is
`boxes`, `track`, `attributes`, `traits`, the rows, `attacks`, `skills`,
the blocks, `tags`. A part with nothing to show is never drawn, wherever
it stands.

### A missing value

A value the entry does not set is shown in two ways:

- **In the PDF and on creature cards** it is left out: a row prints only
  the values that are set, a table leaves out the column (the others keep
  their labels).
- **In Obsidian** (reading view and `renderStatblock`) it is shown as `—`,
  so you see what is missing.

### A statblock taller than the page

A statblock is never split. One taller than the page's text area is
printed whole, running past the bottom margin, and reported as
`STATBLOCK_TOO_TALL "Fen Witch"`. Move parts into the entry's text or
shorten the blocks.

### Mistakes in the preset

A wrong setting refuses the preset note, with the place and its line, as
every statblock key does:

| Setting | Message |
| --- | --- |
| `skillsLabel: 3` or `""` | `entries.statblock.skillsLabel must be text (line 5)` |
| `rows: abilities` | `entries.statblock.rows must be a list of {name, fields}` |
| a row's `fields: STR` | `entries.statblock.rows.abilities.fields must be a list of {key, label}` |
| `table: yes please` | `entries.statblock.rows.abilities.table must be true or false` |
| `blocks: spells` | `entries.statblock.blocks must be a list of {key, label}` |
| a row named `skills` | `entries.statblock.rows names "skills", which is taken` |
| a block keyed `attacks` | `entries.statblock.blocks names "attacks", which is taken` |
| `saves` in a row and in `traits` | `entries.statblock uses the key "saves" twice` |
| `order: [lair]` | `entries.statblock.order names "lair", which is not a part` |
| `order: [band]` | `entries.statblock.order cannot name band (it is always first)` |
| `order: [skills, skills]` | `entries.statblock.order names "skills" twice` |

A row's or block's name may not be a part's name (`band`, `boxes`,
`track`, `attributes`, `traits`, `attacks`, `skills`, `tags`) or be used
twice, and a key may stand in one place only: in `stats`, `traits`, one
row, `boxes`, `trackKey` or a block, and never `attacks`, `skills` or
`tags`. An entry value of the wrong shape, such as a list where a row
expects text, gives `ENTRY_VALUE_NOT_TEXT` and is left out.

### On creature cards

A creature card draws the same parts in the same order, at the card's
sizes; a table row fits the card's narrower columns by the same rule. When
the card is too full, the named blocks are given up first, all together
(see [Creature cards](../cards/creature-cards.md#when-the-card-is-full)).

## The entries chapter

Name the chapter's heading in `headingRules` with the rule `entries`:

```yaml
headingRules:
  Menagerie: entries
  Relics: entries
```

Inside it, a heading with an `o2t-entry` block is an **entry**; another
heading that holds entries is a **section** (`## Beasts`). An entry inside
another entry is printed inline in its parent's text. An entry outside every
entries chapter keeps its statblock but gets no page of its own
(`ENTRY_OUTSIDE_CHAPTER`). In a compiled book, the entries' heading levels
decide this: see
[Which notes get the block](../compile/entries.md#which-notes-get-the-block).

## Layouts

**Page layouts** take one page; consecutive page entries of one section pair
up on facing pages. **Spread layouts** take a left and a right page.

| Layout | What it looks like |
| --- | --- |
| `page-text` | heading, statblock with the text wrapped around it, text |
| `page-landscape` | as `page-text`, the illustration directly under the text, grown into the space left on the page (at least full width × 40 % of the page) |
| `page-portrait` | below the statblock, the text and the illustration in the better of two forms (below) |
| `spread-text` | the text over two pages |
| `spread-landscape` | the text, then the illustration directly under it on the right page, grown into the space left (at least the lower half's size) |
| `spread-portrait` | the right page in the better of two forms (below) |
| `full-image` | the text on the left page, the illustration alone on the right page (no header or folio unless `entries.fullImageHeader: true`) |
| `auto` | chosen for you (see below) |

**`auto`** takes the page layout that matches the illustration (none →
`text`, wider than tall → `landscape`, taller → `portrait`) when the entry
fits one page, else the spread layout of the same kind. `full-image` is never
chosen. The plugin tells you what it chose (`ENTRY_AUTO "Marsh Owl":
page-landscape`), so you can write it into the block.

With facing pages, `auto` also looks at the page beside the entry. When an
entry with an illustration fits one page but its right page would stay blank,
the illustration moves to that page (the spread layout of the same kind).
This adds no pages. It happens before an entry that needs two pages and at
the end of the chapter, but not when the next section opens on that page.
When you later add an entry that fills the page, the illustration goes back
to its text. A layout you write into the block is never changed this way.

A **landscape illustration** follows the text and is enlarged into the space
left below it, up to the text width; when it reaches the text width before it
fills that space (a wide picture), it is centred in the space. When the space
is smaller than its usual slot, it goes to the next page. There it stands
alone, so it grows to the largest size that fits the text area (with its
credit below it), centred both ways — but no wider than its pixel width at
`images.minDpi` (a 1600 px picture at 300 dpi: at most 135 mm; `0` = no
limit) and never smaller than its slot. The page's layout does not change.
`ENTRY_OVERFLOW` then says `the illustration runs on to its own page` and
how small it would have had to be to stay under the text:
`It needs 62 % to fit; minScale for this run is 70 %.` — or `minScale for
this picture is 40 %.` when the illustration line has its own `min N%` or a
`kind` (the sentence always names the floor that applied to that picture).
The number holds for that entry in this run's layout.

A **portrait illustration** is laid out two ways and the one that shows it
larger is used: **columns** (the text in a 45 % column, the picture in 55 %
on the outer edge) or **stacked** (the text at full width, the picture
below it, centred). The stacked form only counts when its picture is at
least as large as the column picture at `entries.image.minScale`; with no
text left, the picture fills the page, centred.

An illustration is scaled to fit its place and never cropped. To make an
entry fit, it may shrink down to `entries.image.minScale` (built-in 70 %) —
or further, down to the floor of its own `min N%` piece or `kind <name>`
(see [Images and the cover](images-and-cover.md#a-smallest-size-per-picture);
override → kind → `entries.image.minScale`).
An entry that still does not fit runs on to the next page; that page's
header reads `<heading> (continued)` and you get `ENTRY_OVERFLOW`. For
portrait columns it adds the scale at which they would fit (in 5 % steps,
down to 10 %); when the text alone is longer than the layout's pages it
says `the text alone runs over by about N lines` instead (a smaller picture
would not help). Text-only layouts and `full-image` keep `about N lines
over`.

A layout that needs an illustration the entry does not have, or whose shape
does not match the picture, is replaced by the `auto` choice
(`ENTRY_LAYOUT_CONFLICT`). A page entry without a partner leaves its right
page blank (`ENTRY_UNPAIRED`) when it has no illustration or its page layout
is written in the block, unless the next section's opener can use the page. A
spread whose right page stays mostly empty gives `ENTRY_SPREAD_EMPTY` when it
is at least `entries.emptyWarn` % empty (built-in 50; 0 turns it off).

Without facing pages, every entry simply starts on a new page.

## Openers, contents and the running header

The chapter heading opens a right page together with its first section.
Every later section opens the next right page, or the free right page of the
previous section's last entry (`ENTRY_BLANK_PAGE` when a blank left page has
to be added; `SECTION_INTRO_OVERFLOW` when a section's intro runs over its
page). With a table of contents, every entry is listed with its page,
whatever its heading level; headings inside an entry (`#### Habits`) are not.
Inside the chapter the running header shows the section's title. A link to
an entry gets its page number at any heading level (with page numbers in
links on).

## The quick reference

With `entries.quickReference: true`, a table follows each entries chapter on
a new left page: Entry, the box value (headed with the stats label of the box
key, or the key with a capital first letter), each stat, Track (when a track
is set) and Page, one row per entry in the note's order. A row with the
section's name starts each section's entries and is repeated at the top of a
page that starts inside a section. Each entry name links to the entry. The
pages of the quick reference and of the encounter sheet show their own
title in the running header. Its heading is
`entries.quickReferenceTitle` (built-in `Quick Reference`; empty for none),
at the level of the chapter's sections and in the contents. The Track column
reads `+ Fading` or `− Down` for one cell more or less than `trackDefault`,
`none`, or the list of cells. The table may run over several pages; its
header row repeats.

## The encounter sheet

A sheet of blank tracker rows for the table: a name and the stats, the tick
boxes and every track cell, and three attack slots per row. Unused boxes are
struck out by hand.

| Field | Value | Built-in |
| --- | --- | --- |
| `entries.encounterSheet` | the sheet as a page in the book | `false` |
| `entries.encounterSheetFile` | the sheet as an A4 file next to the PDF | `false` |
| `entries.encounterSheetBoxes` | 15, 30 or 45 tick boxes a row | 30 |
| `entries.encounterSheetText` | `{title, name, attack, dice, rule, credit}` | `Encounter Sheet`, `NAME`, `ATTACK`, `DICE`, no rule, no credit |

`rule` is one line under the icon key (how to mark the cells); `credit` is a
line at the foot of the page (your icons' licence). The sheet needs a state
track or a box key; without both you get `ENCOUNTER_SHEET_EMPTY` and no
sheet.

- **In the book:** after the quick reference (or the chapter's last entry),
  on a new page with a heading at the section level, as many rows as fit
  (5 on A5). On a wide page the rows stand two across.
- **The A4 file:** `<note> - Encounter Sheet.pdf` and `.typ` in the export
  folder, one A4 page, two rows across, as many as fit (14 with three stats
  and five track cells). It is written whenever the switch is on, also for a
  note without statblocks or encounters. A sheet that fails to compile gives
  `ENCOUNTER_SHEET_FAILED`; the book is written anyway.

Boxes smaller than 2.0 mm are hard to mark; when the page is too narrow, the
boxes shrink and you get `ENCOUNTER_SHEET_SMALL_BOXES`.

## Print checks

Two checks for print, both reported but never stopping an export, also in
strict mode:

- **Image resolution:** `images.minDpi` (built-in 300; 0 turns it off; the
  row **Print resolution** in the Book section) warns about every block image
  and the cover that prints below it, at its largest size:
  `IMAGE_LOW_DPI "assets/map.png": 138 dpi at 50.0 mm (min 300)`. Vector
  images are not checked. The preview checks this too.
- **Word gaps:** when your template justifies the text, narrow columns (the
  portrait text column and the column beside the statblock) are set
  with `entries.narrowJustification` (built-in spacing 80 to 150 %, tracking
  −0.01 to 0.03 em). After the export, the PDF is scanned for justified lines
  whose widest gap is over `entries.maxWordGap` (built-in 200 %; 0 turns the
  scan off): `TEXT_WIDE_GAP "Reed Cat": "Reed cats are quiet" (264 %)` names
  the entry, or `p. 41` outside entries. Reword the line or add a hyphen.
  The preview does not scan.

## The statblock in Obsidian

In reading view and in live preview (with the cursor outside the block) an
`o2t-entry` block is drawn as the statblock, with the **active** preset.
Missing values show as `—`, an attack without dice is highlighted, and the
data warnings appear in a small line under it. When the preset has no
`entries` settings, the YAML is invalid or the block sits in a quote, the
block stays as it is with a notice above it. A change of the active preset,
or of its note, redraws open notes at once. The boxes and cells cannot be
clicked.

## The drawing API for your own views

Your own views in the vault, such as a note preview or an encounter tracker
written with DataviewJS, can draw the same statblock and add their own
clicks:

```js
const api = app.plugins.plugins["rpg-publisher"].api;
if (api?.version === 1) {
  const {boxes, cells} = await api.renderStatblock(dv.container, dv.current(), {heading: dv.current().file.name});
  for (const box of boxes) box.addEventListener("click", () => box.classList.toggle("marked"));
}
```

- `renderStatblock(el, data, options)` draws into `el` with the active
  preset; `data` is an object of note properties (keys in any case); the
  band is `options.heading`, else `data.name`, else `—`.
- It returns the boxes and the track cells in the order they are drawn
  (each cell has its label as `aria-label`). The API adds no clicks.
- `api.version` is `1`; a change that breaks your code raises it.

### Typst for another plugin

Another plugin (for example one that prints game cards) can ask for the same
statblock as Typst instead of drawing it, so the card shows what the book
shows:

```js
const api = app.plugins.plugins["rpg-publisher"].api;
const answer = await api.statblockTypst(
  {vigour: 11, might: 4, wits: 2, speed: 5,
   attacks: ["Kick: 2d6", "**Bite**: 1d6"], skills: ["Quick Step"], tags: ["beast"]},
  {heading: "Fen Hare"},
);
if (answer.ok) {
  // answer.prelude: the definitions to put once in the document
  // answer.data:    the statblock's data, for #o2t-statblock(...) or o2t-sb-box(...)
  // answer.files:   [{path: "o2t-icons/1.svg", bytes}] the icon files the data names;
  //                 the number is the icon's position in the preset's track, so one
  //                 path is one file in every answer of one preset
  // answer.credit:  the preset's credit text, or null
  // answer.warnings: [{code, message}] data checks and missing icons
}
const fonts = await api.compileFonts(); // the bundled fonts, then the vault fonts of the active preset
```

- `statblockTypst(data, options)` reads the active preset each time it is
  asked; `data` is an object of note properties (keys in any case), the band
  is `options.heading`, else `data.name`, else `—`.
- Without an `entries` statblock in the preset it answers
  `{ok: false, reason: "no-settings", message}`; with no stat, row value,
  attack or block item in the data
  `{ok: false, reason: "no-statblock", message}`.
- The icon files are read from the vault once per path (until the preset
  changes); a missing icon is drawn as an empty cell and reported as
  `STATBLOCK_ICON_MISSING`. The file `o2t-icons/<n>.svg` is the icon of the
  `n`th entry of the preset's track (a missing icon keeps its number), so a
  caller that compiles the answers of many notes in one document can put
  the files together by path.
- The same data and preset give the same answer, byte for byte.
- `compileFonts()` is the list the export hands the compiler.

## Warnings

Every warning of entries is listed in [Warnings and strict mode](warnings.md).
The warnings of the blocks themselves (invalid YAML, a block in the wrong
place, data checks such as `STAT_BOXES_MANY` or `TAG_UNMAPPED`) come from the
conversion and stop a strict export. The layout warnings, the print checks
and the sheet's warnings are found after the compile and never do.
