// Test support for RPG Publisher US-019 (#48, full-page and full-bleed
// pictures): the readers over `PdfPage` the placement tests share. The
// expected values come from docs/user-stories/US-019-full-page-and-bleed-
// pictures.md (repo root); the A5 test book's geometry from US-009's preset
// "A5 print" (trim 148 × 210 mm, bleed 3 mm, margins 18/22/15/15, gutter 5).
import {expect} from 'vitest';
import {BOOK_IMAGES} from './book';
import {png} from './images';
import type {PdfPage} from './pdf';

export const PT_PER_MM = 72 / 25.4;
/** The A5 test book's PDF page in points (154 × 216 mm: trim plus bleed). */
export const PAGE_W = 437;
export const PAGE_H = 612;
/** Text area: 21 mm top, 25 mm bottom, 23 mm inside, 18 mm outside. */
export const TEXT_TOP_PT = 21 * PT_PER_MM;
export const TEXT_BOTTOM_PT = 612.28 - 25 * PT_PER_MM;
export const TEXT_WIDTH_PT = 320.31;

/** A picture small enough to show D3 (never enlarged): 40 × 40 px. */
export const SMALL_PATH = 'Sample/assets/small.png';
BOOK_IMAGES[SMALL_PATH] = png(40, 40);
/** A picture larger than the text area (AC-4, scaled down): 600 × 900 px. */
BOOK_IMAGES['Sample/assets/large.png'] = png(600, 900);

/** The left text edge of PDF page `n` (1-based) with facing pages: 23 mm on a right page, 18 mm on a left page. */
export const leftMarginPt = (n: number): number =>
  (n % 2 === 1 ? 23 : 18) * PT_PER_MM;

/** The top of a drawn image from the top page edge. */
export const imageTop = (
  page: PdfPage,
  image: PdfPage['images'][number],
): number => page.height - image.y - image.height;

/** The 1-based pages that draw at least one picture. */
export const picturePages = (pages: readonly PdfPage[]): number[] =>
  pages.flatMap((p, i) => (p.images.length > 0 ? [i + 1] : []));

/** The labels `${prefix} ${n}` found in the body text of `pages`, in reading order (page by page). */
export function labelsIn(
  pages: readonly PdfPage[],
  prefixes: readonly string[],
): string[] {
  const re = new RegExp(`\\b(${prefixes.join('|')}) (\\d+)\\b`, 'g');
  return pages.flatMap((p) => [...p.text.matchAll(re)].map((m) => m[0]));
}

/** `prefix 0` … `prefix n-1`. */
export const labels = (prefix: string, n: number): string[] =>
  Array.from({length: n}, (_, i) => `${prefix} ${i}`);

/** Every paragraph exactly once, in order (SCAR-015: content, not only counts). */
export function expectEveryParagraphOnce(
  pages: readonly PdfPage[],
  expected: readonly string[],
  prefixes: readonly string[],
  where = '',
): void {
  expect(labelsIn(pages, prefixes), `paragraphs ${where}`).toEqual([
    ...expected,
  ]);
}

/** The 1-based page whose text holds `needle`; 0 for none. */
export const pageHolding = (
  pages: readonly PdfPage[],
  needle: string,
): number => pages.findIndex((p) => p.text.includes(needle)) + 1;

/**
 * Pictures drawn over text: for every page, a text run that starts inside a
 * drawn image rectangle (cropped to the page's clip when there is one).
 * Returns descriptions; empty means none.
 */
export function overlaps(pages: readonly PdfPage[]): string[] {
  const out: string[] = [];
  pages.forEach((page, i) => {
    for (const image of page.images) {
      const left = Math.max(image.x, page.clip?.left ?? -Infinity);
      const right = Math.min(
        image.x + image.width,
        page.clip === null ? Infinity : page.clip.left + page.clip.width,
      );
      const top = imageTop(page, image);
      for (const run of page.runs) {
        if (
          run.x > left + 1 &&
          run.x < right - 1 &&
          run.top > top + 1 &&
          run.top < top + image.height - 1
        ) {
          out.push(`page ${i + 1}: "${run.text.slice(0, 20)}" over a picture`);
        }
      }
    }
  });
  return out;
}

/** True when the page is a picture page: a picture, no body text, no folio, no header. */
export const isPicturePage = (page: PdfPage | undefined): boolean =>
  page !== undefined &&
  page.images.length === 1 &&
  page.text.trim() === '' &&
  page.footer === '' &&
  page.header === '';
