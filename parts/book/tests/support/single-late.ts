// Test support for RPG Publisher #119 (US-053 AC-24, late crossers on single
// pages): the invented books that reproduce a pair (RPG Publisher US-017,
// `keepWithPrevious`) or a column region (US-018 D2) pushed across a page by the
// column balancing (US-018) or the footnote repair (US-022 AC-11) after the
// keep passes, the readers of the facts the stories talk about, and the facts
// measured for them. Pure but for reading the fixture files: no compiler, no
// fonts; the export harness is tests/support/keep-last-check.ts, the root test
// of Publish Game imports this file too.
//
// The books are fixtures (tests/fixtures/single-late/*.md; invented words,
// SCAR-035): 6 of them are the books of the G0 measurement of #119 (2026-12-24,
// from the #117 G2 sweep), the others come from the G2 seeded search (see the
// header of tests/integration/us-053-single-late-crossers-pdf.test.ts); the last
// six (a pair after a list and after a quote, SCAR-009) come from the G3 search. The
// numbers of every book were measured on 2026-12-24 with Typst 0.14.2, A5 print
// unless the book says otherwise, single pages, and with the cure that AC-24
// specifies simulated on the written `.typ` (the late pairs' breaks added, one
// compile; the pairs that compile pushed across added, one more): the facts a
// test of the code step expects.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import type {PdfPage} from './pdf';

/** What the later passes moved, and which pass. */
export type SinglePass = 'footnote repair' | 'column balancing' | 'both';
export type SinglePage = 'a5' | 'letter' | 'a6';

/** A book that reproduces late crossers on single pages, with what was measured for it. */
export interface SingleBook {
  name: string;
  /** The fixture file below tests/fixtures/single-late/. */
  file: string;
  pass: SinglePass;
  /** The kind of late crosser: a pair, or a column region (it gets no break). */
  kind: 'pair' | 'region';
  /** `images.minScale` the book is exported with (SCAR-019). */
  minScale: 60 | 100;
  page: SinglePage;
  /** The footnote repair can move text (the footnote books need the plain options of #104). */
  footnote: boolean;
  /** The kept callout type `example` is `keepWithPrevious` (pairs) or `keep` (column regions). */
  colregion: boolean;
  /** Compiles of the export today and the pages of its PDF. */
  compilesToday: number;
  pagesToday: number;
  /** The breaks the keep passes left (they stand today). */
  passBreaks: readonly number[];
  /** The late crossers (opener lines) and the pages (start, end) they cross today. */
  late: readonly number[];
  crossing: Readonly<Record<number, readonly [number, number]>>;
  /** Labels of the pairs whose words stand on two pages or in two columns in today's PDF. */
  splitToday: readonly number[];
  /** With AC-24 (simulated): the break list written, the lines pushed on, compiles, pages. */
  breaks: readonly number[];
  pushed: readonly number[];
  compilesAfter: number;
  pagesAfter: number;
  /** … the lines that still cross in the result: KEEP_NOT_SETTLED at each. */
  warn: readonly number[];
  /** … the page (start, end) of each late and pushed pair, and of each region that warns, in the result. */
  placed: Readonly<Record<number, readonly [number, number]>>;
  /** … the pair labels still split in the result's PDF (the unsettled ones). */
  splitAfter: readonly number[];
  /**
   * AC-25 (2026-12-24, found at G4): the cure above (the late pairs' breaks) lets
   * a column stretch run over the text after it — text over text — so the last
   * check does not accept it: the layout from before the check stands. What the
   * export gives then; the fields above stay the facts of the cure (the G2
   * measurement), the premise of the tests. Measured 2026-12-24 with AC-25.
   */
  fallback?: {
    breaks: readonly number[];
    compilesAfter: number;
    pagesAfter: number;
    warn: readonly number[];
    splitAfter: readonly number[];
  };
}

/** What the export of a book gives: the cure's facts, or the fallback of AC-25 where it applies. */
export const resultOf = (b: SingleBook): SingleBook => ({
  ...b,
  ...(b.fallback ?? {}),
});

const book = (b: SingleBook): SingleBook => b;

export const SINGLE_BOOKS: readonly SingleBook[] = [
  book({
    name: 'one pair after the footnote repair (AC-24 example 1)',
    file: 'footnote-pair.md',
    pass: 'footnote repair',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 3,
    pagesToday: 8,
    passBreaks: [139, 163, 177],
    late: [117],
    crossing: {117: [3, 4]},
    splitToday: [100],
    breaks: [117, 139, 163, 177],
    pushed: [],
    compilesAfter: 4,
    pagesAfter: 8,
    warn: [],
    placed: {117: [4, 4]},
    splitAfter: [],
  }),
  book({
    name: 'pushed on after the footnote repair (AC-24 example 2)',
    file: 'footnote-pushed.md',
    pass: 'footnote repair',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 2,
    pagesToday: 7,
    passBreaks: [],
    late: [135, 167],
    crossing: {135: [4, 5], 167: [6, 7]},
    splitToday: [101, 103],
    breaks: [135, 149, 167],
    pushed: [149],
    compilesAfter: 4,
    pagesAfter: 8,
    warn: [],
    placed: {135: [5, 5], 149: [6, 6], 167: [8, 8]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in the flow after a column section, a page more (AC-24 example 3)',
    file: 'flow-page-more.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 3,
    pagesToday: 8,
    passBreaks: [185],
    late: [159],
    crossing: {159: [6, 7]},
    splitToday: [101],
    breaks: [159, 185],
    pushed: [],
    compilesAfter: 4,
    pagesAfter: 9,
    warn: [],
    placed: {159: [7, 7]},
    splitAfter: [],
  }),
  book({
    name: 'a pair pushed on after the column balancing',
    file: 'flow-pushed.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 4,
    pagesToday: 5,
    passBreaks: [109],
    late: [85],
    crossing: {85: [3, 4]},
    splitToday: [100],
    breaks: [85, 99, 109],
    pushed: [99],
    compilesAfter: 6,
    pagesAfter: 6,
    warn: [],
    placed: {85: [4, 4], 99: [5, 5]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in a column stretch, settled by its break',
    file: 'column-pair.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 7,
    pagesToday: 6,
    passBreaks: [77],
    late: [125],
    crossing: {125: [4, 5]},
    splitToday: [2],
    breaks: [77, 125],
    pushed: [],
    compilesAfter: 8,
    pagesAfter: 7,
    warn: [],
    placed: {125: [5, 5]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in a column stretch, pushed on after the column balancing, a page more',
    file: 'column-pair-pushed.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 6,
    pagesToday: 6,
    passBreaks: [41],
    late: [89],
    crossing: {89: [3, 4]},
    splitToday: [1],
    breaks: [41, 89, 117],
    pushed: [117],
    compilesAfter: 8,
    pagesAfter: 7,
    warn: [],
    placed: {89: [4, 4], 117: [5, 5]},
    splitAfter: [],
    fallback: {
      breaks: [41],
      compilesAfter: 8,
      pagesAfter: 6,
      warn: [89],
      splitAfter: [1],
    },
  }),
  book({
    name: 'a pair in a column stretch that its break does not settle (AC-24 example 5)',
    file: 'column-pair-unsettled.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 6,
    pagesToday: 7,
    passBreaks: [75],
    late: [123],
    crossing: {123: [4, 5]},
    splitToday: [2],
    breaks: [75, 123],
    pushed: [],
    compilesAfter: 7,
    pagesAfter: 7,
    warn: [123],
    placed: {123: [5, 5]},
    splitAfter: [2],
    fallback: {
      breaks: [75],
      compilesAfter: 7,
      pagesAfter: 7,
      warn: [123],
      splitAfter: [2],
    },
  }),
  book({
    name: 'a second pair in a column stretch that its break does not settle',
    file: 'column-pair-unsettled-2.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 4,
    pagesToday: 5,
    passBreaks: [79],
    late: [87],
    crossing: {87: [3, 4]},
    splitToday: [52],
    breaks: [79, 87],
    pushed: [],
    compilesAfter: 5,
    pagesAfter: 5,
    warn: [87],
    placed: {87: [4, 4]},
    splitAfter: [52],
    fallback: {
      breaks: [79],
      compilesAfter: 5,
      pagesAfter: 5,
      warn: [87],
      splitAfter: [52],
    },
  }),
  book({
    name: 'a pair pushed on that still crosses after the second compile',
    file: 'column-pair-pushed-unsettled.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 4,
    pagesToday: 6,
    passBreaks: [31],
    late: [77],
    crossing: {77: [3, 3]},
    splitToday: [1],
    breaks: [31, 77, 85],
    pushed: [85],
    compilesAfter: 6,
    pagesAfter: 6,
    warn: [85],
    placed: {77: [3, 3], 85: [4, 4]},
    splitAfter: [51],
    fallback: {
      breaks: [31],
      compilesAfter: 6,
      pagesAfter: 6,
      warn: [77],
      splitAfter: [1],
    },
  }),
  book({
    name: 'one book with both later passes, two late pairs',
    file: 'both-passes.md',
    pass: 'both',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 7,
    pagesToday: 10,
    passBreaks: [197, 215],
    late: [159, 187],
    crossing: {159: [5, 6], 187: [7, 8]},
    splitToday: [100, 102],
    breaks: [159, 187, 197, 215],
    pushed: [],
    compilesAfter: 8,
    pagesAfter: 10,
    warn: [],
    placed: {159: [6, 6], 187: [8, 8]},
    splitAfter: [],
  }),
  book({
    name: 'one book with both later passes, a pair pushed on, a page more',
    file: 'both-passes-pushed.md',
    pass: 'both',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 5,
    pagesToday: 14,
    passBreaks: [223, 249, 297],
    late: [161],
    crossing: {161: [5, 6]},
    splitToday: [100],
    breaks: [161, 175, 223, 249, 297],
    pushed: [175],
    compilesAfter: 7,
    pagesAfter: 15,
    warn: [],
    placed: {161: [6, 6], 175: [7, 7]},
    splitAfter: [],
  }),
  book({
    name: 'a column region over the page foot (AC-24 example 4)',
    file: 'column-region.md',
    pass: 'column balancing',
    kind: 'region',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: true,
    compilesToday: 5,
    pagesToday: 6,
    passBreaks: [],
    late: [70],
    crossing: {70: [2, 2]},
    splitToday: [],
    breaks: [],
    pushed: [],
    compilesAfter: 5,
    pagesAfter: 6,
    warn: [70],
    placed: {70: [2, 2]},
    splitAfter: [],
  }),
  // SCAR-019: images.minScale 100, and pages other than A5 print
  book({
    name: 'images.minScale 100: a pair after the footnote repair',
    file: 'min100-footnote-pair.md',
    pass: 'footnote repair',
    kind: 'pair',
    minScale: 100,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 3,
    pagesToday: 10,
    passBreaks: [147, 167, 177, 187],
    late: [109],
    crossing: {109: [3, 4]},
    splitToday: [100],
    breaks: [109, 147, 167, 177, 187],
    pushed: [],
    compilesAfter: 4,
    pagesAfter: 11,
    warn: [],
    placed: {109: [4, 4]},
    splitAfter: [],
  }),
  book({
    name: 'images.minScale 100: a pair in the flow after the column balancing',
    file: 'min100-flow-pair.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 100,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 3,
    pagesToday: 6,
    passBreaks: [],
    late: [125],
    crossing: {125: [5, 6]},
    splitToday: [101],
    breaks: [125],
    pushed: [],
    compilesAfter: 4,
    pagesAfter: 7,
    warn: [],
    placed: {125: [6, 6]},
    splitAfter: [],
  }),
  book({
    name: 'images.minScale 100: a column region over the page foot',
    file: 'min100-column-region.md',
    pass: 'column balancing',
    kind: 'region',
    minScale: 100,
    page: 'a5',
    footnote: false,
    colregion: true,
    compilesToday: 5,
    pagesToday: 6,
    passBreaks: [],
    late: [70],
    crossing: {70: [2, 2]},
    splitToday: [],
    breaks: [],
    pushed: [],
    compilesAfter: 5,
    pagesAfter: 6,
    warn: [70],
    placed: {70: [2, 2]},
    splitAfter: [],
  }),
  book({
    name: 'US Letter: a pair in the flow after the column balancing',
    file: 'letter-flow-pair.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'letter',
    footnote: false,
    colregion: false,
    compilesToday: 6,
    pagesToday: 5,
    passBreaks: [79, 97],
    late: [65],
    crossing: {65: [2, 3]},
    splitToday: [100],
    breaks: [65, 79, 97],
    pushed: [],
    compilesAfter: 7,
    pagesAfter: 5,
    warn: [],
    placed: {65: [3, 3]},
    splitAfter: [],
  }),
  book({
    name: 'A6: a pair in the flow after the column balancing, a page more',
    file: 'a6-flow-pair.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a6',
    footnote: false,
    colregion: false,
    compilesToday: 3,
    pagesToday: 11,
    passBreaks: [111, 125],
    late: [101],
    crossing: {101: [7, 8]},
    splitToday: [100],
    breaks: [101, 111, 125],
    pushed: [],
    compilesAfter: 4,
    pagesAfter: 12,
    warn: [],
    placed: {101: [8, 8]},
    splitAfter: [],
  }),
  book({
    name: 'US Letter with images.minScale 100: a pair in the flow',
    file: 'letter-min100-flow-pair.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 100,
    page: 'letter',
    footnote: false,
    colregion: false,
    compilesToday: 4,
    pagesToday: 4,
    passBreaks: [],
    late: [125],
    crossing: {125: [3, 4]},
    splitToday: [101],
    breaks: [125],
    pushed: [],
    compilesAfter: 5,
    pagesAfter: 4,
    warn: [],
    placed: {125: [4, 4]},
    splitAfter: [],
  }),
  book({
    name: 'A6: a column region over the page foot',
    file: 'a6-column-region.md',
    pass: 'column balancing',
    kind: 'region',
    minScale: 60,
    page: 'a6',
    footnote: false,
    colregion: true,
    compilesToday: 3,
    pagesToday: 13,
    passBreaks: [],
    late: [111],
    crossing: {111: [7, 7]},
    splitToday: [],
    breaks: [],
    pushed: [],
    compilesAfter: 3,
    pagesAfter: 13,
    warn: [111],
    placed: {111: [7, 7]},
    splitAfter: [],
  }),
  // SCAR-009 (G3, 2026-12-24): the pair follows a list or a quote (the block
  // before its intro paragraph), found by the G3 seeded search (140 books in
  // six families: after a list or a quote, with the footnote repair, in the
  // flow after column sections, in a column stretch).
  book({
    name: 'a pair after a list, after the footnote repair, with a pair pushed on (SCAR-009)',
    file: 'footnote-after-list.md',
    pass: 'footnote repair',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 3,
    pagesToday: 10,
    passBreaks: [132, 147, 161, 172, 183],
    late: [110],
    crossing: {110: [3, 4]},
    splitToday: [100],
    breaks: [110, 121, 132, 147, 161, 172, 183],
    pushed: [121],
    compilesAfter: 5,
    pagesAfter: 11,
    warn: [],
    placed: {110: [4, 4], 121: [5, 5]},
    splitAfter: [],
  }),
  book({
    name: 'a pair after a quote, after the footnote repair, three pairs pushed on (SCAR-009)',
    file: 'footnote-after-quote.md',
    pass: 'footnote repair',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: true,
    colregion: false,
    compilesToday: 2,
    pagesToday: 6,
    passBreaks: [],
    late: [113],
    crossing: {113: [3, 4]},
    splitToday: [100],
    breaks: [113, 125, 137, 149],
    pushed: [125, 137, 149],
    compilesAfter: 4,
    pagesAfter: 7,
    warn: [],
    placed: {113: [4, 4], 125: [5, 5], 137: [6, 6], 149: [7, 7]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in the flow after a list, after the column balancing, pushed on (SCAR-009)',
    file: 'column-flow-after-list.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 5,
    pagesToday: 6,
    passBreaks: [136],
    late: [114],
    crossing: {114: [4, 5]},
    splitToday: [100],
    breaks: [114, 125, 136],
    pushed: [125],
    compilesAfter: 7,
    pagesAfter: 7,
    warn: [],
    placed: {114: [5, 5], 125: [6, 6]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in the flow after a quote, after the column balancing (SCAR-009)',
    file: 'column-flow-after-quote.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 6,
    pagesToday: 8,
    passBreaks: [145, 157],
    late: [133],
    crossing: {133: [5, 6]},
    splitToday: [100],
    breaks: [133, 145, 157],
    pushed: [],
    compilesAfter: 7,
    pagesAfter: 8,
    warn: [],
    placed: {133: [6, 6]},
    splitAfter: [],
  }),
  book({
    name: 'a pair in a column stretch after a list, after the column balancing, two pairs pushed on (SCAR-009)',
    file: 'column-pair-after-list.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 2,
    pagesToday: 6,
    passBreaks: [],
    late: [110],
    crossing: {110: [4, 5]},
    splitToday: [100],
    breaks: [110, 121, 136],
    pushed: [121, 136],
    compilesAfter: 4,
    pagesAfter: 8,
    warn: [],
    placed: {110: [5, 5], 121: [6, 6], 136: [8, 8]},
    splitAfter: [],
  }),
  book({
    name: 'two pairs in column stretches after a quote, after the column balancing, one pushed on (SCAR-009)',
    file: 'column-pair-after-quote.md',
    pass: 'column balancing',
    kind: 'pair',
    minScale: 60,
    page: 'a5',
    footnote: false,
    colregion: false,
    compilesToday: 4,
    pagesToday: 7,
    passBreaks: [],
    late: [109, 141],
    crossing: {109: [4, 5], 141: [6, 7]},
    splitToday: [100, 102],
    breaks: [109, 121, 141],
    pushed: [121],
    compilesAfter: 6,
    pagesAfter: 8,
    warn: [],
    placed: {109: [5, 5], 121: [6, 6], 141: [8, 8]},
    splitAfter: [],
  }),
];

/** A book of the later pass that no late crosser comes out of ("nothing to do"). */
export interface QuietSingleBook {
  name: string;
  file: string;
  pass: SinglePass;
  footnote: boolean;
  compiles: number;
  pages: number;
  breaks: readonly number[];
}

/** Measured 2026-12-24: the later pass runs, its pairs all stay together. */
export const QUIET_SINGLE_BOOKS: readonly QuietSingleBook[] = [
  {
    name: 'column balancing, pairs in the flow',
    file: 'quiet-column-pairs.md',
    pass: 'column balancing',
    footnote: false,
    compiles: 4,
    pages: 6,
    breaks: [91],
  },
  {
    name: 'footnote repair, pairs after it',
    file: 'quiet-footnote-pairs.md',
    pass: 'footnote repair',
    footnote: true,
    compiles: 3,
    pages: 9,
    breaks: [129, 143, 197, 219],
  },
  {
    name: 'column balancing, pairs inside column stretches',
    file: 'quiet-column-stretch-pairs.md',
    pass: 'column balancing',
    footnote: false,
    compiles: 9,
    pages: 5,
    breaks: [55],
  },
  // SCAR-032 (G3, 2026-12-24): the quiet book with both later passes that G2
  // did not find in about 306 books; the G3 search found it in 40 (bothquiet:
  // column sections, a footnote block, one or two kept units).
  {
    name: 'both later passes (column balancing and footnote repair), one pair after them',
    file: 'quiet-both-passes-pair.md',
    pass: 'both',
    footnote: true,
    compiles: 5,
    pages: 7,
    breaks: [201],
  },
];

/** The text of a fixture book. */
export function singleSource(file: string): string {
  return readFileSync(
    fileURLToPath(new URL(`../fixtures/single-late/${file}`, import.meta.url)),
    'utf8',
  );
}

/** The kept callouts of a book: pairs (`keepWithPrevious`) or column regions (`keep`) for the `example` type. */
export function singleCallouts(colregion: boolean) {
  return {example: {keep: colregion, keepWithPrevious: !colregion}};
}

/**
 * The page of a book as `over.page` of the harness's settings: the A5 print
 * page with another trim size and the margins of A5 print, facing pages off.
 * `a5` leaves the harness's own page (A5 print).
 */
export function singleOver(
  page: SinglePage,
  footnote: boolean,
): Record<string, unknown> {
  const plain = footnote ? {headingNumbering: 'none'} : {};
  const trim = {letter: 'US Letter', a6: 'A6'}[page as 'letter' | 'a6'];
  if (trim === undefined) return plain;
  const setup = resolvePageSetup({
    ...BUILTIN_PAGE_PRESETS['A5 print'],
    trimSize: trim,
    facingPages: false,
  });
  if (!setup.ok) throw new Error(`the test page ${trim} is invalid`);
  return {...plain, page: {...setup.value, facingPages: false}};
}

/** The options of `exportBook` for a book (single pages). */
export function singleOptions(
  b: Pick<SingleBook, 'page' | 'footnote' | 'minScale' | 'colregion'>,
) {
  return {
    over: singleOver(b.page, b.footnote),
    ...(b.footnote ? {furniture: null} : {}),
    extra: {
      images: {minScale: b.minScale},
      callouts: singleCallouts(b.colregion),
    },
    facingPages: false,
  };
}

/**
 * The labels of the pairs in `pages` whose words stand apart: the intro words
 * `Intro words for pair <k>.` and the tail words `Tail words <k>.` of the pair
 * are on two pages, or on one page more than 100 pt apart from left to right
 * (two columns). The books write each pair's label into both texts (SCAR-015:
 * the PDF, not the records).
 */
export function splitPairs(
  pages: readonly PdfPage[],
  source: string,
): number[] {
  const at = (needle: string): {page: number; x: number} | null => {
    for (let i = 0; i < pages.length; i++) {
      for (const run of (pages[i] as PdfPage).runs) {
        if (run.text.includes(needle)) return {page: i + 1, x: run.x};
      }
    }
    return null;
  };
  const out: number[] = [];
  for (const m of source.matchAll(/Intro words for pair (\d+)\./g)) {
    const label = Number(m[1]);
    const intro = at(`Intro words for pair ${label}`);
    const tail = at(`Tail words ${label}`);
    if (
      intro !== null &&
      tail !== null &&
      (intro.page !== tail.page || Math.abs(intro.x - tail.x) > 100)
    ) {
      out.push(label);
    }
  }
  return out.sort((a, b) => a - b);
}

/** The labels of all the pairs of a book source. */
export const pairLabels = (source: string): number[] =>
  [...source.matchAll(/Intro words for pair (\d+)\./g)].map((m) =>
    Number(m[1]),
  );

/**
 * The first words of the paragraphs of the marker region (`%% keep %%` …
 * `%% /keep %%`) that opens on `line` (1-based): `M1- 0`, `M1- 1`.
 */
export function regionWords(source: string, line: number): string[] {
  const out: string[] = [];
  const lines = source.split('\n');
  for (let i = line; i < lines.length; i++) {
    const text = (lines[i] as string).trim();
    if (text === '%% /keep %%') break;
    const m = /^(\S+ \d+) /.exec(text);
    if (m !== null) out.push(m[1] as string);
  }
  return out;
}

/** 28 mm, the bottom margin of A5 print, in points: the text area ends this far above the sheet's foot. */
export const BOTTOM_MARGIN = 79.37;

/**
 * What the PDF shows of a column region that the records call `over` (AC-24
 * item 3, G2 reading): the words of the region on the page, their x (one value
 * per column) and how far the lowest body line of that page lies below the
 * text area's foot. Null when a word is not found.
 */
export function regionOnPage(
  pages: readonly PdfPage[],
  words: readonly string[],
): {page: number; xs: number[]; below: number} | null {
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i] as PdfPage;
    const runs = words.map((w) => page.runs.find((r) => r.text.includes(w)));
    if (runs.some((r) => r === undefined)) continue;
    const xs = [...new Set(runs.map((r) => Math.round((r as {x: number}).x)))];
    const lowest = Math.max(...page.runs.map((r) => r.top));
    return {
      page: i + 1,
      xs,
      below: lowest - (page.height - BOTTOM_MARGIN),
    };
  }
  return null;
}
