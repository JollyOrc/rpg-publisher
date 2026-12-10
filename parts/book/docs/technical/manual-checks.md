# Manual checks

> What only a real Obsidian can show. The automated tests use fakes or the
> compiler in Node and do not replace these. Keep this index coherent with
> `tests.md` (section "Manual smoke tests") and the user stories.

Each check is a file of its own in [`manual-checks/`](manual-checks/), so it
can be handed over, run and recorded on its own (SCAR-029). A check names the
build version it expects, where it runs, what the developer prepares, its
steps and how it is recorded. A new check gets the next number, a file
`MNN.md` and a row here.

| Check | Title | Covers |
|-------|-------|--------|
| [M1](manual-checks/M01.md) | Compiler worker in Obsidian | US-007 AC-3, AC-3b, AC-9, AC-12 |
| [M2](manual-checks/M02.md) | Presets, the settings tab and the style panel in Obsidian | US-008 AC-1, AC-3, AC-4, AC-5, AC-6, AC-8, AC-13, AC-16, AC-18; US-009 AC-11 to AC-13; US-012 AC-1 to AC-9, AC-11 to AC-15 |
| [M3](manual-checks/M03.md) | Export current note end to end | US-008 AC-9, AC-11, AC-12, AC-15, US-007 AC-1, AC-6 |
| [M4](manual-checks/M04.md) | The cover in the PDF | US-011 AC-2 to AC-9, US-007 AC-7 |
| [M5](manual-checks/M05.md) | Fonts from the vault, in the settings tab and in the PDF | US-010 AC-3 to AC-6, AC-8, US-007 AC-7 |
| [M6](manual-checks/M06.md) | Callouts in the PDF and the preview | US-016 AC-1, AC-13 to AC-16 |
| [M7](manual-checks/M07.md) | Glossary terms in the PDF and the preview | US-017 AC-4, AC-10 to AC-14 |
| [M8](manual-checks/M08.md) | Folios and running headers | US-019 AC-2, AC-4, AC-5, AC-9 to AC-11 |
| [M9](manual-checks/M09.md) | Page numbers for internal links | US-018 AC-4, AC-5, AC-7 to AC-9 |
| [M10](manual-checks/M10.md) | Ribbon and note menus | US-020 AC-3, AC-5 to AC-10 |
| [M11](manual-checks/M11.md) | Preset groups and the details pop-up | US-021 AC-3 to AC-11 |
| [M12](manual-checks/M12.md) | Heading and image menus that change the active preset | US-022 AC-1, AC-3, AC-5 to AC-12 |
| [M13](manual-checks/M13.md) | A template that styles the document: A5 MU Print | US-023 AC-1, AC-3, AC-5, AC-7, AC-11 |
| [M14](manual-checks/M14.md) | The sample vault in the exports | US-024 AC-8; US-007 AC-6, US-011, US-017 AC-13, US-018 AC-9, US-019 AC-11 |
| [M15](manual-checks/M15.md) | Page breaks by heading level | US-025 AC-2, AC-5 to AC-7, AC-10 |
| [M16](manual-checks/M16.md) | Book parts and signatures | US-026 AC-3 to AC-6, AC-9, AC-10 |
| [M17](manual-checks/M17.md) | Table of contents | US-027 AC-2 to AC-8 |
| [M18](manual-checks/M18.md) | Images that stay with their text | US-028 AC-4 to AC-6, AC-9, AC-11, AC-13 |
| [M19](manual-checks/M19.md) | The settings screen of feature rows, and marked menu items | US-029 AC-1 to AC-12, AC-14 |
| [M20](manual-checks/M20.md) | A layout that settles | US-028 AC-14 to AC-17 (#116) |
| [M21](manual-checks/M21.md) | Statblocks and entry layouts in the PDF | US-030 AC-10 to AC-17; US-031 AC-5 to AC-10; US-032 AC-5, AC-8; US-033 AC-1, AC-6, AC-7, AC-9, AC-11 |
| [M22](manual-checks/M22.md) | The statblock in Obsidian and its API | US-035 AC-1 to AC-9, AC-11 |
| [M23](manual-checks/M23.md) | The encounter sheet printed at 100 % | US-036 AC-3, AC-5 to AC-8, AC-10 |
| [M24](manual-checks/M24.md) | The print checks: low resolution and wide word gaps | US-034 AC-1 to AC-8 |
| [M25](manual-checks/M25.md) | Entry layouts, second round: the wrap, grown and stacked illustrations, the quick reference | US-030 AC-16, AC-16a, AC-16b, AC-17; US-031 AC-7a, AC-7b, AC-9; US-032 AC-2, AC-4; US-033 AC-7, AC-9, AC-11; US-036 AC-6 (#139) |
| [M26](manual-checks/M26.md) | Facing pages open as spreads in your PDF viewers | US-037 AC-1, AC-2, AC-4 to AC-10 (#147) |
| [M27](manual-checks/M27.md) | Detail rows: the row under a heading, in the PDF and in Obsidian | US-038 AC-1, AC-3, AC-4, AC-6 to AC-10, AC-12, AC-14, AC-15 (#152) |
| [M28](manual-checks/M28.md) | Text beside a statblock: the paragraph continues below without a gap | US-030 AC-16c (#160, #164) |
| [M29](manual-checks/M29.md) | The statblock as Typst for another plugin: icons and fonts in a real compile | US-039 AC-3, AC-7, AC-8 (#165 to #167) |
| [M30](manual-checks/M30.md) | The ◆ marks of the statblock band (US-041): one line unchanged, a wrapped name with the marks level with its middle, a word too wide in the PDF and in the preview, the narrow pane | the test build `0.15.2-m30.1` of #171 and #172 installed in the scratch vault (passed 2026-11-16, build `0.15.2-m30.1`; part B not run) |
| [M31](manual-checks/M31.md) | Does the delete question start on Delete? Game Card Creator's F1 (Obsidian focuses the first focusable element after `onOpen`) measured in this plugin's `ConfirmModal`, by mouse and by keyboard | the released 0.15.2 in the scratch vault, two throwaway presets |
| [M32](manual-checks/M32.md) | A progress tab opened in the background 2 s into an export (focus, drawing, updates during the compile) and the whole export time in Obsidian, for US-042 AC-7 | the spike build `0.15.3-m32.1` in the scratch vault, the sample book and a short note |
| [M33](manual-checks/M33.md) | The export dialog, the progress tab, Cancel, every notice, Copy debug info and the section reset (US-042) | US-042 AC-15 (#181): the test build `0.16.0-m33.1` in the scratch vault, the preset `Minimal`, the sample book and a short note (passed 2026-11-18, build `0.16.0-m33.1`) |
| [M34](manual-checks/M34.md) | Prefilled encounter rows end to end: compile with the Vault Compiler, export, print and write on the page (US-043) | US-043 AC-7, AC-8, AC-12 (#186), with the Vault Compiler's M24 (#136): the test builds `0.17.0-m34.1` and `0.26.0-m24.1` in the scratch vault, the invented adventure `Encounters/`, the preset `A4 Encounter Sheets` (passed 2026-11-25) |
| [M35](manual-checks/M35.md) | The filled name band (US-044): reading view, a wrapped name, the export, a print at reading size, Game Card Creator creature cards with equal title bands | US-044 AC-6, AC-7, AC-9 (#190): the test build `0.18.0-m35.1` and Game Card Creator 0.7.0 in the scratch vault, the preset `M35 Band`, two invented creatures (passed 2026-11-26; step 6 corrected to Game Card Creator's documented creature rule) |
| [M36](manual-checks/M36.md) | A note names its preset and compile target (US-045, with the Vault Compiler's US-7.5): both menus, the properties they write, the compile, the preview and export of the compiled note, a wrong preset name | US-045 AC-2 to AC-6 (#194), with the Vault Compiler's M25 (#140): the test builds `0.19.0-m36.1` and `0.27.0-m25.1` in the scratch vault, the invented notes `M36/` (passed 2026-11-26; step 5's export cancelled by the owner) |
| [M37](manual-checks/M37.md) | A click on a line of the warnings note opens the note at that line; a missing note gives a notice (US-006 AC-2b) | US-006 AC-2b (#203, bug #202): the test build `0.19.1-m37.1` in the scratch vault (new place), the invented notes `M37/`, the existing `Book export warnings.md` (passed 2026-12-03) |
| [M38](manual-checks/M38.md) | A long image-heavy note exports in one worker: the progress up to 30, the time from the files, the result at reading size, a second export, the preview | US-028 AC-19, AC-20, AC-21 (#205 to #207; decision G, SCAR-045): the test build `0.20.0-m38.1` in the scratch vault, the invented note `M38/Settle 200.md` (seed 3, 200 images) |
| [M39](manual-checks/M39.md) | The run-on fallback tries down to minScale; `scale` = drawn; AC-7 from the drawn text end, in real Obsidian with the scratch vault's settings | US-047 amendment AC-17 to AC-19 (#211, SCAR-045): the test build `0.21.0-m39.1` in the scratch vault, the invented notes `M39/Beasts.md` + `M39/Beasts at 62.md`, the presets `M39 Entries` / `M39 Entries 62` (passed 2026-12-03; scratch vault restored 316/316) |
| [M40](manual-checks/M40.md) | Per-picture minScale: `min N%` / `kind <name>` in both reference forms on flow pictures and entry illustrations, `images.kinds` in a preset + the settings tab, `IMAGE_KIND_UNDEFINED`, preview = export | US-048 AC-1 to AC-15 (#211–#215, SCAR-045): the test build `0.22.0-m40.1` in the scratch vault, the invented notes `M40/Flow.md` + `M40/Beasts.md`, the presets `M40 Flow` / `M40 Entries` (passed 2026-12-04; scratch vault restored 316/316) |
| [M41](manual-checks/M41.md) | Retry unsettled images after a settled pinned compile: the notice sequence continuing past the settle loop, the kept result's `IMAGE_FIT_UNSETTLED` warnings unchanged in form, no change when nothing is unsettled, preview unaffected; the book run verifies the real trigger | US-049 AC-1 to AC-15 (#216–#218, SCAR-045): the test build `0.23.0-m41.1` in the scratch vault (316 files), the staging kit `Gits/scratch/m41/`, and the book run in the Rules vault (passed 2026-12-04: IMAGE_FIT_UNSETTLED 12 → 3; scratch vault restored 316/316) |
| [M42](manual-checks/M42.md) | Heading paths in links and quoted headings: path links A–E land on the intended heading in the PDF (incl. a quoted target), F unresolved; quoted and callout headings printed as before and out of `HEADING_LEVEL_SKIPPED`; the book run verifies the 6 formerly dead links | US-050 AC-1 to AC-9 (#219–#221, SCAR-045): the test build `0.24.0-m42.1` in the scratch vault (316 files + the invented note `M42/Heading paths.md`), and the book run in the Rules vault (passed 2026-12-04: LINK_UNRESOLVED 6 → 0, HEADING_LEVEL_SKIPPED 1 → 0) |
| [M43](manual-checks/M43.md) | Section break from the note frontmatter: the typst-break property and an o2t-break block move their heading in the exported PDF (measured: p. 1 intro only, p. 2 First section via the left property, p. 3 Second section via the page block), an invalid block warns once; the book run must show no change | US-051 AC-1 to AC-8 (#222–#224, SCAR-045): the test build `0.25.0-m43.1` in the scratch vault (316 files + the invented note `M43/Section break.md`), and the book run in the Rules vault (prepared 2026-12-05) |
| [M44](manual-checks/M44.md) | Vault Compiler carries typst-break: the compiled book holds the o2t-break block before the section heading, and the O2T export opens the section on the next right page (measured: 3 pages, p. 2 blank folio only) | US-9.8 AC-1 to AC-6 (#153–#155, SCAR-045): the VC test build `0.28.0-m44.1` + O2T `0.25.0-m43.1` in the scratch vault, invented notes `M44/Book.md` + `M44/Section.md` (prepared 2026-12-05) |
| [M45](manual-checks/M45.md) | Keep-together markers move their region as one piece in the exported PDF; no trace of the markers; book run unchanged (measured offline: 3 pages, region unsplit on p. 2) | US-052 AC-1 to AC-10 (#225–#228, SCAR-045): the test build `0.26.0-m45.1` in the scratch vault, invented note `M45/Keep together.md` (prepared 2026-12-06) |
| [M46](manual-checks/M46.md) | Keep-together, reliably: every source (marker line, heading marker, `o2t-keep` block, `typst-keep`, kept callout type) keeps its passage on one page/spread in the PDF; reading-view line; Vault Compiler pair; book run | US-053 AC-1 to AC-18 (#229–#233, SCAR-045) + Vault Compiler US-9.9; passed 2026-12-08 on `0.27.0-m46.1` (with the book run) |
| [M47](manual-checks/M47.md) | Size-only alt text (`![300](…)`, sized embeds after the Vault Compiler) prints at its size with no caption; `typst-` keys not in entry blocks; book run | US-003 AC-1b amendment (#234) + Vault Compiler US-9.1 AC-4 amendment (#159); passed 2026-12-08 on `0.27.1-m47.1` (with the book run) |
| [M48](manual-checks/M48.md) | A kept passage whose break an earlier break made unnecessary leaves no right-hand page empty; book run loses its empty pages before kept skills | US-053 AC-7b (#235); prepared 2026-12-08 on `0.27.2-m48.1` |
| [M49](manual-checks/M49.md) | Every link to a duplicated heading text gets a path that fits only its target (Vault Compiler); no `LINK_AMBIGUOUS`; links land right in Obsidian and the PDF; book run | Vault Compiler US-2.3 AC-6 amendment (#161, #117) with 0.27.2; passed 2026-12-10 on Vault Compiler `0.30.0-m49.1` (second run; the first compiled with "Normalise headings" off) with the book run (`LINK_AMBIGUOUS` 23 → 1) |
