# US-053 — Keep-together, reliably: marker fixes, the section note's `typst-keep`, kept callout types (issue #100, story B follow-up)

**Status:** Done (0.27.0, 2026-12-08; M46 + book run passed on `0.27.0-m46.1` with Vault Compiler `0.29.0-m46.1`)
**Introduced:** 0.27.0
**Implemented:** 0.27.0 (#229–#233, release commit `425a615`, tag `0.27.0`)
**Amended:** 2026-12-08 AC-7b (#235: unneeded breaks removed; release 0.27.2)
**Amended:** 2026-12-17 AC-19 (RPG Publisher #96: a kept heading is in the contents)
**Amends:** US-052 (keep-together; AC-2, AC-4, AC-5, AC-6, AC-7 corrected — see "What changes in US-052")
**Extends:** US-051 (the `o2t-break` block pattern), US-016 (callout styles in presets)
**Partner:** Obsidian Vault Compiler US-9.9 writes the `o2t-keep` block of every note with `typst-keep: true` into the compiled note. VC 0.29.0 needs O2T 0.27.0: O2T 0.26.0 prints the block as an empty code block (measured 2026-12-08).
**Control project:** Jeeves vault `Projects/Obsidian2Typst/Page Breaks and Structure Questions.md` (§ "Story B follow-up", F-Q1…F-Q4, G0 brief and answers 2026-12-08)

---

## Story

**As an** author whose book has skills with an illustrated example, each skill in its own note (invented notes in tests),
**I want** keep-together to work wherever I write it, to switch it on for a whole note in the note's properties, and to have every callout of a chosen type kept whole by the preset,
**so that** a skill and its example are never torn apart, on single pages or on facing-page spreads.

Terms used here:

- **Marker line** — a line whose only content (after trim) is `%% keep %%` or `%% /keep %%` (inner text trimmed, case ignored). Other `%% … %%` lines are **not** marker lines (owner G-1, 2026-12-08).
- **The key** — the top-level property `typst-keep` of a note's frontmatter, YAML boolean (Obsidian checkbox). `true` = keep; `false`, empty or absent = nothing.
- **The block** — the fenced code block ` ```o2t-keep ` with an empty body, which Vault Compiler US-9.9 writes at the very top of every note with `typst-keep: true` in the compiled note, before the heading it injects (the `o2t-break` placement, VC `compiler.ts`). The format is owned here (SCAR-040).
- **Kept callout type** — a callout style whose preset field `keep` is `true` (`callouts.<style>.keep`, US-016 AC-7 group).
- **Spread** — on facing pages odd pages are right-hand pages (`to: "odd"`, `breaks.ts`), so the spreads are page 1 alone, then {2, 3}, {4, 5} …: spread number `floor(p / 2)`.

Measured at G0 (2026-12-08, Typst 0.14.2, scratch `Gits/scratch/us053-g0/`, `Gits/scratch/o2t-keep-probe-2026-12-08/`; details in `docs/state/30_scar_checks.md`):

- A marker line directly under a paragraph, list item, table row or quote line joins that block (the block comment rule has no `alt`): no region. In the author's book all 4 marker lines are placed so (counts only).
- With facing pages off, a heading before an unbreakable region stays on the old page when the region moves (5 of 5 filler lengths); the heading inside the wrapper moves with it, its label, outline entry and links intact.
- `keepTooLongLines` counts spreads as `ceil(p / 2)` and the forced break is `pagebreak(weak: true)`: a region from a right page onto the next left page (a page turn) passes, one on a true spread is pushed.
- One break-before round is not enough: with 10 / 50 / 200 kept regions, the second round finds 1 / 8 / 33 regions newly crossing because of earlier breaks; the corrected loop settles in 3 compiles at every N tried. No Typst convergence warning at any N.
- Nested heading keeps (`## A %% keep %%` … `### B %% keep %%`) lose the outer region silently; a heading keep inside a block keep likewise, with no `KEEP_NESTED`.

---

## Acceptance criteria

### A — Marker fixes (bug fixes of US-052)

- **AC-1 (a marker line ends the block above).** A marker line directly under a paragraph, list item, table row or quote/callout line (no blank line between) ends that block and is read as a marker at the top level. Example (`Sample Spell.md`):
  ```
  md : ![](assets/map.png) ⏎ %% keep %% ⏎ ⏎ #### Sample Failures ⏎ text ⏎ | Roll | Result | ⏎ |---|---| ⏎ | 2 | Fizzle | ⏎ %% /keep %%
  scan: one region, opener line 2, blocks = heading, paragraph, table; no warning
  ```
  Same for a list item (`- one ⏎ %% /keep %%` → region closes, no `KEEP_IN_CONTAINER`) and a callout line (`> [!example] ⏎ > body ⏎ %% /keep %%` → the callout ends, the region closes). A marker line indented as a list continuation (`- one ⏎   %% /keep %%`) or prefixed `> ` stays inside its container → AC-4.

- **AC-2 (other comment lines are unchanged).** A `%% … %%` line that is not a marker line behaves as in 0.26.0: `Line one ⏎ %% todo %% ⏎ Line two` is one paragraph with the comment dropped (`COMMENT_DROPPED` counted as today); the Typst is byte-identical to 0.26.0.

- **AC-3 (a marker inside a line of text).** A keep marker that is not alone on its line at the top level (`Some text %% keep %% more text.`, also in a table cell or a footnote) is not read and not printed, and warns once `KEEP_NOT_ALONE` at its line — `A %% keep %% marker must stand on its own line; not read and not printed`; it is not counted in `COMMENT_DROPPED`. Not inside code spans, fences, math or after `\%%` (literal text, unchanged). A marker at the end of a heading line is the heading marker (US-052 AC-2), never `KEEP_NOT_ALONE`. Exact warning list for `Some text %% keep %% more text.`: `[KEEP_NOT_ALONE@1]`.

- **AC-4 (container message names lists).** `KEEP_IN_CONTAINER` (US-052 AC-7) reads `%% keep %% inside a list, quote or callout; not read and not printed`, written by one function for every place that warns it. The rule is unchanged.

- **AC-5 (the heading is inside its region).** A heading-attached region (US-052 AC-2, AC-8 below, AC-11 below) wraps the heading itself with its blocks: the heading moves with the region. Example (facing pages off):
  ```
  md : ### Sample Skill %% keep %% ⏎ Text. ⏎ > [!example] ⏎ > ![500](assets/map.png) ⏎ > More.
  typ: #block(breakable: o2t-keep-dropped.contains(1), width: 100%)[ ⏎ #context [#metadata((line: 1, …)) <o2t-keep-start>] ⏎ === Sample Skill <h-sample-skill> ⏎ ⏎ Text. ⏎ ⏎ #callout(…) ⏎ #context [#metadata(…) <o2t-keep-end>] ⏎ ]
  ```
  Amended at G4 #232 (2026-12-08): the start and end records are the wrapper's first and last lines. Written outside it (as in 0.26.0 and the first version of this example) the start record stayed on the page before when the block moved, the end record was pushed onto the next page after a full one, and their own lines took space — a false `KEEP_TOO_LONG` (measured: region on p. 3, records p. 2 and p. 4).
  In the PDF, "Sample Skill", "Text." and the picture are on one page; links to `<h-sample-skill>` and the outline entry work. Break lines of the heading (US-025, US-051) stay **before** the wrapper. Contents lines (US-027) and running headers read the heading as before.

- **AC-6 (nested keeps: the outer wins).** Any keep that opens inside an open region — a heading marker, a block marker, an `o2t-keep` block, a kept callout — is ignored with one `KEEP_NESTED` at its line (owner G-2, 2026-12-08); the outer region is kept whole. Examples: `## A %% keep %%` … `### B %% keep %%` … `## C` → one region A (from `## A` to before `## C`), `KEEP_NESTED@<B's line>`; block `%% keep %%` … `### B %% keep %%` … `%% /keep %%` → one region (the block), `KEEP_NESTED@<B's line>`. A heading keep of equal or higher level closes the open heading region first and is not nested (`## A %% keep %%` … `## B %% keep %%` → two regions). A kept callout inside a region is not a separate region and gives **no** warning (a preset rule, not a writer's mark).

- **AC-7 (spreads counted right, settled in passes).** On facing pages a region crosses when `floor(start / 2) ≠ floor(end / 2)`. A crossing region gets a forced break to the next left page: `#if o2t-keep-break-before.contains(L) [#pagebreak(to: "even", weak: true)]`. After each re-compile, regions newly crossing get their break too; passes repeat until no new crossing, at most **10** passes (G0: 3 at N = 10…200; 5 until 0.27.1, raised by the AC-7b amendment — the book needs 7, measured 2026-12-08). A region that still crosses after its break is too long: its keep rule is dropped (break removed, `o2t-keep-dropped`), `KEEP_TOO_LONG` at its opener line, and the passes go on. Regions still newly crossing after pass 10 warn `KEEP_NOT_SETTLED` at their opener line — `The keep-together region from line L could not be placed within 10 passes; it may be split` — and stay as compiled. Without facing pages: crossing = start page ≠ end page; one drop re-compile as 0.26.0, then the same pass loop for regions shifted by drops. The compile notice continues the counter (US-049). Examples: spans (2→3) pass, (3→4) cross; (1→2) cross. The line lists are valid Typst arrays for any count: one entry is written `(3,)` and none `()` (measured 2026-12-08 at G2: 0.26.0 writes `(3)`, an integer, and the re-compile fails with `type integer has no method contains` — the export then silently keeps the first result; at G4 #232: 0.26.0's empty `(:)` is a dictionary and fails the same way). A re-compile that fails keeps the previous result and warns `KEEP_RECOMPILE_FAILED` with Typst's message (rule 8: never silently).

- **AC-7b (a break that is no longer needed is taken out; amendment 2026-12-08, #235).** On facing pages the passes of AC-7 also remove a forced break that an earlier change has made unneeded, so no right-hand page stays empty before a region that fits its spread. Measured (2026-12-08, the author's book export with O2T 0.27.1, Typst 0.14.2 CLI with the book's fonts): 10 breaks were decided, 4 of them unneeded, each leaving a right-hand page empty (printed pages 90, 104, 110, 112); each, removed alone, gave a region on one spread. Cause: a pass adds the breaks of every crossing region, all measured on the same layout; a break moves the text after it, so the crossings measured further on in the same stretch are stale, and no break was ever checked again.
  - **Records.** Before each region's break line a pre record is written: `#context [#metadata((line: L, page: here().page(), y: …, em: …, top: …, bottom: …)) <o2t-keep-pre>]` — where the text before the region ends (points from the page top), the text size, and the page's text area (top and bottom margin; `auto` = Typst's 2.5 / 21 of the shorter side). Measured at G4 (2026-12-08): in context Typst gives a set margin as a relative length (`0% + 59.53pt`), so a `length`-only test reads every set margin as `auto`; the margin is read as length + ratio × page height. The same flaw was in `o2t-keep-over` since 0.27.0 (its bottom read 18.33 mm instead of the set 25 mm on A5, so a region had to run 6.7 mm past the foot before `over` showed); both now share one margin reader (SCAR-017). The start and end records gain `y`. Measured 2026-12-08: the pre record takes no space (the region's start is unchanged with and without it, the book's 180 records included); without a break it reads the region's own start, after a break it reads the end of the text before, without the gap to the region.
  - **Fit test.** A break of region L is *unneeded* when the region already sits on a later page than its pre record (`start.page > pre.page`) and `h + 1.2 em ≤ room`, where `y0 = pre.y + 1.2 em` (the gap before the region), `h` = the region's height read from its start and end records (one page: `end.y − start.y`; over pages: `(bottom − start.y) + (end.y − top)` plus a full text area per page between), and `room = bottom − y0`, plus one full text area `bottom − top` when the pre page is even (a left page: the right page of its spread follows). The `1.2 em` slack covers the gap and the lines a split moves; a wrong guess costs one pass (pinning below).
  - **One change per stretch.** A forced break starts its region on a left page, so the layout after an unchanged break does not depend on the text before it. In one pass the regions are walked in line order; a removal is made only when no other change (a break added, removed or dropped) lies between the last unchanged break (or the document start) and the region. Breaks are still added for every fresh crossing at once, as in AC-7; a stale one is found and removed in a later pass.
  - **Pinning.** A region whose break was removed and which then crosses gets its break back and keeps it for the rest of the export (never removed again). This is not too long (it crossed without its break) and not `KEEP_NOT_SETTLED` unless it happens in the last pass.
  - **End.** Passes repeat until no break is added, dropped or removed, at most **10** re-compiles as in AC-7. Measured at the G5 book run (2026-12-08): with 5 the run ended while one unneeded break still waited its turn (one change per stretch) and left printed page 108 empty; replayed offline, its removal comes at compile 7 (owner: "raise the limit to 10"). A re-compile that crashes keeps the last good result with `KEEP_RECOMPILE_FAILED` (AC-7). An unneeded break still in place after the last pass stays without a warning: the layout is correct, it only leaves a page empty. *(Jeeves's default — open for the owner.)*
  - **Examples** (A5 page 216 mm, margins top 23 mm, bottom 28 mm: text area `top = 65.20 pt`, `bottom = 532.91 pt`, `bottom − top = 467.72 pt`; body text 10 pt):
    - pre on p. 96 (even) at `y = 381.46`, start p. 98 at `65.20`, end p. 98 at `207.73` → `h = 142.54`, `y0 = 393.46`, `room = 139.45 + 467.72 = 607.17`, `142.54 + 12 ≤ 607.17` → **removed**; without the break the region runs 96 → 97, one spread (measured).
    - pre on p. 65 (odd) at `y = 486.57`, start p. 66 at `65.20`, end p. 66 at `183.21` → `h = 118.01`, `room = 532.91 − 498.57 = 34.34` → **kept**; without it the region runs 65 → 66 and crosses (measured).
    - pre on p. 40 (even) at `y = 400`, region `h = 620` → `room = 532.91 − 412 + 467.72 = 588.63`, `632 > 588.63` → **kept**.
    - pre on p. 40 at `y = 400`, start on p. 40 (the break did nothing) → **not a candidate** (`start.page = pre.page`).
    - Two candidates in a row, both pass the fit test, no unchanged break between them → only the first is removed in this pass; the second is tested again on the next layout.
  - **Not changed.** Without facing pages there are no breaks (the region's wrapper is unbreakable; AC-7). The drop of a too-long region is exact: with its break the region starts at the top of a left page, whatever comes before. The decision moves out of the plugin's export run into `src/core/compile/settle.ts` as one pure function per pass (SCAR-031).

- **AC-8 (a page break inside a region).** A heading inside a region whose US-025 level rule or `o2t-break` block asks for a break cannot break there (a page break inside a block is a compile error, #100 G0): the break is dropped with one `KEEP_BREAK_DROPPED` at the heading's line — `A page break inside a keep-together region is dropped`. A region whose blocks include an `o2t-entry` block (US-030/031 entry layouts) is not kept: rule dropped before compile, one `KEEP_BREAK_DROPPED` at the opener line — `A creature entry inside a keep-together region; the keep rule is dropped`. An empty region (a heading keep followed at once by a heading of equal or higher level) is dropped silently as today.

### B — The section note's `typst-keep` (the `o2t-keep` block)

- **AC-9 (the block is read and never printed).** A top-level ` ```o2t-keep ` block with an empty or whitespace-only body makes the **next top-level heading** a heading-attached keep, exactly as `### Heading %% keep %%` would (US-052 AC-2 with AC-5 and AC-6 above). The block leaves no trace in the output. One reader: the keep marker module (SCAR-039). Example (compiled note as VC writes it; `Sample Skill` is an invented skill note with `typst-keep: true`):
  ````
  md : ```o2t-keep ⏎ ``` ⏎ ⏎ ###### Sample Skill ⏎ ```o2t-details ⏎ time: turn ⏎ ``` ⏎ Text. ⏎ > [!example] ⏎ > ![500](assets/map.png) ⏎ ⏎ ###### Next Skill
  typ: <o2t-keep-start> ⏎ #block(…)[ ⏎ ====== Sample Skill … ⏎ #o2t-details(…) ⏎ Text. ⏎ #callout(…) ⏎ ] ⏎ <o2t-keep-end> ⏎ ====== Next Skill …
  ````
  A block with both `o2t-break` and `o2t-keep` before one heading: the break goes before the wrapper, the keep wraps heading and section (order of the two blocks does not matter). Two `o2t-keep` blocks before one heading: one region, no warning. A block before a heading that also has `%% keep %%`: one region, no warning.

- **AC-10 (block edge cases).** A non-empty body (`keep: no`) → block dropped, one `KEEP_BLOCK_INVALID` at its first line — `The o2t-keep block must be empty; the block is dropped`. No top-level heading after it → dropped, `KEEP_NO_HEADING` at its line — `An o2t-keep block with no heading after it; the block is dropped`. Inside a list, quote or callout (any depth) → `KEEP_IN_CONTAINER` (AC-4 text). Inside an open region → AC-6.

- **AC-11 (the exported note's own key).** A note exported directly whose frontmatter has `typst-keep: true` keeps its first top-level heading's section (read from the note's text at export start, never from Obsidian's metadata cache — SCAR-022, the US-051 AC-7 pattern; the frontmatter is not printed). `false`, empty or absent: nothing. Any other value refuses the export like US-051 AC-7: `the property typst-keep must be true or false`. A note with the key **and** an `o2t-keep` block before its first heading gives one region. The look-alike `typst-keep: true` inside a code block or later in the text is not read (SCAR-034).

### C — Kept callout types (preset)

- **AC-12 (the preset field).** A callout style in a preset note (`callouts.<style>`, US-016 AC-7) takes `keep: true | false`. Absent = inherit along the existing style chain (the style, its built-in, `callouts.default`, the built-in default = `false`). A non-boolean (`"true"`, `1`, `null`, a list) is a preset problem at path `callouts.<style>.keep` — `callouts.<style>.keep must be true or false` — and the field is ignored. Aliases resolve as for the look (an alias of `example` uses `example`'s `keep`). `callouts.default.keep: true` keeps every callout whose own style does not say `false`.

- **AC-13 (every top-level callout of a kept type is a region).** Each top-level callout whose resolved style has `keep: true` is one keep region, opener line = the callout's first line, with the same page/spread, too-long and settle rules as AC-7. Example (preset `callouts: {example: {keep: true}}`, facing pages off):
  ```
  md : > [!example] Sample ⏎ > ![500](assets/map.png) ⏎ > Between. ⏎ > ![500](assets/wide.png)
  typ: <o2t-keep-start line 1> ⏎ #block(breakable: o2t-keep-dropped.contains(1), width: 100%)[ ⏎ #callout("example", …)[…] ⏎ ] ⏎ <o2t-keep-end>
  ```
  The callout's own `breakable: true` stays (it breaks only when the rule is dropped). A callout inside a list, quote or another callout is not kept and gives no warning (a break cannot happen inside a container; the manual says so). A callout inside a keep region: AC-6. A callout inside an entry layout is not kept. The too-long warning reads `The keep-together region from line L runs over one page (or spread); the keep rule is dropped` for callouts as for markers.

- **AC-14 (byte-identical without the field).** A preset with no `keep` field anywhere converts byte-identically to 0.26.0 (the callout style dictionary in the Typst gains no field); the editor of preset notes (US-045) keeps `keep` lines unchanged.

### D — All of it

- **AC-15 (content reaches the PDF).** For each source of a region (marker, heading marker, `o2t-keep` block, own key, kept callout) an integration test checks in the PDF that every word of the region and each of its pictures is printed, and that the region's first and last line share one page (facing off) or one spread (facing on). A too-long region prints all its text across pages (no clipped content).

- **AC-16 (preview parity).** The preview builds from the written final `.typ` (US-052 AC-9): same regions, same breaks, same warnings, including `KEEP_NOT_ALONE`, `KEEP_NESTED`, `KEEP_BREAK_DROPPED`, `KEEP_TOO_LONG`, `KEEP_NOT_SETTLED` for kept callouts.

- **AC-17 (nothing else changes).** A note with no marker line, no `o2t-keep` block, no `typst-keep` key and a preset with no `keep` field converts byte-identically to 0.26.0, checked over the golden/integration corpus in two fresh processes. Internal keeps (statblocks, lists ≤ 10 items) are unchanged.

- **AC-18 (the blocks in Obsidian's reading view).** The plugin registers code-block processors for `o2t-keep` and `o2t-break` that render a small muted line — `keep together` / `break before: right` (the block's rule) — instead of a raw code block, so the compiled note reads cleanly in Obsidian (SCAR-046: the compiled note is a second form; read 2026-12-08: today only `o2t-entry` and `o2t-details` have processors, `main.ts`). *(Jeeves's default — open for the owner.)*

- **AC-19 (a kept heading is a heading of the book: contents, bookmark, running header; amendment 2026-12-17, RPG Publisher #96).** A heading inside a keep region — from a heading marker (AC-5), block markers, the `o2t-keep` block (AC-9, the note's `typst-keep`, compiled or exported directly) — is a top-level heading, not a nested one. Written inside the wrapper it is the same Typst line as without the marker: with the contents on (US-027) a numbered `=` heading, listed in the contents at its level and depth rule, with its number, its link and its bookmark; the running header (US-019) reads it as before; book matter (US-022 AC-4) keeps its unnumbered form. The unlisted `#heading(level: n, outlined: false, bookmarked: true)[…]` of US-027 AC-3 stays for headings in a callout, quote or list item, also when they stand inside a region. Example (contents on, depth 1):
  ```
  md : # Alpha ⏎ Text. ⏎ # Tides %% keep %% ⏎ Text. ⏎ # Beta ⏎ Text.
  typ: the heading line is `= Tides <h-tides>`, as for the same note without the marker
  pdf: the contents list `1 Alpha`, `2 Tides`, `3 Beta`; the bookmarks `1 Alpha`, `2 Tides`, `3 Beta`
  ```
  Measured 2026-12-17 (issue #96; Typst 0.14.2, bundled fonts): before the fix the Typst line was `#heading(level: 1, outlined: false, bookmarked: true)[Tides] <h-tides>` — number and bookmark kept, no contents line, no warning — at levels 1, 2 and 3, for each source of a region, with facing pages on and off; cause: the region's blocks were written as nested blocks (`renderBlocks(…, nested: true)`), which the contents rule of US-027 AC-3 reads as "inside a callout, quote or list item". The same defect, in the code since the wrapper was written (Obsidian2Typst `e154c33`, 0.26.0, 2026-12-06), also left a sub-heading of a kept section unlisted and a printed colophon or glossary heading inside a region numbered. Not changed: a region with the contents off (the line was already `=`); a heading in a callout, quote or list item.

---

## What changes in US-052

- AC-2: "keeps the heading" now holds in the PDF (AC-5); nested heading keeps follow AC-6.
- AC-4: spreads are `floor(p / 2)`; the forced break goes to the next left page; passes per AC-7.
- AC-5: too-long detection runs inside the pass loop (AC-7); `KEEP_NOT_SETTLED` is new; a one-entry list is a valid array; a failed re-compile warns.
- AC-6: `KEEP_NESTED` for every kind of opener (AC-6).
- AC-7: message text (AC-4).

---

## Notes

- New warning codes `KEEP_NOT_ALONE`, `KEEP_NOT_SETTLED`, `KEEP_RECOMPILE_FAILED`, `KEEP_BREAK_DROPPED`, `KEEP_BLOCK_INVALID`, `KEEP_NO_HEADING` are registered `reserved` in `docs/technical/warning-codes.md` at G3, `active` with the code.
- The marker line rule (AC-1) checks the inner text inside the block rule itself, so only marker lines interrupt (`alt: paragraph, reference, blockquote, list`; `blockquote` also ends tables in markdown-it 15.0.3, read in its source and measured on four neighbours at G0; fence close, `---`, footnote definition and HTML block neighbours are tested at G2, not measured yet).
- Not measured, to be measured at G2/G4: how the real book's illustrated examples fit an A5 spread; footnotes and floating images inside a kept region; the preview of a kept callout's too-long case.
- Real names stay in the control note; this story, tests and fixtures use invented names (SCAR-035).
- Release 0.27.0 (minor: new features + fixes). Manual: `manual/` keep section (marker lines, `typst-keep`, callout `keep`, containers, spreads).

---

## Related tickets

- #229 — marker lines end the block above; KEEP_NOT_ALONE; container message; outer keep wins (AC-1 … AC-4, AC-6)
- #230 — regions: heading inside, breaks/entries inside, the `o2t-keep` block, the exported note's own `typst-keep` (AC-5, AC-8 … AC-11)
- #231 — kept callout types: preset `callouts.<style>.keep` (AC-12 … AC-14)
- #232 — spreads counted right, settle passes, valid one-entry lists, failed re-compile warned (AC-7, AC-16)
- #233 — reading-view lines, whole-story checks, manual (AC-15, AC-17, AC-18)
- #235 — a break that is no longer needed is taken out (AC-7b, amendment 2026-12-08)

Order: #229 → #230 → #231; #232 alongside; #233 last. Partner tickets: Vault Compiler #156 → #157 → #158.
