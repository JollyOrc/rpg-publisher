// US-047 AC-20 (amendment 2026-12-22, RPG Publisher #116, owner D2) end to
// end: a real export whose report names a scale at which the picture fits in
// the same breath as saying that it did not fit. The unit and plugin tests of
// AC-20 (tests/unit/us-047-fit-feedback.test.ts,
// tests/plugin/us-028-fit-warnings.test.ts, us-028-settle-export.test.ts) feed
// the sentence builder records; this file runs the whole export (`runExport`
// with the real compiler: the fit loop, the keep passes, the report) on an
// input that produces it.
//
// The input (G4 search 2026-12-23, minimised by dropping units;
// `D2_TOC_UNITS` in tests/support/keep-books.ts): 11 invented units, A5 print,
// facing pages, contents on, kept callouts, `images.minScale: 60`. Measured
// 2026-12-23, Typst 0.14.2: the picture on line 219 has the fit record
// `d: move, need: 266, min: 60`, which before D2 gave `IMAGE_MOVED … It needs
// 266 % to fit there; minScale for this run is 60 %.`. Why the pinned decision
// and the fresh number disagree here is not measured (SCAR-024); the test does
// not depend on it. Since D2 the report no longer names the scale, so the
// premise (a move at a need at or above the min) is read from the record of
// the last compile, not from the report (the control below).
//
// The first input (G2/G3, 12 units, line 156, need 161) stood right after a
// box title; with the title rule of D3 (US-016 AC-14b) its picture no longer
// moves alone and the row was gone, so the input was found again (the search
// is in the G4 scratch folder of the issue), not the control deleted.
// Invented text only (SCAR-035); one export takes about 2 s (SCAR-030: limit
// 120 s); an in-memory host (SCAR-047).
// Source of truth:
// parts/book/docs/user-stories/US-047-fit-feedback-and-lone-pictures.md AC-20.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  D2_TOC_EXTRA,
  D2_TOC_UNITS,
  d2TocHeading,
  exportBook,
  mixedBook,
  type Exported,
} from '../support/keep-last-check';

afterAll(() => disposeBookCompiler());

/** The report's rows `| CODE | message | line |` of the given codes. */
function rows(
  report: string,
  codes: readonly string[],
): {code: string; message: string; line: number}[] {
  const out: {code: string; message: string; line: number}[] = [];
  for (const row of report.split('\n')) {
    const m = /^\| ([A-Z_]+) \| (.*) \| (\d+) \|$/.exec(row);
    if (m !== null && codes.includes(m[1] as string)) {
      out.push({
        code: m[1] as string,
        message: m[2] as string,
        line: Number(m[3]),
      });
    }
  }
  return out;
}

/** The sentence of AC-1 in a message: the needed and the minimum scale. */
const NEED =
  /It needs (\d+) % to fit there; minScale for this (?:run|picture) is (\d+) %/;

const MOVED_219 =
  'Image "grid.png" did not fit after its text; moved to the next page, the space before it stays empty';

describe(
  'US-047 AC-20 (end to end): the needed scale is printed only when it is under the min that applies',
  {timeout: 120_000},
  () => {
    let run: Exported;
    beforeAll(async () => {
      run = await exportBook(mixedBook(D2_TOC_UNITS, {heading: d2TocHeading}), {
        extra: D2_TOC_EXTRA,
      });
    }, 120_000);

    it('(control) the book exports and its report holds an IMAGE_MOVED row for the picture on line 219 (the premise of this file)', () => {
      const moved = rows(run.report, ['IMAGE_MOVED']);
      expect(moved.map((r) => r.line)).toContain(219);
      // The premise itself, from the fit record of the last compile: the
      // picture was moved although its need is at or above its min.
      const last = run.compiles[run.compiles.length - 1];
      const record = last?.fit.find((v) => v.line === 219);
      expect(record?.d).toBe('move');
      expect(record?.need as number).toBeGreaterThanOrEqual(
        record?.min as number,
      );
      // Measured 2026-12-23: 17 pages.
      expect(run.pages.length).toBeGreaterThan(10);
    });

    it('AC-20: no IMAGE_MOVED or IMAGE_FLOATED row of the report names a needed scale at or above its min', () => {
      const offenders = rows(run.report, ['IMAGE_MOVED', 'IMAGE_FLOATED'])
        .filter((r) => {
          const m = NEED.exec(r.message);
          return m !== null && Number(m[1]) >= Number(m[2]);
        })
        .map((r) => `${r.code} line ${r.line}: ${r.message}`);
      expect(offenders).toEqual([]);
    });

    it('AC-20 example 1: the row of line 219 is its first sentence alone, unchanged in its words and without a full stop', () => {
      const row = rows(run.report, ['IMAGE_MOVED']).find((r) => r.line === 219);
      expect(row?.message).toBe(MOVED_219);
    });
  },
);
