# US-002 — One Typst compiler for books, previews and cards

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-10)

**As** the author **I want** the plugin to carry one Typst compiler **so
that** it is half the size of the two old plugins together and a fix to the
compiler reaches books and cards at once.

Reader of the output: a PDF viewer and the print shop (books), an A4 printer
(cards). Typst 0.14.2 through typst.ts 0.7.0 (both old plugins, checked
2026-12-10).

## What is there (surveyed 2026-12-10)

GCC's compiler is a hand-synced copy of O2T's from 2026-11-12, since
changed on purpose (worker-core 290 vs 427 lines). Differences that matter:

| | O2T | GCC |
|---|---|---|
| Worker | one per compile, or one per export session, one retry after a crash, cancellable | one long-lived worker, one request at a time, a new worker after a crash |
| Messages | `init`, `compile` (main file named by caller), `compile-vector` (preview), `scan`, `font-info` | `init`, `compile` (main `/sheet.typ`, extra files and fonts), `font-info` |
| Fonts embedded | Libertinus Serif ×4, DejaVu Sans Mono ×2 | Libertinus Serif ×4, RPGAwesome |
| Extra fonts | passed with each init | second compiler cached by font-list hash |
| Read back | fit decisions, entry places, images, sheets … | metadata `gcc-fit` |
| Errors | `Typst compiler failed: …`; `compile-error` vs `failed` | never rejects; `{pdf:null, message}`, first line `path:line:col: severity: text` |

## Acceptance criteria

- **AC-1 (one compiler; amended 2026-12-12).** The bundle embeds the
  compiler WASM once and the renderer WASM once. `main.js` is at most O2T
  0.27.2's `main.js` (18,364,590 bytes) + 1.5 MB (19,864,590 bytes).
  Measured at G2 on the first build. Amendment (owner 2026-12-12, US-009
  #25): the limit was + 1 MB; fflate's deterministic gzip (US-009 decision 1)
  makes `main.js` 491,112 bytes larger (18,967,475 → 19,458,587), 93,997
  bytes over the old limit.
- **AC-2 (fonts).** Embedded: Libertinus Serif ×4, DejaVu Sans Mono ×2,
  RPGAwesome — the union. A book export embeds no RPGAwesome unless the
  document uses it (checked by the PDF's font list, SCAR-015).
- **AC-3 (books unchanged).** Book exports and previews behave as in O2T
  0.27.2: worker per session, retry, cancel, preview, word-gap scan, the
  read-back facts, the error texts.
- **AC-4 (cards unchanged).** A card run behaves as in GCC 0.7.0 from the
  user's side: one run at a time, its error message format
  (`path:line:col: severity: text`, first line only), `gcc-fit` read back,
  extra fonts. Whether it uses a long-lived worker or a session is a design
  choice at G3, not a user-visible behaviour.
- **AC-5 (same output).** For each old plugin's integration fixtures, the
  PDF from RPG Publisher has the same page count, the same text per page
  and the same embedded fonts as the old plugin's PDF of the same input
  (compared by the existing PDF readers, without the clock fields). Bytes
  may differ.
- **AC-6 (tests come along).** The old `core/` and integration tests run in
  the new repository against the merged code; the pass counts are reported
  per old plugin at G4 (last recorded: VC unit 644, integration 1221; O2T
  ~2838 / 692; GCC 995 / 133). A drop is a finding, not a cleanup.
- **AC-7 (build).** One build embeds everything (O2T's
  `build/build-plugin.mjs` as the base, GCC's additions merged);
  `release-checks.mjs` stays a byte copy of the scars master.
