// Test support for RPG Publisher #119 AC-25 (US-053, text over text in a column
// section after the last check): four invented books of the G2 search of
// 2026-12-24 (tests/fixtures/text-over-text/, invented words, SCAR-035) whose
// pairs (`keepWithPrevious`) stand in column stretches, and the facts measured
// for each of them, single and on facing pages, A4 default page, `images.minScale`
// 60, Typst 0.14.2, on 2026-12-24 with the AC-24 code (`today`) and with AC-25
// (`after`).
//
// `today`: the last check adds the breaks of the late pairs; the balancing
// had fixed the height of the column stretches, and a stretch then runs over the
// text after it: the PDF has text lying on text on the page `overlap`. Two of the
// four books (`warnToday: false`) give no warning for it. `after`: the layout
// from before the check stands (the breaks of the passes), the pairs that
// cross there warn, the PDF has no text over text.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export interface OverlapResult {
  /** The breaks of the written `.typ`. */
  breaks: readonly number[];
  /** Pages of the PDF. */
  pages: number;
  /** Compiles of the export. */
  compiles: number;
  /** The lines that warn KEEP_NOT_SETTLED. */
  warn: readonly number[];
}

export interface OverlapBook {
  name: string;
  file: string;
  /** The facts for single pages and for facing pages. */
  single: Mode;
  facing: Mode;
}

export interface Mode {
  /** AC-24 code: the result, and the page of the PDF where text lies on text. */
  today: OverlapResult & {overlap: number};
  /** AC-25: the result (the layout from before the check). */
  after: OverlapResult;
}

const same = (m: Mode): boolean =>
  JSON.stringify(m.today.warn) === JSON.stringify(m.after.warn);
export const warnsAsToday = same;

export const OVERLAP_BOOKS: readonly OverlapBook[] = [
  {
    name: 'two late pairs in column stretches, no warning today (a)',
    file: 'pairincol2-s102-7.md',
    single: {
      today: {
        breaks: [31, 89, 141, 165],
        pages: 8,
        compiles: 7,
        warn: [],
        overlap: 4,
      },
      after: {breaks: [31, 165], pages: 8, compiles: 7, warn: [89, 141]},
    },
    facing: {
      today: {
        breaks: [31, 89, 141, 165],
        pages: 8,
        compiles: 7,
        warn: [],
        overlap: 4,
      },
      after: {breaks: [31, 165], pages: 8, compiles: 7, warn: [89, 141]},
    },
  },
  {
    name: 'three late pairs in column stretches, no warning today (b)',
    file: 'pairincol2-s201-9.md',
    single: {
      today: {
        breaks: [31, 47, 73, 89, 123, 137],
        pages: 7,
        compiles: 6,
        warn: [],
        overlap: 4,
      },
      after: {
        breaks: [31, 47, 137],
        pages: 7,
        compiles: 6,
        warn: [73, 89, 123],
      },
    },
    facing: {
      today: {
        breaks: [31, 47, 73, 89, 123, 137],
        pages: 7,
        compiles: 6,
        warn: [],
        overlap: 4,
      },
      after: {
        breaks: [31, 47, 137],
        pages: 7,
        compiles: 6,
        warn: [73, 89, 123],
      },
    },
  },
  {
    name: 'a late pair whose break does not settle it, warned today (c)',
    file: 'pairincol-s103-11.md',
    single: {
      today: {
        breaks: [45, 127],
        pages: 7,
        compiles: 7,
        warn: [127],
        overlap: 5,
      },
      after: {breaks: [45], pages: 7, compiles: 7, warn: [127]},
    },
    facing: {
      today: {
        breaks: [45, 127, 159],
        pages: 7,
        compiles: 7,
        warn: [127],
        overlap: 5,
      },
      after: {breaks: [45], pages: 6, compiles: 7, warn: [127, 159]},
    },
  },
  {
    name: 'a late pair whose break does not settle it, warned today (d)',
    file: 'pairincol-s107-10.md',
    single: {
      today: {
        breaks: [87, 123],
        pages: 6,
        compiles: 6,
        warn: [123],
        overlap: 5,
      },
      after: {breaks: [87], pages: 6, compiles: 6, warn: [123]},
    },
    facing: {
      today: {
        breaks: [87, 123],
        pages: 6,
        compiles: 6,
        warn: [123],
        overlap: 5,
      },
      after: {breaks: [87], pages: 6, compiles: 6, warn: [123]},
    },
  },
];

/**
 * A book whose check is accepted (AC-25 item 5: the layout fits): two pairs in
 * column stretches, the check adds the break `93` for a late pair, and the
 * segments fit. Measured 2026-12-24, single and on facing pages, the same with
 * AC-24 and with AC-25: breaks the passes' `21` and the check's `93`, 6 pages,
 * 7 compiles, no warning, no text over text.
 */
export const KEPT_BOOK = {
  file: 'pairincol-s901-2.md',
  passBreaks: [21],
  breaks: [21, 93],
  pages: 6,
  compiles: 7,
} as const;

/** The text of a fixture book. */
export function overlapSource(file: string): string {
  return readFileSync(
    fileURLToPath(
      new URL(`../fixtures/text-over-text/${file}`, import.meta.url),
    ),
    'utf8',
  );
}

/** The export options of the books: A4 default page, `images.minScale` 60, the pair callouts. */
export const overlapOptions = (facingPages: boolean) => ({
  extra: {
    images: {minScale: 60},
    callouts: {example: {keep: false, keepWithPrevious: true}},
  },
  facingPages,
});
