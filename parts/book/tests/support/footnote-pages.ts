// Test support for RPG Publisher US-022 AC-11 (#94): the footnote marks and
// the numbered footnote texts of every page of a PDF, read from its text runs.
import {TEXT_WIDTH_PT} from './rpgp-us-018';
import type {PdfPage} from './pdf';

/** The footnote marks and the numbered footnote texts of one page. */
export interface PageNotes {
  /** The marks in the body, in the order of the stream (mark order). */
  marks: number[];
  /** Columns of the marks, 1 or 2: a mark right of the page's middle is in 2. */
  columns: number[];
  /** The footnote texts at the foot, with the number printed before each. */
  entries: Array<{n: number; text: string}>;
}

/**
 * Reads marks and footnote texts of `pages`. A footnote text is a purely
 * numeric run directly followed by a run that starts with "Note"; every other
 * purely numeric run is a mark. Known controls: the reader guard of rpgp-us-022-footnote-pages-pdf.test.ts.
 */
export function readNotes(pages: readonly PdfPage[]): PageNotes[] {
  return pages.map((page) => {
    const left = Math.min(...page.runs.map((r) => r.x));
    const out: PageNotes = {marks: [], columns: [], entries: []};
    page.runs.forEach((run, i) => {
      if (!/^\d+$/.test(run.text.trim())) return;
      const next = page.runs[i + 1];
      if (next !== undefined && next.text.trim().startsWith('Note')) {
        out.entries.push({n: Number(run.text), text: next.text.trim()});
      } else {
        out.marks.push(Number(run.text));
        out.columns.push(run.x > left + TEXT_WIDTH_PT / 2 ? 2 : 1);
      }
    });
    return out;
  });
}

