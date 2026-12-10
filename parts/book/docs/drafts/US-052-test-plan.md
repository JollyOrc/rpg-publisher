# US-052 test plan — keep-together (issue #100, story B)

Written at G2, 2026-12-06. Source of truth: `docs/user-stories/US-052-keep-together.md` (Draft, AC-1 … AC-10).
In tests the writer's `%% keep %%` arrives as the HTML comment `<!-- keep -->` (Obsidian turns `%% … %%` into comment nodes; the plugin's own parser reads `<!-- … -->`).

## Unit — `tests/unit/us-052-keep-together.test.ts` (red for the missing feature, guards green)

1. AC-1: `<!-- keep -->` … `<!-- /keep -->` around two blocks → one `#block(breakable: false, width: 100%)[ … ]` around them; no trace of the marker lines; no `COMMENT_DROPPED` for them.
2. AC-1: markers on their own lines with blank lines around; region at note start and at note end.
3. AC-2: `## Sect <!-- keep -->` keeps the heading and blocks up to the next h2/h1, `### Sub` inside does not close; heading text and label unchanged by the comment.
4. AC-3: region containing a list and a quote → one unbreakable block around both; break rule (US-025 `breakBefore`) still written before a kept heading run.
5. AC-6: `<!-- keep -->` inside an open region → `KEEP_NESTED` at its line, not read, not printed.
6. AC-7: `<!-- keep -->` inside a callout/quote/list → `KEEP_IN_CONTAINER` at its line, not read, not printed.
7. AC-8: opener without closer → region runs to note end + `KEEP_UNCLOSED` at the opener's line; stray `<!-- /keep -->` → `KEEP_UNCLOSED` at its line, nothing kept.
8. AC-10 guard: a note without keep markers converts byte-identically to 0.25.0 (typ equal to the same note compiled without the test's markers); a non-keep comment still yields exactly one `COMMENT_DROPPED` summary as today.

## Plugin — `tests/plugin/us-052-keep-too-long.test.ts` (red; fake host/compiler as US-049)

9. AC-5: a compile whose kept region crossed a page boundary → `KEEP_TOO_LONG` at the opener's line in the report + a re-compile with the region breakable (second compile on the same worker, notice continues the counter); the exported result is the re-compile's.
10. AC-5 guard: a kept region that fits → one compile only, no `KEEP_TOO_LONG`.
11. AC-9: preview request source = export typ; the keep warnings appear in the preview count exactly as in the export report.

## Integration — `tests/integration/us-052-keep-pdf.test.ts` (real compiler, red)

12. AC-4: facing pages on, a kept region that does not fit the rest of p. 1 moves as one piece (heading + body on the same page, unsplit); facing pages off, it moves to the next page. AC-5's real-compiler verification is the G5 book run (US-049 precedent, SCAR-045); the re-compile itself is plugin-side (item 9).

## Gate at G2

Typecheck + eslint + prettier clean; the new unit file red exactly on the missing feature, guards green; full unit+plugin run: only US-052 tests failed; new plugin file red, its guards green; integration files red (not the full integration suite — no `src` change yet, as at US-051 G2).
