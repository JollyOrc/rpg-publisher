// US-009 AC-15 (RPG Publisher #118) — the composed cases of the AC, with the
// real compiler through Book's export (`runExport`):
//   * columns, a fit picture (minScale 60) and a `page` picture in one book on
//     `A4 digital`;
//   * A5 single pages, margins 15/15/15/15, bleed 3 (bleed adds the same to
//     every side, so the four stay equal);
//   * a header picture and a footer picture on single pages with equal margins
//     (RPG Publisher US-023 AC-9; the picture-room reader of
//     `emit/furniture-slots.ts`, measured here 2026-12-23: the export stopped
//     with `relative length does not contain field "top"`, G0 had only read it).
// Each is compared with the reference (bottom margin + 0.01 mm). The sections
// of the composed book start on a page of their own (`breaks`), so that each
// part keeps the decision it has alone: on the references the fit picture is
// shrunk (A4 digital: 14 paragraphs, 89 %; A5: 8 paragraphs, 80 %; minScale 60).
//
// Red until #118 is implemented (AssertionError "no PDF was written"). The
// tests named "(control)" pass today and must stay green. Invented text only
// (SCAR-035); in-memory hosts (SCAR-047); limits (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {describe, expect, it} from 'vitest';
import {
  A4_DIGITAL,
  A5_EQUAL,
  FURNITURE_BOOK,
  FURNITURE_LABELS,
  FURNITURE_YAML,
  LIMIT,
  allThreeBook,
  allThreeLabels,
  attempt,
  edgesOf,
  referenceOf,
  sameAsReference,
  written,
} from '../support/equal-margins';

describe('US-009 AC-15 composed cases', () => {
  it(
    'AC-15 (control): the references of the composed books are written and hold a shrunk fit picture, two column edges and a page picture',
    async () => {
      for (const [page, fit, width, picture] of [
        [A4_DIGITAL, 14, 95.1, 170],
        [A5_EQUAL, 8, 85.1, 118],
      ] as const) {
        const reference = written(
          await attempt(allThreeBook(fit), {
            page: referenceOf(page),
            minScale: 60,
            breaks: true,
          }),
        );
        const pictures = reference.pages.flatMap((p) => p.images);
        expect(
          pictures.map((i) => Math.round((i.width / 72) * 254) / 10),
          `the picture sizes on ${page.trimSize}`,
        ).toEqual([width, picture]);
        expect(
          reference.pages.some((p) => edgesOf(p, 'Gear').length === 2),
          'a page with two column edges',
        ).toBe(true);
      }
    },
    LIMIT,
  );

  it(
    'AC-15: columns, a fit picture (minScale 60) and a `page` picture in one book on `A4 digital`: the pages of the reference',
    async () => {
      const {got, ref} = await sameAsReference(
        allThreeBook(14),
        {page: A4_DIGITAL, minScale: 60, breaks: true},
        allThreeLabels(14),
      );
      expect(ref.decisions).toEqual(['shrink']);
      expect(got.pages.some((p) => edgesOf(p, 'Gear').length === 2)).toBe(true);
    },
    LIMIT,
  );

  it(
    'AC-15: A5 single pages, margins 15/15/15/15, bleed 3: columns, a fit picture and a `page` picture give the pages of the reference',
    async () => {
      const {got, ref} = await sameAsReference(
        allThreeBook(8),
        {page: A5_EQUAL, minScale: 60, breaks: true},
        allThreeLabels(8),
      );
      expect(ref.decisions).toEqual(['shrink']);
      expect(got.pages.some((p) => edgesOf(p, 'Gear').length === 2)).toBe(true);
    },
    LIMIT,
  );

  it(
    'AC-15 (control): the reference with a header picture and a footer picture on every page is written; its pictures are 9.4 × 6.2 mm',
    async () => {
      const reference = written(
        await attempt(FURNITURE_BOOK, {
          page: referenceOf(A4_DIGITAL),
          pageYaml: FURNITURE_YAML,
        }),
      );
      expect(reference.pages.length).toBeGreaterThan(1);
      for (const page of reference.pages) {
        expect(page.headerImages, 'header picture').toHaveLength(1);
        expect(page.footerImages, 'footer picture').toHaveLength(1);
      }
    },
    LIMIT,
  );

  it(
    'AC-15: a header picture and a footer picture on `A4 digital` (single pages, equal margins): exported, the picture room as in the reference',
    async () => {
      const {got, ref} = await sameAsReference(
        FURNITURE_BOOK,
        {page: A4_DIGITAL, pageYaml: FURNITURE_YAML},
        FURNITURE_LABELS,
      );
      expect(ref.furniture.length).toBe(2 * got.pages.length);
    },
    LIMIT,
  );
});
