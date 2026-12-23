// US-009 AC-15 (RPG Publisher #118, G4, SCAR-009): the contexts G3 named as
// untried, now that the equal route runs: header and footer pictures at 12.5
// and 25 mm, page sizes other than A4 and A5 (A6, US Letter, a custom size
// with bleed) and a fit picture inside a quote. Each is compared with the
// reference of AC-15 (bottom margin 0.01 mm larger); the inputs sit away from
// the reference's rounding lines (measured 2026-12-23: the references at
// -0.01 and +0.01 mm give the same facts, SCAR-021). Not tried, named: an
// entry or statblock box (the emitter writes the same `fit-flow` call).
//
// Green with the helper (G4); red before it (every case fails on the Typst
// error of #118). Invented text only (SCAR-035); in-memory hosts (SCAR-047);
// limits (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {afterAll, describe, expect, it} from 'vitest';
import type {PageSettingsInput} from '../../src/core/layout/page-setup';
import {disposeBookCompiler} from '../support/book';
import {
  A4_DIGITAL,
  FURNITURE_BOOK,
  FURNITURE_LABELS,
  FURNITURE_YAML,
  LIMIT,
  allThreeBook,
  allThreeLabels,
  filler,
  labels,
  sameAsReference,
  withMargins,
} from '../support/equal-margins';

afterAll(disposeBookCompiler);

/** A page of single pages with four equal margins `mm`. */
const single = (
  size: Partial<PageSettingsInput>,
  mm: number,
  bleed = 0,
): PageSettingsInput => ({
  ...size,
  margins: {top: mm, bottom: mm, inside: mm, outside: mm},
  gutter: 0,
  bleed,
  slug: 0,
  facingPages: false,
});

describe('US-009 AC-15 header and footer pictures at other equal margins', () => {
  for (const mm of [12.5, 25]) {
    it(
      `AC-15: a header picture and a footer picture on single pages with ${mm} mm on all four sides: exported, the picture room as in the reference`,
      async () => {
        const {got, ref} = await sameAsReference(
          FURNITURE_BOOK,
          {
            page: withMargins(A4_DIGITAL, {
              top: mm,
              bottom: mm,
              inside: mm,
              outside: mm,
            }),
            pageYaml: FURNITURE_YAML,
          },
          FURNITURE_LABELS,
        );
        // premise (SCAR-023): the reference has a header and a footer picture on every page
        expect(ref.furniture.length).toBe(2 * got.pages.length);
        expect(got.pages.length).toBeGreaterThan(1);
      },
      LIMIT,
    );
  }
});

describe('US-009 AC-15 other page sizes with equal margins (minScale 60, one section per page)', () => {
  const cases: [string, PageSettingsInput, number, string, number][] = [
    [
      'US Letter, 20 mm',
      single({trimSize: 'US Letter'}, 20),
      14,
      'shrink',
      77.5,
    ],
    ['A6, 10 mm', single({trimSize: 'A6'}, 10), 20, 'shrink', 64.7],
    [
      'a custom 150 × 200 mm page, 12 mm, bleed 3',
      single({trimWidth: 150, trimHeight: 200}, 12, 3),
      6,
      'shrink',
      103.4,
    ],
  ];
  for (const [name, page, fit, decision, widthMm] of cases) {
    it(
      `AC-15: all three parts in one book on ${name}: exported, the pages, the fit decision (${decision}) and the picture sizes as in the reference`,
      async () => {
        const {got, ref} = await sameAsReference(
          allThreeBook(fit),
          {page, minScale: 60, breaks: true},
          allThreeLabels(fit),
        );
        // premise (SCAR-023): the reference decides as measured, so the comparison is not vacuous
        expect(ref.decisions).toEqual([decision]);
        expect(ref.pictures[0]?.widthMm).toBeCloseTo(widthMm, 1);
        expect(got.pages.length).toBe(ref.pageCount);
      },
      LIMIT,
    );
  }

  it(
    'AC-15: a header picture and a footer picture on US Letter with 20 mm on all four sides: exported, as in the reference',
    async () => {
      const {ref} = await sameAsReference(
        FURNITURE_BOOK,
        {
          page: single({trimSize: 'US Letter'}, 20),
          pageYaml: FURNITURE_YAML,
        },
        FURNITURE_LABELS,
      );
      expect(ref.furniture.length).toBeGreaterThan(0);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 a fit picture inside a quote (minScale 60)', () => {
  const quote = (n: number): string =>
    `# Rules Chapter\n\n${filler(n, 'Lead')}\n\n> Quote line one.\n>\n> ![[grid.png|400]]\n\n${filler(2, 'Tail')}`;
  const wanted = (n: number): string[] => [
    'Rules Chapter',
    ...labels('Lead', n),
    'Quote line one.',
    ...labels('Tail', 2),
  ];
  const cases: [number, string, number, number][] = [
    [13, 'shrink', 1, 82.3],
    [16, 'move', 2, 105.8],
  ];
  for (const [n, decision, onPage, widthMm] of cases) {
    it(
      `AC-15: after ${n} paragraphs on \`A4 digital\`, a 400 px picture inside a quote is decided (${decision}) as in the reference`,
      async () => {
        const {ref} = await sameAsReference(
          quote(n),
          {page: A4_DIGITAL, minScale: 60},
          wanted(n),
        );
        expect(ref.decisions).toEqual([decision]);
        expect(ref.pictures[0]?.page).toBe(onPage);
        expect(ref.pictures[0]?.widthMm).toBeCloseTo(widthMm, 1);
      },
      LIMIT,
    );
  }
});
