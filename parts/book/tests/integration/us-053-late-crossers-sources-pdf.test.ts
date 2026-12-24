// US-053 AC-23 (amendment 2026-12-23, RPG Publisher #117) against the real
// compiler, second set: the cases of AC-23 that the seven books of
// us-053-late-crossers-pdf.test.ts do not reach — a region pushed across by a
// late crosser's break (the break goes in a second check compile), a region
// that is pushed across twice (KEEP_NOT_SETTLED), the other settings
// (images.minScale 100, other page sizes: SCAR-019) and every source of a kept
// region (AC-23 item 8: a kept callout, marker lines, an `o2t-keep` block).
//
// The books (`SPEC_CASES` in tests/support/late-crossers.ts) are invented
// books found by a seeded search of the second sweep and written from
// parameters; each is exported with facing pages, then without (the
// single-page control). The ones with the footnote repair and the column
// balancing both appear. Typst 0.14.2, A5 print unless the name says another
// page, a generated picture (SCAR-035).
//
// Red until #117 is implemented (an AssertionError at the break, the compile,
// the warning or the region whole); "(control)" tests pass today.
// Explicit limits (SCAR-030); every export has its own in-memory host
// (SCAR-047). Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-23.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  cliPages,
  compileWritten,
  emptyBodyPages,
  emptyReported,
  exportBook,
  standingBreaks,
  textOf,
  typstCli,
  type Exported,
} from '../support/keep-last-check';
import {counts, linesOf} from '../support/keep-scripted';
import {
  SPEC_CASES,
  across,
  laterIndex,
  specBook,
  splitSpec,
  type SpecCase,
} from '../support/late-crossers';

afterAll(() => disposeBookCompiler());

const LIMIT = 300_000;
/** A keep warning other than AC-20 item 8's empty page, which has its own test. */
const KEEP_WARNING = /\| KEEP_(?!PAGE_EMPTY)[A-Z_]+ \|/;

describe.each(SPEC_CASES)(
  'US-053 AC-23: $name',
  {timeout: LIMIT},
  (c: SpecCase) => {
    const {source, options} = specBook(c.spec);
    // AC-25: where the layout the check would accept does not fit, the
    // layout from before the check stands: the passes' breaks only
    const finalBreaks =
      c.noFit === true
        ? [...c.passBreaks]
        : [...c.passBreaks, ...c.late, ...c.pushed].sort((a, b) => a - b);
    const checks = c.pushed.length > 0 ? 2 : 1;
    let run: Exported;
    let layout: Exported['compiles'][number];
    beforeAll(async () => {
      run = await exportBook(source, options);
      layout = run.compiles[c.compilesToday - 1] as typeof layout;
    }, LIMIT);

    it('(control) premise (SCAR-023): the later pass leaves the late crossers across a spread with no break; the passes’ own breaks stand', () => {
      expect(laterIndex(run.compiles)).toBeGreaterThan(0);
      expect(run.compiles.length).toBeGreaterThanOrEqual(c.compilesToday);
      const now = across(layout.spans);
      for (const line of c.late) expect(now).toContain(line);
      expect(standingBreaks(layout.source)).toEqual([...c.passBreaks]);
    });

    it(`AC-23 items 1, 2, 5: the written \`.typ\` has the breaks of the late crossers${c.pushed.length > 0 ? ' and of the regions their breaks pushed across' : ''}`, () => {
      expect(standingBreaks(run.typ)).toEqual(finalBreaks);
    });

    it(`AC-23 items 1, 2, 5: the check makes ${checks} compile${checks > 1 ? 's' : ''} and no more`, () => {
      expect(run.compiles.length).toBe(c.compilesToday + checks);
    });

    it(`AC-23: the PDF has ${c.pagesFinal} pages (${c.pagesToday} today)`, () => {
      expect(run.pages.length).toBe(c.pagesFinal);
    });

    it('AC-20 item 8 (2026-12-24): the pages reported as empty are the pages without text of the PDF, no more and no fewer', () => {
      expect(emptyReported(run.report)).toEqual([...(c.empty ?? [])]);
      expect(emptyBodyPages(run.pages)).toEqual([...(c.empty ?? [])]);
    });

    if (c.notSettled.length === 0) {
      it('AC-23 (SCAR-015): in the PDF every kept region stands on one spread', () => {
        expect(splitSpec(run.pages, c.spec)).toEqual([]);
      });
      it('(control) AC-23 item 3: nothing is warned', () => {
        expect(run.report).not.toMatch(KEEP_WARNING);
      });
      it('AC-23: no region crosses in the layout that is written', async () => {
        const written = await compileWritten(run.typ, run.files);
        expect(across(written.spans)).toEqual([]);
      });
    } else {
      it('AC-23 item 3: the region that is still across after its break warns KEEP_NOT_SETTLED, once, at its opener line', () => {
        expect(linesOf(run.report, 'KEEP_NOT_SETTLED')).toEqual([
          ...c.notSettled,
        ]);
        expect(counts(run.report)).toEqual({
          KEEP_NOT_SETTLED: c.notSettled.length,
          ...(c.empty === undefined
            ? {}
            : {KEEP_PAGE_EMPTY: c.empty.length}),
        });
      });
      it('AC-23 item 3: the layout is written as it came (the unsettled region still crosses; no loop)', async () => {
        const written = await compileWritten(run.typ, run.files);
        expect(across(written.spans)).toEqual([...c.notSettled]);
        if (c.source !== 'pair') {
          expect(splitSpec(run.pages, c.spec).length).toBe(c.notSettled.length);
        }
      });
    }

    it('(control, SCAR-021) exporting the book again gives the same breaks, pages and compiles', async () => {
      const again = await exportBook(source, options);
      expect(standingBreaks(again.typ)).toEqual(standingBreaks(run.typ));
      expect(textOf(again.pages)).toEqual(textOf(run.pages));
      expect(again.compiles.length).toBe(run.compiles.length);
    });

    it.skipIf(typstCli() === null)(
      'AC-23 item 8 (SCAR-046, SCAR-040): the written `.typ` compiled by the Typst CLI 0.14 has the pages of the PDF',
      () => {
        const cli = cliPages(run.typ, run.files);
        expect(cli.length).toBe(run.pages.length);
        expect(textOf(cli)).toEqual(textOf(run.pages));
        expect(splitSpec(cli, c.spec)).toEqual(splitSpec(run.pages, c.spec));
      },
    );

    it('AC-23 item 6, AC-24 (control): without facing pages a text region gets nothing; a pair gets its break (and a second compile), a pair that still crosses warns', async () => {
      const single = await exportBook(source, {...options, facingPages: false});
      const passes = standingBreaks(
        (single.compiles[laterIndex(single.compiles) - 1] ?? {source: ''})
          .source,
      );
      expect(standingBreaks(single.typ)).toEqual(
        [...passes, ...c.singleAdded].sort((a, b) => a - b),
      );
      expect(single.compiles.length).toBe(c.compilesSingle);
      expect(single.pages.length).toBe(c.pagesSingle);
      expect(linesOf(single.report, 'KEEP_NOT_SETTLED')).toEqual([
        ...c.singleNotSettled,
      ]);
      expect(single.report).not.toMatch(/\| KEEP_RECOMPILE_FAILED \|/);
      expect(counts(single.report).KEEP_NOT_SETTLED ?? 0).toBe(
        c.singleNotSettled.length,
      );
    });
  },
);
