// RPG Publisher #119 (US-053 AC-25): the reader for "text printed over text".
// Two text runs of a page lie over each other when they start on the same line
// (their tops are less than 7 pt apart: a line is about 12 pt) and their
// horizontal extents overlap by more than 20 pt. The extent of a run is its
// start plus 4.3 pt per character (measured on the Libertinus Serif body text
// of the invented books, 10 pt); runs of 3 characters or fewer (folios,
// numbers, bullets) are not read. Checked on known pages before any test uses
// it (SCAR-028): tests/unit/us-053-text-over-text-reader.test.ts.
import type {PdfPage} from './pdf';

/** The width a run is taken to have: 4.3 pt per character of the 10 pt body text. */
const RUN_WIDTH_PER_CHAR = 4.3;
/** Runs whose tops are nearer than this (pt) are on one line. */
const SAME_LINE = 7;
/** Runs overlapping by more than this (pt) lie over each other. */
const MIN_OVERLAP = 20;

/** The 1-based pages of `pages` on which two text runs lie over each other, ascending. */
export function textOverTextPages(pages: readonly PdfPage[]): number[] {
  const out: number[] = [];
  pages.forEach((page, i) => {
    const runs = page.runs.filter((run) => run.text.trim().length > 3);
    const width = (run: (typeof runs)[number]): number =>
      run.text.length * RUN_WIDTH_PER_CHAR;
    for (let a = 0; a < runs.length; a++) {
      for (let b = a + 1; b < runs.length; b++) {
        const one = runs[a] as (typeof runs)[number];
        const two = runs[b] as (typeof runs)[number];
        if (Math.abs(one.top - two.top) >= SAME_LINE) continue;
        const over =
          Math.min(one.x + width(one), two.x + width(two)) -
          Math.max(one.x, two.x);
        if (over > MIN_OVERLAP && !out.includes(i + 1)) out.push(i + 1);
      }
    }
  });
  return out;
}
