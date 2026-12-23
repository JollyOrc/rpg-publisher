// US-009 AC-15 (RPG Publisher #118) — a `%% columns %%` section on single
// pages with four equal margins, with the real compiler through Book's export
// (`runExport`, as the export command calls it). Typst folds `page.margin`
// into one length there; the column helper asked for `top` and the export
// stopped (measured 2026-12-23, G0: `relative length does not contain field
// "top"`, no PDF).
//
// Example of the AC: the built-in `A4 digital` preset (A4, 20/20/20/20,
// single pages, bleed 0), a section `## Gear Section %% columns %%` with ten
// paragraphs: the PDF is written, the section is in two columns, the left
// column starts 20 mm from the left page edge and the right one 107.5 mm
// (text width 170 mm, gap 5 mm; ±0.5 mm), and the pages are those of the
// reference (bottom margin 20.01 mm; Typst keeps the named sides there).
//
// Red until #118 is implemented: the tests that write the equal-margin book
// fail with an AssertionError ("no PDF was written"). The tests named
// "(control)" pass today and must stay green. Invented text only (SCAR-035);
// each export has its own in-memory host (SCAR-047: no shared folder); limits
// from the measured time (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {describe, expect, it} from 'vitest';
import {
  A4_DIGITAL,
  COLUMNS_BOOK,
  COLUMNS_LABELS,
  LIMIT,
  attempt,
  edgesOf,
  factsOf,
  referenceOf,
  sameAsReference,
  textLeftMm,
  withMargins,
  written,
} from '../support/equal-margins';

/** The column edges of the AC: text width 170 mm, gap 5 mm (computed; ±0.5 mm). */
const LEFT_MM = 20;
const RIGHT_MM = 107.5;
const TOLERANCE_MM = 0.5;

describe('US-009 AC-15 columns on single pages with equal margins', () => {
  it(
    'AC-15 (control, SCAR-028): the reference, 20.01 mm at the bottom, is written with the column edges of the AC at 20 and 107.5 mm',
    async () => {
      const reference = written(
        await attempt(COLUMNS_BOOK, {page: referenceOf(A4_DIGITAL)}),
      );
      expect(reference.pages).toHaveLength(1);
      const [page] = reference.pages;
      const edges = edgesOf(page!, 'Gear');
      expect(edges, 'one left and one right column edge').toHaveLength(2);
      expect(Math.abs(edges[0]! - LEFT_MM)).toBeLessThanOrEqual(TOLERANCE_MM);
      expect(Math.abs(edges[1]! - RIGHT_MM)).toBeLessThanOrEqual(TOLERANCE_MM);
      expect(textLeftMm(page!), 'the heading stands at the text edge').toBe(
        LEFT_MM,
      );
    },
    LIMIT,
  );

  it(
    'AC-15 (control): the same section with the bottom margin 21 mm (named sides, single pages) is written in two columns',
    async () => {
      const run = written(
        await attempt(COLUMNS_BOOK, {
          page: withMargins(A4_DIGITAL, {
            top: 20,
            bottom: 21,
            inside: 20,
            outside: 20,
          }),
        }),
      );
      expect(edgesOf(run.pages[0]!, 'Gear')).toHaveLength(2);
    },
    LIMIT,
  );

  it(
    'AC-15: `A4 digital` (20/20/20/20, single pages) writes the PDF of a columns section',
    async () => {
      written(await attempt(COLUMNS_BOOK, {page: A4_DIGITAL}));
    },
    LIMIT,
  );

  it(
    'AC-15: the section is set in two columns, the left starts at 20 mm and the right at 107.5 mm (±0.5 mm)',
    async () => {
      const exported = written(await attempt(COLUMNS_BOOK, {page: A4_DIGITAL}));
      const edges = edgesOf(exported.pages[0]!, 'Gear');
      expect(edges, 'two column edges').toHaveLength(2);
      expect(Math.abs(edges[0]! - LEFT_MM)).toBeLessThanOrEqual(TOLERANCE_MM);
      expect(Math.abs(edges[1]! - RIGHT_MM)).toBeLessThanOrEqual(TOLERANCE_MM);
    },
    LIMIT,
  );

  it(
    'AC-15: every heading and paragraph is on the page of the reference, no text is lost, the export report is the reference’s',
    async () => {
      const {got, ref} = await sameAsReference(
        COLUMNS_BOOK,
        {page: A4_DIGITAL},
        COLUMNS_LABELS,
      );
      // the facts the comparison stands on (SCAR-015): all labels found
      expect(Object.values(ref.where).every((p) => p > 0)).toBe(true);
      expect(factsOf(got, COLUMNS_LABELS).pageCount).toBe(ref.pageCount);
    },
    LIMIT,
  );
});
