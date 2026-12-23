// Pure part of the test support of RPG Publisher #118 (US-009 AC-15): the
// invented books, the facts AC-15 compares between a run and its reference,
// and the readers over `PdfPage` (column edges). No compiler, no fonts, no
// file reads: the root test of Publish Game imports it too (a root test must
// not import tests/support/book.ts, which reads the fonts relative to
// parts/book). The export machinery is tests/support/equal-margins.ts.
// Everything here is invented (SCAR-035).
import {filler} from './keep-books';
import type {PdfPage} from './pdf';

export {filler};

/** Points per millimetre. */
export const PT_PER_MM = 72 / 25.4;
/** The tolerance for "the same size" against the reference (mm): its text area differs by 0.01 mm. */
export const SAME_MM = 0.1;

export const labels = (word: string, n: number): string[] =>
  Array.from({length: n}, (_, i) => `${word} ${i} lorem`);

/**
 * A section `## Gear Section %% columns %%` with `n` paragraphs `Gear i`, then
 * plain text. The AC's example has ten; the preview prints the columns
 * unbalanced (US-018 AC-8), so only a section longer than one column of the
 * page shows its second column there.
 */
export const columnsBook = (n: number): string =>
  `# Rules Chapter\n\n## Gear Section %% columns %%\n\n${filler(n, 'Gear')}\n\n## After Section\n\n${filler(2, 'After')}`;
export const columnsLabels = (n: number): string[] => [
  'Rules Chapter',
  'Gear Section',
  'After Section',
  ...labels('Gear', n),
  ...labels('After', 2),
];
export const COLUMNS_BOOK = columnsBook(10);
export const COLUMNS_LABELS = columnsLabels(10);

/** A picture `![[grid.png|page]]` (or `bleed`) between text. */
export const pagePictureBook = (place: 'page' | 'bleed'): string =>
  `# Rules Chapter\n\n${filler(3, 'Before')}\n\n![[grid.png|${place}]]\n\n${filler(3, 'Behind')}`;
export const PAGE_LABELS = [
  'Rules Chapter',
  ...labels('Before', 3),
  ...labels('Behind', 3),
];

/**
 * A 400 px picture after `n` paragraphs of text and two more after it. At 14
 * paragraphs on `A4 digital` it does not fit at full size and is shrunk, at 20
 * it is put at the top of the next page (measured 2026-12-23 on the reference
 * with minScale 60).
 */
export const fitBook = (n: number): string =>
  `# Rules Chapter\n\n${filler(n, 'Lead')}\n\n![[grid.png|400]]\n\n${filler(2, 'Tail')}`;
export const fitLabels = (n: number): string[] => [
  'Rules Chapter',
  ...labels('Lead', n),
  ...labels('Tail', 2),
];

/**
 * A callout whose box holds a 400 px picture (`images.minScale` 60 gives the
 * fit decision), after `n` paragraphs. On `A4 digital` (measured 2026-12-23 on
 * the reference): 13 paragraphs shrink it to 84.3 mm, 17 move it to page 2.
 * Inside a callout a pinned `move` is drawn like `full` (#116).
 */
export const calloutFitBook = (n: number): string =>
  `# Rules Chapter\n\n${filler(n, 'Lead')}\n\n> [!note] Lantern Drill\n> ${filler(1, 'Inbox')}\n>\n> ![[grid.png|400]]\n\n${filler(2, 'Tail')}`;
export const calloutFitLabels = (n: number): string[] => [
  'Rules Chapter',
  ...labels('Lead', n),
  'Lantern Drill',
  'Inbox 0 lorem',
  ...labels('Tail', 2),
];

/**
 * The same picture inside a list item (a second item after it), after `n`
 * paragraphs. On `A4 digital` (measured 2026-12-23 on the reference): 16
 * paragraphs shrink it to 65.7 mm, 17 move it to page 2.
 */
export const listFitBook = (n: number): string =>
  `# Rules Chapter\n\n${filler(n, 'Lead')}\n\n- Item one\n\n  ![[grid.png|400]]\n\n- Item two\n\n${filler(2, 'Tail')}`;
export const listFitLabels = (n: number): string[] => [
  'Rules Chapter',
  ...labels('Lead', n),
  'Item one',
  'Item two',
  ...labels('Tail', 2),
];

/**
 * A fit picture after `n` paragraphs, then a `%% columns %%` section of ten
 * paragraphs and plain text. On `A4 digital` with `minScale` 60 (measured
 * 2026-12-23 on the reference): 2 paragraphs leave the picture at full size
 * (105.8 mm) and the section on page 1; 14 shrink it to 94.6 mm and the
 * section starts on page 2.
 */
export const columnsAfterFitBook = (n: number): string =>
  `# Rules Chapter\n\n${filler(n, 'Lead')}\n\n![[grid.png|400]]\n\n## Gear Section %% columns %%\n\n${filler(10, 'Gear')}\n\n## After Section\n\n${filler(2, 'After')}`;
export const columnsAfterFitLabels = (n: number): string[] => [
  'Rules Chapter',
  ...labels('Lead', n),
  'Gear Section',
  'After Section',
  ...labels('Gear', 10),
  ...labels('After', 2),
];

/** A `page` picture, then a `%% columns %%` section of ten paragraphs (the section is set on page 1, the picture floats to page 2). */
export const columnsAfterPageBook = `# Rules Chapter\n\n${filler(3, 'Before')}\n\n![[grid.png|page]]\n\n## Gear Section %% columns %%\n\n${filler(10, 'Gear')}\n\n## After Section\n\n${filler(2, 'After')}`;
export const COLUMNS_AFTER_PAGE_LABELS = [
  'Rules Chapter',
  'Gear Section',
  'After Section',
  ...labels('Before', 3),
  ...labels('Gear', 10),
  ...labels('After', 2),
];

/** Plain text only. */
export const PLAIN_BOOK = `# Rules Chapter\n\n${filler(30, 'Plain')}`;
export const PLAIN_LABELS = ['Rules Chapter', ...labels('Plain', 30)];

/**
 * All three failing parts in one book, each section on its own page (use
 * `breaks`): a `%% columns %%` section, a fit picture after `fit` paragraphs
 * (measured 2026-12-23 on the references with minScale 60: 14 on `A4 digital`
 * is shrunk to 89 %, 8 on the A5 page of AC-15 to 80 %) and a `page` picture.
 */
export const allThreeBook = (fit: number): string =>
  `# Rules Chapter\n\n${filler(3, 'Lead')}\n\n## Gear Section %% columns %%\n\n${filler(10, 'Gear')}\n\n## Fit Section\n\n${filler(fit, 'Fit')}\n\n![[grid.png|400]]\n\n${filler(2, 'Tail')}\n\n## Picture Section\n\n${filler(3, 'Before')}\n\n![[grid.png|page]]\n\n${filler(3, 'Behind')}`;
export const allThreeLabels = (fit: number): string[] => [
  'Rules Chapter',
  'Gear Section',
  'Fit Section',
  'Picture Section',
  ...labels('Lead', 3),
  ...labels('Gear', 10),
  ...labels('Fit', fit),
  ...labels('Tail', 2),
  ...labels('Before', 3),
  ...labels('Behind', 3),
];

/** What AC-15 compares between a run and its reference. */
export interface Facts {
  pageCount: number;
  /** The 1-based page of each label (the first page whose text holds it); 0 when none. */
  where: Record<string, number>;
  /** Every drawn picture of the body, in order: page and size in mm (0.1 mm). */
  pictures: {page: number; widthMm: number; heightMm: number}[];
  /** The pictures of the header and of the footer: page, size and distance from the page top, mm (0.1 mm). */
  furniture: {
    page: number;
    where: 'header' | 'footer';
    widthMm: number;
    heightMm: number;
    topMm: number;
  }[];
  /** The image-fit decisions of the last compile (`full`, `shrink`, `float`, …), in order. */
  decisions: string[];
  /** The text of the export report (`export-warnings.md`). */
  report: string;
}

const tenth = (points: number): number =>
  Math.round((points / PT_PER_MM) * 10) / 10;

/** The facts of `pages` for `wanted` labels, without the export's report and fit decisions. */
export function factsOfPages(
  pages: readonly PdfPage[],
  wanted: readonly string[],
): Facts {
  const where: Record<string, number> = {};
  for (const label of wanted) {
    where[label] = pages.findIndex((p) => p.text.includes(label)) + 1;
  }
  return {
    pageCount: pages.length,
    where,
    pictures: pages.flatMap((p, i) =>
      p.images.map((im) => ({
        page: i + 1,
        widthMm: tenth(im.width),
        heightMm: tenth(im.height),
      })),
    ),
    furniture: pages.flatMap((p, i) =>
      (['header', 'footer'] as const).flatMap((where) =>
        (where === 'header' ? p.headerImages : p.footerImages).map((im) => ({
          page: i + 1,
          where,
          widthMm: tenth(im.right - im.left),
          heightMm: tenth(im.bottom - im.top),
          topMm: tenth(im.top),
        })),
      ),
    ),
    decisions: [],
    report: '',
  };
}

/** The labels of `wanted` that no page of `pages` holds (a reference that misses them proves nothing, SCAR-015). */
export const missingLabels = (
  pages: readonly PdfPage[],
  wanted: readonly string[],
): string[] => wanted.filter((l) => !pages.some((p) => p.text.includes(l)));

/** What differs between two sets of facts, as lines; empty means the same (AC-15). */
export function differences(got: Facts, ref: Facts): string[] {
  const out: string[] = [];
  if (got.pageCount !== ref.pageCount) {
    out.push(`pages: ${got.pageCount} against ${ref.pageCount}`);
  }
  for (const [label, page] of Object.entries(ref.where)) {
    if (got.where[label] !== page) {
      out.push(`"${label}" on page ${got.where[label]} against ${page}`);
    }
  }
  if (got.pictures.length !== ref.pictures.length) {
    out.push(`pictures: ${got.pictures.length} against ${ref.pictures.length}`);
  } else {
    ref.pictures.forEach((r, i) => {
      const g = got.pictures[i]!;
      if (
        g.page !== r.page ||
        Math.abs(g.widthMm - r.widthMm) > SAME_MM + 1e-9 ||
        Math.abs(g.heightMm - r.heightMm) > SAME_MM + 1e-9
      ) {
        out.push(
          `picture ${i + 1}: page ${g.page} ${g.widthMm} × ${g.heightMm} mm against page ${r.page} ${r.widthMm} × ${r.heightMm} mm`,
        );
      }
    });
  }
  if (got.furniture.length !== ref.furniture.length) {
    out.push(
      `header/footer pictures: ${got.furniture.length} against ${ref.furniture.length}`,
    );
  } else {
    ref.furniture.forEach((r, i) => {
      const g = got.furniture[i]!;
      if (
        g.page !== r.page ||
        g.where !== r.where ||
        Math.abs(g.widthMm - r.widthMm) > SAME_MM + 1e-9 ||
        Math.abs(g.heightMm - r.heightMm) > SAME_MM + 1e-9 ||
        Math.abs(g.topMm - r.topMm) > SAME_MM + 1e-9
      ) {
        out.push(
          `${g.where} picture on page ${g.page}: ${g.widthMm} × ${g.heightMm} mm at ${g.topMm} against ${r.widthMm} × ${r.heightMm} at ${r.topMm}`,
        );
      }
    });
  }
  if (got.decisions.join() !== ref.decisions.join()) {
    out.push(
      `fit decisions: ${got.decisions.join()} against ${ref.decisions.join()}`,
    );
  }
  if (got.report !== ref.report) out.push('the export report differs');
  return out;
}

/**
 * The distinct left edges (mm from the page's left edge, 0.1 mm) of the body
 * text runs of `page` whose text starts with `word` followed by a number:
 * the first line of each paragraph of a column section.
 */
export function edgesOf(page: PdfPage, word: string): number[] {
  const re = new RegExp(`^${word} \\d+ `);
  return [
    ...new Set(
      page.runs
        .filter((r) => re.test(r.text))
        .map((r) => Math.round((r.x / PT_PER_MM) * 10) / 10),
    ),
  ].sort((a, b) => a - b);
}

/** The left edge of the plain text of `page` (the smallest x of its body runs), mm. */
export const textLeftMm = (page: PdfPage): number =>
  Math.round((Math.min(...page.runs.map((r) => r.x)) / PT_PER_MM) * 10) / 10;
