// US-009 AC-15 (RPG Publisher #118) — the controls that must not change:
// facing pages with 20/20/20/20, single pages with 20/21/20/20, plain text,
// and `images.minScale: 100` without columns or page pictures. They export
// today and must give the same pages and text after the change. Each control
// is pinned to the pages measured on 2026-12-23 before the change (SCAR-021,
// SCAR-027: the numbers below are today's output, not a copy of the code) and
// compared with its own reference (bottom margin + 0.01 mm).
//
// All tests of this file are green today and must stay green. Invented text
// only (SCAR-035); in-memory hosts (SCAR-047); limits (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {describe, expect, it} from 'vitest';
import {
  A4_DIGITAL,
  A5_EQUAL,
  LIMIT,
  PLAIN_BOOK,
  PLAIN_LABELS,
  allThreeBook,
  allThreeLabels,
  attempt,
  edgesOf,
  factsOf,
  filler,
  labels,
  fitBook,
  fitLabels,
  sameAsReference,
  withMargins,
  written,
} from '../support/equal-margins';

/** The pages of the composed book on A4, 14 paragraphs before the fit picture (measured 2026-12-23). */
const COMPOSED_PAGES = {
  pageCount: 6,
  where: {
    'Rules Chapter': 1,
    'Gear Section': 2,
    'Fit Section': 3,
    'Picture Section': 5,
    'Lead 0 lorem': 1,
    'Gear 0 lorem': 2,
    'Gear 9 lorem': 2,
    'Fit 0 lorem': 3,
    'Fit 13 lorem': 3,
    'Tail 1 lorem': 4,
    'Before 0 lorem': 5,
    'Behind 2 lorem': 5,
  },
};

describe('US-009 AC-15 controls: what must not change', () => {
  it(
    'AC-15 (control): facing pages with 20/20/20/20 export the composed book as before: six pages, the fit picture 95.1 mm on page 3, columns at 20 and 107.5 mm',
    async () => {
      const {got, ref} = await sameAsReference(
        allThreeBook(14),
        {
          page: {...A4_DIGITAL, facingPages: true},
          minScale: 60,
          breaks: true,
        },
        allThreeLabels(14),
      );
      const facts = factsOf(got, allThreeLabels(14));
      expect(facts.pageCount).toBe(COMPOSED_PAGES.pageCount);
      for (const [label, page] of Object.entries(COMPOSED_PAGES.where)) {
        expect(facts.where[label], label).toBe(page);
      }
      expect(facts.pictures).toEqual([
        {page: 3, widthMm: 95.1, heightMm: 95.1},
        {page: 6, widthMm: 170, heightMm: 170},
      ]);
      expect(facts.decisions).toEqual(['shrink']);
      expect(edgesOf(got.pages[1]!, 'Gear')).toEqual([20, 107.5]);
      expect(ref.pageCount).toBe(6);
    },
    LIMIT,
  );

  it(
    'AC-15 (control): single pages with 20/21/20/20 export the composed book as before: six pages, the fit picture 94.1 mm on page 3, columns at 20 and 107.5 mm',
    async () => {
      const {got} = await sameAsReference(
        allThreeBook(14),
        {
          page: withMargins(A4_DIGITAL, {
            top: 20,
            bottom: 21,
            inside: 20,
            outside: 20,
          }),
          minScale: 60,
          breaks: true,
        },
        allThreeLabels(14),
      );
      const facts = factsOf(got, allThreeLabels(14));
      expect(facts.pageCount).toBe(COMPOSED_PAGES.pageCount);
      for (const [label, page] of Object.entries(COMPOSED_PAGES.where)) {
        expect(facts.where[label], label).toBe(page);
      }
      expect(facts.pictures).toEqual([
        {page: 3, widthMm: 94.1, heightMm: 94.1},
        {page: 6, widthMm: 170, heightMm: 170},
      ]);
      expect(facts.decisions).toEqual(['shrink']);
      expect(edgesOf(got.pages[1]!, 'Gear')).toEqual([20, 107.5]);
    },
    LIMIT,
  );

  it.each([
    ['A4 digital', A4_DIGITAL],
    ['A5 15/15/15/15 with bleed 3', A5_EQUAL],
  ] as const)(
    'AC-15 (control): plain text on %s (equal margins, single pages) exports as before: two pages, no picture, no column',
    async (_name, page) => {
      const {got} = await sameAsReference(
        PLAIN_BOOK,
        {page, minScale: 60},
        PLAIN_LABELS,
      );
      const facts = factsOf(got, PLAIN_LABELS);
      expect(facts.pageCount).toBe(2);
      expect(facts.where['Rules Chapter']).toBe(1);
      expect(facts.where['Plain 0 lorem']).toBe(1);
      expect(facts.where['Plain 29 lorem']).toBe(2);
      expect(facts.pictures).toEqual([]);
    },
    LIMIT,
  );

  it(
    'AC-15 (control): `images.minScale: 100` without columns or page pictures on `A4 digital` exports as before: two pages, the 400 px picture 105.8 mm on page 2, no fit decision',
    async () => {
      const {got} = await sameAsReference(
        fitBook(14),
        {page: A4_DIGITAL, minScale: 100},
        fitLabels(14),
      );
      const facts = factsOf(got, fitLabels(14));
      expect(facts.pageCount).toBe(2);
      expect(facts.where['Lead 13 lorem']).toBe(1);
      expect(facts.where['Tail 1 lorem']).toBe(2);
      expect(facts.pictures).toEqual([
        {page: 2, widthMm: 105.8, heightMm: 105.8},
      ]);
      expect(facts.decisions).toEqual([]);
    },
    LIMIT,
  );

  it(
    'AC-15 (control): keep-together (US-053, already guarded; reads the margin through `o2t-margin` since #118) on `A4 digital` with equal margins keeps the region whole on page 3 where the same text without the marker is split over pages 2 and 3',
    async () => {
      const book = (marker: string): string =>
        `# Rules Chapter\n\n${filler(41, 'Lead')}\n\n### Kept Part${marker}\n\n${filler(6, 'Kept')}\n\n${filler(2, 'End')}`;
      const wanted = [
        'Rules Chapter',
        'Kept Part',
        ...labels('Lead', 41),
        ...labels('Kept', 6),
        ...labels('End', 2),
      ];
      const {got, ref} = await sameAsReference(
        book(' %% keep %%'),
        {page: A4_DIGITAL},
        wanted,
      );
      expect(ref.where['Kept Part']).toBe(3);
      expect(ref.where['Kept 0 lorem']).toBe(3);
      expect(ref.where['Kept 5 lorem']).toBe(3);
      expect(factsOf(got, wanted).pageCount).toBe(3);
      // premise control (SCAR-023): without the marker the region is split
      const plain = written(await attempt(book(''), {page: A4_DIGITAL}));
      const split = factsOf(plain, wanted);
      expect(split.where['Kept 0 lorem']).toBe(2);
      expect(split.where['Kept 5 lorem']).toBe(3);
    },
    LIMIT,
  );
});
