// Test support for RPG Publisher US-021 AC-10 (#101, first step): the size and
// the place of the chapter picture in the folio row. The numbers are the
// measures of AC-10, re-measured at G2 (2026-12-21) with Typst CLI 0.14.2,
// Libertinus Serif, the A5 print geometry (scratch
// ~/Documents/Scratch/rpg-publisher/issue-101/g2/):
// - a picture of N lines is N × cap height + (N − 1) × leading high at the
//   footer's text size (0.9 × the body size): cap height 0.658 em (5.92 pt at
//   9 pt), leading 0.65 em (5.85 pt at 9 pt);
// - the room above the folio's baseline up to the text area's foot is
//   D = 0.3 × bottom margin + 0.592 × body size (read from the PDF of today's
//   build at 25/30/20/18/13/14 mm and 10 pt, 25 mm at 12 and 8 pt: within
//   0.003 pt of the formula);
// - a digit of the folio is 0.465 em wide (`12` at 9 pt: 8.37 pt, `1`: 4.18 pt;
//   AC-10's table uses 9.0 pt for `12`, a rounding the tests do not repeat).
// The tests of the helpers below are the first describe block of
// unit/rpgp-issue-101-marginalia-picture.test.ts (SCAR-028). Invented text
// only (SCAR-035).
import {expect} from 'vitest';
import {
  FURNITURE_ON,
  pageOf,
  type BookOptions,
  type CompiledBook,
} from './book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {A5_PRINT} from './convert';
import type {PdfPage} from './pdf';
import {PT_PER_MM} from './rpgp-issue-101-measures';

export * from './rpgp-issue-101-measures';

export const mark = (value: string): string =>
  `%% chapter-marginalia: ${value} %%`;

/** The settings of the page numbers with AC-10's two keys (read untyped). */
export type Align = 'beside' | 'left' | 'center' | 'right';
export const furniture = (
  lines?: number,
  align?: Align | 'centre',
  more: Record<string, unknown> = {},
): typeof FURNITURE_ON =>
  ({
    ...FURNITURE_ON,
    ...(lines === undefined ? {} : {marginaliaPictureLines: lines}),
    ...(align === undefined ? {} : {marginaliaAlign: align}),
    ...more,
  }) as typeof FURNITURE_ON;

/**
 * The A5 test book with another bottom margin and body size (AC-10 Fits).
 * `over.page` replaces the whole page setting of `bookSettings`, so it carries
 * `facingPages` itself: G3 found (2026-12-21) that without it every "single"
 * case of G2 that used `geometry` was compiled with facing pages (A5 print's
 * own value), so the caller passes its side.
 */
export const geometry = (
  mm: number,
  body = 10,
  facingPages = true,
): BookOptions => {
  const fonts = structuredClone(DEFAULT_FONTS);
  fonts.body.size = body;
  return {
    over: {
      page: {
        ...A5_PRINT,
        facingPages,
        margins: {...A5_PRINT.margins, bottom: mm},
      },
      fonts,
    },
  };
};

/** Each of the book's sections on a page of its own (levels 1 and 2). */
export const PAGE_BREAKS = {breakBefore: {h1: 'page', h2: 'page'}} as const;
/** Facing and single pages (SCAR-019). */
export const SIDES: [string, BookOptions][] = [
  ['facing', {facingPages: true, extra: PAGE_BREAKS}],
  ['single', {facingPages: false, extra: PAGE_BREAKS}],
];

/** A chapter of `n` pages: `# Harbour` with `row` (none: null), then `n − 1` H2s. */
export const chapter = (row: string | null, n = 1): string =>
  [
    `# Harbour\n\n${row === null ? '' : `${mark(row)}\n\n`}BodyHarbour.`,
    ...Array.from({length: n - 1}, (_, i) => `## Sec${i + 2}\n\nBody${i + 2}.`),
  ].join('\n\n');

/** The folio of page `index` (0-based): its run, arabic or roman. */
export function folioOf(page: PdfPage, index: number, roman = false) {
  const run = page.footerRuns.find((r) =>
    roman
      ? /^[ivxlc]+$/.test(r.text.trim())
      : r.text.trim() === String(index + 1),
  );
  if (run === undefined) throw new Error(`no folio on page ${index + 1}`);
  return run;
}

/** The text area of page `index` of the A5 test book, from the left edge. */
export function textArea(index: number, facing: boolean): [number, number] {
  const {inside, outside} = A5_PRINT.margins;
  const left = facing && index % 2 === 1 ? outside : inside;
  const right = facing && index % 2 === 1 ? inside : outside;
  return [left * PT_PER_MM, (A5_PRINT.pageWidth - right) * PT_PER_MM];
}

/** The one picture of the footer, read where it is drawn (SCAR-015). */
export function footerPicture(page: PdfPage, label = 'the page') {
  expect(page.footerImages, `${label} has its picture`).toHaveLength(1);
  const image = page.footerImages[0]!;
  return {
    ...image,
    width: image.right - image.left,
    height: image.bottom - image.top,
  };
}

/** The page that holds `Body<name>.`, 0-based index. */
export function pageIndex(pages: CompiledBook['pages'], text: string): number {
  const at = pageOf(pages, text);
  expect(at, `${text} is on a page`).toBeGreaterThan(0);
  return at - 1;
}
