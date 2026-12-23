// US-053 AC-23 (amendment 2026-12-23, RPG Publisher #117) against the real
// compiler: after the keep passes the column balancing (RPG Publisher US-018)
// and the footnote repair (US-022 AC-11) recompile and can push a kept region
// across a spread; the last check of AC-20 gives such a "late crosser" its
// forced break in its first compile and the PDF shows the region whole.
//
// End-to-end inputs: the seven books of the G0 sweep (2026-12-23, 240 exports,
// seeded), written from parameters in tests/support/late-crossers.ts
// (`LATE_BOOKS`; the unit test tests/unit/us-053-late-crossers-support.test.ts
// checks them against the sweep's own text), three with the column balancing
// and four with the footnote repair; and six books in which the later pass
// leaves nothing for the check (`QUIET_BOOKS`). The same books without facing
// pages are the single-page controls. A5 print, facing pages, Typst 0.14.2,
// invented words, a generated picture (SCAR-035).
//
// D3 (owner, 2026-12-23): the export harness of tests/support/keep-last-check.ts
// now runs the export as the plugin does (it plans the footnote repair and
// hands the run the repair and the fallback); without it the footnote books
// below could not be reproduced.
//
// Red until #117 is implemented: the tests that expect the check's break, its
// compile, or a kept region whole fail with an AssertionError. The tests named
// "(control)" pass today and must stay green. Generous explicit limits
// (SCAR-030): an export of these books takes about half a second, the Typst
// CLI a few more; every export has its own in-memory host (SCAR-047: no shared
// folder). Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-23.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  cliPages,
  compileWritten,
  crossing,
  exportBook,
  standingBreaks,
  textOf,
  typstCli,
  unneededStanding,
  withBreaks,
  type Exported,
} from '../support/keep-last-check';
import {
  LATE_BOOKS,
  QUIET_BOOKS,
  laterIndex,
  lateLines,
  spanOf,
  splitUnits,
  type LateBook,
} from '../support/late-crossers';

afterAll(() => disposeBookCompiler());

const LIMIT = 300_000;
const KEEP_WARNING = /\| KEEP_[A-Z_]+ \|/;

/** The pages (start, end) of the region of `line` in a compile's records. */
const pagesOf = (
  spans: readonly {line: number; start: number; end: number}[],
  line: number,
): [number, number] | undefined => {
  const span = spanOf(spans, line);
  return span === undefined ? undefined : [span.start, span.end];
};

describe.each(LATE_BOOKS)(
  'US-053 AC-23: $name',
  {timeout: LIMIT},
  (book: LateBook) => {
    const lines = lateLines(book);
    let run: Exported;
    let layout: Exported['compiles'][number];
    let written: Awaited<ReturnType<typeof compileWritten>>;
    beforeAll(async () => {
      run = await exportBook(book.source, book.options);
      layout = run.compiles[book.compilesToday - 1] as typeof layout;
      written = await compileWritten(run.typ, run.files);
    }, LIMIT);

    it('(control) premise (SCAR-023): the later pass leaves the regions crossing with no break and no warning, and the passes before it left none crossing', () => {
      const first = laterIndex(run.compiles);
      expect(first).toBe(1);
      const passes = run.compiles[first - 1] as typeof layout;
      expect(crossing(passes.spans)).toEqual([]);
      expect(crossing(layout.spans)).toEqual(lines);
      for (const late of book.late) {
        expect(pagesOf(layout.spans, late.line), `line ${late.line}`).toEqual(
          late.crossing,
        );
      }
      expect(standingBreaks(layout.source)).toEqual([]);
      expect(run.compiles.length).toBeGreaterThanOrEqual(book.compilesToday);
    });

    it('(control, SCAR-028) the cure of the G0 measurement: the layout’s own source with the late crossers’ breaks added puts every region on its page; no region crosses, no break is called unneeded, the page count is the measured one', async () => {
      const typ = withBreaks(layout.source, lines);
      const cured = await compileWritten(typ, run.files);
      expect(crossing(cured.spans)).toEqual([]);
      for (const late of book.late) {
        expect(pagesOf(cured.spans, late.line), `line ${late.line}`).toEqual([
          late.cured,
          late.cured,
        ]);
      }
      expect(unneededStanding(typ, cured.spans)).toEqual([]);
      expect(cured.pages.length).toBe(book.pagesCured);
      expect(splitUnits(cured.pages, book.units)).toEqual([]);
    });

    it('(control) the reader of the PDF sees the split: in the layout the later pass leaves, the regions of the late crossers run over a spread', async () => {
      const left = await compileWritten(layout.source, run.files);
      expect(left.pages.length).toBe(book.pagesToday);
      expect(splitUnits(left.pages, book.units).length).toBe(lines.length);
    });

    it('AC-23 item 1: the written `.typ` lists the late crossers’ breaks (`o2t-keep-break-before`), exactly those that stand', () => {
      expect(standingBreaks(run.typ)).toEqual(lines);
    });

    it('AC-23 items 1, 5: the check makes one compile for them, of the source of the last compile with the breaks added; no other compile is added', () => {
      expect(run.compiles.length).toBe(book.compilesToday + 1);
      expect((run.compiles[book.compilesToday] ?? {source: ''}).source).toBe(
        withBreaks(layout.source, lines),
      );
    });

    it('AC-23 example: no region crosses in the written layout, and every late crosser lies on its page', () => {
      expect(crossing(written.spans)).toEqual([]);
      for (const late of book.late) {
        expect(pagesOf(written.spans, late.line), `line ${late.line}`).toEqual(
          [late.cured, late.cured],
        );
      }
    });

    it('AC-23 (SCAR-015): in the PDF every kept region stands on one spread — its heading and its last paragraph', () => {
      expect(splitUnits(run.pages, book.units)).toEqual([]);
    });

    it(`AC-23 example: the book has ${book.pagesCured} pages${book.pagesCured === book.pagesToday ? ' before and after' : ` instead of ${book.pagesToday} (the break leaves the rest of its page empty, as every forced break of AC-7)`}`, () => {
      expect(run.pages.length).toBe(book.pagesCured);
    });

    it('(control) AC-23 item 3: a late crosser that is placed warns nothing', () => {
      expect(run.report).not.toMatch(KEEP_WARNING);
    });

    it('AC-23 item 7 (SCAR-021, control): the written `.typ` compiles to the pages the export wrote, and the check applied to its own result takes nothing out', () => {
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
      expect(unneededStanding(run.typ, written.spans)).toEqual([]);
    });

    it('AC-23 item 7 (SCAR-021, control): exporting the book again gives the same breaks, pages and number of compiles', async () => {
      const again = await exportBook(book.source, book.options);
      expect(standingBreaks(again.typ)).toEqual(standingBreaks(run.typ));
      expect(textOf(again.pages)).toEqual(textOf(run.pages));
      expect(again.compiles.length).toBe(run.compiles.length);
    });

    it.skipIf(typstCli() === null)(
      'AC-23 item 7 (SCAR-046, SCAR-040, control): the written `.typ` compiled by the Typst CLI 0.14 has the pages of the PDF',
      () => {
        const cli = cliPages(run.typ, run.files);
        expect(cli.length).toBe(run.pages.length);
        expect(textOf(cli)).toEqual(textOf(run.pages));
      },
    );

    it.skipIf(typstCli() === null)(
      'AC-23 items 7, 8 (SCAR-046): in the CLI’s PDF every kept region stands on one spread too',
      () => {
        expect(splitUnits(cliPages(run.typ, run.files), book.units)).toEqual(
          [],
        );
      },
    );

    it('AC-23 item 6 (control): the same book without facing pages gets no break and no extra compile; its PDF is the measured one', async () => {
      const single = await exportBook(book.source, {
        ...book.options,
        facingPages: false,
      });
      expect(standingBreaks(single.typ)).toEqual([]);
      for (const c of single.compiles) {
        expect(standingBreaks(c.source)).toEqual([]);
      }
      expect(single.compiles.length).toBe(book.compilesToday);
      expect(single.pages.length).toBe(book.pagesSingle);
      expect(single.report).not.toMatch(KEEP_WARNING);
    });
  },
);

describe.each(QUIET_BOOKS)(
  'US-053 AC-23 (nothing to do): $name',
  {timeout: LIMIT},
  (book) => {
    it('(control) the later pass is made and the check adds nothing: no compile for it, the breaks of the passes stand as they are, no region crosses, no warning', async () => {
      const run = await exportBook(book.source, book.options);
      expect(laterIndex(run.compiles)).toBeGreaterThan(0);
      expect(run.compiles.length).toBe(book.compiles);
      expect(standingBreaks(run.typ)).toEqual([...book.breaks]);
      expect(run.pages.length).toBe(book.pages);
      expect(run.report).not.toMatch(KEEP_WARNING);
      const written = await compileWritten(run.typ, run.files);
      expect(crossing(written.spans)).toEqual([]);
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
      expect(unneededStanding(run.typ, written.spans)).toEqual([]);
    }, LIMIT);

    it('(control) the same book without facing pages: no break, no extra compile', async () => {
      const single = await exportBook(book.source, {
        ...book.options,
        facingPages: false,
      });
      expect(standingBreaks(single.typ)).toEqual([]);
      expect(single.report).not.toMatch(KEEP_WARNING);
    }, LIMIT);
  },
);
