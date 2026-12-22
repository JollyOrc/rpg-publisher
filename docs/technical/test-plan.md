# Test plan (plain language) — for the owner's OK before tests are written

Written 2026-12-10 after G1. Kinds of test:

- **Quick** — automatic, runs in seconds without Obsidian (rules, names, paths).
- **Full** — automatic, makes real PDFs and zips with the real compiler and
  looks inside them (text, fonts, page count, file list).
- **Look** — the owner or Jeeves opens the result in Obsidian or a PDF viewer.

All test data is invented: a small game *Lantern Coast* (a book, a spell
deck, a creature folder, a character sheet). Nothing from the owner's vault
(SCAR-035). Each full test writes into its own temporary folder.

## 1. The three old plugins, carried over (US-001 … US-004)

1. **The old test suites come along.** About 6,500 existing tests from the
   three plugins run against the merged code; the count is reported per old
   plugin, and any drop is treated as a finding.
2. **Same output as before.** The sample games of each old plugin are made by
   the old plugin and by RPG Publisher; the PDFs must have the same page
   count, text on each page and fonts; the compiled note must be
   byte-for-byte the same.
3. **Every command, menu item and marker is there.** A list check: each old
   command has its new one, the one ribbon icon opens the menu with the
   right entries, old jump links (`obsidian2typst-goto`) still open the
   right line.
4. **Old plugins still switched on.** With one, two or three of them on, RPG
   Publisher stays paused and names exactly those; after they are switched
   off it starts.
5. **Settings imported once.** For each old plugin: no file, a good file, a
   broken file, a file with unknown keys → the right values and the right
   notice. The old files are checked unchanged afterwards. A second start
   imports nothing.
6. **One settings tab.** Changing a Cards field leaves the Compile and Book
   settings exactly as they were; "More options" jumps to the right part.
7. **One compiler.** The plugin file holds the compiler once and is no bigger
   than Obsidian2Typst's plus 1 MB (measured on the first build); a book uses
   no card-icon font unless it needs it.

## 2. The game note (US-005)

8. **Reading it.** The example note is read into the right release
   description; every default fills in when a field is left out.
9. **Refusals.** Each line of the refusal table gives its message, and
   nothing is asked or written before it: missing version, version as a
   bare number (`1.10`), unknown preset, missing deck or file, deck and
   folder together, two entries with the same file name.
10. **Folders.** Every row of the two folder tables (release folder outside
    the vault, vault-copy folder inside it) gives the stated result — the
    tricky ones being `..`, `~`, the `.obsidian` folder, a neighbour folder
    whose name starts like the vault's, and backslashes.
11. **Settings vs. game note.** Folder set only in settings, only in the note,
    in both (the note wins).

## 3. Publish Game (US-006)

12. **The whole run.** Publishing *Lantern Coast* gives the release folder
    with exactly the expected files, each PDF containing a known sentence,
    the right fonts and page count; the zip holds exactly those files.
13. **Same input, same zip.** Two publishes a moment apart give identical zip
    files.
14. **Names.** Default names as in the story's table; the non-default
    templates (version first, no version, only the preset) give the stated
    names; an unknown placeholder or an empty template is refused; a
    template that makes two files the same name is refused before anything
    is written.
15. **Fresh text.** A sentence added to a chapter just before publishing is in
    the book PDF (the "wait for Obsidian's index" rule).
16. **Replacing.** An existing release and existing vault copies: the
    question comes, Cancel is the default and changes nothing; Publish
    replaces only that version (other versions stay); "Publish, don't ask
    again" replaces and switches the question off; switched off, the next
    publish asks nothing and the report says what it replaced.
17. **Vault copies.** Copies land in the vault folder under their unversioned
    names; a folder that is missing is created; an extra that already lives
    there is not copied onto itself.
18. **When something fails.** A broken preset: the other files are still
    made, the report says "Incomplete", and there is no zip. Compile fails:
    books are skipped with the reason, cards are still made.
19. **Nothing else changes.** The settings file is identical before and after
    a publish — except the "ask before replacing" switch when "don't ask
    again" was pressed.
20. **One at a time, cancel.** A second publish while one runs is refused;
    Cancel stops after the current file and leaves an incomplete report and
    no zip.

## 5. Statblocks for other game systems (US-008)

Written 2026-12-11 after G1. Test creatures: the invented *Fen Witch*
(every new key) and a second invented creature with gaps; the manual's OSR
example. Every test that draws checks all three forms where the story says
so: the **PDF** (text read back from the page), the **preview** in Obsidian
(the drawn page elements), the **card** (text on the cards sheet).

21. **Same output first.** Before any code changes: the fingerprints of the
    RoA presets' and Lantern Coast's book PDFs, the cards sheet, the card
    answers and one preview. After the last change they must be equal
    (AC-7). Taken now, while the code is still the old one.
22. **The skills label.** `Special` gives `Special: Herbalism +5, Stealth
    +4` in all three forms; no label gives `Skills:` as now; an empty label
    or a number is refused with its message, and `Skills:` is used (AC-1).
23. **Extra rows.** The saves row prints `Saves Wis +5, Con +3`; a row with
    no values is not drawn; with a value missing, the PDF and card leave it
    out and the preview shows `—` (AC-2).
24. **The table.** Six columns, labels above, values exactly as written
    (`16 (+3)` stays `16 (+3)`). Size: 9 pt for the Fen Witch on A5; a
    preset with a smaller value size starts there; a very wide value goes
    down to 6 pt and wraps at its space; a value too wide even then is
    drawn and warned about (`STATBLOCK_VALUE_TOO_WIDE`); a missing value
    drops its column in the PDF and shows `—` in the preview (AC-3).
25. **Order.** A full custom order is drawn as listed (read back from the
    statblock's own record of its parts); a partial order puts the rest at
    the end in the usual order; empty parts are skipped wherever they are
    placed; an unknown name, `band` or a repeat is refused and the usual
    order used (AC-4).
26. **Named blocks.** `Spellcasting` with two items: the names bold, the
    text after; an item without `: ` printed whole; a single text instead
    of a list counts as one item; no items, no block (AC-5).
27. **Cards.** A Fen Witch card shows the same parts in the same order;
    when a card is too full the blocks go first, then Signs, Instincts,
    Skills as today; the table fits the card's narrower columns (AC-6).
28. **Wrong settings.** Each bad setting from the story's list gives its own
    message at its own place and leaves the rest working; a row name like
    `skills`, two rows with one name, a key used twice are refused (AC-8).
29. **Too tall.** A statblock with long spell lists is drawn whole and the
    reports name it (`STATBLOCK_TOO_TALL`); a normal one gives no warning
    (AC-9).
30. **Without `stats`.** A preset with only a table row draws in all three
    forms; the card answer refuses only when nothing at all is set (AC-10).
31. **New keys are read.** An entry key used by a row or block reaches the
    statblock (today it would be dropped silently); a key no setting names
    is still ignored as now.
32. **The manual's example.** The OSR example file in the manual is
    rendered by a test: 0 problems, 0 warnings; the entries page names every
    new key (AC-11).

How these tests are proven: as above (a throwaway version from the story,
then each rule switched off to see a test fail). Tests needing the new code
are "red until ticket N".

**M5 (looked at, ~7 steps):** a fresh test vault with the OSR example and
the Fen Witch: reading view, a Dataview view, the book export, a creature
card, each read at reading size.

## 6. Book's views ready for pop-out windows (US-010)

33. **Same elements.** Every statblock, details row, notice and progress
    list of the test notes is drawn and its whole element tree compared
    with the one recorded before the change; a table proves the notes reach
    each of the 32 rewritten places (AC-1).
34. **The canvas.** The one canvas helper asks Obsidian's `createEl` for its
    canvas: same size, same drawing options, emptied and removed on release
    (AC-2).
35. **Timers on `window`.** The preset store and style panel use the host
    window for timers and frames. US-012 removed Book’s scroll frame.
    Check the shared shell’s repeated navigation in us-012-settings.
36. **The lint.** Obsidian's guideline rules find none of the two kinds
    (40 before), every other rule keeps its count, and Book's plugin code has
    no `eslint-disable` (AC-5).

How these tests are proven: on the old code each new test is red for the
named reason; a throwaway version of the change (applied and restored with
checksums) turns all of them and Book's whole suite green.

**M6 (looked at, 7 steps):** a statblock and the preview in pop-out
windows, once with the main window minimised, first on 1.1.0, then on the
new build.

## 4. Looked at (manual checks, later, ~7 steps each)

- **M1:** install in a fresh test vault with the old plugins, see the pause,
  switch them off, see the import notice and the one settings tab.
- **M2:** publish *Lantern Coast*, open the release folder, the zip and two
  PDFs at reading size; follow a link to a vault copy in the HTML web
  export.

## How the tests themselves are proven

As in the earlier plugins: a throwaway version written only from the
stories is run against the new tests, then rules are switched off one by one
to see that a test catches each. Tests that need the real code are marked
"red until ticket N".

## Not tested now

Uploads, retiring the old plugins, the community submission (later stories).

## US-012 · Find and edit settings (#16)

- **Quick.** Type a draft, commit it once, leave a field and close the
  window. Try invalid text and a keyboard composition. Change a rule after
  removing its neighbour. Reset one section. Save two parts together and
  fail one write. Reopen and check the actual stored values.
- **Full.** Inspect the settings tree returned by the shell and each
  part. Check editable nested results and lists, exercise the Publish
  editor and debug toggle, and check compatibility and review warnings.
- **Look.** Use [the inventory](settings-parity.md) and the separate
  [Publish](manual-checks/M7.md), [Compile](manual-checks/M8.md),
  [Cards](manual-checks/M9.md) and [Book](manual-checks/M10.md) checks.
  At handover prepare a fresh desktop vault per check under Documents/Scratch
  with only invented data. Record host and build versions, bundle checksum,
  starting settings, checked backup and changes after the run. Confirm the
  named controls exist before handing over. Record the observed result for
  each step. No live run is claimed at G2.

## US-020 · Wide tables across a spread (#41)

Plan for review (2026-12-16). See the
[story and acceptance criteria](../user-stories/US-020-wide-tables-across-a-spread.md).
Use an invented Lantern Coast harbour table with a distinct label in every
cell. Keep an unmarked copy as a control. Use separate temporary folders
for jobs that write exports or releases.

| Criterion | What we will check |
| --- | --- |
| AC-1 · Mark one table | **Quick.** Put a standalone marker before a table with and without a blank line. Verify it reaches the next top-level table and only that table. Add ordinary text between it and the table, a following unmarked table, repeated markers, a marker with no table, a marker in a container before a top-level table, and the same words in a code fence. Check which table receives the marker, the source line for an unmatched marker, and absence of an orphan page break. **Full.** The marker disappears from the marked book and an unmarked copy stays in ordinary flow. |
| AC-2 · Split columns and align rows | **Full.** Export both four and five columns. On the rendered pages, check exact header and cell labels by half and row, with each label appearing once. The five-column test expects three columns on the left. Include a row that wraps on the right and a later one that wraps on the left. Check the horizontal row boundaries on both halves and that the row below starts below the wrapped text. Check the header, explicit cell alignment, formatted text and one padded empty cell. |
| AC-3 · Keep the fold clear | **Full.** On A5 and a second preset with a different inside margin and gutter, derive the expected clear zone from the resolved page geometry. Check that the bounds of text and table borders or fills do not reach into it. Use a known-width Typst table and an intentionally intrusive rule to verify that the PDF geometry check can detect both a safe edge and a crossing. Check ordinary headers and folios on the spread. |
| AC-4 · Reserve a facing pair | **Full.** Put the marker after text on page 1 and page 2. Expect the table on pages 2–3 or 4–5 respectively and the next paragraph on page 4 or 6. Check page 3 for absence of body text in the second case. Also check a table at the start of the book, at the end, and two marked tables in a row. Check the extracted text and physical PDF page indexes for mixed content before and after each spread. |
| AC-5 · Resume columns | **Full.** Put a spread between labelled paragraphs in a two-column section, with a following full-width heading. Check that the first paragraphs are in columns, the spread occupies its pair, the next paragraphs resume in columns, and the next heading ends the section. Repeat with a table that falls back and compare the result to the corresponding ordinary narrow or wide table. |
| AC-6 · Fall back with a warning | **Quick.** For a one-column table, a single-page preset, a container and a kept passage, check the reason and source location of the warning. **Full.** Compare those fallbacks and an overheight table with their unmarked controls. Check that all cells survive, the warning appears once, and no spread pages are inserted. In a controlled preset, measure the table's height at the spread widths. Test it at the available height and just above, including the header, padding and a cell that wraps on the opposite half. |
| AC-7 · Deliver the same spread behaviour | **Full.** Save the PDF and Typst. Recompile the written Typst with the exported assets and compare page order, row positions and fold clearance. Preview a valid spread and a fallback, checking the rendered pages and the warning count. Compare the placement within the facing pair, allowing the existing unbalanced column layout in preview. Publish one game with facing-page and single-page presets. Inspect the compiled Markdown, both PDFs and their warning reports, including the reason and source line for the fallback. Compare unmarked books with their pre-feature Typst, including a book with columns and an ordinary wide table. |

**Look.** Use a fresh Obsidian vault containing the same invented table.
Open the preview, export the book, and view the left and right pages together
at reading size. Follow one row across the fold and check the next row after
a wrapped cell. Publish the game with the two presets and inspect both PDFs
and the fallback warning. Keep the fixture and before-run checksums for
comparing the original notes and preset files afterwards.

**Before the implementation.** Run the new tests against the agreed
baseline. Record which guards already pass and confirm every expected
failure is at the missing spread behaviour. A broken fixture or inability
to read a page is a setup issue to fix before using the test. At ticket
breakdown, assign each test to the ticket that can make it pass and keep
the unrelated suites green. Run the full project gate after all spread
tests pass.

## US-023 · Configurable header and footer (#107)

Plan for review (G1, 2026-12-22). See the
[story and acceptance criteria](../user-stories/US-023-configurable-header-and-footer.md).
All data is the invented *Lantern Coast* book and synthetic pictures
(a 300 × 200 px, a 200 × 300 px and a 40 : 1 banner, one PNG and one SVG of
the same shape). Reader: Book's PDF reader (header and footer runs, images,
positions), tried first on a known fixture (SCAR-028); Typst CLI 0.14.2.
Every PDF case runs on **facing and single pages** and with the **geometries
of the table in AC-9**: A5 print with 3 mm bleed, top 16 / 21 / 26 mm and
bottom 16 / 25 mm; **non-default values** (SCAR-019): top 13 mm without
bleed, 5 mm bleed with 4 mm slug, inside and outside margins other than the
built-in, body 12 pt and 8 pt, another body font (DejaVu Sans Mono),
`page.rowVerticalAlign` `top` and `center`, `page.mirror` off, a header
`font`/`size`/`color` other than the built-in. The role book has a cover with
its blank, a colophon, contents, a chapter (marginalia "Watch" + picture), a
glossary before and after other chapters, an added blank, an entries chapter
with an overflow page and a creature's full-image page, a placed picture,
padding and back notes.

**Unit (no PDF)**

1. **Keys read.** `page.header` and `page.footer` with the three slots
   (`centre` and `center`), `none`, `[]`, a slot not written; the five item
   kinds in every form (bare words, `text`, `picture` with and without
   `lines`, `marginalia` with and without `lines`); `page.mirror`; the style
   keys; `page.parts` with the eleven names, `none` for a part, a half and a
   slot. The Defaults refuse all four (G2-5: the preset-only message, AC-17); a preset that sets none gives the
   same effective settings as before. (AC-1, AC-2, AC-5, AC-12)
2. **Refused.** Each message of AC-15 with its path and line, for each
   named input: `pagenumber`, a group with two item keys, a group with another
   key, `page.footer.middle`, a typo in a style key, a slot that is not a
   list, a half that is not a group, `page.parts.frontcover`, a part value
   that is a number, `page.parts.cover.top`, the paths `rune.bmp`,
   `Layout/Icons`, `""`, a number, a missing `path`; `lines` 0, 0.5, 11,
   10.01, `.nan`, `.inf`, `"big"`, `true`, a quoted `"2"` refused and 1, 1.5,
   10 accepted, for `picture` and for `marginalia`; text that is not text;
   `mirror: "yes"`; `font`, `size` (0, 200.5, text), `color` (`red`, `#fff`).
   The first problem is the one shown, with the preset's name. (AC-15)
3. **Old keys.** Chain preset › Defaults › built-in for the shorthands with
   and without explicit slots; the half that is explicit, the old keys of
   each half; `runningHeaderLevel`, `marginaliaPictureLines` and
   `rowVerticalAlign` still read by explicit slots; the warning
   `PAGE_FURNITURE_CONFLICT` once per old key at the explicit key's line with
   both lines in the text (E4); no warning for the three that still apply,
   for a Defaults value, or for a part override beside an old key. (AC-4)
4. **Which slots a page gets.** The decision of AC-13 as a table: every
   pair of roles, the fixed order, a part overridden for the header only, a
   part overridden for neither (falls through), the global slots on a page
   with no override, the three structural pages (cover, placed picture,
   full-image page with and without `entries.fullImageHeader`) with and
   without an override; the built-in's slots for facing and single pages
   under each `marginaliaAlign` and the effect of a `centre` and a `right`
   override on a single page. (AC-11, AC-12, AC-13)
5. **Messages.** The collection of `MARGINALIA_PICTURE_SHRUNK` (once per
   item, fewest lines, rounded down, the side, the half) and the whole texts
   of AC-9 for header, footer, static picture, marginalia item, the built-in
   footer unchanged, no-room; `PAGE_PICTURE_MISSING` (not found, outside the
   vault, not an image, once per path). (AC-9)
6. **The Typst text.** The new helpers and constants are written by the one
   emitter and by nothing else (text check, SCAR-017); a book that sets none
   of the new keys writes no part marker and no new helper that it does not
   need; new markers are never read by the marginalia lookup (SCAR-039); the
   title, the text item and the picture path pass through the one escaping
   function (`}`, `#`, `*`, a quote, a backslash, `◆`, an emoji). (AC-2, AC-18)

**PDF: the built-in is today (SCAR-027)**

7. **The role table.** Every row of AC-3, facing and single, at A5 print
   21 / 25 mm and at the non-default geometries, compared with the output of
   `b758d8d` (header runs, footer runs, images, positions, page count,
   warnings). The two rows marked † are read for the first time here with a
   creature whose picture is a vault image and a placed picture (the G0 probe
   could not reach them). (AC-3)
8. **Written out.** The same book with `header.centre: [runningHeader]` and
   `footer.right: [marginalia, pageNumber]` against the built-in: equal on
   every row of the table, facing, at each geometry. The same written for a
   single-page book is **not** equal (the number at the right edge): the
   difference is the one the story says. (AC-3)
9. **The single-page room.** The built-in's row on single pages: width and
   position of a 2 : 1 picture 35.4 × 17.7 pt and of a 40 : 1 banner (room
   147.0 pt, `MARGINALIA_SMALL` as in US-021), at the text width, with the
   number `12` and with a roman number `viii`; no shrink of a row that fits.
   (AC-3, US-021 AC-10)
10. **Shorthands.** Each old key set to a non-default value (folios off,
    running header off, level 1 and 3, `marginaliaAlign` four values, lines
    1, 2, 3, `rowVerticalAlign` three values) gives the same pages as
    `b758d8d`. (AC-3, AC-4)

**PDF: slots, items, rows**

11. **Three slots.** The E2 header on right and left pages and on single
    pages: the words at the left text edge, the title centred on the text
    area, the picture at the right text edge; a header with one slot, two
    slots and three; an empty list. The baseline of a header is 31.75 /
    41.67 / 51.59 pt from the page top at 16 / 21 / 26 mm (read from the PDF
    and by `typst query`). (AC-1, AC-6, AC-9)
12. **Order and gap.** Items in a slot stand in the written order on one
    baseline, 1 em apart, with the font sizes 9, 8 and 12 pt; a page number
    twice; text next to a picture next to the marginalia row. (AC-2, AC-6)
13. **Room and overflow.** The E2 numbers: sides 122.59 pt, centre 198.51 pt;
    the 200.24 pt title wraps and the same title in the built-in header does
    not; a centre-only and a side-only slot; wrapped lines grow away from the
    baseline in the header, and in the footer (measured here first); a
    picture wider than its room scaled with its aspect kept; a marginalia row
    scaled below 6 pt with `MARGINALIA_SMALL` naming the slot; text never
    scaled; pagination unchanged by any of these (SCAR-021). (AC-6, AC-18)
14. **Page number item.** On every page with a number, with roman front
    matter, `front: none` (nothing, the other items print), a cover with an
    override, in a header, twice; counting follows the items with
    `page.folios` off. (AC-2, AC-4, AC-7)
15. **Marginalia item in explicit slots.** `left: [marginalia]` with no
    `pageNumber` and `folios` off: prints on chapter pages, none on a page
    added by a break, a full-image page and after the start of the contents,
    the colophon, the back notes and the padding; the AC-9 example of
    US-021 (H1, H2, H3, a cleared section, a shared page); in a header; two
    columns; an entries chapter with an overflow page. The built-in with
    `folios` off prints none (the coupling kept). (AC-7)
16. **Running header item.** On every row of AC-3's header column from a
    `centre`, `left` and `right` slot and from a footer slot; the level 1, 2,
    3; entries chapter titles, the opener's "", the tail titles, the bold
    "(continued)"; a `text` beside it prints on the pages where it is hidden.
    (AC-8)

**PDF: pictures**

17. **Height and place.** 1, 1.5, 2, 3, 10 lines at 9 pt and at 12 pt body,
    for the 300 × 200 and the 200 × 300 px picture, PNG and SVG (the SVG is
    drawn as paths: the reader cannot see it, so the same shape as a PNG is
    compared by eye at G4); `top`, `center`, `bottom` in the header and in the
    footer: the foot and top against the baseline as AC-9; the 1-line picture
    in the same place under all three. (AC-9)
18. **Header limits.** The AC-9 table at 16, 21 and 26 mm with bleed and
    21 mm without: the printed height under each alignment for 2, 3 and 4
    lines, the exact limits, 0.003 pt over, 0.04 pt over; the 1 pt edge (no
    picture, the rest printed); the default 2 lines at 17.4 and 17.6 mm top
    margin (the shrink limit); a slug alone, a bleed of 5 mm, both; another
    body font; the number of lines and the side in the warning. The footer's
    limits are US-021's, unchanged: spot checks only, plus the same book with
    a static picture in the footer. (AC-9)
19. **Missing and carried.** A missing file, a file that is not a picture, a
    path outside the vault (the same outcome as `marginIcon`), a picture used
    only in a header: the warning once per path, the rest of the slot
    printed; the picture in the export folder, in the exported Typst folder
    compiled again and in Publish Game's release. (AC-9, AC-16)
20. **Style.** `font` for each of the four roles with a family that exists
    and a role with no family; `size` 7, 9, 14; `color`; a picture keeps its
    colours; the header baseline at a size other than 9 pt (measured here
    first); the style on the built-in half alone (`footer.font: heading`);
    the same style in a part override. (AC-5)

**PDF: mirroring, parts, template**

21. **Mirror.** E1 and the `left`/`right` example of AC-10 on right and left
    pages, single pages, `page.mirror` on and off; the order inside a slot
    reverses on left pages and the centre does not; the built-in with mirror
    off (number at the right edge, `marginaliaAlign: left` at the left text
    edge); facing off: no effect. (AC-10)
22. **Parts.** One override per part with a distinct text: it prints on
    exactly the pages of the part and no other; the cover and its blank
    (over the picture, at the body footer's baseline), the glossary's pages
    with chapters before and after it, a glossary that is the last chapter,
    padding and back notes told apart, colophon and contents told apart,
    the entries chapter's opener and entry pages, the overflow page (the
    "(continued)" line stays), a creature's full-image page with and without
    `entries.fullImageHeader`, a placed picture, an added blank inside an
    entries chapter; a part that has no page in the book. (AC-11, AC-12)
23. **Replace and `none`.** An override of one slot leaves the others
    global; `none` on a slot, on a half and on the part; `[]`; a half not
    written; the E3 book. (AC-12)
24. **Two roles.** Every pair of AC-13's examples on a real page. (AC-13)
25. **Template.** A template with `set page(header: …)` and `footer`:
    Book's half off (`runningHeader: false`, `folios: false`, `page.header:
    none`, a footer with no item) shows the template's on every page; a part
    override with content for that half removes the template's everywhere
    (open point 9); a per-part `none` prints nothing and never the
    template's; a template with a different header position is not claimed.
    (AC-14, the part's US-023 AC-3)
26. **No stray roles.** Placing the markers does not change what the
    marginalia lookup returns, the contents' page numbers, the page
    references (`p. 12`) or the page labels (SCAR-039). (AC-11, AC-18)

**Routes, settings, stability**

27. **Four routes (SCAR-046).** The cases 7, 8, 11, 17, 21 and 22 through
    Book's preview, Book's export, the exported Typst folder compiled again,
    and Publish Game: the same header and footer runs, images and positions
    (the preview allows its unbalanced columns); the warnings in every
    route, the preview's count read after its compile. A preset problem in
    each route shows the line. (AC-15, AC-16)
28. **Stability (SCAR-021) and determinism.** Page count, line breaks and
    the position of every body text run equal with and without each of the
    new keys, with a tall picture, a wrapped header and an override on the
    page before a break; two compiles of the same input are byte-equal.
    (AC-18)
29. **Settings tab and search.** No new row; the six rows keep label, hint
    text, order, gear, Defaults and details pop-up; the settings search finds
    them for the same words; with the active preset's footer explicit, the
    hints of *Page numbers* and *Chapter row position* get the second
    sentence and lose it after the preset is changed **while the tab is
    open**, and when the keys are removed; the Defaults file (`data.json`) is
    byte-equal after editing a row. (AC-17, US-004 AC-4, US-012)
30. **Controls.** A book with no new key, every old key, no marginalia and no
    declarations; a book with text-only marginalia; the running header off and
    the folios on (a template header prints); each equal to `b758d8d`.
    (AC-3, AC-14)

**Manual and release (G4)**

31. The manual pages of AC-19 and the E1 to E5 examples copied from the
    manual compile to the pages the story says; the release notes' sentences.
    Manual check (its own file M-n at G4, SCAR-029): a real export at 200 ppi
    (SCAR-025) with E2 and E3, a header picture at each alignment, the cover
    with an override, an SVG beside a PNG of the same shape; a desktop check
    of the hint on the rows with the tab open and the active preset changed.

**Before the implementation.** Run the new tests against the agreed
baseline: the controls (7, 10, 30) are green now; everything else is red for
the missing keys. A broken fixture or a page the reader cannot read is a
setup issue, fixed before the test is used. At G3 each test goes to the
ticket that can make it pass: model and built-in (1 to 4, 7 to 10); items,
rows, pictures and mirroring (11 to 21); parts and markers (22 to 26); preview, publish,
settings and manual (27 to 31).

**G3 (2026-12-22): cases added and the cut.** Added after the owner's G2
answers (cases 22 to 26 and 29 gain these, see tests.md "G3 additions"): the
blank after the glossary is `addedBlank`; the colophon, contents and back
notes are never `chapterOpening`; the full-image page is `fullImagePage` only;
the tail after the last entry is `entriesChapter`; a `pageNumber` only in part
overrides counts as page numbers on (AC-4 × AC-12); the Defaults refuse the
four keys with `page.<key> can be set in a preset note only` (case 29); the
path of a header picture is classified like `marginIcon` (case 5, SCAR-033).
The tickets: T1 reads, refuses and models the keys (cases 1 to 3, the Defaults
half of 29, the refusal routes of 27); T2 draws slots, items, mirroring,
pictures, style and the warnings of pictures (4 in part, 5, 6, 8, 11 to 21, 28
without the part override); T3 the parts, their markers and the template rule
(4, 22 to 26, 28's part override, 6's markers); T4 Publish Game, the preview's
count, the hints, the manual and M24 (27 in part, 29, 31).
