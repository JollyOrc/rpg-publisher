# US-052 — Keep-together: `%% keep %%` blocks and heading-attached keep (issue #100, story B)

**Status:** Done (0.26.0, 2026-12-06; M45 + book run passed on `0.26.0-m45.3`)
**Introduced:** 0.26.0
**Implemented:** 0.26.0 (#225–#228, release commit `409c3b5`, tag `0.26.0`)
**Extends:** US-025/US-051 (break lines); US-031 (internal keeps: statblocks, lists ≤ 10 items)
**Control project:** Jeeves vault `Projects/Obsidian2Typst/Page Breaks and Structure Questions.md` (issue #100, story B; G0 closed 2026-12-06)

---

## Story

**As an** author whose book has a passage that must stay together — a skill with its illustrated example (invented notes in tests),
**I want** to mark a block, or a whole heading section, as keep-together with an invisible `%%` comment,
**so that** the passage moves to the next page (or spread, on facing pages) as one piece instead of being split.

Terms used here:

- **The block markers** — `%% keep %%` on its own line opens a keep region, `%% /keep %%` on its own line closes it. Everything between (exclusive of the markers) is kept together. The markers are never printed.
- **The heading marker** — `%% keep %%` at the end of a heading line (`## Heading %% keep %%`) keeps the heading and everything up to the next heading of the same or higher level, sub-headings included.
- **Kept together** — one page; on facing pages (`facingPages: true`) one spread (the block may run from a left page onto the right one). Owner's decision B-Q1, 2026-12-06: the spread variant is in this story, not a follow-up.
- **Too long** — a kept region taller than one page (or one spread on facing pages) cannot be kept; measured at #100 G0: Typst would run it off the page and lose content. The keep rule is dropped for that region and a warning says so (B-Q6, AC-5).

Measured at #100 G0 (Typst 0.14.2, scratch `Gits/scratch/us100-g0/`): `block(breakable: false)` moves to the next page when it does not fit, and to the next column in two columns; longer than a page it runs off (content lost) — hence AC-5. A page break inside a callout, quote or list is a compile error, so keep regions inside containers are not read (AC-7).

---

## Acceptance criteria

- **AC-1 (block markers wrap the region, never printed).** A `%% keep %%` line and a `%% /keep %%` line around a run of blocks wrap that run in one unbreakable block; the marker lines leave no trace in the output (no text, no comment). Example note (`Sample Skill.md`, labels in brackets):
  ```
  %% keep %%                    <keep-open>
  Short skill text.

  ### Example
  Three pictures and text between them.
  %% /keep %%                   <keep-close>
  ```
  converts to (labels shown for tests):
  ```
  md : %% keep %% ⏎ Short skill text. ⏎ ⏎ ### Example ⏎ … ⏎ %% /keep %%
  typ: #block(breakable: false, width: 100%)[\n  Short skill text.\n\n  #heading(level: 3)[Example]\n  …\n] <o2t-keep>
  ```
  (Exact emitted form fixed at G2; the block is one `#block(breakable: false, …)` around the region's blocks.)

- **AC-2 (heading-attached keep).** `## Sample Section %% keep %%` keeps the heading and all blocks up to (excluding) the next heading of level ≤ 2, including deeper sub-headings and their content. The comment adds nothing to the heading's text or label. A following `## Another Section` (level 2) closes the region; a `### Sub` inside does not.

- **AC-3 (composed: keep inside keep-relevant containers).** A keep region containing a list, quote or callout is kept as a whole (the region is one unbreakable block; its inner blocks break only if the region itself is dropped per AC-5). A keep region that is itself inside a callout/quote/list is not read (AC-7). A keep region around a heading run with a US-025 break rule: the break still applies before the run's first heading (break lines win; keep wraps what follows).

- **AC-4 (spread on facing pages).** With `facingPages: true`, a kept region that does not fit the remaining page may run from a left page onto the right page of one spread (laid out like the entry layouts of US-031, O2T-built — Typst has no spread-keep). With `facingPages: false`, "together" means one page. A region taller than one spread is too long (AC-5).

- **AC-5 (too long: rule dropped + warning, via re-compile).** When a kept region crosses a page (or spread) boundary in the compiled result, the export warns `KEEP_TOO_LONG` at the opening marker's line — e.g. `The keep-together block from line 12 runs over one page; the keep rule is dropped` — and re-compiles with that region breakable (breaks normally), using the settle loop's mechanism (US-049 pattern: same worker, notice continues the compile counter). The final exported PDF has the region broken across pages, the warning in the report and the preview count. Detection is from the compiled result, never from a pre-compile guess (B-Q6).

- **AC-6 (nested markers).** A `%% keep %%` inside an open keep region is not read and not printed; one warning `KEEP_NESTED` at its line — `A %% keep %% marker inside another keep region is ignored`. Exception (US-053 AC-6, amended 2026-12-26, #127): a marker directly before a heading that ends the open heading region closes it and opens its own.

- **AC-7 (marker inside a container).** A `%% keep %%` or `%% /keep %%` inside a callout, quote or list item (any depth) is not read and not printed; one warning `KEEP_IN_CONTAINER` at its line — `%% keep %% inside a quote or callout; not read and not printed` (wording parallel to `BREAK_IN_CONTAINER`).

- **AC-8 (unmatched markers).** A `%% keep %%` with no `%% /keep %%` before the note's end keeps to the note's end and warns `KEEP_UNCLOSED` at the opener's line. A `%% /keep %%` with no open region is not read, not printed, and warns `KEEP_UNCLOSED` at its line. *(Stray-closer half is Jeeves's addition — open for the owner.)*

- **AC-9 (preview parity).** The preview shows the same keep behaviour and the same warnings as the export (source of truth = export typ, as US-048 AC-13/15). *Amended 2026-12-23 (#116):* superseded by US-053 AC-16 — the preview makes one compile without keep passes, so it shows only the conversion's own keep warnings and its pages may differ from the export's.

- **AC-10 (nothing else changes).** A note without keep markers converts byte-identically to 0.25.0. Internal keeps are unchanged: entry statblocks stay `breakable: false`, lists ≤ 10 items stay in one block (`LIST_KEEP_ITEMS`), longer lists keep the three-part shape. `%%` comments that are not keep markers are dropped exactly as today (`commentDropped`).

---

## Notes

- Warning codes `KEEP_TOO_LONG`, `KEEP_NESTED`, `KEEP_IN_CONTAINER`, `KEEP_UNCLOSED` are named here; they are registered as `reserved` in `docs/technical/warning-codes.md` at G3 and become `active` with the code (US-051 pattern).
- Markers are Obsidian comments (`%% … %%` → comment nodes in the parse tree, `parse/build.ts`); today every comment in inline text is dropped with `commentDropped` — the keep scan must run before that drop (one reader of the keep markers, SCAR-039 pattern of US-051's `o2t-break`).
- Heading text ignores comments (`parse/headings.ts`), so `## Heading %% keep %%` keeps the marker attached to the heading without changing its text — the heading-attached form needs no new inline parsing.
- The spread variant (AC-4) is O2T-built layout on facing pages, like US-031's entry layouts; without facing pages it is one page. Owner decided B-Q1 2026-12-06: include in this story.
- Too-long detection reuses the settle loop (US-049): first compile keeps, the compiled PDF tells whether the region crossed a boundary, re-compile with the keep dropped. Owner decided B-Q6 2026-12-06.
- Out of scope (later stories of issue #100): columns per section (C), wide tables on a spread (D). No preset-level keep (owner, B-Q2 2026-12-06).
- Manual updates at G4: `manual` (keep markers, too-long warning), `docs/technical/warning-codes.md`.

---

## Related tickets

- #225 — pure keep-marker scan (`src/core/markers/keep.ts` `scanKeepRegions`; KEEP_NESTED / KEEP_IN_CONTAINER / KEEP_UNCLOSED reserved; AC-1 read half, AC-2, AC-6 … AC-8)
- #226 — emit each region as one `#block(breakable: false, width: 100%)[ … ]` (AC-1, AC-2, AC-3, AC-10)
- #227 — too-long keep: KEEP_TOO_LONG + re-compile with the keep dropped, plugin side; preview parity (AC-5, AC-9)
- #228 — spread layout on facing pages + manual/warning-codes (AC-4)
