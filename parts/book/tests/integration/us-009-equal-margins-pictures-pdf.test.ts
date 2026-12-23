// US-009 AC-15 (RPG Publisher #118) — pictures on single pages with four
// equal margins, with the real compiler through Book's export (`runExport`):
// `![[grid.png|page]]` and `![[grid.png|bleed]]` (RPG Publisher US-019: the
// helper read `page.margin.top`; measured 2026-12-23, G0: `relative length
// does not contain field "top"`) and a fit picture with `images.minScale: 60`
// (US-028: the fit helper called `.at` on the margin: ``type relative length
// has no method `at` ``). Each is compared with the reference of the AC (the
// same note with the bottom margin 20.01 mm): the page of every heading,
// paragraph and picture, the picture sizes, the export-report row.
//
// Inputs (measured on the reference, 2026-12-23): a 400 px picture after 14
// paragraphs is shrunk to 89 % (94.6 mm), after 20 paragraphs it is put at the
// top of the next page (`IMAGE_FLOATED`, "It needs 26 %"); both with minScale
// 60. The `page` picture is 170 mm square on its own page (text width), the
// `bleed` picture the A4 sheet's 297 mm.
//
// Red until #118 is implemented (AssertionError "no PDF was written"). The
// tests named "(control)" pass today and must stay green. Invented text only
// (SCAR-035); in-memory hosts (SCAR-047); limits from the measured time
// (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {describe, expect, it} from 'vitest';
import {
  A4_DIGITAL,
  LIMIT,
  PAGE_LABELS,
  attempt,
  factsOf,
  fitBook,
  fitLabels,
  pagePictureBook,
  referenceOf,
  sameAsReference,
  written,
} from '../support/equal-margins';

describe('US-009 AC-15 page and bleed pictures on single pages with equal margins', () => {
  it(
    'AC-15 (control): the reference writes the `page` picture on a page of its own, 170 mm square',
    async () => {
      const reference = written(
        await attempt(pagePictureBook('page'), {page: referenceOf(A4_DIGITAL)}),
      );
      const facts = factsOf(reference, PAGE_LABELS);
      expect(facts.pictures).toHaveLength(1);
      expect(facts.pictures[0]).toMatchObject({
        page: 2,
        widthMm: 170,
        heightMm: 170,
      });
    },
    LIMIT,
  );

  it.each(['page', 'bleed'] as const)(
    'AC-15: `A4 digital` writes the PDF of a `%s` picture and every page, picture and report row is the reference’s',
    async (place) => {
      const {ref} = await sameAsReference(
        pagePictureBook(place),
        {page: A4_DIGITAL},
        PAGE_LABELS,
      );
      // the comparison is not vacuous (SCAR-015): a picture on a page of its own
      expect(ref.pictures).toHaveLength(1);
      expect(ref.pictures[0]!.page).toBe(2);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 the image fit with minScale 60 on single pages with equal margins', () => {
  it(
    'AC-15 (control): the reference shrinks the picture after 14 paragraphs to 94.6 mm and floats the one after 20 to the next page',
    async () => {
      const shrunk = written(
        await attempt(fitBook(14), {
          page: referenceOf(A4_DIGITAL),
          minScale: 60,
        }),
      );
      expect(factsOf(shrunk, fitLabels(14)).decisions).toEqual(['shrink']);
      expect(factsOf(shrunk, fitLabels(14)).pictures[0]).toMatchObject({
        page: 1,
        widthMm: 94.6,
      });
      const floated = written(
        await attempt(fitBook(20), {
          page: referenceOf(A4_DIGITAL),
          minScale: 60,
        }),
      );
      expect(factsOf(floated, fitLabels(20)).decisions).toEqual(['float']);
      expect(floated.report).toContain('IMAGE_FLOATED');
    },
    LIMIT,
  );

  it(
    'AC-15: `A4 digital` with minScale 60: the picture that does not fit at full size is shrunk as in the reference (same page, size, decision, report row)',
    async () => {
      const {ref} = await sameAsReference(
        fitBook(14),
        {page: A4_DIGITAL, minScale: 60},
        fitLabels(14),
      );
      expect(ref.decisions).toEqual(['shrink']);
      expect(ref.pictures[0]!.widthMm).toBe(94.6);
    },
    LIMIT,
  );

  it(
    'AC-15: `A4 digital` with minScale 60: the picture that fits at no allowed scale on the page goes to the next page as in the reference, with the same `IMAGE_FLOATED` row',
    async () => {
      const {got, ref} = await sameAsReference(
        fitBook(20),
        {page: A4_DIGITAL, minScale: 60},
        fitLabels(20),
      );
      expect(ref.decisions).toEqual(['float']);
      expect(ref.pictures[0]!.page).toBe(2);
      expect(got.report).toContain('IMAGE_FLOATED');
    },
    LIMIT,
  );
});
