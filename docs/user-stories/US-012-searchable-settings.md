# US-012 — Find RPG Publisher settings in Obsidian

**Status:** Done (2026-12-12, G5, #35–#39), released in 1.2.0. Track the next Scorecard in [#16](https://github.com/JollyOrc/rpg-publisher/issues/16).

**As** an author **I want** to find a setting by name in Obsidian and edit
it in place **so that** I can change a book preset or a publishing default
without hunting through sections or saving a half-typed value.

For the first release carrying this story, replace US-007 AC-10 and the
layout, gear dialogs and save timing in US-004 AC-1–3 as specified below.
US-004 AC-4 and the existing rules for each field still apply. The native
layout replaces collapsible sections. Command dialogs, the Book style
panel, file formats, import and publishing rules stay as they are.

## Acceptance criteria

1. **AC-1 — Compatibility.** Set the desktop manifest minimum to 1.13.0.
   On release the new versions.json entry and packaged manifest agree.
   The 1.1.1 entry stays at 1.7.2. No fallback tab. One registered RPG
   Publisher tab supplies getSettingDefinitions(). Remove the four
   prefer-setting-definitions warnings and both deprecated setWarning
   calls in Compile and Cards using setDestructive. No lint suppression.
2. **AC-2 — Find and return.** Keep Help, Copy debug info and About with
   its import record, then Compile, Book, Cards, Publish and Advanced in
   order. Use native groups, sub-pages for gear options and lists for
   presets and rules. Every existing user-facing setting has a searchable
   name, including custom rows. Searching for “Release book name” reaches
   the Publish field. Searching for a nested size setting reaches its
   actual editor. Back returns to the parent. Each of the three “More
   options” links lands at its own part, also on a second visit.
3. **AC-3 — Editing.** For single-line fields currently committed on
   Enter or blur in all four parts, typing a, ab, abc changes the draft
   only. Enter saves abc once. A subsequent blur adds no write. Tab or
   closing settings with a new valid draft commits it once. Enter during
   text composition does not confirm. Preserve field-specific validation,
   warnings and folder suggestions. Toggles and selections still apply
   immediately. Use a named render row where native persistence would
   commit too soon. Preview changes must leave focus and caret intact.
4. **AC-4 — Publish and Advanced.** Keep both folder fields, all four
   US-006 AC-2 templates with allowed placeholders, live examples and
   individual resets, replacement confirmation and debug logging.
   In Release book name, `<preset> - <title>` previews
   `A5 Lantern Print - Lantern Coast.pdf` before commit. Enter, then
   replace it with `<deck>`. Show the reason beside the field and retain
   the last valid template on blur. Reset restores the default example
   `Lantern Coast 1.2.0 - A5 Lantern Print.pdf`. Empty Vault copy folder
   still uses Compile output. Empty Publish folder still requires a game
   override. Editing a path creates no files. Switching debug logging on
   and back off affects the running parts and survives reopening.
5. **AC-5 — Compile.** Retain Compile, Maps, Headings and Entry data,
   including the detailed options. Change the output folder from Export
   to Proofs. The resolved path follows the draft, the stored folder
   changes only on commit and the next compile uses Proofs. A cancelled
   Headings reset leaves both Headings and Maps untouched.
6. **AC-6 — Cards.** Retain Output, Which note is which card, Note
   properties, Page and text size, Titles and Ready / Not ready. Surface
   the first problem and provide a route to it. Keep grid and scheme
   feedback current. Add a rule, choose a kind before entering a folder,
   then commit Spells. No empty rule is stored. Add Items, remove Spells
   and edit the remaining rule. Only Items changes. Retain the existing
   priority, missing-folder warning and size options on their sub-pages.
7. **AC-7 — Book.** Retain Page, Text, Book, Presets, Export and Cover.
   Keep the preset groups, actions and details, including errors. Switch
   from preset A to B while fonts load. The active marker, details and
   style panel agree on B after loading. Returning from details or editing
   a preset note and reopening shows current values. Viewing details
   writes no preset. Keep editing in the preset note where required.
8. **AC-8 — Safe changes.** Keep section resets scoped and Cancel first.
   Escape or accepting the default leaves data unchanged. Confirming a
   Cards Titles reset leaves Output untouched. Preserve keyboard access
   to actions and existing confirmations. A refresh or a late callback
   after leaving a page cannot restore an older draft or duplicate rows.
9. **AC-9 — One store.** Opening settings on existing 1.1.1 data requires
   no migration. Saving Publish then Cards before the first write finishes
   retains both changes, the import record and unrelated keys. A failed
   save reports the failure and leaves the next save usable. Reopen after
   restart to verify the persisted values, including confirmReplace off.
10. **AC-10 — Verify the migration.** Map each former field and action to
    its new location and check parity against 60bf5a8. Replace obsolete
    source checks with behaviour checks and retain coverage for shared
    Book rows. Run the full project gate. Check search, navigation, focus,
    visible errors and persistence in a fresh desktop vault with invented
    data. Record the app version and results. Update the manual, minimum
    version documentation and architecture warning list before release.

## Tickets

- #35 — Build the searchable settings tab with Publish and Advanced
- #36 — Make Compile settings and map options searchable
- #37 — Make Cards settings, title sizes and folder rules searchable
- #38 — Make Book settings, presets and font options searchable
- #39 — Verify all settings, compatibility and documentation

## Delivery order

Publish and Advanced with the shell, then Compile, Cards and Book, then
the full check. Keep unfinished parts reachable between changes. No
intermediate release. Each manual check gets its own short file.
