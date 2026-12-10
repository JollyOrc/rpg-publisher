# US-049 — Retry unsettled images after a settled pinned compile

**Status:** Done (0.23.0, 2026-12-04; M41 + book run passed 2026-12-04 — IMAGE_FIT_UNSETTLED 12 → 3 on the book)
**Introduced:** 0.23.0
**Implemented:** 0.23.0 (#216–#218)
**Supersedes:** — (extends the settle loop of US-028 AC-15/AC-20; no fit decision changes)

---

## Story

**As a** book author whose book has neighbouring images that keep each other
from the place they would choose on their own,
**I want** the export to try a few extra compiles after the settled pinned
compile — each pinning one unsettled image (or one neighbouring pair) to the
decision it wanted — and to keep a retry only when it settles with fewer
unsettled images,
**so that** fewer images are kept against their wish, without ever exporting
a worse layout (more unsettled images, or more pages).

Source: story A of the owner's follow-up note (images that push each other,
seen in a private book: two neighbouring images both `IMAGE_FIT_UNSETTLED`,
12 unsettled images in the book — numbers only); G0 of 2026-12-04
(`docs/state/30_scar_checks.md`). Every name and number below is invented.

Terms used here:
- **Unsettled image** — an image of a settled *pinned* result whose record's
  `d`, `r` differ from its `want`, `wr` beyond `RATIO_TOLERANCE` (0.001);
  reported as `IMAGE_FIT_UNSETTLED` (US-028 AC-20).
- **Retry** — one extra compile after the settle loop's result, run on the
  same worker (US-028 AC-19), whose hint lines pin the chosen unsettled
  image(s) to their `want`, `wr`; every other image is seeded with the
  result compile's decisions (`d`, `r`).
- **Neighbouring pair** — two unsettled images adjacent in the result's
  unsettled list in document order (e.g. two images of one paragraph).
- **Current best** — the best result so far: the original settled pinned
  result, or a kept retry (AC-4).

---

## Acceptance criteria

### When retries run

- **AC-1 (the trigger and the budget):** When the settle loop's result is a
  settled *pinned* compile with one or more unsettled images (US-028
  AC-20), the export runs up to `min(unsettled, 8)` single retries (AC-2),
  plus one pair retry (AC-5) if no single is keepable — on the same worker
  (US-028 AC-19), before anything is written. A settled *seeded* result, a
  result with zero unsettled images, and the AC-16 fallback
  (`IMAGE_FIT_OFF`) run no retries: the result is exported exactly as today,
  the `.typ` and PDF byte-identical. Examples: a result with 3 unsettled
  images → up to 3 single retries + 1 pair retry (4 extra compiles); a
  result with 0 unsettled → no extra compile, byte-identical output; a
  result with 12 unsettled → 8 single retries + 1 pair retry (AC-6).

- **AC-2 (the single retries):** Each single retry is one extra compile
  pinning exactly ONE unsettled image to its `want`, `wr`; the other images
  are seeded from the result compile's decisions. Singles run in the
  document order of the original result's unsettled list. Example: unsettled
  `o2t-fit-4` (line 12), `o2t-fit-7` (line 18), `o2t-fit-9` (line 30) →
  retries pin `o2t-fit-4`, then `o2t-fit-7`, then `o2t-fit-9`, one compile
  each.

### What is kept

- **AC-3 (the keep rule):** A retry result is kept only if it **settles**
  AND has **fewer unsettled images** than the current best; tie-break:
  **fewer pages**. Otherwise the previous best is kept. The first keepable
  retry becomes the current best; later retries compare against it. Empty
  space is not measured. Example: original result 3 unsettled, 348 pages;
  retry 1 (pin `o2t-fit-4`) settles with 1 unsettled, 348 pages → kept
  (fewer unsettled, same pages); retry 2 settling with 2 unsettled →
  rejected; retry 3 settling with 1 unsettled but 350 pages → rejected
  (tie-break fewer pages); a retry that does not settle → rejected
  (AC-11); the exported result is retry 1's.

- **AC-4 (no keepable retry):** If no retry is keepable, the original
  settled pinned result is exported — today's behaviour: same `.typ`, same
  PDF, and its `IMAGE_FIT_UNSETTLED` warnings stay exactly as US-028 AC-20
  writes them (form unchanged). Example: 3 unsettled, every retry either
  does not settle, or settles with ≥ 3 unsettled, or with more pages → the
  export keeps the original 3 warnings, e.g.
  `Image "map.png" was kept on the next page so that the layout settles; on its own it would stand at full size after its text (line 12)`.

- **AC-5 (the pair retry):** If none of the single retries is keepable, one
  further extra compile pins ONE neighbouring pair — the first two adjacent
  entries of the original result's unsettled list — to their `want`s. If
  the unsettled list has no neighbouring pair (a single unsettled image),
  no pair retry runs. Example: unsettled `o2t-fit-4` (line 12),
  `o2t-fit-5` (line 12, same paragraph), `o2t-fit-9` (line 30) → 3 singles,
  then the pair (`o2t-fit-4`, `o2t-fit-5`) as the 4th extra compile.

- **AC-6 (the budget cap):** At most `min(unsettled, 8)` single retries plus
  the one pair retry, whatever the unsettled count. Example: 12 unsettled
  images → the first 8 in document order get a single retry each, plus the
  pair retry: 9 extra compiles at most; the remaining 4 images are never
  pinned alone. 8 unsettled → 8 singles + 1 pair; 2 unsettled → 2 singles +
  1 pair.

- **AC-7 (the kept result's warnings):** A kept retry's own
  `IMAGE_FIT_UNSETTLED` warnings are built from its own records (US-028
  AC-20), same form; the report shows the kept result's warnings only.
  Example: the kept retry of AC-3 has 1 unsettled → exactly one warning,
  e.g. `Image "wide.png" was kept shrunk to 80 % after its text so that the layout settles; on its own it would go to the top of the next page (line 30)`.

### What retries never do

- **AC-8 (no fallback, no loop):** A retry never triggers the AC-16 fallback
  (`IMAGE_FIT_OFF`); the fallback belongs to the settle loop only, and when
  the loop fell back no retries run (AC-1). A retry compile is a single
  compile: it is never followed by further compiles of its own.

- **AC-9 (a retry that does not settle, incl. stuck):** A retry compile that
  does not settle — including the stuck case of US-028 AC-15 step 5 (pinned,
  not settled, every image wanting its decision) — is rejected: it never
  becomes the result and changes nothing (the current best stays). Example:
  3 unsettled, retry 2's compile ends stuck → rejected, retry 3 still runs.

- **AC-10 (worker and failure handling):** All retries run on the same worker
  as the loop (US-028 AC-19). A worker panic during a retry is handled as
  AC-19 says (new worker, the same compile once more; a second failure fails
  the export as US-007 AC-3b); a Typst error in the document is not
  retried.

- **AC-11 (notices):** The extra compiles continue the loop's notice
  sequence with the same text and the loop's limit: a result at compile 7
  with retries shows `Compiling… (8 of up to 30)`, `Compiling… (9 of up to
  30)`, … (`FIT_COMPILE_LIMIT` stays 30; the retry budget is not shown in
  the notice).

- **AC-12 (what is written):** The `.typ` and PDF written to the export
  folder are those of the kept result (original or retry), as US-028 AC-17
  writes the loop's result today; a kept retry's `.typ` carries its own hint
  lines. The export's warnings are the kept result's (AC-4, AC-7).

- **AC-13 (preview):** The preview (US-012) compiles once as today (US-028
  AC-19) and never retries — it has no settle loop, so AC-1's trigger never
  fires there. No preview change.

### Composed cases (SCAR-002)

- **AC-14:** Each case is a note built by its test from invented text and
  generated pictures (as US-028's tests do; not the sample vault) and has
  an end-to-end test on the real compiler:
  1. the neighbouring pair: two unsettled images in one paragraph, all
     singles rejected, the pair retry kept with fewer unsettled;
  2. a retry that settles with fewer unsettled but MORE pages (348 → 350)
     → rejected, original kept (AC-3 tie-break);
  3. a retry that does not settle → rejected (AC-9);
  4. a stuck retry (pinned, not settled, every image wanting its decision)
     → rejected (AC-9);
  5. budget exhausted: 12 unsettled → exactly 8 singles + 1 pair run
     (9 extra compiles), the best of them kept (AC-6);
  6. zero unsettled → no retries, the exported `.typ` byte-identical to
     today's (AC-1);
  7. 3 unsettled → 3 singles + 1 pair; a kept result with 1 unsettled and
     the same pages (AC-3, AC-5);
  8. the warnings of the kept result unchanged in form (AC-4/AC-7 texts).

### Documentation

- **AC-15:** `manual/images-and-cover.md` (the settle loop's section),
  `manual/warnings.md` and `docs/technical/warning-codes.md`
  (`IMAGE_FIT_UNSETTLED` row) say: after a settled pinned compile with
  unsettled images, the export tries up to `min(unsettled, 8)` single
  retries plus one neighbouring-pair retry on the same worker; a retry is
  kept only when it settles with fewer unsettled images (tie-break fewer
  pages); otherwise the original result is exported with its
  `IMAGE_FIT_UNSETTLED` warnings unchanged.

---

## Notes

- **Decisions (owner, G0 2026-12-04, four answers):** (1) one new story
  US-049, spanning US-028 AC-20's settle loop; (2) budget = one extra
  compile per unsettled image, capped at 8; (3) a retry result must settle
  and is kept when it has fewer `IMAGE_FIT_UNSETTLED`, tie-break fewer
  pages — empty space not measured; (4) singles first (one image pinned to
  its `want` per extra compile), then one extra compile pinning a
  neighbouring pair, only if no single helps.
- **SCAR-027 readers (listed at G1):** `src/core/compile/settle.ts`
  (`nextFitCompile`, `unsettledFitWarnings`, `FIT_COMPILE_LIMIT` 30,
  `RATIO_TOLERANCE` 0.001, `FitStep`/`FitHint`), `src/core/emit/image.ts`
  (`FIT_HINT_LINES`), the settle tests `tests/unit/us-028-settle.test.ts`,
  `tests/plugin/us-028-settle-export.test.ts`,
  `tests/integration/us-028-settle-pdf.test.ts`, US-028 AC-15/AC-17/AC-19/
  AC-20 texts, `manual/images-and-cover.md`, `manual/warnings.md`,
  `docs/technical/warning-codes.md`. The retry extends the result choice
  only; no fit decision changes (SCAR-017), no new record fields (the retry
  reuses `want`, SCAR-039), warning texts unchanged in form (SCAR-009).
- **Read, not measured (get a test at G2):** the page count of a compile is
  read from the compiled PDF as today (the records/warnings carry the rest);
  the cost per compile in a reused worker is 0.7–3.5 s (a fresh worker
  11.7–12.0 s), measured in Node worker threads in WP-7 (PR-63) — so up to
  9 extra compiles add roughly 6–32 s to a retrying export; not measured in
  Obsidian (SCAR-045 → the book run at G4).
- **Settings examples (SCAR-019):** 0, 1, 2, 8 unsettled images (plus 12
  for the budget cap, AC-6).
- **Open for the owner at G1 review:** AC-11's notice keeps the loop's
  `of up to 30` during retries (proposal; a retry-specific notice would be
  a new text); the singles are driven by the original result's unsettled
  list, comparisons against the evolving best (AC-3) — proposed.

---

## Related tickets

- #216 — pure retry logic in `src/core/compile/settle.ts`: `retrySteps` (trigger, budget `min(unsettled, 8)`, singles in document order, pair as the first two adjacent unsettled) + `keepRetry` (settles AND fewer unsettled, tie-break fewer pages) (AC-1 … AC-7).
- #217 — the plugin-side retry loop in `src/plugin/run-export.ts` (`compileSettled`): run the retry compiles on the same worker, keep the best result, budget cap, notice sequence, kept result's typ/PDF/warnings (AC-8 … AC-13).
- #218 — composed end-to-end cases on the real compiler + docs: AC-14's 8 cases, `manual/images-and-cover.md`, `manual/warnings.md`, `docs/technical/warning-codes.md` (AC-14, AC-15).
