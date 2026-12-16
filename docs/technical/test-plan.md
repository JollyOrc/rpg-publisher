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
