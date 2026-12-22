// Test support for RPG Publisher US-021 AC-11 (#106): the vertical alignment
// of a picture of the folio row. The numbers are in rpgp-issue-106-measures.ts
// (re-exported here with the support of #101); this file adds what needs the
// book's own support: the settings with the new key, the page geometries of
// AC-11's table (with and without bleed) and the reading of a picture against
// the folio's baseline from the PDF. Invented text only (SCAR-035).
import {expect} from 'vitest';
import {A5_PRINT} from './convert';
import type {BookOptions} from './book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import type {PdfPage} from './pdf';
import {
  furniture as furniture101,
  type Align,
  folioOf,
  footerPicture,
} from './rpgp-issue-101';
import type {RowAlign} from './rpgp-issue-106-measures';

export * from './rpgp-issue-101';
export * from './rpgp-issue-106-measures';

/**
 * The page numbers' settings with the new key `page.rowVerticalAlign` (read
 * untyped: the key does not exist in the settings type yet).
 */
export const furniture = (
  lines?: number,
  rowVerticalAlign?: RowAlign | 'centre',
  more: Record<string, unknown> = {},
  align?: Align | 'centre',
) =>
  furniture101(lines, align, {
    ...(rowVerticalAlign === undefined ? {} : {rowVerticalAlign}),
    ...more,
  });

/** The A5 test book without bleed: A5 itself (148 × 210 mm), bottom margin `mm`. */
export const geometryNoBleed = (
  mm: number,
  body = 10,
  facingPages = true,
): BookOptions => {
  const fonts = structuredClone(DEFAULT_FONTS);
  fonts.body.size = body;
  const {bleed: _bleed, ...rest} = A5_PRINT;
  void _bleed;
  return {
    over: {
      page: {
        ...rest,
        pageWidth: 148,
        pageHeight: 210,
        facingPages,
        margins: {top: 18, bottom: mm, inside: 20, outside: 15},
      },
      fonts,
    },
  };
};

/**
 * The A5 test book with its own bleed and slug in mm (AC-11 Fits: the trim
 * edge is `bleed + slug` inside the page edge; `bleed` is absent without
 * bleed, as the page setup writes it, and the slug can stand alone) and the
 * Typst bottom margin `mm` (which holds both). Page size and the other
 * margins grow by the two edges like the page setup's.
 */
export const geometryEdge = (
  mm: number,
  {bleed = 0, slug = 0}: {bleed?: number; slug?: number},
  body = 10,
  facingPages = true,
): BookOptions => {
  const fonts = structuredClone(DEFAULT_FONTS);
  fonts.body.size = body;
  const {bleed: _bleed, ...rest} = A5_PRINT;
  void _bleed;
  const edge = bleed + slug;
  return {
    over: {
      page: {
        ...rest,
        ...(bleed > 0 ? {bleed} : {}),
        slug,
        pageWidth: 148 + 2 * edge,
        pageHeight: 210 + 2 * edge,
        facingPages,
        margins: {
          top: 18 + edge,
          bottom: mm,
          inside: 20 + edge,
          outside: 15 + edge,
        },
      },
      fonts,
    },
  };
};

/**
 * Where the picture of page `index` stands against the folio's baseline: the
 * points above and below it of its top and foot, and its size (SCAR-015: the
 * picture and the folio are read, never only "a PDF").
 */
export function against(page: PdfPage, index: number, label = 'the page') {
  const baseline = folioOf(page, index).top;
  const picture = footerPicture(page, label);
  return {
    baseline,
    picture,
    above: baseline - picture.top,
    below: picture.bottom - baseline,
  };
}

/** The room measured in the PDF: baseline to the line 3 mm inside the trim edge. */
export function measuredE(
  page: PdfPage,
  index: number,
  bleedMm: number,
): number {
  const trim = page.height - (bleedMm * 72) / 25.4;
  return trim - (3 * 72) / 25.4 - folioOf(page, index).top;
}
/** The room measured in the PDF: baseline up to the text area's foot (D). */
export function measuredD(page: PdfPage, index: number, mm: number): number {
  return folioOf(page, index).top - (page.height - (mm * 72) / 25.4);
}

/** Expect a picture's top and foot against the baseline, to 0.05 pt. */
export function expectReach(
  seen: {above: number; below: number},
  want: {above: number; below: number},
  label: string,
): void {
  expect(seen.above, `${label}: top above the baseline`).toBeCloseTo(
    want.above,
    1,
  );
  expect(seen.below, `${label}: foot below the baseline`).toBeCloseTo(
    want.below,
    1,
  );
}
