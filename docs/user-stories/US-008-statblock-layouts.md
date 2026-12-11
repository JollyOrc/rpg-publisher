# US-008 — Statblocks for other game systems

**Status:** In progress (2026-12-11) — G0–G3 passed; tests written (G2); tickets #19–#24

**As** an author of an OSR or D&D-style game **I want** the statblock's
labels, rows and blocks set in the preset **so that** my creatures look the
way my game's readers expect, without a plugin update per system.

## Where it stands (measured 2026-12-11)

An example preset (`~/Documents/Scratch/rpg-publisher/osr-preset/`, not in
the repository: three invented creatures, rendered through `parsePreset` →
`effectiveSettings` → `convert` → Typst, 0 notices, 0 warnings) shows what a
preset can do today: free `stats` and `traits` (`{key, label}`), text values
(`HD 3+1`, `MV 90′ (30′)`), `boxes` for hit points (at most 45), the track
and the sum check optional, colours and the filled band. What it cannot do:

- **The skills label is fixed:** `Skills:` is in the code in three places
  (`parts/book/src/core/entries/model.ts:297`, `core/emit/entry.ts:258`,
  `plugin/entries/processor.ts:293`). OSR special abilities print as
  `Skills: Numbing touch …`.
- **Two number lines only:** `stats` and `traits`. No table form, e.g. six
  ability scores with their modifiers in columns, no saves row of its own.
- **Fixed order:** band, boxes, track, attributes (`stats`), traits,
  attacks, skills, tags.
- **No extra named blocks** (spells, legendary actions, lair): only the
  entry's text beside the statblock, or a creature card's three sections.

### Where the statblock goes (the readers, SCAR-017, SCAR-040, SCAR-046)

One model (`core/entries/model.ts`) feeds every output:

| Output | Reader | Missing value |
|---|---|---|
| Book PDF | Typst, `o2t-sb-box` (`core/emit/entry.ts`) | left out |
| Obsidian preview: the `o2t-entry` block in reading view, and `api.renderStatblock` (the owner's three Dataview views) | Obsidian, `plugin/entries/processor.ts` | shown as `—` |
| Creature cards | Cards, through `api.statblockTypst` (`plugin/entries/typst-api.ts`) | left out |

Also: the entry reader takes only keys the preset names (`entryKeys`,
`core/markers/entries.ts:363`; list keys fixed to `attacks`, `skills`,
`tags`); a key it does not know is dropped without a word. The preview and
the API draw nothing when the preset has no `stats`
(`processor.ts:315`, `typst-api.ts:129`). The `<o2t-statblock>` metadata
lists the drawn parts in their order (the tests read it).

### Measured for the table (2026-12-11, Libertinus Serif)

Probes: `~/Documents/Scratch/rpg-publisher/us008-measure/` — `probe.typ`
(Typst CLI 0.14.2, rendered) and `run.ts` (the bundled compiler, typst.ts
0.7.0 = Typst 0.14.2): the same widths to 0.01 mm.

- Book, A5: text width 113 mm, statblock 55 % = 62.2 mm, inside the frame
  58.2 mm; six columns with 1 mm gutters → **8.9 mm a column**.
- Creature card: text area 54 mm, inside the frame 50 mm → **7.5 mm a
  column**.
- `16 (+3)`: 6.8 mm at 7 pt, 8.74 mm at 9 pt, 9.23 mm at 9.5 pt, 10.69 mm
  at 11 pt. On A5 it fits a column up to **9 pt**; the statblock's value size
  is 11 pt, so a table at that size wraps every value (seen in the render).
  `18/00 (+3)` is 9.9 mm at 7 pt: it fits no column on A5 at 7 pt.

## Acceptance criteria

All new keys sit in `entries.statblock` of a preset note (owner, decision
4). Each AC holds for **all three outputs** in the table above unless it
says otherwise.

The examples use this creature (invented, as every test creature):

````markdown
## Fen Witch
```o2t-entry
ac: 13
hp: 27
str: "8 (−1)"
dex: "14 (+2)"
con: "12 (+1)"
int: "13 (+1)"
wis: "16 (+3)"
cha: "11 (+0)"
saves: "Wis +5, Con +3"
skills:
  - Herbalism +5
  - Stealth +4
spells:
  - "At will: mend, minor light"
  - "1/day each: fog cloud, sleep"
```
````

### AC-1 The skills label

`skillsLabel: Special` → the skills line reads
`Special: Herbalism +5, Stealth +4` (label in italics as today, then a
colon and a space added by the plugin). Without the key: `Skills:` as now.
Not text, or empty after trimming → the preset note is refused with
`entries.statblock.skillsLabel must be text (line 5)`, as every statblock
key is today (US-030 AC-8).

### AC-2 More rows

```yaml
rows:
  - name: defence
    fields:
      - {key: saves, label: Saves}
```

→ a line `Saves Wis +5, Con +3`, drawn as `stats` and `traits` lines are
(labels and values, joined with ` · `, centred). A row with none of its
values set is not drawn. Each row's keys are read from the entry like
`stats` keys (added to `entryKeys`; a key already used elsewhere in the
statblock is a preset problem, see AC-8).

### AC-3 A table row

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

→ one column per field, label above (at the `label` size, as the box
label), value below, as written: `16 (+3)` prints as `16 (+3)`; the plugin
computes nothing.

- **Size (house rule: as large as the space allows).** The row's values
  are set at the largest size from `sizes.value` (11 pt by default) down to
  6 pt, in steps of 0.5 pt, at which the widest value of the row fits its
  column on one line; all values of the row at that one size. Measured:
  the Fen Witch's row on A5 → 9 pt. At 6 pt a value that still does not
  fit wraps at a space (`18/00` over `(+3)`). A part between spaces that
  is wider than its column even at 6 pt is drawn as written, and the
  export and publish reports carry
  `STATBLOCK_VALUE_TOO_WIDE: "Fen Witch": STR` (Book and cards).
- **Missing value:** PDF and card leave the column out (the others keep
  their labels); the preview shows `—` under the label.
- **Preview:** the same columns in the same order with the same labels
  and values; its size follows Obsidian's CSS (not measured).

### AC-4 The order of the parts

```yaml
order: [abilities, boxes, attributes, defence, attacks, skills, spells]
```

The parts are drawn in that order after the band (the band is always
first). Names: `boxes`, `track`, `attributes`, `traits`, `attacks`,
`skills`, `tags`, each row's `name` and each block's `key`. Without the
key: the built-in order, with rows after `traits` and blocks after
`skills`, each in the order listed:
`band, boxes, track, attributes, traits, <rows>, attacks, skills, <blocks>,
tags`. Parts the list leaves out follow at the end in that built-in order
(owner, decision 6): above, `track`, `traits` and `tags` come after `spells`
(corrected at G2: the built-in order puts `track` first). A part with no content is not drawn, whatever its place. An unknown name, `band`, or a name given twice → the preset note is
refused with its message at `entries.statblock.order` (AC-8). The
`<o2t-statblock>` metadata lists the parts in the drawn order.

### AC-5 Named blocks

```yaml
blocks:
  - {key: spells, label: Spellcasting}
```

→ under a heading line `Spellcasting` (bold, at the `skills` size), one
paragraph per item: the text before the item's first `: ` and its colon in bold,
then a space and the rest — **At will:** mend, minor light (fixed at G2). An item without `: ` is printed
whole, not bold. A block's key is read as a list key (added to
`entryKeys`); a single text value counts as one item; no items → the block
is not drawn. Items keep Markdown emphasis as skills items do today.

### AC-6 Cards follow

A creature card draws the same parts in the same order, its sizes scaled as
today (s / 7). When the card is too full, the named blocks are given up
first, all together, before Signs (owner, 2026-12-11); then Signs,
Instincts, the skills line, as now. Given-up blocks give
`CREATURE_PART_DROPPED` with the detail `Blocks`, as Instincts and the
skills line do (owner, 2026-12-11, at #23). A table row on a card fits its 7.5 mm
columns by AC-3's rule. The card answer's shape (fixture
`o2t-statblock-answer.json`) stays valid: new fields are added, none
removed or renamed.

### AC-7 Same output

A preset without any of the new keys gives the same output as before this
story. Checked by a hash list taken before the first code change (as
US-007 AC-7): the Book PDF and Typst of the RoA-style test preset
(`parts/book/tests/fixtures/sample/presets/Entries.md`, invented creatures;
the owner's own presets stay out of tests, SCAR-035), the API answer and the
cards sheet for its creatures, and the preview's HTML of one entry; the
US-007 list (Lantern Coast publish, no creatures) keeps running. Equal after the
last change.

### AC-8 Wrong settings

Each refuses the preset note with its own message at its own path and line,
as every statblock key does today (US-030 AC-8, form of US-016 AC-7;
corrected at G2 2026-12-11: the G1 text said the rest would still apply,
which no preset key does):

- `rows` not a list, a row without a `name` or `fields`, `fields` not a
  list of `{key, label}`, `table` not true or false.
- `blocks` not a list of `{key, label}`.
- A row `name` or block `key` that is a built-in part name (`band`,
  `boxes`, `track`, `attributes`, `traits`, `attacks`, `skills`, `tags`)
  or used twice (SCAR-011) → `… names "skills", which is taken`.
- A field or block key already used by `stats`, `traits`, another row,
  `boxes`, `trackKey`, or a fixed list key (`attacks`, `skills`, `tags`).
- An entry value of the wrong shape: `ENTRY_VALUE_NOT_TEXT` as today
  (a list where a row expects text; a block item that is not text).

The messages (each followed by ` (line N)`, fixed at G2 2026-12-11):

| Case | Message |
|---|---|
| `skillsLabel: 3` or `""` | `entries.statblock.skillsLabel must be text` |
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

### AC-9 Taller than a page

A Book statblock taller than the page's text height is drawn unbroken, and
the export and publish reports carry
`STATBLOCK_TOO_TALL: "Fen Witch"` (owner, decision 5). Not on cards (the
card's own fit rule applies) and not in the preview.

### AC-10 A statblock without `stats`

A preset with rows or blocks but no `stats` draws its statblock in all three
outputs (today the preview and the API refuse it). The API's refusal
`no-statblock` is then given only when no stat, row value, attack or block
item is set.

### AC-11 The manual

`manual/book/entries.md` describes every new key with one example each and
names the two forms (missing values left out or shown as `—`). A new file
`manual/book/example-osr-preset.md` holds the OSR example preset and one
creature (invented), using `skillsLabel`, a saves row, the order and one
block (owner, decision 2). A test reads that file and renders it with 0
problems and 0 warnings (so the example cannot rot).

### Test fixture for the passable 5e-style look (decision 3)

A fixture preset with an ability table, two rows, `skillsLabel`, a changed
order and two blocks, and two invented creatures (one with every value, one
with gaps). Generic labels only; no product's names, colours or trade dress.

## Out of scope

- The quick reference, the entry sheet and the encounter sheet: they keep
  reading `stats` only.
- Rows in the Settings tab's style panel (decision 4).
- Breaking a statblock across pages (decision 5).
- Computing anything from values (modifiers, sums beyond today's `sum`
  check).

## Decisions (owner, 2026-12-11)

1. Scope: AC-1 to AC-5 in this story (with cards following and same
   output).
2. The OSR example preset ships as a file in the manual, not as a
   built-in preset.
3. A 5e-style layout is a passable target, not a faithful one; no names or
   trade dress of a specific product.
4. The new keys are set in the preset note only; no rows in the Settings
   tab's style panel.
5. A statblock taller than the page is not broken: the reports warn
   (`STATBLOCK_TOO_TALL`, the creature named).
6. Parts the order setting leaves out follow at the end, in the built-in
   order.
7. On a creature card that is too full, the named blocks are given up
   first, before Signs.
8. (2026-12-11, at #23) Given-up named blocks warn as Instincts and Skills do
   (`CREATURE_PART_DROPPED`, detail `Blocks`); the cards' report of
   `STATBLOCK_VALUE_TOO_WIDE` (AC-3, "Book and cards") is built in #24.

## Manual check (at G4)

One file, `docs/technical/manual-checks/M5.md`, in a fresh scratch vault
(SCAR-045): the example preset in reading view and in a Dataview view
(`renderStatblock`), the Book export, a creature card; read at reading size.
