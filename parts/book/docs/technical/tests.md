# Quality Gates and Tests

> Keep this file coherent with `../user-stories/README.md`,
> `../tickets/README.md`, and `dependencies.md`.

---

## Automated quality gate

Run the following before declaring any task complete or cutting a release.
All steps must pass; a failing step blocks the release.

```bash
npm run typecheck          # tsc --noEmit (strict)               -- exists
npm test                   # unit + plugin + tooling tests      -- exists
npm run test:integration   # compile and PDF checks              -- exists
npm run build              # tsc --noEmit, then esbuild -> main.js -- exists
npm run lint               # eslint + prettier --check           -- exists
npm run test:ac-coverage   # every AC has a test, no todo left   -- planned (ticket)
```

The release build script must run all of them automatically so a red suite
blocks packaging. See SCAR-006. Only `test:ac-coverage` is still planned;
until it exists the release checklist must say so explicitly.

### AC-coverage check (planned)

`npm run test:ac-coverage` must fail when
1. an acceptance criterion in `docs/user-stories/US-*.md` of a story with status
   `Ready`, `In Progress`, or `Done` has no test whose title starts with
   `US-NNN AC-x`; or
2. at release time, any `it.todo` is left in `tests/` (a todo may only be
   replaced by a real test, or by `it.skip` with a linked ticket).

---

## Test layers

| Layer | Folder | Runs with | Needs |
|-------|--------|-----------|-------|
| unit | `tests/unit/` | `npm test` | pure core only; no Obsidian, no file system, no compiler |
| plugin | `tests/plugin/` | `npm test` | fakes for the vault, notices, timers, events (no real Obsidian) |
| integration | `tests/integration/` | `npm run test:integration` | the bundled compiler and fixtures; PDF text and geometry checks; most wait for the spike (TICKET-001) |

Test titles start with the story and AC id (`US-004 AC-2: ...`) so the
coverage check and the map below can be derived from them. One stub exists per
distinct example in an acceptance criterion; replace each `it.todo` with a real
test before writing the implementation (SCAR-003).

Fixtures: `tests/fixtures/` holds small hand-made inputs and the generated
sample vault `tests/fixtures/sample/` (US-024; `npm run fixtures`), the large
fixture. No test reads the author's private vault.

---

## Test coverage expectations

- Every AC in every user story must have at least one failing test written
  **before** the implementation begins. See SCAR-003.
- Tests for features that touch more than one module must include at least
  one integration test spanning the interaction.
- A test may only be skipped with an explicit `skip` marker and a linked
  ticket. Silently-red tests are treated as bugs.

---

## Manual smoke tests

These cover what only a real Obsidian can show. The automated plugin tests use
fakes and do not replace them.

Procedures that need more than a few steps are manual checks, one file per check in [manual-checks/](manual-checks/) (`M01.md` to `M27.md`), listed with what each covers in the index [manual-checks.md](manual-checks.md) (split 2026-10-29, SCAR-029).

Every check from M3 and M6 on (the newest included, found from the folder)
has exactly one ``**Expected version:** `x.y.z` `` sentence and one
`**Run in the scratch vault**` sentence; M2 has both, with no version in its
sentence (the handover names it). `tests/tooling/us-000-test-build-version.test.ts`
reads these two sentences (#158, SCAR-012): the version in the sentence must
equal the manifest's, and a version or the place named elsewhere in the file
does not count. A new check keeps both sentences in this form.

### §1 — Clickable warning line (US-006 AC-2b)

1. Export a note whose source has an unresolved link on a known line.
2. Open the generated vault note `<source name> export warnings.md`.
3. Click the line number in the table.
4. Expected: the source note opens with the cursor on that line.

### §2 — Preset management in the settings tab (US-008 AC-5, AC-6)

1. In a vault without the presets folder, enable the plugin.
2. Expected: the folder contains `A5 print.md` and `A4 digital.md`.
3. Create a preset, duplicate one, rename one, delete one in the settings tab.
4. Expected: notes appear, are renamed (links to them update), and the deleted
   note is in the trash; the last preset cannot be deleted.

### §3 — Editing a preset note by hand (US-008 AC-3, AC-4)

1. Open the side panel, then edit `A5 print.md` (change `bleed: 3` to `5`).
2. Expected: within 2 seconds the panel shows the new page size.
3. Break the YAML.
4. Expected: the preset is marked invalid with the error line, one notice
   appears, and the other preset still works.

---

## AC-to-test map

One row per acceptance criterion. Tickets are created after the tests; the
ticket column is filled in then. A ticket is not Done until every row it owns
is ✅. Rows for the spike (TICKET-001) are listed last.

| User Story | AC | Ticket | Test file | Test name | Status |
|------------|----|--------|-----------|-----------|--------|
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-1 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-1: 1 + 1 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-1c | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-1c: 2 + 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-1d | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/unit/us-001-blocks.test.ts | US-001 AC-1d: 1 + 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-2 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-2: 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-2b | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-2b: 2 + 7 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-3 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-3: 1 + 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-4 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-4: 5 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-4b | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-4b: 2 + 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-5 | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-5: 4 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-5b | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/unit/us-001-blocks.test.ts | US-001 AC-5b: 3 + 8 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-6 | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-6: 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-6b | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/unit/us-001-blocks.test.ts | US-001 AC-6b: 2 + 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-7 | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-7: 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-7b | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/unit/us-001-blocks.test.ts | US-001 AC-7b: 1 + 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-8 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-8: 1 + 1 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-8c | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-8c: 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-9 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-9: 4 tests (the colophon link with the link emitted is tested since TICKET-015) | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-9b | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-9b: 1 + 5 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-9c | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-9c: 2 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-9d | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-9d: 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-10 | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-10: 1 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-11 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/integration/us-001-inline-roundtrip.test.ts, tests/integration/us-001-validity.test.ts | US-001 AC-11: 1 + 1 tests, 2 tests (every fixture through the pipeline, US-015) | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-12 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-12: 2 + 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-13 | — | tests/unit/us-001-text-conversion.test.ts | US-001 AC-13: 2 tests (preamble, US-015), 1 test (previous value kept: tests/plugin/us-008-plugin-data.test.ts) | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-14 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md) | tests/unit/us-001-text-conversion.test.ts | US-001 AC-14: 1 + 1 tests (table cell example by US-005) | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-15 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/integration/us-001-blocks-roundtrip.test.ts, tests/integration/us-001-inline-roundtrip.test.ts, tests/unit/us-001-blocks.test.ts, tests/unit/us-001-text-conversion.test.ts | US-001 AC-15: 1 + 1 + 1 + 3 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-15b | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | US-001 AC-15b: 1 tests | ✅ pass |
| [US-001](../user-stories/US-001-convert-markdown-to-typst.md) | AC-16 | [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-blocks.test.ts | historic AC, superseded by US-005; the fallback for unknown node kinds: US-015 AC-12, 1 describe | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-1 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-1: 2 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-1b | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-numbering-pdf.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-1b: 4 + 3 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-1b2 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-numbering-pdf.test.ts | US-002 AC-1b2: 2 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-1c | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-numbering-pdf.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-1c: 2 + 1 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-2 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-2: 4 tests (one is the slug table of 11 rows, one a property test over 2000 strings) | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-2b | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-2b: 2 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-2c | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-2c: 5 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-3 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-labels-roundtrip.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-3: 3 + 6 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-3b | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-labels-roundtrip.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-3b: 1 + 3 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-4 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-4: 2 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-4b | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-labels-roundtrip.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-4b: 1 + 5 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-4c | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-labels-roundtrip.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-4c: 1 + 3 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-5 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-labels-roundtrip.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-5: 2 + 3 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-6 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/integration/us-002-numbering-pdf.test.ts, tests/unit/us-002-headings.test.ts | US-002 AC-6: 1 + 7 tests | ✅ pass |
| [US-002](../user-stories/US-002-headings-and-structure.md) | AC-7 | [TICKET-014](../tickets/TICKET-014-headings-and-labels.md) | tests/unit/us-002-headings.test.ts | US-002 AC-7: 5 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-1 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-1: 7 + 2 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-1b | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-images-roundtrip.test.ts, tests/integration/us-003-size-alt-pdf.test.ts | US-003 AC-1b: 6 + 1 tests; amendment 2026-12-08 (size-only alt text, #234): 7 unit + 2 PDF, all green with #234 (7 were red at G2); entry credit: 1 test in `tests/unit/us-048-per-picture-minscale.test.ts` | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-1c | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-1c: 8 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-1d | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-1d: 8 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-2 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/unit/us-003-asset-resolver.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-2: 3 + 6 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-2b | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-fit-image.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-2b: 2 + 6 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-2c | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/unit/us-003-asset-resolver.test.ts | US-003 AC-2c: 5 + 4 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-3 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts | US-003 AC-3: 4 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-4 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-asset-resolver.test.ts, tests/plugin/us-003-asset-copy.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-4: 5 + 8 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-4b | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-asset-resolver.test.ts, tests/plugin/us-003-asset-copy.test.ts | US-003 AC-4b: 5 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-5 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/unit/us-003-asset-resolver.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-5: 6 + 2 + 2 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-5b | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/unit/us-003-asset-resolver.test.ts, tests/plugin/us-003-asset-copy.test.ts | US-003 AC-5b: 1 + 7 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-6 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts | US-003 AC-6: 3 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-7 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts, tests/integration/us-003-images-roundtrip.test.ts | US-003 AC-7: 1 + 1 tests | ✅ pass |
| [US-003](../user-stories/US-003-images-and-assets.md) | AC-8 | [TICKET-017](../tickets/TICKET-017-images-and-assets.md) | tests/unit/us-003-images.test.ts | US-003 AC-8: 1 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-1: 4 + 3 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1b | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-1b: 1 + 4 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1c | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | US-004 AC-1c: 2 tests (switch tested as an option; the preset field comes with US-008) | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1d | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | US-004 AC-1d: 3 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1e | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-1e: 1 + 4 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-1f | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | US-004 AC-1f: 2 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-2 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-2: 2 + 7 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-3 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | US-004 AC-3: 3 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-4 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-4: 1 + 6 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-5 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-5: 1 + 3 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-6 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | US-004 AC-6: 4 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-7 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-7: 1 + 3 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-8 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-8: 1 + 9 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-9 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/integration/us-004-links-roundtrip.test.ts, tests/unit/us-004-links.test.ts | US-004 AC-9: 1 + 4 tests | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-10 | [TICKET-015](../tickets/TICKET-015-links-and-references.md) | tests/unit/us-004-links.test.ts | the texts of LINK_UNRESOLVED, LINK_AMBIGUOUS, LINK_URL_NOT_SPELLED, EMBED_NOTE_UNEXPANDED are asserted exactly | ✅ pass |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-11 | #126 | tests/unit/us-004-first-round-links.test.ts, tests/integration/us-004-first-round-links-pdf.test.ts, tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-016-callouts-convert.test.ts | US-004 AC-11: (the two lines once, order 46, before `page-ref`, for a link in every place, none without an internal link; missing and double label still stop the compile; three template link rules; pages and links as before) | ✅ green (#126, 2026-12-25) |
| [US-004](../user-stories/US-004-links-and-references.md) | AC-12 | #126 | tests/integration/us-004-first-round-links-pdf.test.ts | US-004 AC-12: (the invented books `simple` and `deep` through the whole export: facing on and off, page numbers on and off; control: both do not settle without the rule; 19 links; preview) | ✅ green (#126, 2026-12-25) |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-1 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-tables-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-1: 4 + 7 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-1b | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-1b: 2 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-2 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-tables-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-2: 3 + 7 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-2b | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-tables-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-2b: 3 + 5 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-3 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-tables-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-3: 3 + 10 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-3b | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-tables-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-3b: 2 + 4 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-4 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnotes-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-4: 5 + 10 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-4b | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnote-numbers-pdf.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-4b: 7 + 2 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-4c | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnotes-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-4c: 1 + 7 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-4d | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnotes-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-4d: 2 + 5 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-5 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnotes-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-5: 4 + 3 tests | ✅ pass |
| [US-005](../user-stories/US-005-tables-footnotes-tasklists.md) | AC-6 | [TICKET-016](../tickets/TICKET-016-tables-footnotes-tasklists.md) | tests/integration/us-005-footnotes-roundtrip.test.ts, tests/unit/us-005-tables-footnotes-tasks.test.ts | US-005 AC-6: 3 + 13 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-1 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts | US-006 AC-1: 3 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-2 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts, tests/plugin/us-006-export-flow.test.ts | US-006 AC-2: 9 + 3 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-2b | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts, tests/plugin/us-006-export-flow.test.ts | US-006 AC-2b: 7 + 9 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-3 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts, tests/plugin/us-006-export-flow.test.ts | US-006 AC-3: 2 + 2 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-4 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts, tests/plugin/us-006-export-flow.test.ts, tests/integration/us-006-output-and-source.test.ts | US-006 AC-4: 3 + 6 + 1 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-5 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts | US-006 AC-5: 2 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-6 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/integration/us-006-output-and-source.test.ts | US-006 AC-6: 2 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-7 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/plugin/us-006-export-flow.test.ts, tests/integration/us-006-output-and-source.test.ts | US-006 AC-7: 2 + 1 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-8 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/unit/us-006-warnings.test.ts | US-006 AC-8: 4 tests | ✅ pass |
| [US-006](../user-stories/US-006-warnings-and-strict-mode.md) | AC-9 | [TICKET-018](../tickets/TICKET-018-warning-report-and-strict-mode.md) | tests/plugin/us-006-export-flow.test.ts | US-006 AC-9: 2 tests | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-1 | — | tests/unit/us-007-compile-names-errors.test.ts, tests/plugin/us-007-export-run.test.ts, tests/plugin/us-007-disk-writer.test.ts, tests/integration/us-007-compile-service.test.ts, tests/plugin/us-008-export-command.test.ts, tests/plugin/us-008-wiring.test.ts | name rule, files and order, disk writer, real PDF; command and per-preset folder: US-008 AC-15 tests | ✅ automated; ✅ manual M3 (2026-10-17) |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-1b | — | tests/unit/us-007-compile-names-errors.test.ts, tests/plugin/us-007-export-run.test.ts | table, invariant over all 256 spellings, files of a note called template | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-2 | — | tests/integration/us-007-compile-service.test.ts | empty PATH, no network | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-3 | — | tests/plugin/us-007-export-run.test.ts, docs/technical/manual-checks/M01.md | lock, busy notice, release in every case; Notice and UI: manual M1 | ✅ automated; ✅ manual M1 (2026-10-17) |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-3b | — | tests/plugin/us-007-compiler-service.test.ts, tests/integration/us-007-compile-service.test.ts, tests/integration/us-007-broken-compiler.test.ts, tests/plugin/us-007-plugin-wiring.test.ts | one worker per export, ids, failures, dispose; memory: manual M1 | ✅ automated; ✅ manual M1 (2026-10-17) |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-4 | — | tests/unit/us-007-compile-names-errors.test.ts, tests/plugin/us-007-compiler-service.test.ts, tests/plugin/us-007-export-run.test.ts, tests/integration/us-007-compile-service.test.ts | error text, no PDF, files kept, report kept, strict mode | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-5 | — | tests/integration/us-007-cli.test.ts | skipped without the typst CLI, TICKET-019 item "typst CLI in CI" | ✅ pass with typst 0.14.2 (2026-10-17); skipped where the CLI is absent |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-6 | — | tests/integration/us-007-export-compiledtext.test.ts | the sample note through convert, export run and the real compiler, stand-in images, a known sentence in the PDF | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-7 | — | tests/integration/us-007-composed-export.test.ts | US-007 AC-7: 3 tests (cover, vault font, list image, wikilink, table; real compiler on a real disk) | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-8 | — | tests/integration/us-007-packaging.test.ts | manifest isDesktopOnly | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-9 | — | docs/technical/manual-checks/M01.md, tests/plugin/us-007-plugin-wiring.test.ts | manual: longest gap at most 100 ms; command registered | ✅ automated; ✅ manual M1 (2026-10-17) |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-10 | — | tests/integration/us-007-compile-service.test.ts | @preview import error, zero network calls | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-11 | — | tests/unit/us-007-compile-names-errors.test.ts, tests/plugin/us-007-export-run.test.ts | purity checks, finishExport failed output | ✅ pass |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-12 | — | tests/plugin/us-007-wasm-codec.test.ts, tests/integration/us-007-packaging.test.ts, tests/plugin/us-007-plugin-wiring.test.ts | codec, lazy decode, embedded bytes, size, one file | ✅ automated; ✅ manual M1 (2026-10-17) |
| [US-007](../user-stories/US-007-in-plugin-typst-compilation.md) | AC-13 | [TICKET-027](../tickets/TICKET-027-default-fonts.md) | tests/plugin/us-007-default-fonts.test.ts, tests/integration/us-007-default-fonts-pdf.test.ts, tests/integration/us-007-export-compiledtext.test.ts, tests/integration/build-output.test.ts | US-007 AC-13: 9 + 3 + 1 + 1 tests; the PDF text in Obsidian: manual M3 (repeat) | ✅ automated; ✅ manual M3 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-1 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-024](../tickets/TICKET-024-settings-tab.md) | tests/plugin/us-008-wiring.test.ts, tests/unit/us-008-field-edit.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-1: 14 tests; settings tab and Obsidian vault port: manual M2 | ✅ automated; ✅ manual M2 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-2 | [TICKET-021](../tickets/TICKET-021-presets-core.md) | tests/unit/us-008-presets.test.ts | US-008 AC-2: 11 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-3 | [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md) | tests/plugin/us-008-export-command.test.ts, tests/plugin/us-008-preset-store.test.ts, tests/plugin/us-008-wiring.test.ts | US-008 AC-3: 16 tests; settings tab and Obsidian vault port: manual M2 | ✅ automated; ✅ manual M2 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-4 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-023](../tickets/TICKET-023-template-and-export-command.md), [TICKET-024](../tickets/TICKET-024-settings-tab.md) | tests/plugin/us-008-export-command.test.ts, tests/plugin/us-008-preset-store.test.ts, tests/plugin/us-008-wiring.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-4: 15 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-5 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-024](../tickets/TICKET-024-settings-tab.md) | tests/plugin/us-008-preset-store.test.ts, tests/plugin/us-008-wiring.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-5: 23 tests; settings tab and Obsidian vault port: manual M2 | ✅ automated; ✅ manual M2 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-6 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md) | tests/plugin/us-008-preset-store.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-6: 4 tests; settings tab and Obsidian vault port: manual M2 | ✅ automated; ✅ manual M2 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-7 | [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/plugin/us-008-export-command.test.ts, tests/plugin/us-008-plugin-data.test.ts, tests/plugin/us-008-preset-store.test.ts, tests/plugin/us-008-wiring.test.ts | US-008 AC-7: 6 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-8 | [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md) | tests/plugin/us-008-plugin-data.test.ts, tests/plugin/us-008-wiring.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-8: 12 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-9 | [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/integration/us-008-template-copy.test.ts, tests/plugin/us-008-export-command.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-9: 8 tests; folder dialog and real vault: manual M3 | ✅ automated; ✅ manual M3 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-10 | [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/integration/us-008-typst-facts.test.ts, tests/plugin/us-008-export-command.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-10: 9 tests (the no-shadowing test narrowed to its criterion on 2026-10-22: a top-level `#show` now gets US-023's warning) | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-11 | [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/integration/us-008-template-copy.test.ts, tests/plugin/us-008-export-command.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-11: 4 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-12 | [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/plugin/us-008-export-command.test.ts, tests/plugin/us-008-preset-store.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-12: 4 tests; settings tab and Obsidian vault port: manual M2 | ✅ automated; ✅ manual M2 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-13 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-022](../tickets/TICKET-022-preset-store-and-plugin-data.md), [TICKET-024](../tickets/TICKET-024-settings-tab.md) | tests/integration/us-008-typst-facts.test.ts, tests/plugin/us-008-plugin-data.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-13: 8 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-14 | [TICKET-021](../tickets/TICKET-021-presets-core.md), [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/plugin/us-008-export-command.test.ts, tests/unit/us-008-presets.test.ts | US-008 AC-14: 5 tests | ✅ pass |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-15 | [TICKET-023](../tickets/TICKET-023-template-and-export-command.md) | tests/plugin/us-008-export-command.test.ts | US-008 AC-15: 9 tests; folder dialog and real vault: manual M3 | ✅ automated; ✅ manual M3 (2026-10-17) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-16 | [TICKET-024](../tickets/TICKET-024-settings-tab.md) | tests/plugin/us-008-wiring.test.ts, docs/technical/manual-checks/M02.md, M03.md | US-008 AC-16: 2 tests (text of M2 and M3); manual runs M2 and M3 passed 2026-10-17 | ✅ automated; ✅ manual M2, M3 |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-17 | [TICKET-025](../tickets/TICKET-025-dialog-keys-and-delete-confirmation.md) | tests/plugin/us-008-dialogs.test.ts, tests/plugin/us-008-wiring.test.ts, tests/plugin/f1-confirm-focus.test.ts | US-008 AC-17: 16 + 5 tests; Cancel first and acting on the first button (#174): f1-confirm-focus; the dialogs in Obsidian: manual M2 steps 3 and 10, M31 | ✅ automated; ✅ manual M2 (2026-10-17); ✅ M31 re-check (2026-11-17, build 0.15.3-m31.1) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-18 | [TICKET-035](../tickets/TICKET-035-defaults-reset-confirmation.md) | tests/plugin/us-008-reset-confirmation.test.ts, tests/plugin/f1-confirm-focus.test.ts | US-008 AC-18: 13 tests (texts, flow, wiring); Cancel first (#174): f1-confirm-focus; the dialog in Obsidian: manual M2 step 13 | ✅ automated; ✅ manual M2 step 13 (2026-10-17, build 0.1.0-m5.4) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-19 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/plugin/us-008-scroll.test.ts | US-008 AC-19: helper (4) and wiring (2); the tab: manual M2 step 14 | ✅ automated; ✅ manual M2 step 14 (2026-10-18, build 0.1.0-m5.7) |
| [US-008](../user-stories/US-008-presets-and-settings.md) | AC-20 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/plugin/us-008-text-commit.test.ts | US-008 AC-20: helper (3), wiring over the whole tab (2); the tab: manual M2 step 14 (g) | ✅ automated; ✅ manual M2 step 14 (2026-10-18, build 0.1.0-m5.7) |
| [US-009](../user-stories/US-009-page-setup.md) | AC-1 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-1: 3 tests (note parsing in tests/unit/us-008-presets.test.ts) | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-2 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts, tests/plugin/us-008-plugin-data.test.ts, tests/plugin/us-008-preset-store.test.ts | US-009 AC-2: 4 tests + 2 (settings tab and preset errors, US-008) | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-3 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-3: 1 test | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-4 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-4: 2 tests | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-5 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/integration/us-009-facing-pages-pdf.test.ts | US-009 AC-5: 2 tests (x position read from the PDF), AC-9: 1 test, 1 guard | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-6 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-6: 1 test | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-7 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-7: 2 tests | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-8 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-8: 1 test; the cover page: US-011 AC-4 and AC-11 | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-9 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-9: 3 tests | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-10 | [TICKET-002](../tickets/TICKET-002-page-setup-core.md) | tests/unit/us-009-page-setup.test.ts | US-009 AC-10: 3 tests | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-11 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/unit/us-009-cover-slug.test.ts, tests/integration/us-009-cover-slug-pdf.test.ts | US-009 AC-11: 7 + 2 tests (cover box measured in the PDF) | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-12, AC-13 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/plugin/us-009-settings-page.test.ts | US-009 AC-12, AC-13: rules and wiring; the tab: manual M2 step 14 | ✅ automated; ✅ manual M2 step 14 (2026-10-18, build 0.1.0-m5.7) |
| [US-009](../user-stories/US-009-page-setup.md) | AC-14 | [TICKET-036](../tickets/TICKET-036-page-setup-pdf-cover-slug-and-settings.md) | tests/unit/us-009-trim-group.test.ts | US-009 AC-14: 7 tests | ✅ pass |
| [US-009](../user-stories/US-009-page-setup.md) | AC-15 (2026-12-23, RPG Publisher #118) | RPG Publisher #118 | tests/integration/us-009-equal-margins-{columns,pictures,composed,controls,routes,contexts,helper,extras}-pdf.test.ts, tests/unit/us-009-equal-margins-{support,structure}.test.ts, root tests/integration/rpgp-issue-118-routes.test.ts | US-009 AC-15: 115 tests, all green since G4 (2026-12-23): the 35 reds of G2/G3, their 35 controls, and G4's 45 (helper contract 27, structure 10, extras 8) — map below | ✅ pass; manual M26 prepared |
| [US-011](../user-stories/US-011-cover.md) | AC-1 | TICKET-028 | tests/plugin/us-008-export-command.test.ts, tests/unit/us-011-cover.test.ts | US-011 AC-1: 12 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-2 | TICKET-028, TICKET-029 | tests/plugin/us-008-export-command.test.ts, tests/unit/us-011-cover-convert.test.ts, tests/unit/us-011-cover.test.ts | US-011 AC-2: 13 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-3 | TICKET-029 | tests/plugin/us-008-export-command.test.ts, tests/unit/us-011-cover-convert.test.ts | US-011 AC-3: 6 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-4 | TICKET-028, TICKET-029 | tests/integration/us-011-cover-pdf.test.ts, tests/unit/us-011-cover-convert.test.ts, tests/unit/us-011-cover.test.ts | US-011 AC-4: 21 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-5 | TICKET-028, TICKET-029 | tests/integration/us-011-cover-pdf.test.ts, tests/plugin/us-008-export-command.test.ts, tests/unit/us-011-cover-convert.test.ts, tests/unit/us-011-cover.test.ts | US-011 AC-5: 8 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-6 | TICKET-028, TICKET-029 | tests/plugin/us-008-export-command.test.ts, tests/plugin/us-011-cover-asset.test.ts, tests/unit/us-011-cover-convert.test.ts, tests/unit/us-011-cover.test.ts | US-011 AC-6: 34 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-7 | TICKET-029 | tests/unit/us-011-cover-convert.test.ts | US-011 AC-7: 9 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-8 | TICKET-029 | tests/integration/us-011-cover-pdf.test.ts, tests/unit/us-011-cover-convert.test.ts | US-011 AC-8: 3 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-9 | TICKET-029 | tests/plugin/us-011-cover-asset.test.ts, tests/unit/us-011-cover-convert.test.ts | US-011 AC-9: 5 tests | ✅ pass |
| [US-011](../user-stories/US-011-cover.md) | AC-10 | TICKET-028, TICKET-029 | tests/plugin/us-008-export-command.test.ts, tests/unit/us-011-cover-convert.test.ts | US-011 AC-10: 3 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-1 | [TICKET-004](../tickets/TICKET-004-escape-markup.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-1: 3 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-2 | [TICKET-004](../tickets/TICKET-004-escape-markup.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-2: 1 test | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-3 | [TICKET-004](../tickets/TICKET-004-escape-markup.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-3: 6 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-4 | [TICKET-004](../tickets/TICKET-004-escape-markup.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-4: 2 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-5 | [TICKET-004](../tickets/TICKET-004-escape-markup.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-5: 1 test | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-6 | [TICKET-004](../tickets/TICKET-004-escape-markup.md), [TICKET-007](../tickets/TICKET-007-escaping-roundtrip-harness.md) | tests/unit/us-013-typst-escaping.test.ts, tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-6: 3 + 2 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-7 | [TICKET-005](../tickets/TICKET-005-typst-string-literal.md) | tests/unit/us-013-typst-escaping.test.ts, tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-7: 5 + 1 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-8 | [TICKET-006](../tickets/TICKET-006-raw-code-emission.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-8: 8 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-9 | [TICKET-007](../tickets/TICKET-007-escaping-roundtrip-harness.md) | tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-9: 5 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-10 | [TICKET-004](../tickets/TICKET-004-escape-markup.md), [TICKET-005](../tickets/TICKET-005-typst-string-literal.md), [TICKET-006](../tickets/TICKET-006-raw-code-emission.md) | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-10: 4 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-11 | — | tests/unit/us-013-typst-escaping.test.ts | US-013 AC-11: 1 test | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-12 | [TICKET-009](../tickets/TICKET-009-emphasis-wrappers.md) | tests/unit/us-013-typst-escaping.test.ts, tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-12: 7 + 6 tests (+1 register test under AC-10) | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-12b | [TICKET-011](../tickets/TICKET-011-call-separator-and-slash-rule.md) | tests/unit/us-013-typst-escaping.test.ts, tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-12b: 2 + 2 tests | ✅ pass |
| [US-013](../user-stories/US-013-typst-safe-output.md) | AC-13 | [TICKET-011](../tickets/TICKET-011-call-separator-and-slash-rule.md) | tests/unit/us-013-typst-escaping.test.ts, tests/integration/us-013-escape-roundtrip.test.ts | US-013 AC-13: 4 + 3 tests (+1 register test under AC-10) | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-1b | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-markdown-parsing.test.ts | US-014 AC-1b: 16 tests | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-2 | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-markdown-parsing.test.ts | US-014 AC-2: 30 tests (one per construct) | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-3 | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-parse-lines-robustness.test.ts | US-014 AC-3: 4 tests (incl. real-file line check of 254 nodes) | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-4 | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-parse-lines-robustness.test.ts | US-014 AC-4: 5 tests (real-file counts, no word lost or invented) | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-5 | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-parse-lines-robustness.test.ts | US-014 AC-5: 3 tests | ✅ pass |
| [US-014](../user-stories/US-014-markdown-parsing.md) | AC-6 | [TICKET-010](../tickets/TICKET-010-markdown-parser-core.md) | tests/unit/us-014-parse-lines-robustness.test.ts | US-014 AC-6: 10 tests (7 composed, 3 hostile) | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-1 | — | tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-015-asset-index.test.ts | shape, injected index and fonts | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-2 | — | tests/unit/us-015-conversion-pipeline.test.ts | order, template, registry checks, image helper rule, header comment | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-3 | — | tests/unit/us-015-conversion-pipeline.test.ts | defaults, TypeError for bad colour and missing page | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-4 | — | tests/unit/us-015-conversion-pipeline.test.ts | spacing, LF, trailing spaces (code excepted), empty sources | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-5 | — | tests/unit/us-015-conversion-pipeline.test.ts, tests/integration/us-015-convert-compiles.test.ts | exact composed typ, compiles, reads back | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-6 | — | tests/unit/us-015-asset-index.test.ts | order of first use, once, no missing asset | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-7 | — | tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-015-warning-registry.test.ts | order by line; registry active/reserved | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-8 | — | tests/unit/us-015-line-map-and-edges.test.ts | composed map, mixed note, table rows, footnotes, CRLF | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-9 | — | tests/unit/us-015-line-map-and-edges.test.ts, tests/unit/us-015-conversion-pipeline.test.ts | determinism, CRLF, reverse answers, imports | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-10 | — | tests/integration/us-015-convert-compiles.test.ts | composed, template, the sample note, no @preview | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-11 | — | tests/unit/us-015-line-map-and-edges.test.ts, tests/integration/us-015-convert-compiles.test.ts | edge inputs, 200000 characters | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-13 | — | tests/unit/us-015-asset-index.test.ts | reads: once, name match, NFC, failure, remote | ✅ pass |
| [US-015](../user-stories/US-015-conversion-pipeline.md) | AC-12 | [TICKET-012](../tickets/TICKET-012-inline-emitter.md), [TICKET-013](../tickets/TICKET-013-block-emitter.md) | tests/unit/us-001-text-conversion.test.ts, tests/unit/us-001-blocks.test.ts, tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-015-line-map-and-edges.test.ts | US-015 AC-12: 2 inline + 2 block tests, 5 pipeline tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-3 | [TICKET-001](../tickets/TICKET-001-typst-wasm-spike.md) | spikes/typst-wasm/s04-fonts.mjs | vault font files reach the compiler | ✅ pass (Node) | |
| [US-010](../user-stories/US-010-fonts.md) | AC-5 | [TICKET-001](../tickets/TICKET-001-typst-wasm-spike.md) | spikes/typst-wasm/s04-fonts.mjs | hasGlyph answers U+2610 correctly | ✅ pass (Node) | |
| [US-010](../user-stories/US-010-fonts.md) | AC-1 | TICKET-030, 031, 032, 033 | tests/plugin/us-010-fonts-plugin.test.ts, tests/unit/us-010-fonts-core.test.ts | US-010 AC-1: 13 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-2 | TICKET-030, 031, 032, 033 | tests/unit/us-010-fonts-convert.test.ts, tests/unit/us-010-fonts-core.test.ts | US-010 AC-2: 13 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-3 | TICKET-030, 031, 032, 033 | tests/integration/us-010-fonts-pdf.test.ts, tests/plugin/us-010-fonts-plugin.test.ts | US-010 AC-3: 15 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-4 | TICKET-030, 031, 032, 033 | tests/unit/us-010-fonts-convert.test.ts, tests/unit/us-010-fonts-core.test.ts | US-010 AC-4: 10 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-5 | TICKET-030, 031, 032, 033 | tests/unit/us-010-fonts-convert.test.ts, tests/unit/us-010-fonts-core.test.ts | US-010 AC-5: 22 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-5b | TICKET-030, 031, 032, 033 | tests/unit/us-010-fonts-core.test.ts | US-010 AC-5b: 1 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-6 | TICKET-030, 031, 032, 033 | tests/plugin/us-010-reset-confirmation.test.ts, tests/unit/us-010-fonts-core.test.ts | US-010 AC-6: 11 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-7 | TICKET-030, 031, 032, 033 | tests/plugin/us-010-fonts-plugin.test.ts, tests/unit/us-010-fonts-convert.test.ts | US-010 AC-7: 6 tests | ✅ pass |
| [US-010](../user-stories/US-010-fonts.md) | AC-8 | TICKET-030, 031, 032, 033 | tests/integration/us-010-fonts-pdf.test.ts | US-010 AC-8: 6 tests | ✅ pass |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-1 | TICKET-040 | tests/plugin/us-012-panel.test.ts, tests/plugin/us-012-panel-behavior.test.ts | US-012 AC-1: (command, one view, no right leaf, order of the controls) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-2 | TICKET-040 | tests/plugin/us-012-panel.test.ts, tests/plugin/us-012-rows.test.ts, tests/unit/us-012-status-owner.test.ts | US-012 AC-2: (owner text, trim group, nested field, shown value, no preset writes, no reset icon on an owned row) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-3 | TICKET-040 | tests/plugin/us-012-panel.test.ts, tests/plugin/us-012-rows.test.ts | US-012 AC-3: (save of one field, refusal, reset, preset choices) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-4 | TICKET-038 | tests/plugin/us-012-controller.test.ts | US-012 AC-4: (no note, first compile, hint, refresh, rename, delete) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-5 | TICKET-037, TICKET-038 | tests/unit/us-012-canvas-plan.test.ts, tests/plugin/us-012-controller.test.ts, tests/plugin/us-012-panel.test.ts | US-012 AC-5: (500 ms debounce, Refresh, aspect 0.705/0.707, no note, no modify listener) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-6 | TICKET-037, TICKET-038 | tests/unit/us-012-page-range.test.ts, tests/plugin/us-012-controller.test.ts | US-012 AC-6: (grammar, refused inputs, pages shown, no compile) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-7 | TICKET-037, TICKET-039 | tests/unit/us-012-canvas-plan.test.ts, tests/plugin/us-012-canvas-helper.test.ts, tests/integration/us-012-renderer.test.ts | US-012 AC-7: (which canvases, release, blank-page check) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-8 | TICKET-038 | tests/plugin/us-012-controller.test.ts | US-012 AC-8: (supersede, stale result, dispose, release of documents) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-9 | TICKET-038 | tests/plugin/us-012-controller.test.ts | US-012 AC-9: (export first, waiting request) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-10 | TICKET-038 | tests/plugin/us-012-request.test.ts | US-012 AC-10: (files in memory, no write, no notice, no lock, edge-case and clashing asset names) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-11 | TICKET-038 | tests/plugin/us-012-controller.test.ts, tests/unit/us-012-status-owner.test.ts | US-012 AC-11: (error, grey with opacity 0.4, warning count, compiling, strict stop) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-12 | TICKET-037, TICKET-038, TICKET-039 | tests/unit/us-012-downsample.test.ts, tests/plugin/us-012-request.test.ts, tests/plugin/us-012-browser-downsample.test.ts, tests/integration/us-012-downsample-placed-size.test.ts | US-012 AC-12: (size plan, density, PNG and JPEG bytes, request, real compiler) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-13 | TICKET-038, TICKET-039 | tests/plugin/us-012-request.test.ts, tests/integration/us-012-preview-equals-export.test.ts | US-012 AC-13: (same preparation, same font list, active preset switch, page counts, cover page, mutated downsampler) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-14 | TICKET-038, TICKET-040 | tests/plugin/us-012-settings-events.test.ts, tests/plugin/us-012-panel.test.ts, tests/plugin/us-012-panel-behavior.test.ts | US-012 AC-14: (settings change event, order draw-change-use, listeners) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-012](../user-stories/US-012-style-preview-panel.md) | AC-15 | TICKET-040 | tests/plugin/us-012-panel.test.ts, tests/plugin/us-012-rows.test.ts | US-012 AC-15: (text checks: rows module, commitOnChange class check over tab, rows and panel, scroll, no snapshot, one canvas helper) | ✅ green; drawn in Obsidian: M2 step 15 passed 2026-10-18 |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-1 | TICKET-041, TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-1: (header fields, trimmed title, refused shapes, every position, literal text kept) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-2 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-2: (call shape, empty body, neighbours, nothing after ]) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-3 | TICKET-041, TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-3: (inline title, escaping at block start (SCAR-001), link and footnote, title.text, default title, title none) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-4 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-4: (fold signs ignored, no warning) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-5 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-5: (lists, table, code, task, image, paragraphs inside) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-6 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts, tests/integration/us-016-callouts-pdf.test.ts | US-016 AC-6: (nested, list item, quote both ways, three levels, heading label and link, footnote order; compiled) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-7 | TICKET-042 | tests/unit/us-016-callout-styles.test.ts | US-016 AC-7: (fields and lines, none and bounds, every message, ranges, unknown fields kept) | ✅ green (TICKET-042, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-8 | TICKET-041, TICKET-042, TICKET-043 | tests/unit/us-016-callout-styles.test.ts | US-016 AC-8: (preset only (no Defaults), field-by-field chain, user style from default, alias override) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-9 | TICKET-041 | tests/unit/us-016-callout-styles.test.ts | US-016 AC-9: (14 styles from colour (tint computed in the test), aliases, alias title) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-10 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-10: (default box, warnings with lines, nested, preset type known, registry rows active) | ✅ green (TICKET-043, TICKET-044, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-11 | TICKET-043, TICKET-044 | tests/unit/us-016-callouts-convert.test.ts, tests/integration/us-016-callouts-pdf.test.ts | US-016 AC-11: (order 85, worked example, helper text, used styles sorted, place, numbers and colours, determinism; PLUGIN_NAMES, TEMPLATE_NAME_TAKEN with lines, preamble #let text check; shapes compile; guard unmapped key) | ✅ green (TICKET-043, TICKET-044, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-12 | TICKET-043 | tests/unit/us-016-callout-styles.test.ts | US-016 AC-12: (found family, missing family once, typstString, unused style) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-13 | TICKET-043 | tests/unit/us-016-callout-styles.test.ts | US-016 AC-13: (destination outside and inside the note folder, copied once, missing and not-an-image warnings, unused style, none, clash with a body image (SCAR-011)) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-14 | TICKET-043, TICKET-045 | tests/integration/us-016-callouts-pdf.test.ts | US-016 AC-14: (120 paragraphs over 3 pages; title never alone (sweep 10 to 60); guard without sticky) | ✅ green (TICKET-043, 2026-10-18); AC-14/15 by eye in M6 ✅ 2026-10-19 |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-15 | TICKET-043, TICKET-045 | tests/integration/us-016-callouts-pdf.test.ts | US-016 AC-15: (texts once, fills (preset, built-in, default), font embedded, icon image, warnings; guard plain quotes) | ✅ green (TICKET-043, 2026-10-18); AC-14/15 by eye in M6 ✅ 2026-10-19 |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-16 | TICKET-045 | tests/plugin/us-016-callout-preview.test.ts | US-016 AC-16: (preview source holds callout and style; draw, change, use) | ✅ green (passes since TICKET-043; recorded in TICKET-045) |
| [US-016](../user-stories/US-016-callout-styles.md) | AC-17 | TICKET-043 | tests/unit/us-016-callouts-convert.test.ts | US-016 AC-17: (fixture has no header and no callout output) | ✅ green (TICKET-043, 2026-10-18) |
| [US-016](../user-stories/US-016-callout-styles.md) | SCAR-010/017 | TICKET-041, TICKET-043 | tests/unit/us-016-callouts-convert.test.ts, tests/integration/us-016-callouts-pdf.test.ts | US-016 SCAR-010/017: (one writer of #callout and one header matcher (text checks); joins with 11 neighbours, start, end, list item) | ✅ green (TICKET-043, 2026-10-18) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-1 | TICKET-046, TICKET-047 | tests/unit/us-017-heading-rules.test.ts | US-017 AC-1: (mapping with lines, null unset, every message with its line, preset only (no Defaults), built-in Glossary, none switches off, preset adds to built-in) | ✅ green (TICKET-046, TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-2 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts | US-017 AC-2: (case, trailing blanks, markup, comment; colon, prefix, plural, no blank after #; levels 1 to 5) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-2 (NFC, amended 2026-12-17) | RPG Publisher #95 | tests/unit/rpgp-issue-95-unicode-names.test.ts | NFC: (`headingRuleKey` of a combined and a separate accent; a rule key finds a heading in the other form, both ways; guards for the places that compared in NFC already: links to headings, images) | ✅ green (#95, 2026-12-17) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md), [US-038](../user-stories/US-038-detail-rows.md), [US-043](../user-stories/US-043-prefilled-encounter-rows.md), [US-010](../user-stories/US-010-fonts.md) | AC-5, AC-2, AC-4, AC-3 (NFC, amended 2026-12-17) | RPG Publisher #98 | tests/unit/rpgp-issue-98-unicode-keys.test.ts | NFC: (stat, trait, box, row, block, track and tag keys, details keys and values, encounter keys, parts and trackDefault of a preset, font families, the picker; callout and kind names are ASCII-only; a text check that `toLowerCase` is not called in the matching files) | ✅ green (#98, 2026-12-17) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-3 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts | US-017 AC-3: (worked example, section end by same and higher level, end of note, headings before) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-4 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-4: (call, label, blank, paragraph; markup in term; escaping at block start (SCAR-001); multi-line paragraph; PDF line "Gambit — A thing" in bold) | ✅ green (TICKET-047, 2026-10-19); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-5 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-5: (list, empty, end of note, table, code, quote, callout, image first; no warning; no separator in the PDF) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-6 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts, tests/unit/us-016-callouts-convert.test.ts | US-017 AC-6: (order 86, helper once and after callouts, absent without terms, PLUGIN_NAMES and TEMPLATE_NAME_TAKEN, preamble #let text check, determinism) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-7 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts | US-017 AC-7: (label kept, labels and link targets unchanged (invariant, SCAR-011), clash with a later heading, HEADING_EMPTY and HEADING_LEVEL_SKIPPED unchanged, matched heading stays) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-8 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-8: (level-2 glossary, two sections, callout and list item, callout after a term, footnotes, image in term, wikilink term; 19 shapes compile) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-9 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts | US-017 AC-9: (one warning with line, level 6, none gives no warning; warning-codes row) | ✅ green (TICKET-047, 2026-10-19) |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-10 | TICKET-047, TICKET-048 | tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-10: (run-in and lone term never last on a page (sweep 20 to 34 × 0 to 12 pt); guard without sticky) | ✅ green (TICKET-047, 2026-10-19); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-11 | TICKET-047, TICKET-048 | tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-11: (readers measured; run-in line and terms once; bookmarks without terms; links land on the term page; no warning; guard Glossary: none gives 2.1 Gambit) | ✅ green (TICKET-047, 2026-10-19); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-12 | TICKET-048 | tests/plugin/us-017-glossary-preview.test.ts | US-017 AC-12: (preview source holds the term and helper; draw, change, use) | ✅ green (since TICKET-047; recorded in TICKET-048); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-13 | TICKET-047, TICKET-048 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-13: (fixture: 40 run-in terms, no lone term, no rule warnings, unchanged outside the section, deterministic; compiles, links to #tidal-basin land on its page) | ✅ green (TICKET-047, 2026-10-19); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | AC-14 | TICKET-047, TICKET-048 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 AC-14: (unnumbered heading with HEADING_IN_TERM and line, deeper levels, introduction unchanged; PDF: no number, no bookmark; guard 2.0.1) | ✅ green (TICKET-047, 2026-10-19); by eye in M7 ✅ 2026-10-19 |
| [US-017](../user-stories/US-017-heading-rules-glossary.md) | SCAR-010/017 | TICKET-047 | tests/unit/us-017-heading-rules.test.ts, tests/integration/us-017-glossary-pdf.test.ts | US-017 SCAR-010/017: (one writer of #glossary-term (text check); 13 first-character joins, 10 lone-term neighbours; guard: call without label joins ( and [) | ✅ green (TICKET-047, 2026-10-19) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-1 | TICKET-049 | tests/unit/us-019-folios-headers.test.ts | US-019 AC-1: (fields with lines, levels 1 and 6, null, every message, Defaults, built-in values, effective settings field by field; geometry input without furniture) | ✅ green (TICKET-049, 2026-10-20) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-2 | TICKET-049 | tests/plugin/us-019-folio-rows-preview.test.ts | US-019 AC-2: (three rows after Gutter with kinds and hint; refused level message; reset question reads the value at the click, green as guard) | ✅ green (TICKET-049, 2026-10-20); by eye in M8 ✅ 2026-10-20 |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-3 | TICKET-050 | tests/unit/us-019-folios-headers.test.ts, tests/integration/us-019-folios-pdf.test.ts, tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-016-callouts-convert.test.ts | US-019 AC-3: (order 45, exact rule text, place, PLUGIN_NAMES and the #let text check, cover numbering none with folios only, registry list; PDF: folio pages for three cover cases, labels; helper measured green) | ✅ green (TICKET-050, 2026-10-20) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-4 | TICKET-050 | tests/unit/us-019-folios-headers.test.ts, tests/integration/us-019-folios-pdf.test.ts | US-019 AC-4: (single pages centred; folio at the outside margin on even pages, right on odd pages; header in the body font at 0.9, helper measured green) | ✅ green (TICKET-050, 2026-10-20); by eye in M8 ✅ 2026-10-20 |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-5 | TICKET-050 | tests/unit/us-019-folios-headers.test.ts, tests/integration/us-019-folios-pdf.test.ts | US-019 AC-5: (level in the call; five rules page by page from a note; level 3; H2 in a callout counts, terms never; helper measured green) | ✅ green (TICKET-050, 2026-10-20); by eye in M8 ✅ 2026-10-20 |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-6 | TICKET-050 | tests/integration/us-019-folios-pdf.test.ts | US-019 AC-6: (markup and code in the title; a long title wraps, not cut) | ✅ green (TICKET-050, 2026-10-20) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-7 | TICKET-050 | tests/integration/us-019-folios-pdf.test.ts | US-019 AC-7: (footnotes of a title not in the header, body keeps 1 and 2, helper measured green; guard: 3 and 4 without running-text) | ✅ green (TICKET-050, 2026-10-20) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-8 | TICKET-050 | tests/unit/us-019-folios-headers.test.ts | US-019 AC-8: (folios only, header only, both off byte-identical to unset, cover unchanged without folios) | ✅ green (TICKET-050, 2026-10-20) |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-9 | TICKET-050 | tests/integration/us-019-folios-pdf.test.ts | US-019 AC-9: (folios 1 to n after the cover, headers with titles, footnote once, no term in a header; guard both off) | ✅ green (TICKET-050, 2026-10-20); by eye in M8 ✅ 2026-10-20 |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-10 | TICKET-051 | tests/plugin/us-019-folio-rows-preview.test.ts | US-019 AC-10: (preview source holds the rule with the preset level; draw, change, use) | ✅ green (since TICKET-050; recorded in TICKET-051); by eye in M8 ✅ 2026-10-20 |
| [US-019](../user-stories/US-019-folios-and-running-headers.md) | AC-11 | TICKET-050 | tests/unit/us-019-folios-headers.test.ts, tests/integration/us-019-folios-pdf.test.ts | US-019 AC-11: (fixture: rule once, deterministic, body unchanged; PDF: folio on every page, no header on H1 pages, more than 30 chapter titles) | ✅ green (TICKET-050, 2026-10-20); by eye in M8 ✅ 2026-10-20 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-1 | TICKET-052 | tests/unit/us-018-page-refs.test.ts | US-018 AC-1: (fields with lines, levels 1 and 6, null, every message, Defaults, built-in values, effective settings field by field, A4 digital note sets false, A5 print does not) | ✅ green (TICKET-052, 2026-10-21) |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-2 | TICKET-053 | tests/unit/us-018-page-refs.test.ts | US-018 AC-2: (levels 1, 2, 3, 6 body and glossary; term links by heading level; term in another explanation at level 1; guards green: folios off, link in a heading and in a term heading, unresolved link; same-page target numbered; a footnote called from an explanation, a callout inside one; the glossary intro is not an explanation; a footnote in both variants warns once) | ✅ green (TICKET-053, 2026-10-21) |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-3 | TICKET-053 | tests/unit/us-018-page-refs.test.ts, tests/integration/us-018-page-refs-pdf.test.ts, tests/unit/us-015-conversion-pipeline.test.ts, tests/unit/us-016-callouts-convert.test.ts | US-018 AC-3: (exact call and separator, order 47, exact helper and place, word through escapeMarkup, no rule without a call (green guard), PLUGIN_NAMES, registry list, one writer; PDF: join table, ( without ; fails, words; helper measured green) | ✅ green (TICKET-053, 2026-10-21) |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-4 | TICKET-053 | tests/integration/us-018-page-refs-pdf.test.ts | US-018 AC-4: (helper after a cover and a blank page prints folio 3, measured green; composed export: each number is the folio of its target, first body page is 1) | ✅ green (TICKET-053, 2026-10-21); by eye in M9 ✅ 2026-10-21 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-5 | TICKET-053 | tests/unit/us-018-page-refs.test.ts, tests/integration/us-018-page-refs-pdf.test.ts | US-018 AC-5: (glossary explanation, footnote, callout, table cell, heading in a callout, ( and a letter after a link, wikilinks, footnote call; eight mark cases, inside and after; PDF widths bold inside, plain after, measured green) | ✅ green (TICKET-053, 2026-10-21); by eye in M9 ✅ 2026-10-21 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-6 | TICKET-053 | tests/unit/us-018-page-refs.test.ts | US-018 AC-6: (switch off and folios off byte-identical to unset, green guards; determinism) | ✅ green (TICKET-053, 2026-10-21) |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-7 | TICKET-053 | tests/integration/us-018-page-refs-pdf.test.ts | US-018 AC-7: (numbers equal folios of targets in body, glossary, footnote; none in a heading or a header; S.; levels 1 and 3 (SCAR-019); guard: switch off, no (p. and the links present, green) | ✅ green (TICKET-053, 2026-10-21); by eye in M9 ✅ 2026-10-21 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-8 | TICKET-052, TICKET-054 | tests/plugin/us-018-rows-preview.test.ts | US-018 AC-8: (three rows after Running header level with kinds and hints; refused level and word; reset question reads the value at the click, green guard; preview source and level edit: draw, change, use) | ✅ rows green (TICKET-052, 2026-10-21); preview ✅ green since TICKET-053 (recorded in TICKET-054); by eye in M9 ✅ 2026-10-21 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-9 | TICKET-053 | tests/unit/us-018-page-refs.test.ts, tests/integration/us-018-page-refs-pdf.test.ts | US-018 AC-9: (fixture 22, 33, 59, 139 at levels 1, 2, 3, 6; deterministic; helper once; SCAR-010 guard over every call; PDF: compiles, 33 numbers, none in a header) | ✅ green (TICKET-053, 2026-10-21); by eye in M9 ✅ 2026-10-21 |
| [US-018](../user-stories/US-018-page-numbers-for-internal-links.md) | AC-10 | #126 | tests/unit/us-018-page-refs.test.ts, tests/integration/us-018-page-refs-pdf.test.ts, tests/integration/us-004-first-round-links-pdf.test.ts | US-018 AC-10: (exact helper, both words, both numberings; no `00` in the PDFs) | ✅ green (#126, 2026-12-25) |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-1 | TICKET-055 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-1: (text checks: export functions and openStylePanel called only from actions.ts; Use and the panel dropdown call usePreset) | ✅ green (TICKET-055, 2026-10-21) |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-2 | TICKET-055 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-2: (exportNoteAt exists; the clicked note exported, the active one unchanged; no note, preset note, no preset messages; an error as Export failed) | ✅ green (TICKET-055, 2026-10-21) |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-3 | TICKET-056 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-3: (entries in order with icons; checked active; invalid disabled; no preset; one preset; missing stored name checks the first; first two entries run the actions) | ✅ green (TICKET-056, 2026-10-21); by eye in M10 ✅ 2026-10-21 |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-4 | TICKET-055 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-4: (usePreset saves once; the checked one changes nothing; an open settings tab follows a preset chosen elsewhere: onActivePresetChange draw, change, use, and the text check of display and hide — TICKET-057) | ✅ green (TICKET-055, 2026-10-21) |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-5 | TICKET-055, TICKET-056 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-5: (draw, change, use: renamed, made invalid, created — store messages) | ✅ green (TICKET-055 action, TICKET-056 menu, 2026-10-21); by eye in M10 ✅ 2026-10-21 |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-6 | TICKET-056 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-6: (Markdown note any case 2 items; folder, folder named Archive.md, image, preset note 0; titles, icons, what they run; addItem only in showEntries) | ✅ green (TICKET-056, 2026-10-21); by eye in M10 ✅ 2026-10-21 |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-7 | TICKET-056 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-7: (text check: file-menu and editor-menu with info.file, no files-menu) | ✅ green (TICKET-056, 2026-10-21); by eye in M10 ✅ 2026-10-21 |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-8 | TICKET-055 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-8: (show the note before the panel; panel only without a note; no-room notice) | ✅ green (TICKET-055, 2026-10-21); by eye in M10 ✅ 2026-10-21 |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-9 | TICKET-055, TICKET-056 | tests/plugin/us-020-actions-menus.test.ts | US-020 AC-9: (text check: command ids and names, ribbon printer and tooltip, commands call the actions) | ✅ green (TICKET-055 commands, TICKET-056 ribbon, 2026-10-21) |
| [US-020](../user-stories/US-020-actions-ribbon-and-note-menus.md) | AC-10 | TICKET-057 | manual (M10) | US-020 AC-10: (menus, icons, keyboard, both screens updating, the PDF of a clicked note) | ✅ M10 passed 2026-10-21 (steps 6, 7 after the AC-8 amendment) |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-1 | TICKET-058 | tests/unit/us-021-preset-groups.test.ts | US-021 AC-1: (group as text with line, trimmed; non-text refused with line; null, empty, blanks no group — green guard; the Defaults ignore it — green guard) | ✅ green (TICKET-058, 2026-10-21) |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-2 | TICKET-058, TICKET-059 | tests/unit/us-021-preset-groups.test.ts, tests/plugin/us-021-groups-details.test.ts | US-021 AC-2: (rules 1 to 5 with the story table: none, case and blanks, runs of blanks, Other and empty, one group, all one group, all Other; entries keep their data; invalid note keeps its group, not-YAML and non-text none; store entries carry group; text check: every list calls groupPresets) | ✅ green (TICKET-058 core and store, TICKET-059 lists, 2026-10-21) |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-3 | TICKET-059 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-3: (dropdown model grouped, invalid disabled, active marked; without groups one unlabelled group; drawn with groups into optgroups on the fake select; the style panel draws the store's groups; optgroup text check) | ✅ green (TICKET-059, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-4 | TICKET-059, TICKET-060 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-4: (text checks: groupPresets and heading rows; Details right after Use, opening that preset) | ✅ green (TICKET-059 headings, TICKET-060 Details, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-5 | TICKET-059 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-5: (separator and label per group; without groups the US-020 menu — green guard) | ✅ green (TICKET-059, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-6 | TICKET-060 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-6: (story example with sources; the trim group; row order; values as text; the three summaries with the built-in cover auto; invalid shows its error) | ✅ green (TICKET-060, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-7 | TICKET-060 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-7: (Use, Open the note, Close with focus; Use stays open as In use; Open the note opens and closes; invalid: Use disabled; modal text check) | ✅ green (TICKET-060, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-8 | TICKET-060 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-8: (text check: info button, tooltip, the active preset read in the click handler) | ✅ green (TICKET-060, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-9 | TICKET-059, TICKET-060 | tests/plugin/us-021-groups-details.test.ts | US-021 AC-9: (draw, change, use: edited note shows the new value, deleted shows does not exist; modal listens to presets.onChange and stops on close; the store announces every load, also an empty folder; a panel drawn before the load shows the grouped presets after it — added after M11) | ✅ green (TICKET-059 lists, TICKET-060 pop-up, 2026-10-21); by eye in M11 ✅ 2026-10-21 |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-10 | TICKET-060 | tests/unit/us-021-preset-groups.test.ts, tests/plugin/us-021-groups-details.test.ts | US-021 AC-10: (composed cases inside the tests above: active preset in a group, invalid in a group, group of one, all one group, Use updates the settings) | ✅ green (TICKET-060, 2026-10-21) |
| [US-021](../user-stories/US-021-preset-groups-and-details.md) | AC-11 | TICKET-061 | manual (M11) | US-021 AC-11: (lists with and without groups, native menu headings, the pop-up from both places, keys, Use, Open the note, a group edit with tab and panel open) | ✅ M11 passed 2026-10-21 (step 3 after the store fix, build m11.2) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-1 | TICKET-063, TICKET-064 | tests/unit/us-022-preset-edits.test.ts, tests/plugin/us-022-menus-write.test.ts | US-022 AC-1: (line context: top-level headings with visible text; none for a paragraph, a callout heading, a term, a heading inside an open glossary section, also a deeper one before the first term; the preset's own rules; the item, its icon, the built-in Glossary rule, no item without heading or image) | ✅ green (TICKET-063, TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-2 | TICKET-062 | tests/unit/us-022-preset-edits.test.ts | US-022 AC-2: (six cases of the smallest change with titles and questions; note texts after Use and Stop; a key of the same form changed in place) | ✅ green (TICKET-062, 2026-10-21) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-3 | TICKET-063, TICKET-064 | tests/unit/us-022-preset-edits.test.ts, tests/plugin/us-022-menus-write.test.ts | US-022 AC-3: (images of a line as vault paths in order, from the vault's file list; none for remote, unsupported, missing; a file whose bytes are not its type listed (amended 2026-10-22); the resolver's lookup without its byte check (`checkBytes: false`) and with it (default, true); one item per image with the file name; file explorer image file, none for others; mode auto is not the cover) | ✅ green (TICKET-063 amended, TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-4 | TICKET-062 | tests/unit/us-022-preset-edits.test.ts | US-022 AC-4: (note texts after Use as cover and Stop using as cover; the cover item and question) | ✅ green (TICKET-062, 2026-10-21) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-5 | TICKET-062, TICKET-064 | tests/plugin/us-022-menus-write.test.ts | US-022 AC-5: (the question's title, line and buttons; Cancel writes nothing) | ✅ green (TICKET-062, TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-6 | TICKET-064 | tests/plugin/us-022-menus-write.test.ts | US-022 AC-6: (no preset and an invalid preset: disabled items with the reason; amended 2026-10-22: "a preset note" is one predicate, `isPresetNote`, text check) | ✅ green (TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-7 | TICKET-062, TICKET-064 | tests/unit/us-022-preset-edits.test.ts, tests/plugin/us-022-menus-write.test.ts | US-022 AC-7: (one atomic write; a note without frontmatter not written, the notice (plugin); an edit made while the question was open kept; not YAML and no frontmatter not written; \r\n line ends and a byte-order mark kept) | ✅ green (TICKET-062, TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-8 | TICKET-064 | tests/plugin/us-022-menus-write.test.ts | US-022 AC-8: (the notice; the store reads the note again) | ✅ green (TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-9 | TICKET-064 | tests/plugin/us-022-menus-write.test.ts | US-022 AC-9: (the active preset changed while asking: nothing written, the notice; amended 2026-10-22: the image read at the click before the question and the cover written; an invalid image refused before the question; menu → file replaced → click refused; menu → file deleted → click refused (decision 4); two images with one broken, only its own image read; the file explorer item refused; Stop using as cover and the heading item read no image) | ✅ green (TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-10 | TICKET-064 | tests/plugin/us-022-menus-write.test.ts | US-022 AC-10: (text checks: one caller of editPresetField, .process( only in actions and the vault port) | ✅ green (TICKET-064, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-11 | TICKET-065 | manual (M12) | US-022 AC-11: (whether a right-click moves the cursor; the question names the heading or image) | ✅ M12 passed (build `0.8.0-m12.1`, 2026-10-22) |
| [US-022](../user-stories/US-022-heading-and-image-menus.md) | AC-12 | TICKET-065 | manual (M12) | US-022 AC-12: (the manual check) | ✅ M12 passed (build `0.8.0-m12.1`, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-1 | TICKET-066, TICKET-067 | tests/unit/us-023-template-hook.test.ts, tests/plugin/us-023-template-hook-preview.test.ts, tests/integration/us-023-template-hook-pdf.test.ts | US-023 AC-1: (which template defines `template`: six forms, BOM, CRLF; the hook line right after the import, once, before every generated rule; in the export from the preset; the page fill, ink, gold and four gradients in the PDF, guard: none without the hook) | ✅ green (TICKET-066, TICKET-067, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-2 | TICKET-066, TICKET-067 | tests/unit/us-023-template-hook.test.ts, tests/plugin/us-023-template-hook-preview.test.ts | US-023 AC-2: (other names, indented, commented, empty: no hook; a plain template: the import only; no or a missing template: neither line, also with the flag set) | ✅ green (TICKET-066, 2026-10-22; the plugin tests assert no hook and pass already) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-3 | TICKET-066 | tests/integration/us-023-template-hook-pdf.test.ts | US-023 AC-3: (the heading font, the margins and the header with the running header on lose to the preset, each with the template fill as proof that the hook ran; the template header with the running header off; guards: the same rules after the preset rules win) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-4 | TICKET-066 | tests/integration/us-023-template-hook-pdf.test.ts | US-023 AC-4: (`#let template = 5`: the compiler message at line 3) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-5 | TICKET-066, TICKET-067 | tests/unit/us-023-template-hook.test.ts, tests/plugin/us-023-template-hook-preview.test.ts | US-023 AC-5: (TEMPLATE_RULE_IGNORED for `#set`, `#show`, `#show:` at line start, the line-12 example, none for indented, other names, comments; the content-block case (decision 1); BOM, CRLF, order with the other template warnings; in the export; the warning-codes row) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-6 | TICKET-066 | tests/unit/us-023-template-hook.test.ts | US-023 AC-6: (`template` not in STD_NAMES or PLUGIN_NAMES, no warning for the hook; the generated document never defines `template`) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-7 | TICKET-067 | tests/plugin/us-023-template-hook-preview.test.ts | US-023 AC-7: (the preview source equals the export document and carries the same template copy; a template edited between two previews: the next one reads it, SCAR-016) | ✅ green (TICKET-067, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-8 | TICKET-066 | tests/integration/us-023-template-hook-pdf.test.ts | US-023 AC-8: (the composed note with the MU template: 3 pages, the texts, five colours, four gradients, the cover page alone, the running title and page numbers, the page reference) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-9 | TICKET-067 | tests/plugin/us-023-template-hook-preview.test.ts | US-023 AC-9: (the hook from the preset, from the Defaults only, the preset over the Defaults, none, missing) | ✅ green (TICKET-067, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-10 | TICKET-066 | tests/unit/us-023-template-hook.test.ts | US-023 AC-10: (US-008 AC-9 corrected: definitions available, rules through `template(doc)`) | ✅ green (TICKET-066, 2026-10-22) |
| [US-023](../user-stories/US-023-templates-that-style-the-document.md) | AC-11 | TICKET-068 | manual (M13) | US-023 AC-11: (the MU template in the scratch vault, preview and export by eye, the warning) | ✅ M13 passed (build `0.9.0-m13.1`, 2026-10-22); its finding (seams in the template's fade) fixed and re-checked from the compiled PDF |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-1 | TICKET-069 | tests/tooling/us-024-generator.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-1b | TICKET-069 | tests/tooling/us-024-generator.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-2 | TICKET-069 | tests/unit/us-024-census.test.ts, tests/support/real-census.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-2b | TICKET-069 | tests/unit/us-024-census.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-2c | TICKET-069 | tests/unit/us-024-census.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-3 | TICKET-069, TICKET-070 | tests/unit/us-024-census.test.ts | ✅ green (TICKET-069, TICKET-070, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-4 | TICKET-070, TICKET-074 | tests/tooling/us-024-public.test.ts | ✅ green (TICKET-070, 2026-10-27); rule 2: 3434 checksums OK (TICKET-074) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-5 | TICKET-071 | tests/tooling/us-024-public.test.ts | ✅ green (TICKET-071, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-6 | TICKET-069, TICKET-070 | tests/integration/us-024-sample-pdf.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-7 | TICKET-069 | tests/integration/us-024-sample-pdf.test.ts | ✅ green (TICKET-069, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-8 | TICKET-073 | tests/tooling/us-024-install-sample.test.ts | ✅ green (TICKET-073, 2026-10-27; the rewritten checks run at their next runs) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-9 | TICKET-072 | manual (ticket procedure) | ✅ done (TICKET-072, 2026-10-27; scan results in the ticket) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-10 | TICKET-074 | tests/tooling/us-024-public.test.ts | ✅ green (TICKET-074, 2026-10-27) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-11 | TICKET-074 | tests/tooling/us-024-public.test.ts, manual (ticket procedure) | ✅ green (TICKET-074, 2026-10-27); the clean-copy gate green (1822 passed, 4 skipped, 1 todo; 389 passed, 1 skipped) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-12 | TICKET-072 | manual (ticket procedure) | ✅ done (TICKET-072, 2026-10-27; scan results in the ticket) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-13 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122; the preset check since #126 added the `entries` heading rule) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-14 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-15 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-16 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) — the local-list check ran with a 205-word list built from the vault's note names; it skips without the git-ignored list |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-17 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-18 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) (with AC-16's local-list check) |
| [US-024](../user-stories/US-024-synthetic-public-fixture.md) | AC-19 | #122 | tests/tooling/us-024-entries.test.ts | 🟢 green (G4 2026-11-06, #122) — `Book.md`, `Other.md`, `presets/Sample.md` byte for byte unchanged |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-1 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-2 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-3 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-4 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-5 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-6 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-7 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) — only the missing image here; the credit is read by US-031's caption tests |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-8 | #124 | tests/unit/us-030-entry-settings.test.ts | 🟢 green (G4 2026-11-06, #124) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-9 | #124 | tests/unit/us-030-entry-settings.test.ts | 🟢 green (G4 2026-11-06, #124) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-10 | #125 | tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-11 | #125 | tests/unit/us-030-statblock.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-12 | #125 | tests/unit/us-030-statblock.test.ts, tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-13 | #125 | tests/unit/us-030-statblock.test.ts, tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-14 | #125 | tests/unit/us-030-statblock.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-15 | #125 | tests/unit/us-030-statblock.test.ts, tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-16 | #125 | tests/unit/us-030-statblock.test.ts, tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-17 | #125 | tests/integration/us-030-statblock-pdf.test.ts | 🟢 green (G4 2026-11-06, #125) — the hanging indent of long attack names is not asserted (manual check at 100 %) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-18 | #125 | tests/unit/us-030-statblock.test.ts | 🟢 green (G4 2026-11-06, #125) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-19 | #123, #125 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123 and #125; all 14 codes in warning-codes.md). Strict mode (decision 4 revised 2026-11-06): the entry codes abort like every code, covered by US-006 AC-4's test over `warning-codes.md` |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-20 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-21 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-22 | #123 | tests/unit/us-030-entry-block.test.ts | 🟢 green (G4 2026-11-06, #123) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-23 | #125 | tests/integration/us-030-statblock-pdf.test.ts, tests/unit/us-030-entry-settings.test.ts | 🟢 green (G4 2026-11-06, #125) — inline notes; the run on the generated fixture follows when the generator exists (US-024 AC-13) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-1 | #126 | tests/unit/us-031-layouts.test.ts | 🟢 green (G4 2026-11-06, #126) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-2 | #126, #127 | tests/unit/us-031-layouts.test.ts, tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #126 and #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-3 | #126, #127, #128 | tests/unit/us-031-layouts.test.ts, tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #126 to #128; the interim test retitled to US-032 AC-2) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-4 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-5 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-6 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-7 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-8 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-9 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-10 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-11 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-12 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-13 | #126 | tests/unit/us-031-layouts.test.ts | 🟢 green (G4 2026-11-06, #126) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-14 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-15 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-16 | #127 | tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) — US-027 depth and a cover before the chapter are covered with US-033's tests |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-17 | #126, #127 | tests/unit/us-031-layouts.test.ts, tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-06, #127) — the story's test list; image ratios 1:4 to 4:1, runs of 1 to 4 pairs partly (1 and 2) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-1 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-2 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-3 | #128 | tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) — the choice is per entry (AC-2's table); an unpaired result left alone is checked with US-033's sections |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-3, AC-9, AC-11, AC-12 (amended) | RPG Publisher #128 | tests/integration/us-032-blank-facing-page-pdf.test.ts | 🟢 green (2026-12-26) — the illustration moves to a right page that would stay blank; AC-2's tests in us-032-fit-pdf and us-031-grow-pdf got a partner entry |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-4 | #128 | tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-5 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-6 | #128 | tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-7 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-8 | #128 | tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-9 | #128 | tests/unit/us-032-fit.test.ts | 🟢 green (G4 2026-11-06, #128) — from the facts; the real right-page fill of a spread is measured with the fixture |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-10 | #128 | tests/unit/us-032-fit.test.ts, tests/plugin/us-032-entry-report-export.test.ts (added at G4), tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-11 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) — the opener after an overflow goes with US-033's tests |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-12 | #128 | tests/unit/us-032-fit.test.ts, tests/integration/us-032-fit-pdf.test.ts | 🟢 green (G4 2026-11-06, #128) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-1 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-2 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-3 | #129 | tests/unit/us-033-openers.test.ts, tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-4 | #129 | tests/unit/us-033-openers.test.ts, tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-5 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-6 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-7 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-8 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-9 | #130 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #130) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-10 | #130 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #130) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-11 | #130 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #130) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-12 | #130 | tests/unit/us-033-openers.test.ts, tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #130) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-13 | #129 | tests/unit/us-033-openers.test.ts | 🟢 green (G4 2026-11-06, #129) |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-14 | #129 | tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129 and #130) — a TOC before the chapter and the glossary after are not yet tested |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-15 | #129 | tests/unit/us-033-openers.test.ts, tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-06, #129 and #130) — intros of 0.3 and 1.0 pages and linkPageLevel 2 and 6 not yet |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-1 | #132 | tests/unit/us-034-print-checks.test.ts, tests/plugin/us-034-print-export.test.ts, tests/plugin/us-029-layout.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-2 | #132 | tests/unit/us-034-print-checks.test.ts, tests/integration/us-034-print-pdf.test.ts, tests/integration/us-034-fixed-images-pdf.test.ts, tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) — the G2 "inline image" input repaired (SCAR-023): an image in text is a block |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-3 | #132 | tests/unit/us-034-print-checks.test.ts, tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-4 | #132 | tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) — export never stops in strict mode; the preview counts it (pixel widths before its smaller copies) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-5 | #133 | tests/unit/us-034-print-checks.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-6 | #133 | tests/integration/us-034-print-pdf.test.ts, tests/integration/us-034-gap-fixture-pdf.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-7 | #133 | tests/integration/us-034-print-pdf.test.ts, tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) — the G2 "Go to" input repaired (SCAR-023): a 60 mm column, the whole line quoted |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-8 | #133 | tests/unit/us-034-print-checks.test.ts, tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-9 | #131 | tests/unit/us-034-print-checks.test.ts, tests/unit/us-034-pdf-reader.test.ts; guard: every test reading PDFs through tests/support/pdf.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-10 | #133 | tests/integration/us-034-print-pdf.test.ts | 🟢 green (G4 2026-11-07) |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-11 | #133 | tests/integration/us-034-print-pdf.test.ts, tests/plugin/us-034-print-export.test.ts | 🟢 green (G4 2026-11-07) — in the worker, no compiler init |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-12 | #133 | tests/integration/us-034-print-pdf.test.ts | 🟢 green (G4 2026-11-07) — full-width text tested; callouts, tables (cells 10 pt apart, measured), footnotes and floats not tested |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-13 | #133 | tests/unit/us-034-print-checks.test.ts, tests/integration/us-034-print-pdf.test.ts, tests/integration/us-034-gap-fixture-pdf.test.ts | 🟢 green (G4 2026-11-07) — the fixture's gap paragraph guarded (with a justifying template) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-1 | #125, #134 | tests/unit/us-035-model.test.ts, tests/plugin/us-035-preview.test.ts, tests/plugin/us-035-preview-cases.test.ts | 🟢 green (G4 2026-11-07, #134) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-2 | #125, #134 | tests/unit/us-035-model.test.ts, tests/integration/us-035-model-vs-pdf.test.ts, tests/plugin/us-035-preview-cases.test.ts | 🟢 green (G4 2026-11-07, #134) — the preview draws the model's parts in order |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-3 | #125, #134 | tests/unit/us-035-model.test.ts, tests/plugin/us-035-preview.test.ts, tests/plugin/us-035-preview-cases.test.ts | 🟢 green (G4 2026-11-07, #134) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-4 | #125, #134 | tests/unit/us-035-model.test.ts, tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07, #134) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-5 | #134 | tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-6 | #134 | tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-7 | #134 | tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07) — the live-preview rebuild after a preset change: manual check (not measured, #137) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-8 | #134 | tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07) — the real time: manual check (#137) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-9 | #134 | tests/plugin/us-035-preview.test.ts, tests/plugin/us-035-preview-cases.test.ts | 🟢 green (G4 2026-11-07) |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-10 | #134 | tests/unit/us-035-model.test.ts, tests/plugin/us-035-preview.test.ts, tests/integration/us-035-model-vs-pdf.test.ts, tests/plugin/us-035-preview-cases.test.ts | 🟢 green (G4 2026-11-07) — the M-file is #137's |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-11 | #134 | tests/plugin/us-035-preview.test.ts | 🟢 green (G4 2026-11-07) — a call from a Dataview script: manual check (not measured, #137); contract in docs/technical/entry-block.md |
| [US-035](../user-stories/US-035-entry-block-preview-in-obsidian.md) | AC-12 | #138 | tests/plugin/us-035-box-row.test.ts | 🟢 green (G4 2026-11-08, #138; 6 of 6 mutants caught) — the layout itself measured in WebKit (story AC-12) and checked in Obsidian by eye: M22 step 10 |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-1 | #135 | tests/unit/us-036-sheet.test.ts, tests/integration/us-036-sheet-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-2 | #135 | tests/unit/us-036-sheet.test.ts | 🟢 green (G4 2026-11-07, #135) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-3 | #135 | tests/unit/us-036-sheet.test.ts, tests/integration/us-036-sheet-pdf.test.ts, tests/integration/us-036-sheet-book-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) — the small-boxes case measured on a 40 mm area (the AC example corrected) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-4 | #135 | tests/integration/us-036-sheet-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-5 | #135, #136 | tests/unit/us-036-sheet.test.ts, tests/integration/us-036-sheet-pdf.test.ts, tests/plugin/us-036-export-sheet.test.ts (G2 addendum, #136), tests/integration/us-036-sheet-compile.test.ts | 🟢 green (G4 2026-11-07, #135, #136) — the A4 compile measured at 216 ms; the manual export into a scratch folder is #137's |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-5 (#124) | #124 | tests/unit/us-036-sheet-icons.test.ts, tests/integration/us-036-sheet-icons-pdf.test.ts, tests/integration/us-036-sheet-icons-routes.test.ts | 🟢 green (G4 2026-12-24, #124) — the icons of the A4 sheet read in every export with the switch on; counted as pictures in the finished PDF (the key reader of #163 could not see them), both Book routes, strict mode |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-6 | #135 | tests/integration/us-036-sheet-pdf.test.ts, tests/integration/us-036-sheet-book-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) — two across in a wide text area |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-7 | #135 | tests/integration/us-036-sheet-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-7a (#157) | #163 | tests/integration/us-036-sheet-key.test.ts, tests/unit/us-036-sheet.test.ts, tests/integration/us-036-sheet-compile.test.ts | 🟢 green (G4 2026-11-10, #163; 7 of 7 mutants caught — the item as one box, the weak gap and the icon's shift by the text checks only, since the PDF reader does not see SVG icons) — the key's gap, lines and shift read from `<o2t-sheet>`; a preset text font tested (SCAR-019); no manual check (decision 5) |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-8 | #135 | tests/integration/us-036-sheet-pdf.test.ts, tests/integration/us-036-sheet-book-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) — A4 16, A5 5, measured |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-9 | #135 | tests/integration/us-036-sheet-pdf.test.ts, tests/integration/us-036-sheet-book-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) — facing pages off and two chapters tested; a 7-cell track not tested |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-10 | #135 | tests/unit/us-036-sheet.test.ts, tests/integration/us-036-sheet-pdf.test.ts, tests/integration/us-036-sheet-book-pdf.test.ts | 🟢 green (G4 2026-11-07, #135) — the print check at 100 % is a manual check (#137) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-16, AC-16a (#139) | #140 | tests/unit/us-030-wrap.test.ts, tests/integration/us-030-wrap-pdf.test.ts | 🟢 green (G4 2026-11-09, #140; 5 of 5 mutants caught after two tests were tightened) — the blocks with kinds, the split, every word once and in order and inside the text area (SCAR-028: glyphs below the page are in the PDF text too), the first full-width line at the left edge, the sub-heading sweep, real paragraphs with page numbers on and off, a justifying and indenting template |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-16b, AC-17 (#139) | #140 | tests/unit/us-030-wrap.test.ts, tests/integration/us-030-wrap-pdf.test.ts | 🟢 green (G4 2026-11-09, #140; 5 of 5 mutants caught after two tests were tightened) — nested entry, chapter = outside, a US-025 break ends the blocks; 3 guards green before the code (they forbid over-gathering) |
| [US-030](../user-stories/US-030-entry-data-and-statblock.md) | AC-16c (#160) | #164 | tests/integration/us-030-wrap-join-pdf.test.ts, tests/integration/us-030-wrap-pdf.test.ts, tests/integration/us-031-grow-pdf.test.ts (US-031 AC-7b and US-032 AC-2 inputs recalibrated) | 🟢 green (code 2026-11-10, #164; 7 of 7 mutants caught by behaviour tests) — text baselines at the cut read from the PDF; M28 part A passed 2026-11-10 (scratch vault, plain and justified); part B (the author's preset) not run |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-7a, AC-9, AC-14 (#139) | #141 | tests/integration/us-031-grow-pdf.test.ts, tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-09, #141; 5 of 5 mutants caught) — grown and centred, the 3:2 that cannot grow, the sweep with both branches (SCAR-021, SCAR-023), page-landscape past 40 %; the old 40 % assertion amended to "at least" |
| [US-031](../user-stories/US-031-entry-layouts-on-facing-pages.md) | AC-7b, AC-9, AC-15 (#139) | #142 | tests/integration/us-031-grow-pdf.test.ts, tests/integration/us-031-layouts-pdf.test.ts | 🟢 green (G4 2026-11-09, #142; 4 of 5 mutants caught, 1 equivalent: a tie with text left; inputs of the sweeps calibrated) — no text, the tie, the table on a sweep with each row reached, page-portrait on and off facing pages; the old portrait tests pinned to the columns form |
| [US-032](../user-stories/US-032-entry-fit-overflow-and-auto-layout.md) | AC-2, AC-9 (#139) | #141, #142 | tests/integration/us-031-grow-pdf.test.ts | 🟢 green (AC-9 G4 #141; AC-2 G4 #142, calibrated: minScale 100, a 9:10 picture) — auto picks page-portrait when only the stacked form fits; the space below a centred picture counts |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-7, AC-12 (#139) | #143 | tests/unit/us-030-wrap.test.ts, tests/integration/us-033-quick-reference-139-pdf.test.ts | 🟢 green (G4 2026-11-09, #143; 4 of 4 mutants caught after one test was added) — header of every quick-reference page and the sheet page at levels 1 to 6, empty title, a long table, the chapter at level 2 |
| [US-033](../user-stories/US-033-entry-openers-navigation-quick-reference.md) | AC-9, AC-11 (#139) | #144 | tests/unit/us-030-wrap.test.ts, tests/integration/us-033-quick-reference-139-pdf.test.ts, tests/integration/us-033-openers-pdf.test.ts | 🟢 green (G4 2026-11-09, #144; 5 of 5 mutants caught) — box label (`boxColumnLabel`), no Section column, section rows repeated after a break, no rows without sections (guard), entry links; the old `Entry Section` assertion amended |
| [US-034](../user-stories/US-034-print-checks-resolution-and-word-gaps.md) | AC-2 (#139) | #141 | tests/integration/us-031-grow-pdf.test.ts | 🟢 green (G4 2026-11-09, #141; 5 of 5 mutants caught) — the grown picture recorded at its drawn width |
| [US-036](../user-stories/US-036-encounter-sheet.md) | AC-6 (#139) | #143 | tests/integration/us-033-quick-reference-139-pdf.test.ts | 🟢 green (G4 2026-11-09, #143; 4 of 4 mutants caught after one test was added) — the sheet page shows its title at levels 1 to 6 |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-1 | #148 | tests/unit/us-037-page-layout.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — the exact 575 bytes of the example, offsets, the join after `%%EOF`, the trailer; the input not changed |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-2 | #148, #149 | tests/unit/us-037-page-layout.test.ts, tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — the generation kept (unit); the real book: Typst's bytes as prefix, catalog keys `PageLayout` + Typst's, the xref walk of two sections, `/Size` kept |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-3 | #148 | tests/unit/us-037-page-layout.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — two fresh module loads |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-4 | #149 | tests/plugin/us-037-export-spreads.test.ts, tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — true / false / absent in the run; the command hands over the effective value (A5 print, A4 digital, a preset switching it either way over the Defaults); the single-sided book byte for byte (integration; green before the code: it pins "unchanged") |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-5 | #149 | tests/plugin/us-037-export-spreads.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — the sheet as compiled, the book updated |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-6 | #149 | tests/plugin/us-037-export-spreads.test.ts, tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — the kept compile of three (fit) and the fallback updated once; strict mode not stopped; cover, blank page, roman folios on the real book |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-7 | #149 | tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — pages, bookmarks, links equal on the updated real book (with an assert that it is updated) |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-8 | #149 | tests/plugin/us-037-export-spreads.test.ts, tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — the scan gets the written bytes; on the real justified book the report's count equals the scan of the compiled file |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-9 | #148, #149 | tests/unit/us-037-page-layout.test.ts, tests/plugin/us-037-export-spreads.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — nine forms with their reason, the bytes unchanged, the warning text; one warning in the report, the PDF as compiled |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-10 | #148, #149 | tests/unit/us-037-page-layout.test.ts, tests/plugin/us-037-export-spreads.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — three values kept; a nested `/PageLayout` does not count; no warning in the run |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-11 | — | tests/integration/us-037-spreads-pdf.test.ts | 🟢 green (G2 2026-11-09) — the guard of Typst 0.14.2's form, facing and single-sided |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | AC-12 | #149 | tests/tooling/us-037-one-writer.test.ts | 🟢 green (G4 2026-11-09, #148/#149) — one file with `PageLayout`, one call in `run-export.ts`; the walk counts the files |
| [US-037](../user-stories/US-037-facing-pages-open-as-spreads.md) | (SCAR-028) | — | tests/unit/us-037-pdf-structure-reader.test.ts | 🟢 green (G2 2026-11-09) — the test readers `walkXref`, `readPdfCatalog` per syntax rule (12 tests) |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-1 | #153, #154 | tests/unit/us-038-details-scan.test.ts, tests/unit/us-038-details-block.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — the block is data, every level 1 to 6, every fence, the entry scan sees no details node and keeps its place |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-2 | #153, #154 | tests/unit/us-038-details-scan.test.ts, tests/unit/us-038-details-block.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — empty block, case rules, ignored keys, invalid YAML at the first line |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-3 | #153, #154 | tests/unit/us-038-details-scan.test.ts, tests/unit/us-038-details-block.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — orphan, twice, quote / callout / list quote, glossary, with an entry (either order), each one warning with its line |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-4 | #153 | tests/unit/us-038-details-model.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — the story table through the model and through the conversion; value matching; flags; unmapped; not text; order |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-5 | #153 | tests/unit/us-038-details-settings.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — the group and its messages, preset notes only, the effective settings, the details rows, no group |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-6 | #154 | tests/unit/us-038-details-look.test.ts, tests/unit/us-038-details-convert.test.ts, tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — look values, the call and the helper text, colour / size / grayscale in the PDF, one / three / ten items |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-7 | #154 | tests/unit/us-038-details-convert.test.ts, tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — the exact call and its place, icons by their vault names, escaping, a missing icon; the printed order in the PDF |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-8 | #154 | tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — wrap onto a second line, 1,500 words printed once in order inside the text area, not justified, the guard of the icon-to-word join (space parts them, `~` does not) |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-9 | #154 | tests/unit/us-038-details-convert.test.ts, tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — link kept, page number rule (switch, folios, level), Markdown link, unresolved, label replaces link, image and embed as text, a link annotation in the PDF |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-10 | #154 | tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — the sweep (132 cases: 11 lengths × 6 levels × 2 rows) heading, row and text on one page, no convergence warning, the sweep crosses an edge; bookmarks as without the block |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-11 | #154 | tests/unit/us-038-details-convert.test.ts, tests/integration/us-038-details-pdf.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — followers (list, table, quote, code, callout), block-start characters, bold, twice, entries chapter / quick reference / sheet unchanged, inside an entry body, after a page break, template, footnote |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-12 | #153, #154, #155 | tests/unit/us-038-details-block.test.ts, tests/unit/us-038-details-model.test.ts, tests/plugin/us-038-details-strict.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — exact warning lists once each; strict mode stops, the report lists each |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-13 | #154 | tests/unit/us-038-details-convert.test.ts | 🟢 green (G4 2026-11-09, #153/#154) — no group / empty items / no blocks: the same Typst as the note without blocks, no helper |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-14 | #155 | tests/plugin/us-038-details-processor.test.ts | 🟢 green (G4 2026-11-09, #155) — the row, look, grayscale, links, notices, preset read at each draw, no click handlers, the wiring in main.ts and styles.css |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-15 | #155 | tests/plugin/us-038-details-processor.test.ts | 🟢 green (G4 2026-11-09, #155) — renderDetails, the notice without a group, version 1, one api object |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-16 | #153, #154, #155 | tests/tooling/us-038-one-place.test.ts | 🟢 green (G4 2026-11-09, #155) — one language name, one scan reader, one model with three callers, main.ts hands over, plugin names |
| [US-038](../user-stories/US-038-detail-rows.md) | AC-17 | #156 | tests/tooling/us-038-one-place.test.ts | 🟢 green (G4 2026-11-09, #156) — the contract, the manual page, the warning rows, the map, the architecture page |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-1 | #184 | tests/unit/us-043-encounter-read.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — the block found, its YAML out of the tree, an emptied marker at its place; fences; unknown keys; invalid YAML |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-2 | #184 | tests/unit/us-043-encounter-read.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — counts N, NdM, dM, 0; bad counts; 99 cap |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-3 | #184 | tests/unit/us-043-encounter-read.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — labels, clashes both orders, repeated names, the invariant, the dice note |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-4 | #184 | tests/unit/us-043-encounter-read.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — the entry reader's values and warnings, blank rows |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-5 | #184, #185 | tests/unit/us-043-encounter-row.test.ts, tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — stats, traits, boxes 0/1/15/16/45/46, tracks none/1/4/7, attacks; drawn and read back from the PDF |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-6 | #184, #185 | tests/unit/us-043-encounter-row.test.ts, tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — blank rows with 15/30/45 boxes, every cell, three slots |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-7 | #185 | tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — no text frame in a box, cell or the notes line's 4.5 mm (frames; the ink by the manual check, #186) |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-8 | #185 | tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — two across at 186 mm (91 mm rows), one across at 124 mm, rows unbroken over pages, title with the first row |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-9 | #185 | tests/unit/us-043-encounter-place.test.ts, tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — two blocks, containers, glossary, entries chapter, no statblock, source lines, special characters, a room per page, grayscale |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-10 | #185 | tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — the preview compiles the same Typst (US-012 AC-13); the reading view shows a code block (decision D1, no test) |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-11 | #184 | tests/unit/us-043-encounter-row.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — no new field; non-default box counts and tracks |
| [US-043](../user-stories/US-043-prefilled-encounter-rows.md) | AC-12 | #185 | tests/integration/us-043-encounter-pdf.test.ts | 🟢 green (G4 2026-11-25, #184/#185) — the PDF read back, warnings exact, 300 rows within 120 s; the print check is #186 |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-1 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts | US-025 AC-1: (the field: six keys, four values, messages with lines, unknown keys, the Defaults, merge key by key) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-2 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts, tests/integration/us-025-page-breaks-pdf.test.ts | US-025 AC-2: (the three lines per side, facing pages off; the four page rows (the third re-measured at G2); guard: none = today) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-3 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts | US-025 AC-3: (no break for terms, in-term headings, callout, quote, list item, empty headings; the glossary heading breaks) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-4 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts | US-025 AC-4: (the four rows of meeting rules; a block between gives two breaks) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-5 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts, tests/integration/us-025-page-breaks-pdf.test.ts | US-025 AC-5: (the first block breaks (decision 1); the five measured starts of the PDF) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-6 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts, tests/integration/us-025-page-breaks-pdf.test.ts | US-025 AC-6: (`o2t-blank` a plugin name and in the furniture; added pages folio only, no header (guard: headers read on other pages)) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-7 | TICKET-076, TICKET-077 | tests/plugin/us-025-break-rows.test.ts | US-025 AC-7: (the dropdown row kind, six rows, saved at once, owned by a preset, reset question (draw, change, use)) | ✅ green (TICKET-076, 2026-10-28); drawn in Obsidian: M15 passed (build `0.10.0-m15.1`, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-8 | TICKET-075 | tests/integration/us-025-page-breaks-pdf.test.ts | US-025 AC-8: (the composed note: texts, sides, no break in box or term, page references, added pages, template hook) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-9 | TICKET-075 | tests/unit/us-025-page-breaks.test.ts | US-025 AC-9: (each value at levels 1, 2, 3, 6, facing pages on and off (32 cases)) | ✅ green (TICKET-075, 2026-10-28) |
| [US-025](../user-stories/US-025-page-breaks-by-heading.md) | AC-10 | TICKET-075, TICKET-077 | tests/plugin/us-025-break-rows.test.ts | US-025 AC-10: (the preview source holds the breaks; an edit reaches the next request) | ✅ green (TICKET-075, 2026-10-28); by eye: M15 passed (2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-1 | TICKET-078 | tests/unit/us-026-book-parts.test.ts, tests/unit/us-017-heading-rules.test.ts | US-026 AC-1: (rule names, built-in mapping, new message (US-017 tests narrowed at G2), parts moved, preset words, `Colophon: none`, no part in callout or glossary; guard: as today) | ✅ green (TICKET-078, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-2 | TICKET-078 | tests/unit/us-026-book-parts.test.ts | US-026 AC-2: (hidden: marker with the label, links resolve; printed: as today) | ✅ green (TICKET-078, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-3 | TICKET-079, TICKET-085 (the two rows with contents) | tests/integration/us-026-book-parts-pdf.test.ts, tests/unit/us-026-book-parts.test.ts (decision 5) | US-026 AC-3: (the page table (cover, colophon, contents, first chapter left and right, no cover); cover only as today; a long colophon; decision 5: a printed colophon gets no US-025 break; decision 7: text before the first H1 is front matter, no H1: the chapter at the body's first block) | ✅ green (TICKET-079, 2026-10-28; the two rows with contents with TICKET-085, 2026-10-29); the `firstChapter: right` row asserts the contents on p. 4 |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-4 | TICKET-079 | tests/integration/us-026-book-parts-pdf.test.ts | US-026 AC-4: (roman off; folios off; decision 6: a page reference into the front matter prints the arabic count `3`, into the body `1`) | ✅ green (TICKET-079, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-5 | TICKET-079 | tests/integration/us-026-book-parts-pdf.test.ts, tests/unit/us-026-book-parts.test.ts (decision 5) | US-026 AC-5: (padding swept (signatures 4, 8; back notes of one and several pages; expected pages from a run without padding); the story examples; padding at the end; decision 5: printed back notes get no US-025 break, signatures 0 and 8, guard: a body H1 keeps its rule) | ✅ green (TICKET-079, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-6 | TICKET-079 | tests/integration/us-026-book-parts-pdf.test.ts | US-026 AC-6: (padding pages folio only; no header on colophon and back notes; arabic back-notes folio; guard: a header elsewhere) | ✅ green (TICKET-079, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-7 | TICKET-079 | tests/integration/us-026-book-parts-pdf.test.ts | US-026 AC-7: (facing pages off with and without the cover blank page; padding still counts) | ✅ green (TICKET-079, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-8 | TICKET-078 | tests/unit/us-026-book-parts.test.ts | US-026 AC-8: (joined colophon and back notes with BOOK_PART_JOINED, empty hidden part with BOOK_PART_EMPTY; guard: empty printed part kept) | ✅ green (TICKET-078, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-9 | TICKET-079, TICKET-080 | tests/unit/us-026-book-parts.test.ts, tests/plugin/us-026-book-rows.test.ts | US-026 AC-9: (every field at each value, messages (written at G2), Defaults, built-ins; the five rows (labels written at G2)) | ✅ unit green (TICKET-079, 2026-10-28); the rows green (TICKET-080, 2026-10-28) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-10 | TICKET-079, TICKET-080, TICKET-082 | tests/integration/us-026-book-parts-pdf.test.ts, tests/plugin/us-026-book-rows.test.ts | US-026 AC-10: (the composed book with and without the cover blank page; the preview) | ✅ the composed PDF green (TICKET-079, 2026-10-28); the preview green (TICKET-080, 2026-10-28; it passed before the rows: the core of TICKET-079 suffices); by eye in M16 (TICKET-082, passed 2026-10-29) |
| [US-026](../user-stories/US-026-book-parts-and-signatures.md) | AC-11 | TICKET-081 | tests/unit/us-026-book-parts.test.ts | US-026 AC-11: (the sample preset maps a colophon and back notes that Book.md has) | ✅ green (TICKET-081, 2026-10-29; 4 mutants caught) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-1 | TICKET-083 | tests/unit/us-027-table-of-contents.test.ts | US-027 AC-1: (fields, messages, Defaults without heading and position, built-ins; preset over Defaults over built-in, empty title, the place from the preset) | ✅ green (TICKET-083, 2026-10-29) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-2 | TICKET-084 | tests/unit/us-027-table-of-contents.test.ts, tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-2: (title and outline lines, escaping, empty title, scoped switches; dots and folios in the PDF (reachable: checked with a hand-written outline); guard: depth 0 = today) | ✅ green (TICKET-084, TICKET-085, 2026-10-29) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-3 | TICKET-084 | tests/unit/us-027-table-of-contents.test.ts, tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-3: (listed and unlisted headings, links to the heading pages, callout, quote and list-item headings bookmarked) | ✅ green (TICKET-084, TICKET-085, 2026-10-29) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-4 | TICKET-085 | tests/unit/us-027-table-of-contents.test.ts, tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-4: (after the colophon; without a colophon p. 1 or p. 3 after a cover) | ✅ green (TICKET-085, 2026-10-29; facing pages off added) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-5 | TICKET-085 | tests/unit/us-027-table-of-contents.test.ts, tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-5: (before, after the section, after the last H1, comparison, first match, TOC_HEADING_MISSING, not an H2; body folio (decision 5)) | ✅ green (TICKET-085, 2026-10-29; decision 6 added; the comparison test sharpened) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-6 | TICKET-085 | tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-6: (long contents run on, no header, new page after; roman folio; swept across the page edge, SCAR-021) | ✅ green (TICKET-085, 2026-10-29; sweep; foreword without a colophon added) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-7 | TICKET-086, TICKET-088 (M17) | tests/plugin/us-027-contents-menu.test.ts | US-027 AC-7: (lines with items, questions, depth 2 with the contents off, Remove, disabled reasons, the atomic edit) | ✅ green (TICKET-086, 2026-10-29; effective depth, decision 6, empty group added) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-8 | TICKET-087, TICKET-088 (M17) | tests/plugin/us-027-contents-menu.test.ts | US-027 AC-8: (the four rows (renamed at G2), owned by a preset; the details pop-up and `Contents place`; the preview) | ✅ green (TICKET-087, 2026-10-29; the preview with TICKET-084) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-9 | TICKET-085, TICKET-088 | tests/integration/us-027-table-of-contents-pdf.test.ts | US-027 AC-9: (the composed book) | ✅ green (TICKET-085, 2026-10-29; US-026 decision 8: `1 Colophon`, `2 Rules`) |
| [US-027](../user-stories/US-027-table-of-contents.md) | AC-10 | TICKET-083, TICKET-084 | tests/unit/us-027-table-of-contents.test.ts | US-027 AC-10: (depths 1, 2, 3, 6; the four switch pairs; title and numbering off) | ✅ green (TICKET-083, TICKET-084, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-1 | TICKET-089 | tests/unit/us-028-image-fit.test.ts | US-028 AC-1: 3 tests (field, message, Defaults in effect and beaten by a preset, built-in 100) | ✅ pass (TICKET-089, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-2 | TICKET-090 | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-2: (not in a table cell, link, heading, footnote, missing image, cover (guards)) | ✅ pass (TICKET-090, 092, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-3 | TICKET-090, TICKET-091, [TICKET-096](../tickets/TICKET-096-image-fit-floats.md), [TICKET-097](../tickets/TICKET-097-image-fit-own-page.md) | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-3: (probe and call with path, label, line, name (amended at G2), numbering, determinism, a look-alike heading, sides, caption, size, helper once; the full-width block only where floats are off (decision 12); the floated figure's label and the room correction (decision 13)) | ✅ pass (TICKET-090, 091, 092, 096, 2026-10-29) (TICKET-097 green 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-4 | TICKET-090, TICKET-091, TICKET-092, [TICKET-096](../tickets/TICKET-096-image-fit-floats.md), [TICKET-097](../tickets/TICKET-097-image-fit-own-page.md) | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-4: (swept by the rules (reachable: a simulated helper passes, two mutants fail); shrink rescues; stable; no float before a page break; a float's text fills the gap except at the last case of a run (decision 12; red with V3, green with C3); no float on its own page, the sample's Book.md single-sided at 70 (decision 13; red with CUR, green with F1)) | ✅ pass (TICKET-090 to 092, 096, 2026-10-29) (TICKET-097 green 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-5 | TICKET-091, TICKET-092 | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts, tests/plugin/us-028-fit-warnings.test.ts | US-028 AC-5: (warnings from decisions, other shapes ignored, the name through typstString; the compiler service returns the values; one per image in order) | ✅ pass (TICKET-091, 092, 2026-10-29; the order test by messages, the query tests added) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-6 | TICKET-090, TICKET-091, TICKET-092 | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-6: (reserves of callout, nested callout, quote, list item; never floats, swept with both images) | ✅ pass (TICKET-090 to 092, 2026-10-29; the drawn width asserted) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-7 | TICKET-090, TICKET-091, TICKET-092 | tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-7: (caption, width, width and height, swept) | ✅ pass (TICKET-091, 092, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-8 | TICKET-091, [TICKET-096](../tickets/TICKET-096-image-fit-floats.md) | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-8: (the tightest edge allowed in the float rule, only at the last case of a run of floats (`expectFloatsFill`)) | ✅ pass (TICKET-091, 092, 096, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-9 | TICKET-093, TICKET-094 | tests/plugin/us-028-image-rows.test.ts | US-028 AC-9: (the row, saved, owned, reset question; the preview) | ✅ pass (TICKET-093, 2026-10-29; the preview test with the image in the rig vault); M18 passed 2026-10-29 (TICKET-094) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-10 | TICKET-090 | tests/unit/us-028-image-fit.test.ts | US-028 AC-10: (at 100 byte-identical to today) | ✅ pass (TICKET-090, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-11 | TICKET-092, TICKET-094 | tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-11: (the composed book; #116: it settles, read with Typst's warnings) | ✅ pass in the PDF (TICKET-092, 2026-10-29); M18 passed 2026-10-29 (TICKET-094); the settle check green at G2 (2026-11-03, a measured fact) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-12 | TICKET-089, TICKET-090, TICKET-092 | tests/unit/us-028-image-fit.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-12: (10, 50, 70, 99 (and 100) with facing pages on and off) | ✅ pass (TICKET-089, 090, 092, 2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-13 | [TICKET-095](../tickets/TICKET-095-image-fit-look.md) | tests/integration/us-028-image-fit-pdf.test.ts, tests/unit/us-028-image-fit.test.ts | US-028 AC-13: 1 PDF test (a composed note at 70 equals the output at 100), the page-turn case in every sweep, 2 unit tests (the AC-3 probe line) | ✅ pass (2026-10-29) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-14 | #117, #118 | tests/unit/us-028-settle.test.ts, tests/plugin/us-028-settle-export.test.ts, tests/integration/us-028-settle-pdf.test.ts | US-028 AC-14: (`layoutSettled` on the measured texts; the worker reads the warnings from its world, with the decisions, a thrown world gives nothing; the compiler service's `settled`; the preview counts it (decision C); the readers checked on known inputs, SCAR-028) | ✅ pass (#117, #118, 2026-11-03; 21 mutants caught); the export's report with #119 (green) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-15 | #117, #119 | tests/unit/us-028-settle.test.ts, tests/plugin/us-028-settle-export.test.ts, tests/integration/us-028-settle-pdf.test.ts, tests/integration/us-028-image-fit-pdf.test.ts | US-028 AC-15: (`nextFitCompile` steps 2 to 4, the 0.001 ratio, foreign values, the limit 8, the notice; the export loop with a scripted compiler: once, seeded to 3, seeded then pinned, no fit-flow, unread warnings; generated seeds 1, 3 and `h1: right` settle at 4, 6, 2 at a fixed point; Book.md settles in one compile) | ✅ pass (#117, #119, 2026-11-03; mutants caught, 2 survivors turned into tests) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-16 | #117, #119 | tests/plugin/us-028-settle-export.test.ts, tests/plugin/us-008-export-command.test.ts, tests/integration/us-028-settle-pdf.test.ts | US-028 AC-16: (after 30 (8 until 2026-12-03) the note at 100, `IMAGE_FIT_OFF`, not settled either, the injected limit, strict mode, no fallback given; the export command's second conversion at 100 from the same note text; a real fallback with the limit 2) | ✅ pass (#119, 2026-11-03) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-17 | #117 | tests/unit/us-028-settle.test.ts, tests/unit/us-016-callouts-convert.test.ts, tests/integration/us-028-settle-pdf.test.ts | US-028 AC-17: (the hints lines once before the helper, none at 100; the helper's decision lines; plugin names; `withFitHints` text, unchanged without the lines, deterministic; two exports write the same `.typ`) | ✅ pass (#117, 2026-11-03; 14 mutants caught); the two-exports test with #119 |
| [US-028](../user-stories/US-028-image-fit.md) | AC-18 | #120 | tests/support/settle.ts, tests/integration/us-028-settle-pdf.test.ts | US-028 AC-18: (`generatedNote` checked; minScale 10, 50, 70, 99 × facing on/off × no break, `h1: right`: the written `.typ` settles alone, `IMAGE_FIT_OFF` exactly when it fell back) | ✅ pass (#119, 2026-11-03); time limits measured (#120, 2026-11-03); M20 handed over |
| [US-028](../user-stories/US-028-image-fit.md) | AC-19 | #206, #207 | tests/plugin/us-028-worker-per-export.test.ts, tests/plugin/us-007-compiler-service.test.ts, tests/integration/us-007-compile-service.test.ts, tests/integration/us-028-settle-pdf.test.ts | US-028 AC-19: (the compile session: one worker, one init, terminated once at the end; the sheet in the same worker; two exports two workers; single compiles keep their own worker; a panic or crash at compile 1, 2, the pinned compile, the fallback, the sheet: one retry in a new worker with the same text, files and report as without; a second failure fails; failures at two compiles; a Typst error not retried; dispose, end() and cancel during and between compiles; a thrown host error; real worker: two compiles see the export's image, the next export does not; the real exports counted one worker) | 🟢 green: the compile session (#206, G4 2026-12-03; 13 session tests incl. end() during a compile, the us-007 real-worker session test) and the export on it (#207, G4 2026-12-03; the real exports count one compile worker, the word-gap scan's own not counted) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-20 | #205 | tests/unit/us-028-settle.test.ts, tests/plugin/us-028-settle-export.test.ts | US-028 AC-20: (`nextFitCompile` takes a settled pinned compile; `unsettledFitWarnings` 0/1/12, the 16 text pairs, whole percent, tolerance, foreign values; the export: written pinned `.typ`, one warning per image besides AC-5's, none after a seeded result, strict mode, step 5 still falls back; registry and manual rows) | 🟢 green (G4 2026-12-03, #205) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-21 | #205, #207 | tests/integration/us-028-settle-pdf.test.ts, tests/unit/us-028-settle.test.ts, tests/plugin/us-028-settle-export.test.ts | US-028 AC-21: (generated notes of 200 images, seeds 1, 2, 3, settle at 14, 12, 17 in one worker; the limit 30, its notice and `IMAGE_FIT_OFF` text; the minScale ranges counted one worker; time limits set at G4 from a full run) | 🟢 green (#205 and #207, G4 2026-12-03): 200 images seeds 1–3 settle at 14, 12, 17 in one worker; time limit 60 s from three full runs (7.4–19.2 s) |
| [US-028](../user-stories/US-028-image-fit.md) | AC-22 | #126 | tests/unit/us-028-settle.test.ts, tests/plugin/us-028-settle-export.test.ts | US-028 AC-22: (1, 2, 3 and 30 compiles in the message; stuck at 3, limits 1 and 2 through the export; manual and registry) | ✅ green (#126, 2026-12-25) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-1 | #111, #112 | tests/plugin/us-029-layout.test.ts, tests/plugin/us-029-settings-tab.test.ts | US-029 AC-1: (layout data as the table; 37 + 10 + 3 rows once; toggle names its row; drawn sections and rows in order; no modal row on the tab) | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-2 | #111, #112 | tests/plugin/us-029-layout.test.ts, tests/plugin/us-029-settings-tab.test.ts | US-029 AC-2: (descriptions; toggle, reset, gear and tooltip; no gear without rows; Strict mode without reset). The gear’s kept space: M19 | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-3 | #111, #112 | tests/unit/us-029-effective-value.test.ts, tests/plugin/us-029-settings-tab.test.ts, tests/plugin/us-029-panel.test.ts | US-029 AC-3: (effective value: unset, true, false, built-in false, owned; eight built-ins; drawn toggles on the tab, in a modal, owned in the panel) | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-4 | #111, #112 | tests/plugin/us-029-layout.test.ts, tests/plugin/us-029-settings-tab.test.ts | US-029 AC-4: (gear, no toggle; Contents depth not set) | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-5 | #112 | tests/plugin/us-029-settings-tab.test.ts, tests/plugin/us-029-panel.test.ts | US-029 AC-5: (no redraw after an own save (refined at #112); title and rows; Fonts async; saved through the rows; saved on close, once, nothing untouched, refused as a notice; examples 1 to 3; Custom trim; redraw while open, none after close) | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-6 | #113 | tests/plugin/us-029-settings-tab.test.ts, tests/plugin/us-029-preset-screen.test.ts, tests/plugin/us-021-groups-details.test.ts, tests/plugin/us-029-preset-actions.test.ts | US-029 AC-6: (row Use + gear; gear opens the screen; six buttons, focus Close; invalid; gone; Duplicate; Delete confirmed and cancelled; rename followed and cancelled) | ✅ pass (#113, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-7 | #112 | tests/plugin/us-029-settings-tab.test.ts, tests/plugin/us-029-panel.test.ts | US-029 AC-7: (first draw tab and panel; kept across redraw, preset change, hide and display; not in data.json). Enter and Space on a summary: M19 (not measured) | ✅ pass (#112, 2026-10-31); keyboard on a section heading: accepted variance (M19) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-8 | #111, #112, #113 | tests/plugin/us-029-layout.test.ts, tests/plugin/us-029-panel.test.ts, tests/plugin/us-012-panel.test.ts | US-029 AC-8: (panel layout; owned-rows note incl. the trim group and a font row; owned toggle; owned row in a modal; info button at the click) | ✅ pass (#111, #112, #113, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-9 | #111 | tests/plugin/us-029-layout.test.ts, tests/plugin/us-021-groups-details.test.ts | US-029 AC-9: (details table in layout order, summaries last; the 16 rows that showed — read their built-in value; unchanged rows guarded; every row has a built-in except Template file) | ✅ pass (#111, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-10 | #114 | tests/plugin/us-029-menu-prefix.test.ts | US-029 AC-10: (eight titles; ribbon and label unprefixed; one setTitle through menuItemTitle; four sectioned calls of five; O2T: only in menus.ts) | ✅ pass (#114, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-11 | #112 | the whole suite (unit, plugin, integration) | US-029 AC-11: (saving, messages and exports unchanged: every earlier test stays green) | ✅ pass (#111, #112, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-12 | #112, #113 | tests/plugin/us-029-settings-tab.test.ts, tests/plugin/us-029-panel.test.ts, tests/plugin/us-029-preset-screen.test.ts | US-029 AC-12: (composed cases as named in AC-5, AC-6, AC-8) | ✅ pass (#112, #113, 2026-10-31) |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-13 | #115 | tests/plugin/us-008-wiring.test.ts, tests/plugin/us-012-panel.test.ts, tests/plugin/us-021-groups-details.test.ts, tests/support/settings-source.ts | US-029 AC-13: (pinning tests narrowed with their reasons; the source reader reads layout.ts and details.ts) | ✅ pass (G2, #112, #113, #115, 2026-10-31): pinning tests narrowed; manual and M02 to M18 updated |
| [US-029](../user-stories/US-029-settings-screen-and-menu-marking.md) | AC-14 | #115 | docs/technical/manual-checks/M19.md | US-029 AC-14: manual check M19 | ✅ M19 passed 2026-10-31 (#115) |

**Status values:** `🔴 written, red until TICKET-NNN` (real test, implementation pending, tracked by a ticket) · `❌ todo` · `⏭ skip #NNN` · `✅ pass`


## US-039 — the statblock as Typst for another plugin (code 2026-11-12)

Tests green with the code of #165 and #166 (the manual's section and M29 are #167). Titles start with `US-039 AC-n`.

| AC | Test | State |
|---|---|---|
| AC-1 | `tests/plugin/us-039-statblock-typst.test.ts` AC-1 (shape; data equal to the converter's text; prelude; band; keys without case) | 🟢 green |
| AC-2 | same file, AC-2 (six values, each equal to the book's text and to the measured literal; the `<x>` warning) | 🟢 green |
| AC-3 | same file, AC-3 (files and paths; missing icon; shared icon; no shared path; the entry's own cells) | 🟢 green |
| AC-4 | same file, AC-4 (credit text, empty, absent) | 🟢 green |
| AC-5 | same file, AC-5 (four no-settings shapes; no-statblock; no Typst) | 🟢 green |
| AC-6 | same file, AC-6 (codes and messages equal to the converter's) | 🟢 green |
| AC-7 | same file, AC-7 (the list and the call count) | 🟢 green |
| AC-8 | same file, AC-8 (preset change; icons once per path; failing dependency) | 🟢 green |
| AC-9 | same file, AC-9 (two calls; two fresh processes via `tests/support/us-039-answer-cli.ts`) | 🟢 green |
| AC-10 | same file, AC-10 (`composeApi` with and without the third part; `main.ts` hand-over and the `typstDeps` text check; the manual) | 🟢 green |
| AC-11 | `tests/integration/us-039-statblock-typst-pdf.test.ts` (Fen Hare with and without icons; 35 boxes; the guard without the prelude) | 🟢 green |

Proven against a throwaway reference implementation (outside the repository,
removed, checksum checked): 34 of the 37 tests passed; the three that failed
are the wiring the reference did not have (`composeApi`, `main.ts`, the
manual). Mutation check of that reference (12 mutants, backup and checksum):
11 caught; `flattenLinks` removed gives the same output (the standalone writer
has no link resolver): an equivalent mutant, so the story says it is not needed.
The whole suite outside the new tests passes (2483, 121 files).

Guards and tests that pin what the code ticket changes (SCAR-023, searched
before the tickets): `us-038-details-processor` AC-15 (`composeApi` with two
arguments: stays, the third is optional), the `main.ts` text checks in
`us-035-preview` (`this.api = composeApi(createEntriesApi(this.entryDeps)`) and
`us-038-details-processor` (`this.api = composeApi(`): both keep matching.

Mutation rounds on the code (backup and checksum): #165 12 mutants, five survived and five tests were added (describe "AC-2 (mutation round 1: gaps found)"), then all caught; #166 11 mutants, all caught. The US-012 text check of `compileFonts(` now expects two call sites in `main.ts` (the export and `typstDeps.fonts`). The desktop check is [M29](manual-checks/M29.md) (not run).

## US-040 — icon files numbered by the preset's track order (G2, 2026-11-12; tickets #168, #169)

Titles start with `US-040 AC-n` in `tests/plugin/us-039-statblock-typst.test.ts`
(the amended US-039 AC-3 tests keep their titles). Red until the code ticket:
16 tests in that file and in `tests/integration/us-039-statblock-typst-pdf.test.ts`; all other
tests pass (3279). Proven against a throwaway reference (a copy of the source
with the numbering patched, outside this repo): 56 of 56 pass there.

| AC | Test |
|---|---|
| AC-1 | `US-040 AC-1, AC-4` (three notes: paths 1, 2, 3, 5 / 2, 5 / 3, 5; cells of `data`; order of calls); the amended AC-3 tests; the integration test (paths 1, 2, 3, 5 compile with no diagnostic) |
| AC-2 | `US-040 AC-2, AC-3` (Hurt and Down share an icon: one file at position 2; Fine and Down: one file `1.svg`, both cells name it) |
| AC-3 | `US-040 AC-2, AC-3` (Hurt missing: 1, 3, 5, `icon: none`, one warning; Hurt missing but not drawn: 3, 5, no warning); the amended "keeps its position" test |
| AC-4 | `US-040 AC-1, AC-4` (eight files over three answers, equal paths equal bytes, four paths four files); the vault name `C/o2t-icons/5.svg`; the amended different-folders test |
| AC-5 | `US-040 AC-5, AC-6` (the real 0.15.0 data with icon numbers normalised, the prelude's SHA-256, `credit`, `warnings`, the keys); the converter and preview tests of US-039 AC-10 unchanged and green |
| AC-6 | `US-040 AC-5, AC-6` (the track reordered between two calls: paths follow) |
| AC-7 | release steps (tickets) |

## US-041 — the ◆ marks of the statblock band (G2, 2026-11-16; backlog #170)

Titles start with `US-041 AC-n` in `tests/integration/us-041-band-marks-pdf.test.ts`
(16 tests) and `tests/plugin/us-041-preview-band.test.ts` (8 tests); one old
test amended (`tests/plugin/us-039-statblock-typst.test.ts`, the prelude pin).
The PDF tests compile `api.statblockTypst`'s answer in a block of known width (the
band's inner width is the block's less 2 x 2 mm; the band's left edge at 6 mm) and
read the band's glyphs with their positions from the PDF (`pageRuns`: x, baseline,
advances and kerns), never from the helper's own facts. Numbers: Typst 0.14.2,
Libertinus Serif 11.5 pt (mark 2.7 mm, gap 1.01 mm; confirmed by the AC-1 tests on
the unchanged code). Current state: 19 red by design (11 PDF, 7 preview, 1 amended
pin), every other test passes (2619 unit/plugin/tooling, 681 integration). Proven
against a throwaway reference (the three files patched in place with a backup and a
checksum list, restored and checked): all 24 new tests and the amended one pass there
and the whole suite is green (2627 + 692); a mutation round over the reference: 16
mutants (mark at the top, columns not 1fr, no gap, no too-narrow rule, the rule against
the band's width, a stricter inline test, never inline, the name not centred, marks
without the band font, the longest word by characters, marks swapped, the name with its
marks as one text, CSS without vertical centring, a name that cannot shrink, marks that
shrink): 15 caught first time, one survived (a stricter inline test: the name that fits
by 0.75 mm) and a test was strengthened (the marks one gap from the name).

| AC | Test |
|---|---|
| AC-1 | `US-041 AC-1` (Fen Hare: one line, a mark 2.7 mm, a gap 1.01 mm each side, 15.6 mm from each edge; `Pneumonoultramicroscopic`: one line, the marks one gap from the name, 0.37 mm from the band's edge); green on the unchanged code (a guard) |
| AC-2 | `US-041 AC-2` (two names of two lines with their exact lines; three lines; marks at the band's ends and level with the middle, to 0.1 mm; the lines centred and inside the name's width; the line below moves down by one line) |
| AC-3 | `US-041 AC-3` (`Pneumonoultramicroscopically`: one line, no mark; a name with that word and others: no mark, wrapped in the band) |
| AC-4 | `US-041 AC-4` (a word of 67.4 mm: not broken, no mark, centred, wider than the band) |
| AC-5 | `US-041 AC-5` (11.5 pt, 8 pt, 16 pt, DejaVu Sans Mono: the mark, gap and letter width read from a wide band; one line, wrapped, and a probe word between the two widths) |
| AC-6 | `us-041-preview-band` (three parts in order, the text `◆ Fen Hare ◆`, one name element, the name as text, the API's `◆ — ◆`; the three CSS rules, each declaration); the look in Obsidian by hand: M30 (ticket) |
| AC-7 | `US-041 AC-7` (a chapter: the statblock is as high as one with a short name when the marks no longer wrap alone, one band line higher for a wrapped name, the same bytes from two compiles, the clock's fields set aside by `withoutClock` — amended 2026-11-18, #182) |
| AC-8 | `US-040 AC-5, AC-6` amended (the prelude with the band's piece cut out has the 0.15.0 hash; the whole prelude pinned anew); the other US-030, US-035 and US-039 tests unchanged and green |
| AC-9 | release steps (tickets) |

**Ticket #171 (2026-11-16), green:** the 16 tests of `us-041-band-marks-pdf` and the amended prelude pin (52 in `us-039-statblock-typst`); mutation round on the real code: 12 of 12 caught; the whole suite after it: `npm test` 2620 passed / 7 red (#172's preview tests), integration 692 passed.


**Ticket #172 (2026-11-16), green:** the 8 tests of `us-041-preview-band` (one G2 test helper fixed: it did not strip CSS comments); `us-035-preview` and `us-035-preview-cases` unchanged and green; mutation round: 12 of 12 caught; the whole suite: `npm test` 2627 passed, integration 692 passed.

## US-042 — the UI standard: export dialog, direct exports, progress tab, debug info, section resets (G2, 2026-11-17)

Titles start with `US-042 AC-n` in `tests/plugin/us-042-export-dialog-rules.test.ts`,
`us-042-export-dialog.test.ts`, `us-042-direct-export.test.ts`, `us-042-progress.test.ts`,
`us-042-export-run.test.ts`, `us-042-settings-tab.test.ts`, `us-042-wiring.test.ts`,
`tests/unit/us-042-notices.test.ts` and `tests/tooling/us-042-string-table.test.ts`: **148 new tests** (147 counted on the
reference, one added after the mutation round). The fake `obsidian` gained `FakeEl.dispatch(type, event)` (a key event's fields) and
`FakeModal.closed`.

**Amended old tests** (they pinned what the story changes): `us-008-export-command` (the folder question is the
dialog, only without a remembered folder; refusals end with a full stop; the remembered-folder test rewritten for
AC-1), `us-006-export-flow`, `us-006-warnings` (the finished notice replaces `reportNotice`; ❌ before strict mode),
`us-007-export-run` (no `Compiling…` notice; ✅ / ❌ texts; the busy refusal), `us-028-settle-export` (the compiles
read as progress steps), `us-020-actions-menus`, `us-021-groups-details` (`Export…` first in the ribbon menu; texts
from the string table), `us-010-fonts-plugin`, `us-038-details-strict`, `us-012-panel`, `us-012-request`,
`us-029-settings-tab` (the version line is the header row; the reset row left out of the row lists),
`us-000-test-build-version`, `tests/integration/us-006-output-and-source`; and the rigs that passed `chooseFolder`
(`exportDialog` with the same folder; settings stubs gain `update`): `us-010`, `us-012-request`, `us-016` to
`us-019`, `us-020`, `us-022`, `us-023`, `us-037`, `tests/support/book-rig.ts`,
`tests/integration/us-007-composed-export`.

**Current state:** red by design on today's code: 151 unit/plugin tests (the new ones, the amended ones, and
`us-028-settle-export` as a whole file, which imports the new `export-progress` module), 7 integration tests
(`build-output`: the build's typecheck sees the tests' missing modules; `us-006-output-and-source`,
`us-007-composed-export`; and `us-041-band-marks-pdf` once, which passed when run alone — not explained, recorded).
**Proven against a throwaway reference** (14 sources and `styles.css` patched in place with a backup and a checksum
list, 6 new modules; restored, 14 of 14 equal, `git status` clean): the whole suite green there — 2780 passed and
1 todo, integration 692 passed; lint, prettier and the build clean. The reference is kept, git-ignored, in
`spikes/us042-reference/ref/`. **Mutation round** over the reference, baseline green first (181 tests): 25 mutants,
22 caught at once; one survivor was a gap (no tab after the end, tested only through the cleared timer) and got a
test (a timer whose clear does nothing), then caught; two are equivalent (a cancel after the compile is also
caught inside the compile loop; Enter on a refused folder is also refused by `run()`).

| AC | Test |
|---|---|
| AC-1 | `US-042 AC-1` (direct export: a remembered folder at once, another preset's folder not taken, the dialog without one, the choice saved before converting, a closed dialog quiet); the amended `us-008` folder test |
| AC-2 | `US-042 AC-2` (the ribbon menu starts with `Export…` and runs the dialog action; the note menus unchanged; the command `export-dialog`; the action's ❌ notice), `US-042 AC-2, AC-6` (Export… asks even with a remembered folder; no open note) |
| AC-3 | `us-042-export-dialog-rules` (title, presets offered and grouped, a preset's folder), `us-042-export-dialog` (the rows in order, the dropdown, the destination row, More options, the preset change, Choose folder…) |
| AC-4 | `US-042 AC-4` (absolute on the system's rule, trimming, roots, empty, relative), the red line while typing |
| AC-5 | `US-042 AC-5` (the line with and without an existing PDF, padding), the grey line live |
| AC-6 | `US-042 AC-6` (keys, IME; what is saved and when; P1); the dialog's one answer in `onClose`, Enter, More options |
| AC-7 | `US-042 AC-7` (headings; the tab only after the delay, once, never after the end, at other delays; the progress started once the folder is known); the wiring text checks (2000 ms, the view, `active: false`, reuse) |
| AC-8 | `US-042 AC-7, AC-8` (the conversion's warnings first, the run's after; the list drawn with code, message, line; the CSS border) |
| AC-9 | `US-042 AC-9` (cancel ends the compile, nothing more written, the files before it kept, no compile when cancelled first; the listeners once; nothing after the end) |
| AC-10 | `US-042 AC-10` (end headings, a run's status as an end, the button becomes Close, a second end changes nothing) |
| AC-11 | `us-042-notices`, `US-042 AC-11` in the run and the command (✅ with and without warnings, singular, ❌ failed, cancelled, strict, refusals with a full stop, 5000 ms) |
| AC-12 | `US-042 AC-12` (the text, sorted, no file; the header row's bug button; no heading); the wiring check (`debugInfo`, the clipboard) |
| AC-13 | `US-042 AC-13` (the sections, their paths, `withoutPaths`, the question, the reset with Cancel and with nothing to remove, read at the run; the rows in the tab, Cancel first, Reset removes) |
| AC-14 | `us-042-string-table` (no literal in a text sink outside `strings.ts`; the check finds each sink and quote and ignores non-literals) |
| AC-15 | manual check (ticket) |

**Ticket #175 (T1, 2026-11-17), green:** `us-042-notices`, `us-042-export-run` (17, three of them added at T1:
a cancel during the encounter sheet's compile — also when it succeeds — and during the word-gap scan writes nothing
more; the finished notice names the folder without its trailing slash), the headings, delayed tab and cancel of
`us-042-progress` (its five drawing tests wait for T4), and the amended `us-006-export-flow`, `us-006-warnings`,
`us-007-export-run`, `us-028-settle-export`, `us-038-details-strict`, `tests/integration/us-006-output-and-source`.
Mutation round on the real code (four files, backup by path, checksums proven after the round, baseline = the five
drawing tests red): 20 mutants, 15 caught first, three gaps closed by the tests above and then caught, two equivalent
(a timer not cleared at the end: the end's own guard; the check before each compile: the check before writing). The
whole suite after it: `npm test` 121 red (T2 to T6), integration 4 red (`build-output`, `us-007-composed-export`:
T3 and later).

**Ticket #176 (T2, 2026-11-17), green:** `us-042-export-dialog-rules` and `us-042-export-dialog` (21, two of them
added at T2: grouped presets drawn as `optgroup`s through the plugin's one preset dropdown `addPresetDropdown`; a
slow answer for an older folder does not overwrite the grey line of the newer one). `src/plugin/strings.ts` started
with the dialog's texts (T6 moves the rest in), so the string check's "the table exists" is green early. Mutation
round on the real code (three files, backup by path, checksums proven): 21 mutants, 19 caught first, one gap closed
by the test above and then caught, one equivalent (Enter on a refused folder: `run()` refuses it too). The whole
suite after it: `npm test` 101 red (T3 to T6), integration 4 red (T3 and later).

**Ticket #177 (T3, 2026-11-17), green:** `us-042-direct-export` (24, two of them added at T3: an empty remembered
folder opens the dialog; the `Export…` action asks also with a remembered folder, `Export current note` does not),
the dialog and command checks of `us-042-wiring`, the amended `us-008-export-command`, `us-010-fonts-plugin`,
`us-012-request`, `us-020-actions-menus`, `us-021-groups-details` (the ribbon), `us-037-export-spreads`, the rigs,
and `tests/integration/us-007-composed-export`. Mutation round on the real code (five files, backup by path,
checksums proven): 18 valid mutants (one more was invalid — it called a function that does not exist — and is not
counted), 16 caught first, two gaps closed by the tests above and then caught. The whole suite after it: `npm test`
26 red (T4: the drawing and the tab's wiring; T5: the settings tab and its wiring; T6: the text checks and the
string table), integration 1 red (`build-output`: the tests of T4 and T5 import modules not written yet).

**Ticket #178 (T4, 2026-11-17), green:** the drawing tests of `us-042-progress` and three tests added at T4 for the
view (the title and the header refreshed only when it changes, P5's reuse; Cancel of the latest show and Close
detaching the tab; a state drawn when the view opens), and the progress checks of `us-042-wiring` (one tightened at
T4: the open tab found is the one used). Mutation round on the real code (four files, backup by path, checksums
proven): 15 mutants, 14 caught first, one gap closed by the tightened check and then caught. The whole suite after
it: `npm test` 19 red (T5 and T6); integration: first run 5 red (`build-output`, and `us-006-output-and-source`,
`us-031-grow-pdf`, `us-032-fit-pdf`, `us-033-openers-pdf` — 673 of 692 counted; the four passed alone, 43 of 43, and
in a second full run only `build-output` was red, 691 passed): not explained, recorded.

**Ticket #179 (T5, 2026-11-18), green:** `us-042-settings-tab` (the debug info text, the header row, the section
reset's paths, question, reset and rows), the debug-info check of `us-042-wiring`, the amended `us-029-settings-tab`,
and — early, through the header row's string — `us-000-test-build-version` (T6's). Added at T5: a plain row's path in
*Text* (`headingNumbering`, `template`); a value set while the question is open is kept; the tab redraws after Reset,
not after Cancel; the wiring check tightened (the settings file is read; the notice follows the copy). Mutation round
on the real code (six files, backup by path, checksums proven): 24 mutants, 18 caught first, five gaps closed by the
tests above and then caught, one equivalent (`strictMode` as a reset path: it is a toggle only in *Export*, which has
no reset). The whole suite after it: `npm test` 3 red (T6: `us-012-panel`, `us-021-groups-details`, the string
table); integration 692 of 692 in two full runs (logs kept, #182).

**Ticket #180 (T6, 2026-11-18), green:** `us-042-string-table` (no literal reaches a text sink outside `strings.ts`),
the amended `us-012-panel` and `us-021-groups-details`; `us-000-test-build-version` was already green since T5. The
22 literals found by the check in seven files moved into the table, and one the check cannot see (`'Active'`, behind a
conditional). Added at T6: the moved texts keep their wording (eleven texts no test read before). Mutation round on
the real code (eight files, backup by path, checksums proven): 31 mutants — 7 put a literal back, one per file, all
caught; 24 changed a wording in the table, 11 caught first, the 13 others caught after the added test. A script also
compared every literal gone from the seven files with the table: all equal. The whole suite after it: `npm test` 3485
passed, 1 todo; integration 692 of 692 (`build-output` included); the branch is green.

**Ticket #180 widened (T6, 2026-11-18, owner: "widen T6 now", "screens + notices"):** the check of
`us-042-string-table` reads more sinks and the shown fields, and a second check reads every sentence-like literal of
`src/plugin` against a named exemption list (30 entries, each with its reason; a stale entry fails too). About 200
more texts moved (row labels and hints, the layout's names and descriptions, menus and commands, the questions, the
details screen, the panel and preview texts, the dialog's rules, the preset store's and the export refusals'
messages, the compiler's shown messages); a script compared every literal gone from the sources with the table: all
equal. 13 old text checks amended to look for the table entry and pin its text (`us-007-plugin-wiring`,
`us-008-wiring` ×3, `us-009-settings-page` ×5, `us-012-panel`, `us-020-actions-menus`, `us-021-groups-details`,
`us-042-direct-export`). Mutation round (28 source files, backup by path, checksums proven): 11 literals put back
in each kind of place and 1 stale exemption, all caught; every text of the table changed in turn (224 mutants), 189
caught, 35 read by no test — pinned by an added test, then all 35 caught. The whole suite: `npm test` 2829 passed,
1 todo; integration 692 of 692. One full `vitest run` before it had `us-041-band-marks-pdf` red once (the
determinism test, "the same chapter compiles to the same bytes twice"); it passed alone (16/16) and in the next full
run; its output was not kept (#182).

**Ticket #180, the core's notice texts (T6, 2026-11-18, owner: "notices only, own core table"):** a check in
`us-042-string-table` reads the declarations that build the core's notices (`finishedNotice`, `failedNotice`,
`CANCELLED_NOTICE`, `strictNotice`, `plural`, `compilingNotice`, `formatCompileError`, `NUMBERING_NOTICE`) for any
literal with a word, and that `src/core/strings.ts` imports nothing and is `STRINGS.core` — 9 red first, then green.
12 core texts moved, equal to `HEAD` by script. Amended: `us-006-export-flow` (`core/report` may import the core
string table; AC-9's pure builder holds). Mutation round (6 files, backup by path, checksums proven): 6 literals put
back and 1 broken carry, all caught; every core table text changed in turn (13), all caught. The whole suite:
`npm test` 2838 passed, 1 todo; integration 692 of 692.

**Ticket #183 (US-041 AC-7 amended, 2026-11-18; found by #182):** the byte comparison of two compiles failed when
they fell on two sides of a second — Typst writes the clock into the PDF (measured: 40 compiles, 37 differing in the
dates and the document ID only). `tests/support/pdf-clock.ts` (`withoutClock`) blanks those seven fields and refuses
a PDF without one; `us-041-band-marks-pdf` compiles twice 1.1 s apart (raw bytes unequal, equal through
`withoutClock`); self-checks in `tests/tooling/pdf-clock.test.ts` (3). Mutation round: 6 mutants, all caught.

## US-046 — contract samples shared with the sibling plugins (2026-12-02; #197, #198)

- `tests/plugin/us-046-contract-samples.test.ts` (5): AC-1 the Vault Compiler's sample
  (`tests/fixtures/contract/vc-o2t-sample.md`, a byte-identical copy) converts with no warnings
  and draws one statblock, one details row, one encounter list in order; AC-2 the statblock answer
  for US-039's Fen Hare example equals `tests/fixtures/contract/o2t-statblock-answer.json` byte for
  byte, plus a guard that its input is the US-039 command-line input; AC-4 the TypeScript parser
  finds no block name as a string in `src/plugin` (code-block processors, fences). AC-3 (the
  copies compared) is the control project's check. Amended with AC-4: US-038 AC-16 and its tests
  (`us-038-one-place`, `us-038-details-processor`), `us-035-preview` AC-1 — the name is the
  constant. Mutant: a literal back in the details registration fails 3 tests.

## One definition each; code only tests used (#200, #201; 2026-12-03)

`tests/tooling/one-definition.test.ts`, 9 tests: `isLength` (0 and 18.5 yes;
-0.1, NaN, Infinity and `'18'` no), `HEX_COLOUR` (`#rrggbb` either case; not
short, not without `#`, not with a trailing space), `MM_PER_INCH` 25.4, and
source checks that each is defined only in `src/core/values.ts`; that
`worker-core.ts` parses the document's lists in one place; that
`exportCurrentNote` (now `tests/support/export-open-note.ts`) and
`SHEET_BOX_COUNTS` are not in `src`. Gate: unit 2974 (+9), integration 724.

## US-006 AC-2b the goto handler registered (#203, bug #202; 2026-12-03)

`tests/plugin/us-006-goto-open.test.ts`, 11 tests: `openNoteAt` (cursor at the
start of the line, counted from 1, scrolled to the middle; past the end → the
last line; a missing note → the notice and nothing opened; a note without an
editor is only opened; a failure → a notice), `registerGoto` (one action
`obsidian2typst-goto`; file and line; an invalid line → line 1; no file →
nothing) and a source check that `onload` registers it. Mutation round: 5 of 5
caught. Manual check M37. Gate: unit 2985 (+11), integration 724.

## US-047 — fit feedback ("needs N %") and the lone run-on picture grows (G2, 2026-12-03)

Red until US-047 is implemented; every red test fails because the feature
is missing (no `need` field, today's sizes, today's texts), checked in the
first run.

- `tests/unit/us-047-fit-feedback.test.ts` (12): AC-1 the sentence on
  `IMAGE_FLOATED`/`IMAGE_MOVED` (minScale 10, 50, 70, 99); AC-2 under 10 the
  "any allowed scale" sentence (0, 6, 9 vs 10); AC-13 a record without
  `need`, a non-whole `need`, no `min` → today's text; AC-5 run-on text
  (spread-, page-landscape, under 10); AC-6 portrait columns over; AC-7
  text alone; AC-7 text-only and `full-image` unchanged; AC-8 partner;
  AC-13 an old end fact → today's text.
- `tests/plugin/us-028-settle-export.test.ts` (+2): AC-4 the sentence from
  the exported compile only, once; a pinned picture keeps
  `IMAGE_FIT_UNSETTLED` unchanged, its `IMAGE_MOVED` carries the sentence.
- `tests/integration/us-047-flow-need-pdf.test.ts` (6): AC-1, AC-15.5 the
  sweep at minScale 70/50 facing on, 70 facing off — every float/move has a
  whole `need` under `min`; the promise (at `need` it stays, at `need + 1`
  it does not) on up to three cases per sweep; AC-2, AC-15.6 a need under 10
  reached line by line; AC-3 a callout never floats, a move has its need;
  AC-3 minScale 100: no record.
- `tests/integration/us-047-lone-picture-pdf.test.ts` (11): AC-9, AC-15.1
  spread-landscape run-on grows (width, height, centred both ways, alone);
  AC-15.2 page-landscape facing off; AC-9 table (square 1200 px at minDpi
  300 → 101.6 mm, at 0 → text width; 800 px and minDpi 2400 → today);
  AC-11, AC-15.3 credit below, the pair centred; AC-15.4 last entry before
  a non-entry heading; AC-12 against today (minDpi 2400): same pages,
  layouts, end pages, other pictures' sizes; AC-12 today's growth keeps
  ignoring minDpi (green: guard); AC-5, AC-13 the run-on fact and text;
  AC-5 the promise (at `need` the picture stays on the spread, at
  `need + 1` it runs on); AC-6, AC-7, AC-15.7 portrait sweep reaches both
  forms, landscape text alone; AC-13 `w: 1600, h: 1200` and `min-dpi: 300`
  in the converted text.
- AC-14 (preview): the preview builds its warnings with the same functions
  from the same records (`preview/controller.ts`, read) and converts with
  the same pixel sizes (AC-13 test); no separate preview compile test.
- AC-15.8 (settled export with a pinned picture): the plugin test above
  (fake compiler); the real-compiler case is the book run at G4.
- AC-16 (documentation): checked at G4 by reading.
- Mutation checks (planted mistakes: rounding up, no cap, need from the
  wrong compile, sentence on full-image): at G4, once the code exists.

### #208 — flow pictures: the needed scale (G4, 2026-12-03)

`src/core/emit/image.ts`: `fit-flow` writes `need` (`floor(100 × (room −
cap(w)) / h)`, clamped at 0) and `min` (whole %) into every
`<o2t-fit-decision>`; `fitDecisionWarnings` appends the sentence when both
are whole numbers. Green: `us-047-fit-feedback` AC-1, AC-2, AC-13 (5),
`us-028-settle-export` US-047 AC-4 (2), `us-047-flow-need-pdf` (6).
`tests/unit/us-028-settle.test.ts` (US-028 AC-17) amended on the owner's
choice: its verbatim record line gains `need`, `min`, and `need` is checked to
come after the own-page correction. Mutation round: 9 of 9 caught (round up,
no clamp, caption left out, need only on float/move, min as a ratio,
threshold `<= 10`, no `min` check, need and min swapped, no sentence on
moves); the clamp, the caption and the float/move-only mutants are caught
only by the AC-17 line check (no caption and no negative room in the
real-compiler sweeps). Gate: unit 3032 passed, 7 failed (5 US-047 #209, 2
state-directory — one an older ledger entry without a SCAR id), integration
735 passed, 10 failed (US-047 #209/#210).

### #209 — entries: why an entry ran on, with the needed scale (G4, 2026-12-03)

`src/core/emit/breaks.ts` (`o2t-entries`): `grow()` records the needed scale
on its fallback (`floor(100 × (free − credit) / picture)` against the slot at
100); `pform` searches 5 % steps below `min-scale` (to 10, then 10) when the
columns are over; `fin` writes `textLines` (the text alone longer than the
layout's own pages, which wins), else `runOn: "image"`, `need`, `min`
(landscape) or `need`, `min` (portrait). `src/core/entries/report.ts`:
`overflowText` builds the AC-5 to AC-8 texts; text-only layouts and
`full-image` keep the US-032 text. Green: `us-047-fit-feedback` AC-5 to AC-8,
AC-13 (7 + 3 added at G4), `us-047-lone-picture-pdf` "AC-5 to AC-7" (3 + 2
added at G4), US-031/US-032 tests unchanged. Added at G4 after the first
mutation round (5 of 11 survived): an entry need of 10 and 9; text-only and
`full-image` facts with the new fields; text alone over a run-on; the AC-5
promise with a credit; the AC-6 promise read from `colFits` (at the need the
columns fit, at the next step up they do not — the stacked form may then be
chosen, so the overflow itself is not the check). Second round: 11 of 11
caught. Gate: unit 3041 passed, 1 failed (the older ledger entry without a
SCAR id), integration 740 passed, 7 failed (US-047 #210).

### #210 — the illustration alone on its run-on page grows; docs (G4, 2026-12-03)

`src/core/emit/blocks.ts` / `src/core/convert/index.ts`: `min-dpi:
<images.minDpi>` (built-in 300) in the `#o2t-entries` call.
`src/core/emit/breaks.ts` `grow()` fallback only: a page break, then a
`block(height: 1fr)` whose picture is the largest fit in the text area (less
the credit), its width capped at pixel width ÷ min-dpi inches (0: no cap),
never narrower than the slot, centred both ways. Green:
`us-047-lone-picture-pdf` (all 13), `us-031-grow-pdf`, `us-034-print-pdf`,
`us-032-full-image-end` unchanged. AC-16 by reading: `manual/warnings.md`,
`manual/images-and-cover.md`, `manual/entries.md`,
`docs/technical/warning-codes.md`. Mutation round: 8 of 8 caught (no cap, cap
below today, not centred vertically / horizontally, no page break, minDpi 0
still capping, cap in cm, today's slot). Gate: unit 3042 passed + 1 todo,
integration 747 passed, tooling 160 passed.

## US-048 — per-picture minScale: kinds (`kind <name>` + `images.kinds`) and the `min N%` override (G2, 2026-12-04)

G4 #211 done 2026-12-04 (reference parsing): green — AC-1 the `min N%`
override in both reference forms (embed `![[..]]`, markdown `![..](..)`;
accepted `min 40%`/`min 40`/`min40%`, rejected `min 5%`/`min 105%`/`minx`/
`minimum 40%` stay caption); AC-2/AC-4 `kind <name>` resolved against
`images.kinds` on the settings, case-insensitive, override wins over kind,
`min 100%` → `min: 1`, the fit-flow `min:` carries the effective min;
AC-6 `fitDecisionWarnings` with `minOf: 'picture'` says "minScale for this
picture is 40 %", without it the US-047 form; AC-7 the `imageKindWarning`
export (IMAGE_KIND_UNDEFINED, defined kinds listed, no kinds → "(no kinds
defined)"); AC-9/AC-10 a heading image drops the piece, captions stay
clean; AC-12 `|300` + `min 40%` keeps both (`min: 0.4`, `width: 225pt`).
G4 #212 done 2026-12-04 (preset `images.kinds` + settings tab): green — AC-3
the preset list parses into `fields.images.kinds` (`diagram: 90, flavour: 40`
as written), an illegal name (`"bad name"`) and out-of-range values (5, 105)
are settings errors naming `images.kinds.<name>` (same style as a bad
`images.minScale`), no `kinds` group parses unchanged (no kinds defined). The
green guards of G4 #211 hold: preset minScale fallback without pieces, the
US-047 "for this run" sentence, unrecognized pieces staying caption. The
settings tab carries an `Image kinds` text row beside `Smallest image size`
(`diagram: 90, flavour: 40` → a group; a bad name/value is refused with the
settings error naming `images.kinds.<name>`; the details pop-up renders the
group as `name: value, …`); the pinned row counts in `us-029-layout` were
updated with the new row (38 → 39; no built-in, like the trim size). One test
corrected at G4 #211 (SCAR-007): the markdown-form case uses `assets/map.png`,
which resolves from the note's folder — a bare `map.png` is a missing image
for the markdown form (the embed form resolves by name) and never reaches the
fit call. AC-8 (entries), AC-11 (fit) and the AC-14 composed cases are
end-to-end with the code tickets #213/#215 (G4).

- `tests/unit/us-048-per-picture-minscale.test.ts` (20; all green since G4
  #212, incl. the 4 guards):

G4 #213 done 2026-12-04 (effective min through the fit + records): green —
AC-4 the precedence override → kind → preset is honored everywhere the fit
min is decided: the flow `#fit-flow` `min:` (already #211), and on the entry
side each illustration carries its own effective min into the `o2t-entries`
call (`img.min`/`kind`/`minOf`), which the helper reads per entry
(`ms(e)`/`scales-of(e)` in `emit/breaks.ts`) at every decision point
(pform, scale-of, choose, the grow fallback, the end fact). AC-5 the records
carry the effective min and its source: `<o2t-fit-decision>` gains `kind`
(as written) and `minOf` (`"picture"`/`"run"`) beside `min`; `<o2t-entry-end>`
gains `min` = the entry's effective min plus `kind`/`minOf` on the run-on and
portrait-over branches; the settle loop still reads only its named fields
(`us-028-settle` green unchanged apart from the pinned record line — SCAR-027
user updated, not weakened: the pinned `metadata((…))` line in
`tests/unit/us-028-settle.test.ts` now includes `kind: kind, minOf: minof`);
a plain picture's `#fit-flow` call is byte-identical to US-028's (the
`kind:`/`minof:` args are written only when the picture has them). AC-6 seam
on the entry side: `ENTRY_OVERFLOW` names "minScale for this picture" when the
end record carries `minOf: 'picture'`, else the US-047 "for this run" text.
AC-14 case → test map: cases 1, 2, 5, 8, 9, 13 (flow) and 3, 4 (entry run-on) in
`tests/integration/us-048-ac14-pdf.test.ts` (8 tests, real compiler, sweeps
assert on every case — SCAR-023); cases 6, 7, 10, 11, 12 in
`tests/unit/us-048-per-picture-minscale.test.ts` (override-wins, undefined
kind warning, dropped pieces, AC-3 settings errors, accepted/rejected `min`
forms). The unit file is now 27 tests (7 new: the call's `kind:`/`minof:`
args, the plain-call byte guard, the entry `img` dict's `min`/`kind`/`minOf`
in both reference forms). Mutation sanity (SCAR-023): swapping the
override/kind precedence in `effectiveMinOf` was killed by the two
override-wins tests (2 failed), reverted.

G4 #214 done 2026-12-04 (warnings wired end-to-end): green — AC-6 both sentence
forms reach both plugin report paths: `fitDecisionWarnings`/`entryLayoutWarnings`
already branch on the records' `minOf` (#213), and the records carry the fields
through the worker query to the export report and the preview count; new plugin
tests pin the picture form through the real paths —
`tests/plugin/us-028-fit-warnings.test.ts` (export report contains
`It needs 31 % to fit there; minScale for this picture is 40 %.`; preview status
counts it) and `tests/plugin/us-032-entry-report-export.test.ts`
(`ENTRY_OVERFLOW … minScale for this picture is 40 %.`); records without the
fields keep the US-047 "for this run" texts (us-047/us-028/us-032 guards green,
unchanged). AC-7 `IMAGE_KIND_UNDEFINED` is now emitted: new pure
`fitKindWarnings(values, defined)` in `emit/image.ts` reads the fit records
after the compile (a `kind` that did not supply the min — `minOf` not
`"picture"`; an override wins silently, R1-8), once per picture, listing the
defined kinds or `(no kinds defined)` with the fallback preset minScale; wired
into the export report (`run-export.ts`, post-compile bucket) and the preview
count (`preview/controller.ts`), with the preset `images.kinds` threaded
`prepare-note.ts` → `export-command.ts`/`RunExportOptions.imageKinds` and
`preview/request.ts` `PreviewChecks.imageKinds`; strict mode reports it but
never stops (plugin test with `strictMode: true` still exports and writes the
PDF). Unit: `fitKindWarnings` describes in
`tests/unit/us-048-per-picture-minscale.test.ts` (30 tests now): once per
picture, both message forms, defined-kind/override/no-kind records give none.
Docs: `docs/technical/warning-codes.md` rows (IMAGE_FLOATED/IMAGE_MOVED/
ENTRY_OVERFLOW name the picture form; IMAGE_KIND_UNDEFINED row aligned with the
emitted text) and `manual/warnings.md` (new row, amended rows, strict-mode
never-stop list). Mutation sanity (SCAR-023): flipping the `minOf === 'picture'`
branch in `fitKindWarnings` was killed by 6 tests, reverted.

G4 #215 done 2026-12-04 (entry illustrations + preview = export + docs): green —
AC-8 both reference forms in the entry illustration line verified end-to-end on
the real compiler: new case in `tests/integration/us-048-ac14-pdf.test.ts` (8 →
9 tests) — a `spread-landscape` entry with the markdown form
`![Illustrated by A. Nobody|kind flavour](assets/l-wide.png)` shrinks to the
kind's 40 % instead of running on, the entries call's `img` dict carries
`credit: [Illustrated by A. Nobody], min: 40, kind: "flavour", minOf: "picture"`
(the embed form is AC-14 cases 3 and 4, incl. the run-on `ENTRY_OVERFLOW`
naming `minScale for this picture is 100 %`); the AC-8 seam in both forms stays
pinned in the unit file (30 tests). AC-13 preview = export: new test in
`tests/plugin/us-012-request.test.ts` — the preview request's source is
byte-identical to the export's typ and its `#fit-flow` call carries the
effective min (`min: 0.4`, `kind: "flavour", minof: "picture"`),
`PreviewChecks.imageKinds` rides along (#214); the preview's warning count with
the picture form was pinned at #214 in `us-028-fit-warnings`. AC-15 docs:
`manual/images-and-cover.md` (new "A smallest size per picture" section),
`manual/entries.md`, `manual/presets.md`, `manual/manual.md`;
`manual/warnings.md` + `docs/technical/warning-codes.md` consistent from #214.
Final AC → test map: AC-1/2/4/9/10/12 unit (both forms, accepted/rejected,
precedence, captions); AC-3 unit (preset parse/validation) + settings-tab tests
from #212; AC-5 unit (call args + img dict) + integration records; AC-6 unit +
`us-028-fit-warnings`/`us-032-entry-report-export` plugin paths + integration
cases 1/4; AC-7 unit (`imageKindWarning`, `fitKindWarnings`) + plugin strict +
preview count; AC-8 unit seam (both forms) + integration cases 3, 4 and the
#215 both-forms case; AC-11/AC-12 integration cases 5, 13; AC-13 plugin
`us-012-request` (#215) + `us-028-fit-warnings` (#214); AC-14: cases 1, 2, 5,
8, 9, 13 + 3, 4 + AC-8 both-forms in `us-048-ac14-pdf.test.ts` (9 tests), cases
6, 7, 10, 11, 12 in the unit file (30 tests). US-048 code complete.

## US-049 — retry unsettled images after a settled pinned compile (G2 2026-12-04; G4 #216 2026-12-04: unit green; G4 #217 2026-12-04: plugin green)

At G2 red until US-049 was implemented; every red test failed because the
feature was missing (`retrySteps`/`keepRetry`/`RETRY_BUDGET_CAP` not
exported from `src/core/compile`; the export loop in
`src/plugin/run-export.ts` runs no retries), checked in the verbose first
run. At G4 #216 (2026-12-04) the pure layer is implemented in
`src/core/compile/settle.ts` and the unit file is green. At G4 #217
(2026-12-04) the plugin-side loop is implemented in `src/plugin/run-export.ts`
(`compileSettled`) and the plugin file is green (7/7). Two test fixes per
SCAR-007/024 (wrong assumptions, noted in `30_scar_checks.md`): the #216
unit fix — the "more unsettled → rejected" case now compares against the
evolved best (1 unsettled, 348 pages, the AC-3 example) instead of the
original 3; and the #217 plugin fix — the AC-1/AC-2/AC-5/AC-11 test's two
single-retry answers once showed the pinned image taking its pin (1
unsettled, which AC-3 keeps — the same input as the kept single of the
AC-3 test), so no implementation could reject them; the answers now show
the pin not taking (still 2 unsettled), matching the test's own comments
and AC-5's premise. Four `us-028-settle-export.test.ts` tests whose settled
pinned results carry unsettled images now script their US-049 retries as
rejected (AC-9), so their AC-20/AC-47 output assertions stand unchanged.

- `tests/unit/us-049-retry-unsettled.test.ts` (20): AC-1/AC-6 the trigger
  and budget (seeded result → no retries; zero unsettled → none; 1 unsettled
  → 1 single, no pair; 3 → 3 singles + 1 pair; 2 → 2 + 1; 12 with budget 8 →
  8 singles + 1 pair, the first 8 in document order; `RETRY_BUDGET_CAP` = 8);
  AC-2 the singles in the unsettled list's document order, exactly one image
  pinned to its `want`/`wr`, every other seeded with the result's `d`/`r`,
  foreign records left out; AC-5 the pair = the first two adjacent unsettled
  entries pinned together; AC-3/AC-9 `keepRetry` (fewer unsettled kept, also
  with more pages; equal unsettled + fewer pages kept; equal + more pages
  rejected (348 → 350); equal + equal rejected; more unsettled rejected even
  with fewer pages; not settled and stuck rejected); AC-4/AC-7 guard: the
  kept result's `IMAGE_FIT_UNSETTLED` warnings in the US-028 AC-20 form.
- `tests/plugin/us-049-retry-export.test.ts` (7): the retry loop lives in
  `src/plugin/run-export.ts` (`compileSettled`); green since G4 #217.
  AC-1/AC-2/AC-5/AC-11 — 2 unsettled → 2 singles + 1 pair,
  the hint lines of each retry source, the notices continuing the loop's
  sequence (`Compiling (4 of up to 30)` …), the kept pair's `.typ`/PDF
  written and its own 1 warning in the report; AC-3/AC-7/AC-12 — a kept
  single ends the retries at once; AC-9 — a non-settling retry rejected, the
  next still runs; AC-6 — 12 unsettled → exactly 8 singles + 1 pair (9 extra
  compiles), the original kept when none helps.
- AC-14's 8 composed cases: the retry trigger (a settled pinned compile with
  unsettled images) does not occur on synthetic notes — measured 2026-12-04
  at G4 #218: about 14,000 generated notes over every family (generatedNote
  up to 700 images, page-scale generated pictures, clusters, pairs,
  callouts, captions, facing on/off, minScale 10–99, breakBefore variants,
  3000-line notes) all end seeded-settled with zero unsettled; only the real
  book pins (its typ, verified offline, settles pinned at compile 4–5 with
  8–12 IMAGE_FIT_UNSETTLED). Per the US-047 AC-15 case 8 precedent
  (scripted compiler + book run), cases 1–5, 7, 8 are covered at the plugin
  seam (`tests/plugin/us-049-retry-export.test.ts`, runExport with a scripted
  compiler) and the pure seam (`tests/unit/us-049-retry-unsettled.test.ts`),
  and the real-compiler trigger is verified by the G5 book run (M41,
  SCAR-045). Case 6 (zero unsettled → no retries, byte-identical) plus the
  AC-1/AC-8 e2e guards (no retries on a seeded result or after the AC-16
  fallback) are end-to-end on the real compiler in
  `tests/integration/us-049-ac14-pdf.test.ts` (3 tests, through `runExport`).
  AC-10 (worker handling rides on US-028 AC-19's existing tests), AC-13
  (preview never retries) and AC-15 (docs) with the code tickets.
- Guards (green today, 7): unit — the kept result's warning form,
  `nextFitCompile` unchanged (settled pinned → result, stuck → `'stuck'`,
  seeded change → seeded next), records without `want`/`wr` left out,
  `FIT_COMPILE_LIMIT` 30; plugin — no retries on zero unsettled, on a seeded
  result, or after the AC-16 fallback.

Gate (2026-12-04, G2): `npm run typecheck` clean; eslint + prettier clean on the
two files; `vitest run tests/unit/us-049-retry-unsettled.test.ts
tests/plugin/us-049-retry-export.test.ts` verbose: 20 failed (all US-049 red
for the missing feature), 7 passed (the guards); full `vitest run tests/unit
tests/plugin`: 2924 passed, 20 failed (only the two US-049 files), 1 todo —
2945 tests, 146 files.

Gate (2026-12-04, G4 #216): `npm run typecheck` clean; eslint + prettier
clean on the three changed files; `vitest run
tests/unit/us-049-retry-unsettled.test.ts`: 20 passed (16 former red now
green + 4 guards); full `vitest run tests/unit tests/plugin`: 2940 passed,
4 failed (only the plugin US-049 file, #217 scope), 1 todo — 2945 tests,
146 files; integration `vitest run tests/integration`: 759 passed (71
files). Mutation sanity (SCAR-023): tie-break `<=` mutant killed by 1 test,
budget cap 7 mutant killed by 1, pair-step-dropped mutant killed by 3; all
reverted, 20/20 re-verified.

Gate (2026-12-04, G4 #217): `npm run typecheck` clean; `npm run lint`
(eslint + prettier) clean; `vitest run
tests/plugin/us-049-retry-export.test.ts`: 7 passed (4 former red now
green + 3 guards); full `vitest run tests/unit tests/plugin`: 2944
passed, 0 failed, 1 todo — 2945 tests, 146 files; integration `vitest run
tests/integration`: 759 passed (71 files). Mutation sanity (SCAR-023,
self-restoring backup, sha256-verified after each restore): never-keep
mutant killed by 3 tests, notice-counter-restart mutant killed by 2,
retry-not-pinned mutant killed by 1; all reverted, 7/7 re-verified.

Gate (2026-12-04, G4 #218): `npm run typecheck` clean; `npm run lint`
(eslint + prettier) clean; `vitest run
tests/integration/us-049-ac14-pdf.test.ts`: 3 passed (AC-14 case 6 + the
AC-1/AC-8 e2e guards, real compiler through `runExport`); full `vitest run
tests/unit tests/plugin`: 2944 passed, 0 failed, 1 todo — 2945 tests, 146
files; integration `vitest run tests/integration`: 762 passed (72 files).
AC-15 docs: `manual/images-and-cover.md` (settle-loop section gains the
retry pass), `manual/warnings.md`, `docs/technical/warning-codes.md`
(`IMAGE_FIT_UNSETTLED` row). Mutation sanity (SCAR-023, self-restoring
backup, sha256-verified restore): keepRetry tie-break `<=` mutant killed by
unit tests, reverted, re-verified. US-049 code complete; G5 = M41 + book
run + release 0.23.0 on the owner's word.

## US-050 — heading paths in links, quoted headings in the level check (G2 2026-12-04; G4 #219 2026-12-04: AC-8 green; G4 #220 2026-12-04: AC-1 … AC-7 green; G4 #221 2026-12-04: AC-9 green — all green)

At G2 red until US-050 is implemented; every red test fails because the
feature is missing (a path link is unresolved or goes to the first match;
a quoted heading still gets `HEADING_LEVEL_SKIPPED`), checked in the verbose
first run. Files: `tests/unit/us-050-heading-paths.test.ts` (AC-1 … AC-9;
6 guards already green), `tests/integration/us-050-heading-paths-pdf.test.ts`
(path links compile and read back as links to the intended label; the
level-check note with a quote and a callout compiles with exactly one
warning). Changed with a pointer to US-050: `tests/unit/us-002-headings.test.ts`
(US-002 AC-6, quoted heading) and `tests/unit/us-004-links.test.ts` (US-004
AC-2, the wikilink target is the whole anchor).
At G4 #219 (2026-12-04) the AC-8 tests are green (`quoted` in
`src/core/parse/headings.ts`); one more US-002 assertion changed with a
pointer (AC-3 index test: `- ### C` after `> ## B` is now measured from
`# A`).
At G4 #220 (2026-12-04) AC-1 … AC-7 are green (`resolvePath` in
`src/core/parse/links.ts`). One test corrected (the AC-1 slug and
leading-number case: rule 3 removes the number from the link, not from the
heading); two tests added after the mutation run (a heading whose text is a
path wins over the path; a part of blanks only is skipped).

## US-051 — section break from the note's frontmatter (G2 2026-12-05; G4 #222/#223/#224 2026-12-05 — all green)

At G2 red until US-051 is implemented; every red test fails because the
feature is missing (no break lines, no warning, the block still printed as
code), checked in the verbose first run. Files:
`tests/unit/us-051-break-block.test.ts` (AC-1 … AC-6; 3 AC-8 guards green
from the start), `tests/plugin/us-051-note-key.test.ts` (AC-7; 1 AC-8 guard
green), `tests/integration/us-051-break-block-pdf.test.ts` (AC-1, AC-2
against the real compiler).
At G4 #222 (2026-12-05) AC-1, AC-4 … AC-6 green (`scanBreakBlocks` in
`src/core/markers/breaks.ts`; codes active in `warning-codes.md`).
At G4 #223 (2026-12-05) AC-2, AC-3, AC-8 green (`noteRules` in
`BreakOptions`, merged in `topLines` of `emit/blocks.ts`, note rules before
the level rule). At G4 #224 (2026-12-05) AC-7 green (`readNoteBreak` in
`src/core/presets/note-preset.ts`, read in `convertNote`, refusal status
`note-break`). Full gate: typecheck + eslint + prettier clean; unit+plugin+
tooling 3161/0/1; integration 766/766.

## US-052 — keep-together (G2 2026-12-06; G4 #225 2026-12-06 — scan green, emission red)

At G2 red for the missing feature; guards green. Unit
`tests/unit/us-052-keep-together.test.ts` (12 tests: AC-1, AC-2, AC-3, AC-6,
AC-7, AC-8 red; AC-10 guards green) — markers arrive as `<!-- keep -->`
comments (Obsidian delivers `%% … %%` as comment nodes). Plugin
`tests/plugin/us-052-keep-too-long.test.ts` (3 tests: AC-5 red, AC-5 guard and
AC-9 red). Integration `tests/integration/us-052-keep-pdf.test.ts` (2 tests,
both red: AC-4 region moves as one piece, facing pages on and off; the region
splits across pages without the feature). Test plan
`docs/drafts/US-052-test-plan.md`. Gate at G2: typecheck + eslint + prettier
clean; unit+plugin 3004 passed / 13 failed (only US-052) / 1 todo; the
integration file 2 red, full integration suite not re-run (no `src` change).

At G4 #225 (2026-12-06) AC-6, AC-7, AC-8 and the AC-10 guards green. At G4 #226 (2026-12-06) AC-1, AC-2, AC-3 green too (region wrapped in one unbreakable block); the US-052 unit file is 13/13, the integration file 2/2 (page-level keep on the real compiler). Remaining red: AC-5/AC-9 plugin (#227), spread layout (#228).

At G4 #227 (2026-12-06) AC-5 and AC-9 green (plugin file 3/3: re-compile with `withKeepDropped`, KEEP_TOO_LONG in the report, written .typ = final source). Full integration 768/768. Remaining red: none for #225–#227; spread layout is #228.

At G4 #228 (2026-12-06) AC-4 green: unit emit test (breakable wrapper + break-before on facing pages), integration same-spread on facing pages / unsplit page move facing off. US-052 tests all green (17/17 unit+plugin, 2/2 integration).

## US-053 — keep-together, reliably (G2 2026-12-08; G4 #229 2026-12-08)

At G2 red for the missing feature; guards green. Markers are written as the
author writes them (`%% keep %%`), so the plugin's parser rules are part of
every case. Unit `tests/unit/us-053-keep-reliably.test.ts` (41 tests: AC-1 to
AC-6, AC-8 to AC-14, AC-17). Plugin `tests/plugin/us-053-keep-passes.test.ts`
(AC-7, AC-16), `tests/plugin/us-053-note-key.test.ts` (AC-11),
`tests/plugin/us-053-marker-blocks.test.ts` (AC-18). Integration
`tests/integration/us-053-keep-pdf.test.ts` (AC-15, real compiler). Changed with
pointers: `tests/unit/us-052-keep-together.test.ts` (KEEP_IN_CONTAINER text,
AC-4), `tests/plugin/us-052-keep-too-long.test.ts` (one-entry list `(3,)`,
AC-7), `tests/unit/us-015-warning-registry.test.ts` (exact list of the codes
still reserved). Test plan `docs/drafts/US-053-test-plan.md`.

| AC | Tests | Green since |
|---|---|---|
| AC-1 marker line ends the block above | unit AC-1 (picture, table row, paragraph, list, callout, quote; fence, `---`, footnote, HTML block; indented / `> ` stays in container; old-behaviour guard) | #229 |
| AC-2 other comment lines unchanged | unit AC-2 | G2 (guard) |
| AC-3 KEEP_NOT_ALONE | unit AC-3 (line of text, table cell, footnote; code span, fence, `\%%`; heading marker) | #229 |
| AC-4 container message | unit AC-4; US-052 unit AC-7 | #229 |
| AC-6 outer keep wins | unit AC-6 (heading in heading, heading in block, block in heading, equal level, kept callout) | #229 (kept callout case: G2 guard, preset field in #231) |
| AC-6 amended (#127): marker at the end of the kept section above | unit AC-6 (#127), 8 tests: the ticket's example in three ways (o2t-keep block, heading marker, note's own key) with no warning (red until #127); the workaround form (green); same/higher level, comment between (red); deeper heading, text, end of note, code fence stay nested (green); marker region opened by a marker (green); `o2t-keep` block between, heading with own marker unchanged (green); section above holding only its heading (red); unclosed marker → `KEEP_UNCLOSED` (red) | #127 |
| AC-5 heading inside its region | unit AC-5 (heading between the records, break lines before the wrapper, label once); integration AC-5 (near-page-tall region, facing off) | #230 (unit) |
| AC-8 breaks and entries inside a region | unit AC-8 (level rule, `o2t-break` block, entry region, empty region) | #230 |
| AC-9 the `o2t-keep` block | unit AC-9 (section kept, same Typst as the heading marker, with `o2t-break` both orders, duplicates) | #230 |
| AC-10 block edge cases | unit AC-10 (body, no heading, container) | #230 |
| AC-11 the note's own key | plugin `us-053-note-key.test.ts` (true, false/empty/absent, refused values, read now, key + block, look-alike) | #230 |
| AC-12 the preset field `callouts.<style>.keep` | unit AC-12 (true/false, non-booleans incl. `null` → preset problem at its line, inheritance via `default`, unknown type → `default`) | #231 (G2 test's line number corrected 4 → 5) |
| AC-13 kept callout types | unit AC-13 (wrapper at the callout's first line; not in list/quote/callout; facing-on break line `to: "even"` → #232); integration "kept callout type" | #231 (unit, facing off) |
| AC-14 byte-identical without the field | unit AC-14 | G2 (guard), kept green by #231 |
| AC-7 spreads, passes, valid lists, failed re-compile | plugin `us-053-keep-passes.test.ts` (floor spreads, break to even page, `(n,)` and `()`, 3-compile shift, too long in the loop, KEEP_NOT_SETTLED at 6 compiles, facing off drops, KEEP_RECOMPILE_FAILED); US-052 plugin `(3,)`; integration facing-on cases, too-long region, 50 kept callouts | #232 |
| AC-16 preview parity | plugin AC-16 (written .typ = last pass) | #232 |
| AC-15 content reaches the PDF | integration `us-053-keep-pdf.test.ts` (each source facing off/on at every filler length, AC-5 page-foot heading, too-long region prints all, 50 kept callouts) | #232 (all green 779/779) |
| AC-17 nothing else changes | unit AC-17 (no records/preamble without a source; twice byte-identical); G4 #233 measurement: 16 notes × 3 setups converted by 0.26.0 (worktree of `51ab42d`) and by the working tree in separate processes — 48 outputs (Typst + warnings) byte-identical; a keep note differs (harness check). Scratch `Gits/scratch/us053-g4/corpus.test.ts` | #233 |
| AC-18 reading-view lines | plugin `us-053-marker-blocks.test.ts` | #233 |
| AC-9 contract sample | plugin `us-046-contract-samples.test.ts` (the Vault Compiler sample's `o2t-keep` block keeps `Skill Card`; copy sha256 `478b1ce5…` equal in both repos) | #233 |
| AC-7b unneeded breaks taken out (amendment 2026-12-08, #235) | unit `us-053-keep-unneeded.test.ts` (fit test: the story's 4 examples, ±1 pt at a right-hand page, left-page spill, no pre record; `keepPass`: all fresh crossings at once, take out, keep needed, one change per stretch, unchanged break starts a stretch, plain region does not, add or drop blocks a removal, line order, pinning both ways, no change, state not mutated, facing off; pre record right before the break line, none with facing off); plugin AC-7b block in `us-053-keep-passes.test.ts` (book in miniature 3 compiles, pinning 4 compiles, leftover at the limit unwarned — guard, green before #235); integration `us-053-keep-unneeded-pdf.test.ts` (pre record values; 76-book sweep with a plain section between the regions — each final break that moves its region, removed alone, must make it cross or leave ≤ 2.4 em to spare; red on 0.27.1 with 20 empty-page breaks, measured in a worktree) | #235 (G4) |
| AC-19 a kept heading is in the contents, the bookmarks, the running header (amendment 2026-12-17, RPG Publisher #96) | unit `us-053-keep-contents.test.ts` (33: heading marker at levels 1 to 3, block markers, `o2t-keep` block, sub-heading of a kept section, each at contents depth 1 to 3 against the same note without the marker; the ticket's example; two kept headings in a row; escaping; printed colophon heading; guards: a heading in a callout, quote or list item inside a region and a callout outside one stay unlisted, contents off); integration `us-053-keep-contents-pdf.test.ts` (19: three sources × levels 1 to 3 × facing off and on, kept against unmarked book: contents entries, bookmarks, running headers; every contents line links) | #96 (G4) |

At G4 #229 (2026-12-08) AC-1, AC-3, AC-4, AC-6 green; full integration 770/779, the 9 red all in `us-053-keep-pdf.test.ts` (later tickets). Found for #232: facing off, a false KEEP_TOO_LONG when the unbreakable block moves to the next page and its start record (written before the block) stays behind (picture-line case, filler n=16).

At G4 #232 (2026-12-08) AC-7 and AC-16 green; full integration 779/779 (the AC-5 PDF case and every facing-on case green). Records moved inside the wrapper (measured: outside, a region on p. 3 read p. 2 → p. 4); the end record carries `over` (below the page's bottom margin) so a region taller than a page is still found. G2 test corrections with pointers: `(:)` → `()` (an empty dictionary has no `.contains`, measured), detail-row count in the facing-off case, wrapper line before the start record in AC-5/AC-13; US-016 plugin-name list gains `o2t-keep-over`.

### #116 — last check, needed-scale sentence, title with picture (G2 2026-12-23; green since G4 2026-12-23)

Invented books only (`tests/support/keep-books.ts`, pure; harness `tests/support/keep-last-check.ts`). Route for AC-22: a real end-to-end input was found (stale pin: a break taken out, the region crosses without it, break put back and pinned; later layout makes it unneeded, pinned breaks are never retested → empty page), plus stub tests of the state sequence. Red at the feature assertion (AssertionError); the rest are green controls. **G4 (2026-12-23): all green.** Changes to tests at G4, each proven in the G4 report: `us-053-keep-last-check.test.ts` (the two "passes alone" controls now expect the check's own extra compile as the one unscripted compile; the `KEEP_RECOMPILE_FAILED` count test counts the table row and one detail row; the limit test serves a real no-break record); `us-053-keep-passes.test.ts` (pinning test: the check compile returns the compile-3 records, so 6 compiles with a put-back); `us-028-settle-pdf.test.ts` (keepWithPrevious baselines: the title no longer strands, `title: 1`). **Inputs replaced because D3 cured them** (the premise controls caught it): the stale-pin book (`STALE_PIN_UNITS`, now 10 units, break line 214: passes only 7 compiles, 16 pages, page 15 empty; with the check 8 compiles, 14 pages, breaks 9/67/180), the Publish Game book of the routes test (passes only 16 pages, breaks 8/64/172/204; with the check 14 pages, 204 gone), and the D2 book (`D2_TOC_UNITS`, 11 units, line 219: need 266 % ≥ min 60, old text "It needs 266 % …"; `recordCompiles` returns the last compile's fit record as `fit`). No end-to-end input for the put-back (AC-20 item 5) or for a second page size was found; both stay with the stub tests (A4 / small page).

| AC | tests |
|----|-------|
| US-053 AC-20 (last check, items 1–7), AC-22 | plugin `us-053-keep-last-check.test.ts` (23, G3 adds two for another text area and text size, SCAR-019 / AC-21: an A4 pinned break the check takes out (red), a small page's needed break that stays (green control); scripted compiler checks every source's break list and, for every record it serves, that a real compile could give it (`recordProblems`; the last test of the file reports the ones that were not); pinned break out in a 5th compile, ±0.5 pt, put-back 6 compiles, put-back rejected (newly crossing / too long), two in a row 7/8 compiles, failed compile `KEEP_RECOMPILE_FAILED`, limit-10 → 12 compiles, SCAR-021; controls pair/column/too-long/facing off); integration `us-053-keep-last-check-pdf.test.ts` (37: stale-pin book A5 facing minScale 60 + heading / marker / `o2t-keep` block / mixed four-in-a-row sources, each: no empty page, no standing unneeded break, ≤ pass limit + 1 compiles, written `.typ` recompiles with wasm and the Typst CLI to the same pages; reader-validation and premise controls; G3: six tests that the constructed records have the shape of real ones — fields and types of `keepRecord`, `pairRecord`, `columnRecord` against the records of real compiles, the relations of `recordProblems` over about 450 real records, the text area of AC-22 (65.20 / 532.91 pt)) |
| US-053 AC-21 (every source writes its pre record; `typst-keep` alone) | unit `us-053-keep-sources-pre.test.ts` (12, all green controls of what the emitter must keep doing: for each of the five sources, one `<o2t-keep-pre>` before the break line of the opener line and the start and end records on the same line; none without facing pages; the fifth, `typst-keep`, alone because it keeps the first top-level heading's section and cannot be composed with the others; a column region writes no pre record; the pair's control is in `rpgp-us-017-pair-title-pdf.test.ts`) |
| tests/support (G3) | unit `us-053-keep-books-support.test.ts` (2, green: `filler` of `tests/support/keep-books.ts` equals `filler` of `tests/support/book.ts`) |
| US-053 AC-21 (the written `.typ` / Publish Game) | root `tests/integration/rpgp-issue-116-routes.test.ts` (4: release PDF, written break list, CLI recompile). The preview is no route of AC-21 (owner 2026-12-23: it makes one compile without keep passes, AC-16 amended); nothing is tested for it |
| US-053 AC-7b (amended: last check separate from the passes) | unit `us-053-keep-unneeded.test.ts` (title only); plugin `us-053-keep-passes.test.ts` (pinning test 4 → 5 compiles; leftover at the limit 11 → 12 compiles, check takes break 5 out) |
| US-047 AC-20 (no needed scale at N ≥ min) | integration `us-047-need-sentence-export-pdf.test.ts` (3, G3: a real export of an invented book (`D2_TOC_UNITS`, contents on, `minScale` 60) whose report held `It needs 161 % to fit there; minScale for this run is 60 %`: 1 green premise control, 2 red — no row names a need at or above its min; the row of line 156 is its first sentence alone without a full stop); unit `us-047-fit-feedback.test.ts` (new AC-20 describe, 9; the `[10,10]` row of the AC-1 loop moved there); `us-048-per-picture-minscale.test.ts` (3, picture's own floor); plugin `us-028-fit-warnings.test.ts` (3, report rows), `us-028-settle-export.test.ts` (2, pinned export) |
| US-016 AC-14b (title with its first picture) | integration `us-016-title-with-picture-pdf.test.ts` (14; the A6 and A4 cases use margins that differ by 1 mm because equal margins fail the export: RPG Publisher #118: facing / single, kept / unkept, second picture size, minScale 80/100, two-line title, other margins, A6, A4, nested in quote / callout / list item; controls: no title, title + text + picture, no shrinking) |
| US-017 AC-5 (pair title) | integration `rpgp-us-017-pair-title-pdf.test.ts` (5, all green controls: the pair already keeps its title) |

**#116 reopened (2026-12-24): a removal that pushes another region across; an empty page is reported.** Found in the owner's real book, where the check found the unneeded break but kept the old layout. Invented reproduction: `STALE_PUSH_UNITS` (one of 329 random books).

| AC | tests |
|----|-------|
| US-053 AC-20 item 4 (pushed region gets its break) | plugin `us-053-keep-last-check.test.ts` (describe "a removed break pushes another region across", 7: one added, one back and one added, a third region pushed: old layout, second compile fails, needed break, the added break leaves a page empty, failed passes); `us-053-late-crossers.test.ts` (no late crosser, its break does not help: 7 compiles, old layout); `us-053-keep-passes.test.ts` (limit test: 13 compiles); integration `us-053-keep-last-check-pdf.test.ts` (3, real compiler) |
| US-053 AC-20 item 8 (`KEEP_PAGE_EMPTY`) | unit `us-053-keep-page-empty.test.ts` (5, pure); the files above, `us-053-text-over-text.test.ts`; integration: in all 44 books of `SPEC_CASES` and `CTX_CASES` the pages reported are the pages of the PDF without text (`emptyReported` = `emptyBodyPages`; three books have one) |

### #117 — late crossers (G2 and G3 2026-12-23; green since G4 2026-12-23)

Invented books only (SCAR-035). Support (pure, no fonts): `tests/support/late-crossers.ts` (the seven books of the G0 sweep written from parameters: `LATE_BOOKS`; six books where the later pass leaves nothing to do: `QUIET_BOOKS`; `SPEC_CASES`, 20 books of the second sweeps: pushed on, pushed twice, `images.minScale` 100, US Letter and A6 pages, every source of a kept region, books of all four sources, one with both later passes, pairs in column sections; builders for every source; `across` reads the crossing by the rule of each kind) and `tests/support/keep-scripted.ts` (a scripted compiler for plugin-level cases, with a record-shape check, SCAR-028). **D3 (owner):** `exportBook` of `tests/support/keep-last-check.ts` now runs the export as the plugin does (footnote repair plan and `fallback`); the 193 tests that use it were green before and after (the four footnote books of the G0 sweep now take the repair and differ from the old harness's run by one compile). The code step (G4) added `keepLateCrossers(before, after, breaks, dropped, facingPages)` and `keepCheckSplit(passes, checked, first, unneeded, dropped, facingPages)` to `core/compile` (the unit test looks for both by name; the second splits the regions that cross in the check's first compile into `back`, `pushed` and `rest`, so that the shell only runs compiles, SCAR-031), and `keepCheckNotSettledWarning(line)`, the check's own text of `KEEP_NOT_SETTLED` (owner G3 question 2). G3 (2026-12-23) also checked the G2 tests against the owner's answers on items 3 and 5 (below) and added the contexts of SCAR-009 and the page sizes of SCAR-019.

| AC-23 part | tests |
|------------|-------|
| Item 1 (late crosser: first check compile with its break, with the unneeded breaks out) | plugin `us-053-late-crossers.test.ts` (34, all green since G4: 18 red at G3, 12 controls, 4 from the G4 mutation run; late crosser, two, only the crossing one gets a break, pair, column region, break does not help, passes' limit and dropped controls, failing check compiles, skip after failed passes, single pages, record shapes, and G3's item 3 group below); unit `us-053-late-crossers.test.ts` (21, all green since G4: 19 red at G3, 2 controls; the helpers `keepLateCrossers` and `keepCheckSplit` and the pairs / column regions of `keepNewlyCrossing`); integration `us-053-late-crossers-pdf.test.ts` (110, all green since G4: 37 red at G3, 73 controls; the seven books and six quiet books: `.typ` break list, compile count and the source of the first check compile, no crossing, PDF per spread, page count, no warning, stability, re-export, CLI) |
| Items 2, 5 (pushed on: second compile; at most 2, once; removed and added together) | plugin file (pushed on 4 compiles, twice 4 compiles, removed + added 6, put back 7, third region pushed 7); integration `us-053-late-crossers-sources-pdf.test.ts` (198, all green since G4: 80 red at G3, 118 controls; 2 end-to-end pushed-on books). Removed + added together has no end-to-end input: 74 + 35 random books tried, none; the scripted cases stand in (SCAR-032: say so) |
| Item 3 (`KEEP_NOT_SETTLED` at the opener line, once) | plugin file; sources file (end-to-end: a column book pushed across twice; a pair that stays across with its break). **G3, owner's G2 answer 2:** plugin group "item 3: a region whose break already stands" (8, all green since G4: 5 red at G3, 3 controls): alone (no compile added, one warning), with a late crosser before it that the check's compile does or does not put right, with an unneeded break taken out in the same check, two such regions, single pages and a failed pass (controls); no end-to-end input exists (searched, see the G3 entry), so constructed |
| Item 4, 5 (failing compile in the check keeps the layout from before; `KEEP_RECOMPILE_FAILED`) | plugin file (first and second check compile fail; **G3:** titles state the owner's G2 answer 1: the layout from before the check stands also when the first compile of the check succeeded, and `KEEP_NOT_SETTLED` is warned for each late crosser of that layout; the literal reading G2 tested) |
| Item 6 (single pages untouched; Q1) | controls in all three integration files (no break, no extra compile, PDF as measured); Q1 measured, see the G2 entry: pairs and column regions are pushed across on single pages too (a new issue, not opened) |
| Item 7 (stable, SCAR-021, SCAR-046) | integration files: the check on its own result, re-export, Typst CLI 0.14.2 pages equal |
| Item 8 (sources, passes, routes; SCAR-019) | sources file: kept callout (`callouts.default.keep` and `callouts.example.keep`), marker lines, `o2t-keep` block (each with column balancing and footnote repair), three books of all four sources, one book with both passes, `images.minScale` 100 (both passes), US Letter and A6 (column balancing); Book PDF and the written `.typ` with the Typst CLI; Publish Game in root `tests/integration/rpgp-issue-117-routes.test.ts` |
| **G3: contexts (SCAR-009) and page sizes (SCAR-019), end to end** | integration `us-053-late-crossers-contexts-pdf.test.ts` (250, all green since G4: 127 red at G3, 123 controls; 24 books × 10 tests and one removed-and-added book × 10): a late crosser whose region holds a list (8 books) or a quote (5), follows a picture the fit shrinks (5), the footnote repair on US Letter (2), A4 (2) and A6 (2); heading marker and marker lines; and **removed and added together, end to end** (a standing unneeded break and two late crossers in one book: found at G3, closes G2's SCAR-032 gap for the end-to-end input; the check makes the same one compile as today). A region of the text cannot sit inside a list or a quote (AC-4), so "inside" means its own paragraphs or the text before it. |
| The readers (SCAR-028) | unit `us-053-late-crossers-support.test.ts` (5, green: the builders equal the older tests' builders); **G3:** unit `us-053-late-crossers-contexts-support.test.ts` (9, green: the block, unit and book builders, `unitOfLine`, `splitCtx`) |

Counts at G2 (baseline, before the code step): 376 tests, 162 red (every one an AssertionError), 214 green. Proven satisfiable: against a scratch reference of AC-23 all 376 are green, and the existing Book suite (7120 tests) and root suite (663) stay green. **Counts after G3:** 650 tests, 301 red (every one an AssertionError), 349 green (G3 added 274: unit 7 + 9, plugin 8, integration 250; 139 red). The G3 files are green against a scratch reference of the amended AC-23 (items 3 and 5 as answered).

**G4 (2026-12-23): all green.** The 650 tests of G2 and G3 are green against the code (unit 21 + 5 + 9, plugin 30, integration 110 + 198 + 250, root 27). Two assertions of the plugin file changed to the owner's amended AC-23 item 3 (the text of `KEEP_NOT_SETTLED` for a late crosser, lines of the tests "its break does not help" and "alone": from `could not be placed within 10 passes` to `was moved by the column balancing or the footnote repair and could not be kept on one spread; it may be split` (changed at #119 G4, 2026-12-24, by the owner's D2: `… could not be kept together; it may be split`, one text on facing and single pages; the two assertions read the new text)); the item 5 tests needed no change (the wider reading gives the same lines in their cases). The mutation run (SCAR-018, SCAR-023) added **4 plugin tests** (describe "decisions of the check that no other test guarded": the layout from before stands when the removal pushes a region across and nothing puts it right; a standing-break region that crosses after the later passes warns once while an unneeded break goes back; a dropped region that crosses after the balancing gives no `KEEP_NOT_SETTLED`; the second check compile fails and the written text is the layout from before): plugin file 34 tests, **654 tests in all, 0 red**. Users of today's behaviour (SCAR-027) rerun green and unchanged: `us-053-keep-last-check` (plugin, pdf), `us-053-keep-passes`, `us-053-keep-unneeded-pdf`, `rpgp-us-018-columns-pdf`, `rpgp-us-019-columns-pdf`, `us-028-settle-pdf`, `us-028-settle-export` (194 tests). Mutants: 44 single-decision mutants of the helpers and the shell block, 43 killed, one equivalent (the second check compile built from the first one's source: `withKeepBreakBefore` replaces the whole line). M27 prepared and checked headlessly (`docs/technical/manual-checks/M27.md`).

### #118 — equal margins on single pages (G2 2026-12-23; green since G4)

Support: `tests/support/equal-margins-facts.ts` (pure: invented books, the facts AC-15 compares — page of every label, picture sizes in mm, header/footer pictures, fit decisions, report text — and the column-edge reader; the root test imports it) and `tests/support/equal-margins.ts` (setups, `attempt` turns "no PDF written" into a value, `written` / `previewed` fail at the assertion, `sameAsReference`, `previewOf`). The reference of AC-15 is the same note with the bottom margin + 0.01 mm; tolerance for "the same size" 0.1 mm. All red tests fail with an `AssertionError` ("no PDF was written …" or "the preview did not compile …") on the measured errors (`relative length does not contain field "top"` in columns, `page`/`bleed` pictures and the header/footer picture room; ``type relative length has no method `at` `` in the fit helper).

| AC-15 part | tests |
|------------|-------|
| Example 1: `%% columns %%` on `A4 digital` (PDF written, left edge 20 mm, right edge 107.5 mm ±0.5, pages as the reference) | integration `us-009-equal-margins-columns-pdf.test.ts` (5: 3 red; 2 green controls: the reference at 20 / 107.5 mm — the reader tried on a known input —, bottom margin 21 mm) |
| Example 2: `![[grid.png\|page]]` and `bleed` | integration `us-009-equal-margins-pictures-pdf.test.ts` (2 red `it.each`; control: the reference's 170 mm picture on page 2) |
| Example 3: fit picture with `minScale: 60` (shrunk after 14 paragraphs: 94.6 mm; floated after 20: `IMAGE_FLOATED` row) | same file (2 red, 1 green control of the reference's decisions) |
| More contexts and values (G3, SCAR-009): fit picture (minScale 60) inside a callout and inside a list item, shrunk and moved; columns after a full-size fit picture, after a shrunk one and after a `page` picture; equal margins 12.5 and 25 mm with all three parts in one book (A4, picture 66.9 / 85.1 mm, `page` picture 185 / 160 mm); controls on the two readers that move onto the helper without being broken today: the footnote repair on A5 15/15/15/15 single pages and the spread-table check on A5 15/15/15/15 facing pages | integration `us-009-equal-margins-contexts-pdf.test.ts` (14: 9 red — callout ×2, list item ×2, columns after a fit picture ×2, after a `page` picture, 12.5 mm, 25 mm —; 5 green controls: the references' decisions, sizes and column edges (3), the footnote repair, the spread table) |
| Example 4 / controls: plain text, `minScale: 100` without columns or page pictures; facing 20/20/20/20; single 20/21/20/20 (pinned to today's pages); keep-together on equal margins (the already guarded keep reader, now on `o2t-margin`) | integration `us-009-equal-margins-controls-pdf.test.ts` (6, all green) |
| Composed: all three in one book; A5 single 15/15/15/15 bleed 3; header + footer pictures on single equal margins | integration `us-009-equal-margins-composed-pdf.test.ts` (5: 3 red; 2 green controls of the references) |
| Preview (not measured at G0: fails today like the export) | integration `us-009-equal-margins-routes-pdf.test.ts` (2 green controls + 6 red: columns, `page` picture, fit, header/footer pictures, all three, A5; compared with the reference's preview because the preview compiles once, unbalanced) |
| Written `.typ` recompiled with the Typst CLI 0.14.2 (SCAR-046) | same file (6 red, same cases; 1 green control on the reference) |
| Publish Game | root `tests/integration/rpgp-issue-118-routes.test.ts` (6: 4 red — publish completes, release written, pages as the reference's, CLI recompile —; 2 green controls of the reference publish) |
| The readers of the tests (SCAR-028) | unit `us-009-equal-margins-support.test.ts` (13, green: the comparison finds a different page, picture, header picture, decision, report row and lets 0.1 mm through; the column reader on given runs) |
| One shared margin helper (D1), by its contract (G4, SCAR-024) | integration `us-009-equal-margins-helper-pdf.test.ts` (27: every shape Typst gives back — four named sides, four equal sides folded to one length, one `margin:`, facing, ratio, relative, `auto`, `em` —, the key search on a stand-in `page` for `x`, `y`, `rest`, the twin and `auto` sides, and the left margin against where Typst starts the text; 19 mutants of the branches all fail it) |
| Structure (G4, SCAR-017) | unit `us-009-equal-margins-structure.test.ts` (10: `page.margin` stands in no source file but `core/emit/margin.ts`; in the Typst of a book once, in the helper; every call after the definition; each reader alone makes the preamble write the helper; a book without a reader keeps its text) |
| More contexts (G4, SCAR-009) | integration `us-009-equal-margins-extras-pdf.test.ts` (8: header and footer pictures at 12.5 and 25 mm; all three parts on US Letter 20 mm, A6 10 mm, a custom 150 × 200 mm page with bleed 3; header/footer on US Letter; a fit picture inside a quote, shrunk and moved) |
| Sweep (G4, SCAR-021; probe, not a test) | 155 equal-versus-reference exports (fit length 0 to 40, section length 1 to 40, all three parts with fit 0 to 30, margins 12.5 / 15 / 25 / 30 mm): 152 the same as the reference, 3 the same as the reference with the bottom margin 0.01 mm *smaller* (the reference's own step crosses a 0.1 mm rounding line of the report), none different |

G4 (2026-12-23): `tests/unit/us-016-callouts-convert.test.ts` (name list: `o2t-margin` in, `o2t-keep-len` and `o2t-keep-side` out) and `tests/unit/us-015-conversion-pipeline.test.ts` / `us-015-line-map-and-edges.test.ts` (registry with the rules `margin` 31 and `spread-tables` 31.5; the composed example holds footnotes, so it writes the 8-line helper and every line number moves by 8) changed with the code.

### #119 — late crossers on single pages (G2 and G3 2026-12-24; green since G4)

Invented books only (SCAR-035). Support: `tests/support/single-late.ts` (the 25 books of the measurement and the 4 "nothing to do" books with what was measured for each — compiles, pages, breaks, the pages of the pairs, the cure simulated on the written `.typ` —, the readers of the PDF: `splitPairs` (intro and tail words of a pair on two pages or in two columns), `regionOnPage` (a column region's words and how far its last line lies below the text area's foot), `regionWords`); fixtures `tests/fixtures/single-late/*.md` (29 books: 6 of the G0 measurement of #119, 16 of the G2 seeded search, and at G3 (SCAR-009, SCAR-032) 7 of a seeded search of 180 books in 7 families: a pair after a list and after a quote — footnote repair, column balancing in the flow, pairs in a column stretch, 6 books — and a quiet book with both later passes, 1; `images.minScale` 60 and 100, A5 print, US Letter and A6). Source of truth: US-053 AC-24.

| AC-24 part | tests |
|------------|-------|
| Item 1 (late crosser on single pages: a pair or a column region, not a region of the text; not crossing in the passes' last compile, no break, not dropped) | unit `us-053-single-late-crossers.test.ts` (28: 23 red, 5 green; group "the late crossers of single pages": pair, column region next column / next page / over the foot, ascending order, region of the text never one, crossed before / break standing / dropped, the unit is a page not a spread, records not whole, inputs unchanged; control: facing pages as #117); the function is `keepLateCrossers` (no longer answers `[]` without facing pages) |
| Items 2, 3 (a pair gets its break in one compile; a pair pushed on gets one in a second; a column region gets no break and no compile) | unit: a new helper `keepCheckBreakLines(spans, late, facingPages)` (facing: every late crosser; single: the pairs; none without a pair) and `keepCheckSplit` on single pages (`pushed` = pairs only, `rest` = a pair whose break stands and a column region, `back` empty); plugin `us-053-single-late-crossers.test.ts` (26: 18 red, 8 green; scripted compiler: a late pair 3 compiles, two pairs, only the crossing one, with a break of the passes, a page crossing that is no spread; pushed on 4 compiles, pushed twice 4 compiles and a warning; a column region alone 2 compiles and a warning, onto the next page, over the foot, with a late pair, pushed by a pair's break); integration `us-053-single-late-crossers-pdf.test.ts` (305: 126 red, 179 green; 22 pair books × 13 tests: the premise (SCAR-023), the PDF shows the split (SCAR-015), the cure (SCAR-028), the written break list, the compile count and the source of each check compile, the pairs' pages in the written layout, the pairs together in the PDF, the page count, the warning, stability, CLI) |
| Item 4 (`KEEP_NOT_SETTLED` at the opener line with the neutral text; never silent) | unit (`keepCheckNotSettledWarning` text, red); plugin (a pair that its break does not settle, a pair whose break stands, pushed twice, a column region; the text on facing pages too); integration: 3 books of pairs that still cross (a pair in a column stretch that its break does not settle, a second one, a pair pushed on that still crosses), 3 column regions over the page foot (A5, `images.minScale` 100, A6); root route test |
| Item 5 (at most 2 compiles, once; skipped after failed passes; a failing compile keeps the layout from before; stable, SCAR-021, SCAR-046) | plugin (first and second check compile fail, with a column region too; skipped after a failed re-compile of the passes: control); integration (stable on re-export, the written `.typ` compiled by the Typst CLI 0.14 equals the PDF) |
| Item 6 (not touched: unneeded-break removal on facing only, text regions on single pages, an export with no late crosser, facing pages) | unit controls (`keepPass` gives a pair a break and drops a column region; `keepLastCheckLines` never calls a pair's or column region's break unneeded); plugin controls (a text region record gets nothing, a standing pair break is not taken out, no later pass and no late crosser: passes' compiles only); integration `QUIET_SINGLE_BOOKS` (4 books, green: the later pass runs — for the book with both passes the test checks that both ran and that it has a pair —, the pairs stay together, no extra compile, the written `.typ` is the last compile's without the stranded-heading probe) |
| Item 7 (every source and route; SCAR-019) | integration: a pair after the footnote repair, after the column balancing in the flow and in a column stretch, one book with both later passes (2; a quiet one: control), a pair after a list and after a quote (6, SCAR-009: after the footnote repair, in the flow after the column balancing, in a column stretch), `images.minScale` 100 (3 books), US Letter, A6, US Letter with `images.minScale` 100; root `tests/integration/rpgp-issue-119-routes.test.ts` (Publish Game; see the root map) |

Counts at G2 (baseline, before the code step): unit 28 (23 red), plugin 26 (18 red), integration 226 (91 red), root 27 (14 red): **307 tests, 146 red (every one an AssertionError), 161 green**. Counts at G3 (after the 7 books above): unit 28 (23 red), plugin 26 (18 red), integration 305 (126 red), root 27 (14 red): **386 tests, 181 red (every one an AssertionError), 205 green**; all 386 green against a scratch reference of AC-24 (not the code step; kept in scratch, `~/Documents/Scratch/rpg-publisher/issue-119/g3/ref/`). The existing Book suites (unit, plugin, tooling: 4,855 tests with these) are green but for the new reds. Users of today's behaviour (SCAR-027): listed in the US-053 Notes ("Users of today's behaviour … AC-24, #119").

**G4 (2026-12-24): all green.** All 390 tests of #119 are green against the code: unit 31, plugin 27, integration 305, root 27 (the 386 of G2 and G3 unchanged, none of them had to change; the mutation run added 4). **The nine old tests changed with the code, each to the assertion of the ticket's table:** unit `us-053-late-crossers.test.ts` "without facing pages only the pair is one" (`[21]`, was `[]`) and "without facing pages the pair is pushed" (`{back: [], pushed: [21], rest: []}`); plugin `us-053-late-crossers.test.ts` the two assertions of the text (now the neutral text), "a pair whose break stands and that crosses after the balancing gets no extra compile and one warning" (3 compiles, `KEEP_NOT_SETTLED` once at 21) and "a pair that the balancing pushes across a page gets its break and one more compile" (3 compiles, break list `[21]`, third scripted answer added); integration `us-053-late-crossers-sources-pdf.test.ts` the single-page control for `SPEC_CASES[13]`, `[14]` (break `81`, 3 compiles) and `[15]` (breaks `23, 63`, 6 compiles, `KEEP_NOT_SETTLED` at 63); the data is two new fields of `SpecCase` in `tests/support/late-crossers.ts` (`singleAdded`, `singleNotSettled`) and `compilesSingle` 3, 3, 6. No other test of the Book, root, Compile or Cards suites changed or went red.

**Mutation run (G4, SCAR-018, SCAR-023; on a scratch copy of the repository, `~/Documents/Scratch/rpg-publisher/issue-119/g4/mut/`):** 46 single-decision mutants of `settle.ts` (28: the kind filter of `keepNewlyCrossing` removed or widened, `checkedKind` per kind, the crossed-before and dropped filters, the early return of `keepLateCrossers`, `keepCheckBreakLines` per kind and its ordering and duplicates, `keepCheckSplit`'s `pushed`, `back` and pair lookup, the text) and `run-export.ts` (18: the check facing-only, not skipped after failed passes, `unneeded` facing-only, the compile condition, the first compile's list, the second-compile decisions, the layout the break lines read, the warnings' facing flag). Unit and plugin tests (15 files, 279 tests): 38 killed, 8 survived; the 8 went to the integration files (5 files): 1 killed (`crossingSpans` read facing pages for a pair: 3 tests of `SPEC_CASES[15]`), 7 equivalent (reasons in the G4 report: `keepNewlyCrossing` reading `before` as facing, `unneeded` not facing-only (a pair has no pre record, so the fit test never calls its break unneeded), the three `late.length` / `lateBreaks.length` places inside the compile branch (on single pages the compile only runs when there is a break to give, so both are non-zero; on facing pages they are equal), `keepCheckBreakLines` reading the passes' records instead of the written layout's (the same regions, the same kinds), `late` computed with facing pages (the extra late crossers are text regions, which `keepCheckBreakLines` drops)). The first run showed 12 survivors; **4 tests added** for 4 of them: unit "each line once, ascending", "takes nothing out on single pages", "reads which line is a pair from the layout that was checked" (3), plugin "a region of the text that crosses a page and a spread alike … is never warned on single pages" (1; the old text-region control used pages 4 and 5, one spread). A first attempt at a test for `unneeded` was dropped: a pair record with a pre record is also taken out by the passes themselves (it is not a record a real compile gives).

**Whole gate (G4, 2026-12-24):** every step exit 0 — typecheck shell and parts; lint, lint parts, lint:obsidian; build; Book unit, plugin, tooling 4,853 passed, 5 skipped, 1 todo (the skips are `it.skipIf` on `docs/state` and the words file, the todo is in `us-009-page-setup`); Book integration 3,106; root unit 312; root integration 390 passed, 4 todo; Compile 661 and 2,386; Cards 1,348 and 191 (logs and the counts in `~/Documents/Scratch/rpg-publisher/issue-119/g4/gate/`). Users of today's behaviour (SCAR-027): the five "possible users" are green and unchanged. Manual check [M28](../../../../docs/technical/manual-checks/M28.md) built (build `1.5.0-i119`, vault `~/Documents/Scratch/rpg-publisher/issue-119/g4/M28 Late Pairs/`) and confirmed headlessly with `exportNoteAt` over the vault with the code of the change and with the code before it: steps 2 to 4 and 6 to 8 as planned, step 5 corrected (one report row, 31 pt); found: in step 6 the last lines of the right column of the column section lie on top of the next paragraphs on page 5 (the same effect is in step 8, and was before the change); not run by the owner.

**AC-25 (2026-12-24, #119 code step after the owner's decision on the text over text found at G4): all green.** Source of truth: US-053 AC-25. Support: `tests/support/text-over-text.ts` (`textOverTextPages`: a reader of the PDF that finds two text runs of more than three characters within 7 pt of each other in height whose horizontal extents overlap by more than 20 pt; SCAR-028: tested on a real PDF with two overlapping lines — page 1 only —, on a real two-column page with a heading and on a grid page — no page —, and on constructed runs, `tests/unit/us-053-text-over-text-reader.test.ts`, 3 tests), `tests/support/text-over-text-books.ts` (four invented books of the G2 search, `tests/fixtures/text-over-text/`, with their facts for single and facing pages with AC-24 and with AC-25; two of them, a and b, give no warning with AC-24, the control book `pairincol-s901-2.md`), `SingleBook.fallback` and `resultOf` in `tests/support/single-late.ts`, `SpecCase.noFit` in `tests/support/late-crossers.ts`.

| AC-25 part | tests |
|------------|-------|
| Item 1 (the layout the check is about to accept is tested with the balancing's own rule; an unbalanced segment fits; no records, nothing to test) | unit `us-053-column-segments-fit.test.ts` (7: fits, does not fit — also the same answer as `segmentFits` per segment —, text after the block starts before it ends, one bad segment among good ones, `off` fits, no records fits, invalid records ignored; the export `columnSegmentsFit` is looked up with an assertion); plugin `us-053-text-over-text.test.ts` (single pages and facing pages: the first check compile does not fit, 3 compiles; the second does not fit, 4 compiles; the first does not fit but the second is needed and fits; the removal alone of AC-20; a check compile without column records and one that fits are accepted — controls) |
| Item 2 (the layout from before stands: PDF, `.typ`, breaks; no further compile; limit 2 stays) | plugin: written source is the balanced compile, breaks empty, compile counts 3, 4, 6, 7; integration `us-053-text-over-text-pdf.test.ts`: 4 books × single and facing (breaks, pages, compiles, written `.typ` recompiled in-process and by the Typst CLI, re-export equal) |
| Item 3 (every region that crosses in the layout that stands, did not cross in the passes' last compile, is not dropped, warns `KEEP_NOT_SETTLED` with the neutral text; no `KEEP_RECOMPILE_FAILED`; nothing crosses → nothing warned and the break stays) | plugin (one and several late pairs; a pair that does not cross there is not warned; the removal alone warns nothing and keeps the break; no `KEEP_RECOMPILE_FAILED`); integration (books a, b warn lines that gave no warning before) |
| Item 4 (accepted: the pair stays split and is warned, all text is readable) | integration: no text over text in the PDF of any of the 8 book/mode cases; premise (SCAR-023, SCAR-028): the layout from before has none, the same layout with the breaks AC-24 wrote has it on the named page; root `rpgp-issue-119-routes.test.ts`: no text over text in the release PDF |
| Item 5 (not touched: a layout that fits; an export without column stretches) | integration controls (`pairincol-s901-2.md`, single and facing: breaks `21, 93` kept, 6 pages, 7 compiles, no warning; `column-pair.md`: its break `77, 125` kept); the unchanged `column-pair-after-list`, `column-pair-after-quote`, `column-flow-*` books; plugin controls |

**Red before the code (every one an AssertionError, none a TypeError or an import error): unit 7 of 7, plugin 7 of 15 (8 controls), integration 38 of 73 (the others are controls: the premise, the pages and compiles where AC-24 and AC-25 agree, the re-export, the control books; the file has 75 tests now, two controls were added after the red count) and, in the old tests whose accepted layout does not fit, 15 (integration `us-053-single-late-crossers-pdf.test.ts` 13, `us-053-late-crossers-sources-pdf.test.ts` 2), root 2: 69 red.** After the code: all green (new tests: unit 10 — 7 `columnSegmentsFit`, 3 reader —, plugin 14, integration 75, root 4).

**Old values changed (SCAR-027; each premise, case and book kept; found by running the suites with AC-25 on a scratch copy):** `column-pair-pushed.md` breaks `41, 89, 117` → `41`, 7 → 6 pages, no warning → `KEEP_NOT_SETTLED` at 89, split pairs none → `1`; `column-pair-unsettled.md` (M28 step 6) breaks `75, 123` → `75`, warn 123 unchanged, split `2`; `column-pair-unsettled-2.md` `79, 87` → `79`, warn 87; `column-pair-pushed-unsettled.md` `31, 77, 85` → `31`, warn `85` → `77`, split `51` → `1`; each with the cure's facts kept as the premise (`fallback` field). `SPEC_CASES[15]` (M28 step 8): written breaks `23, 63` → `23` (facing and single; `noFit`), same compiles, pages and warning. Root: the column-pair book's release lists 1 break (was 2). Unit and plugin tests: none changed.

**Sweep (SCAR-024; scratch `~/Documents/Scratch/rpg-publisher/issue-119/g4/ac25/sw/`; text over text read from the PDF with `textOverTextPages`, 4 parallel processes per sweep):** set 1 = the 85 books of the overlap measurement (55 column-pair, 30 others), set 2 = 120 other hit books with pairs in column stretches (not in set 1). AC-24 code: set 1 single 11 books with text over text, facing 11; set 2 single 35, facing 35. **AC-25 code: 0 in all four runs (85 + 85 + 120 + 120).** Keep their cure (the written breaks differ from the passes'): set 1 77 → 57 single, 78 → 58 facing; set 2 99 → 41, 105 → 47. Fell back (written breaks differ from the AC-24 code's): 20, 20, 58, 58. Warned (`KEEP_NOT_SETTLED` rows): 18 → 29, 18 → 29, 47 → 80, 47 → 80; newly warned 11, 11, 33, 33; of the books with text over text before 4, 4, 12, 12 gave no `KEEP_NOT_SETTLED` (2 of the 4 of set 1 single no warning at all). Pages differ for 1, 8, 3, 14 books; no `KEEP_RECOMPILE_FAILED` anywhere.

**Mutation run (AC-25; scratch copy `~/Documents/Scratch/rpg-publisher/issue-119/g4/mut25/`):** 22 mutants of the decision and its places: first accept (test true, inverted, records ignored, wrong compile's records; rejection warns the rejected layout / nothing / adds `KEEP_RECOMPILE_FAILED` / keeps the rejected layout), second accept (test removed, not negated, first compile's records, records ignored, always reject; rejection warns the rejected layout / nothing / keeps the first compile), core (`some`, no test, no segments, inverted, no records is a misfit, first segment only). **22 killed by the unit and plugin tests; 8 of them also run against the integration tests and killed there too (A1, A3, A5, B1, B4, B7, C2, C6; 42, 42, 5, 11, 11, 2, 53, 53 tests).** Not covered by a mutant: `columnsUnbalancedWarnings` reading the layout that stands (it reads `result`, set at every accept point; the vault step 6 shows its row).

**Whole gate (AC-25, 2026-12-24, nothing else running during the timing tests):** every step exit 0 — typecheck shell and parts; lint, lint parts, lint:obsidian; build; Book unit, plugin, tooling 4,877 passed, 5 skipped, 1 todo (4,883); Book integration 3,181 (140 files); root 312; root integration 394 passed, 4 todo (398); Compile 661 and 2,386; Cards 1,348 and 191. Logs `~/Documents/Scratch/rpg-publisher/issue-119/g4/gate/a25-*.log` and `.exit`. M28 rebuilt (build `1.5.0-i119`, `main.js` sha256 76595b3d23f5…) and confirmed headlessly with AC-25 and with AC-24: steps 2 to 5 and 7 unchanged, step 6 breaks `75`, step 8 breaks `23`, no text over text in any step, a new step 9 (a pair in a column section kept whole).
