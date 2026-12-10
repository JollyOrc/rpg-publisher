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
