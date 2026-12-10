# US-053 test plan — keep-together, reliably (issue #100, story B follow-up)

Written at G1→G2, 2026-12-08, for the owner's look before any test is written. Source of truth: `docs/user-stories/US-053-keep-together-reliably.md` (AC-1 … AC-18) and Vault Compiler US-9.9 (AC-1 … AC-8). All notes invented; in unit tests `%% keep %%` is written as Obsidian writes it.

## Unit — `tests/unit/us-053-keep-reliably.test.ts`

1. AC-1: marker line directly under a picture line, a paragraph, a list item, a table row and a callout line → one region each, no warning. Old-behaviour guard: the same input under 0.26.0's rule gives no region (mutant: remove the inner-text check / the `alt` → red).
2. AC-1: marker line indented as a list continuation, and with `> ` → `KEEP_IN_CONTAINER` (not a region). Neighbours not measured at G0: fence close, `---`, footnote definition, HTML block above the marker line → expected result written down from the parse tree.
3. AC-2: `%% todo %%` line under text → one paragraph, comment dropped, Typst byte-equal to 0.26.0's output (stored once from the 0.26.0 tag).
4. AC-3: `Text %% keep %% text`, in a table cell, in a footnote → exactly `[KEEP_NOT_ALONE@line]`, no `COMMENT_DROPPED` for it; in a code span, fence, math, after `\%%` → no warning, text unchanged; heading marker → no `KEEP_NOT_ALONE`.
5. AC-4: every `KEEP_IN_CONTAINER` (list, quote, callout, heading in a quote) has the new text; one function writes it.
6. AC-5: heading marker → the heading line is inside the wrapper; US-025 / `o2t-break` break lines are before the wrapper; label and contents line unchanged.
7. AC-6: the nesting table — heading in heading (deeper / equal level), heading in block, block in heading, `o2t-keep` in region, kept callout in region (no warning) → regions and exact warning lists.
8. AC-8: sub-heading with a level break inside a region → `KEEP_BREAK_DROPPED`, no page break inside; region with an `o2t-entry` block → not kept + warning; empty region → nothing.
9. AC-9 / AC-10: `o2t-keep` block before a heading → same Typst as the heading marker; with `o2t-break` (both orders); two blocks; block + heading marker; non-empty body → `KEEP_BLOCK_INVALID`; no heading after → `KEEP_NO_HEADING`; in a quote/list → `KEEP_IN_CONTAINER`. Driven by Vault Compiler's real output (the shared contract sample), not only hand-written blocks.
10. AC-11: the exported note's own `typst-keep: true` / `false` / absent / `"yes"` (refused with the message) / look-alike in a code block; key + block → one region.
11. AC-12 / AC-13: preset `callouts.example.keep` true / false / absent / `"true"` / `1` / `null` / list (problem path), inheritance via `default`, an alias; top-level kept callout → wrapper; callout in a list, quote, callout, entry → no wrapper, no warning.
12. AC-14 / AC-17 guards: no `keep` anywhere → Typst byte-equal to 0.26.0 for the golden corpus; callout style dictionary unchanged.

## Plugin — `tests/plugin/us-053-keep-passes.test.ts` (fake compiler that returns given page spans)

13. AC-7 spreads: spans (2→3) pass, (3→4) cross, (1→2) cross; break line asks for the next left page.
14. AC-7 passes: a fake layout where breaks shift later regions → second and third passes add breaks; stops when nothing new; cap at 5 → `KEEP_NOT_SETTLED`; a region still crossing after its break → `KEEP_TOO_LONG`, its break removed. Facing off: drop re-compile + passes. Compile notice counts on.
15. AC-16: the written `.typ` is the final pass; preview warnings equal the export's (incl. kept callouts).
16. AC-18: the two code-block processors render the muted line, nothing else.

## Integration — `tests/integration/us-053-keep-pdf.test.ts` (real Typst 0.14.2)

17. AC-15, one per source (marker under a picture line, heading marker, `o2t-keep` block, own key, kept callout): every word and picture of the region is in the PDF; first and last line on one page (facing off) / one spread `floor(p/2)` (facing on); a too-long region prints all its text.
18. AC-5: heading at a page foot followed by a kept 3-picture example → heading on the same page as the example (the 0.26.0 failure measured at G0).
19. AC-7: a book with 50 kept callouts, facing on → every region on one spread or warned; passes ≤ 5; time limit stated.

## Vault Compiler — US-9.9 tests (VC repo)

20. AC-1 value table, row by row (`true`, `false`, absent, empty, `"true"`, `yes`, `1`, `[true]`).
21. AC-2 the five places (whole note, link-list expansion, section embed ×3) + order with `o2t-break`; AC-3 quoted embed → no block; AC-4 no heading → warning, no block; AC-5 repeat; AC-6 byte-equal to 0.28.0 without the key; AC-7 frontmatter and entry rows; AC-8 contract sample + hash in both repos.

## Gate at G2

Typecheck + eslint + prettier clean; new files red exactly on the missing feature, guards green; full unit+plugin run: only US-053 tests fail; existing tests that pin the old `KEEP_IN_CONTAINER` text, the `ceil` spread or the single round are listed and changed with pointers (SCAR-027).
