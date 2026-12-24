// US-053 AC-23 (amendment 2026-12-23, RPG Publisher #117) against the real
// compiler, third set (G3): the contexts that the G2 books do not hold
// (SCAR-009) and the page sizes of the footnote repair (SCAR-019).
//
// - A late crosser whose region holds a list or a quote, or follows one. A
//   region of the text cannot sit inside a list or a quote (AC-4:
//   `%% keep %%` there is `KEEP_IN_CONTAINER`, not read), so these are the
//   contexts that exist: the region's own paragraphs are a list or quotes,
//   or the text before it is.
// - A late crosser after a picture that the image fit shrinks
//   (`images.minScale: 60`): the fit loop changes the layout before the keep
//   passes and the later pass moves it again.
// - The footnote repair on US Letter, A4 and A6 (G2 found its late crossers
//   at A5 only).
//
// The books (`CTX_CASES` in tests/support/late-contexts.ts) are invented books
// found by a seeded random search at G3 and written from parameters; every
// one has its late crosser clean (the first compile of the check settles it)
// and settles. Each is exported with facing pages, then without (the
// single-page control). Typst 0.14.2, A5 print margins on every page size, a
// generated picture (SCAR-035).
//
// Red until #117 is implemented (an AssertionError at the break, the compile
// or the region whole); "(control)" tests pass today. Explicit limits
// (SCAR-030: an export of these books takes about half a second, the Typst
// CLI a few more); every export has its own in-memory host (SCAR-047).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-23.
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
  unneededStanding,
  type Exported,
} from '../support/keep-last-check';
import {across, laterIndex} from '../support/late-crossers';
import {
  CTX_CASES,
  REMOVED_AND_ADDED,
  ctxBook,
  splitCtx,
  unitOfLine,
  type CtxCase,
} from '../support/late-contexts';

afterAll(() => disposeBookCompiler());

const LIMIT = 300_000;
/** A keep warning other than AC-20 item 8's empty page, which has its own test. */
const KEEP_WARNING = /\| KEEP_(?!PAGE_EMPTY)[A-Z_]+ \|/;

describe.each(CTX_CASES)(
  'US-053 AC-23 ($goal): $name',
  {timeout: LIMIT},
  (c: CtxCase) => {
    const {source, options} = ctxBook(c.spec);
    const finalBreaks = [...c.passBreaks, ...c.late].sort((a, b) => a - b);
    let run: Exported;
    let layout: Exported['compiles'][number];
    beforeAll(async () => {
      run = await exportBook(source, options);
      layout = run.compiles[c.compilesToday - 1] as typeof layout;
    }, LIMIT);

    it('(control) premise (SCAR-023): the context is in the book, the later pass leaves the late crossers across a spread with no break and no warning, and the PDF of that layout shows the region split', async () => {
      const late = c.late.map((line) => unitOfLine(source, line));
      const units = late.map((k) => c.spec.units[k]);
      expect(units.every((u) => u !== undefined)).toBe(true);
      if (c.goal === 'list') {
        expect(
          units.some((u) => u?.before === 'list' || u?.inside === 'list'),
        ).toBe(true);
        expect(source).toMatch(/^- [PS]\d+- 0 lorem/m);
      }
      if (c.goal === 'quote') {
        expect(
          units.some((u) => u?.before === 'quote' || u?.inside === 'quote'),
        ).toBe(true);
        expect(source).toMatch(/^> [PS]\d+- 0 lorem/m);
      }
      if (c.goal === 'shrunk') {
        expect(units.some((u) => u?.before === 'pic')).toBe(true);
        expect(layout.fit.some((d) => d.d === 'shrink')).toBe(true);
      }
      expect(laterIndex(run.compiles)).toBeGreaterThan(0);
      expect(run.compiles.length).toBeGreaterThanOrEqual(c.compilesToday);
      const now = across(layout.spans);
      for (const line of c.late) expect(now).toContain(line);
      expect(standingBreaks(layout.source)).toEqual([...c.passBreaks]);
      expect(run.report).not.toMatch(KEEP_WARNING);
      expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
      const shown = await compileWritten(layout.source, run.files);
      for (const k of late) {
        expect(splitCtx(shown.pages, c.spec.units)).toContain(k);
      }
      expect(shown.pages.length).toBe(c.pagesToday);
    });

    it('AC-23 items 1, 8: the written `.typ` has the breaks of the late crossers', () => {
      expect(standingBreaks(run.typ)).toEqual(finalBreaks);
    });

    it('AC-23 items 1, 5: the check makes one compile and no more', () => {
      expect(run.compiles.length).toBe(c.compilesToday + 1);
    });

    it(`${c.pagesFinal === c.pagesToday ? '(control) ' : ''}AC-23: the PDF has ${c.pagesFinal} pages (${c.pagesToday} today)`, () => {
      expect(run.pages.length).toBe(c.pagesFinal);
    });

    it('AC-23 (SCAR-015): in the PDF every kept region stands on one spread', () => {
      expect(splitCtx(run.pages, c.spec.units)).toEqual([]);
    });

    it('(control) AC-23 item 3: no region is warned as split or not settled', () => {
      expect(run.report).not.toMatch(KEEP_WARNING);
      expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
    });

    it('AC-20 item 8 (2026-12-24): the pages reported as empty are the pages without text of the PDF, no more and no fewer', () => {
      expect(emptyReported(run.report)).toEqual([...(c.empty ?? [])]);
      expect(emptyBodyPages(run.pages)).toEqual([...(c.empty ?? [])]);
    });

    it('AC-23: no region crosses in the layout that is written', async () => {
      const written = await compileWritten(run.typ, run.files);
      expect(across(written.spans)).toEqual([]);
    });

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
        expect(splitCtx(cli, c.spec.units)).toEqual([]);
      },
    );

    it('AC-23 item 6 (control): without facing pages there is no break and no extra compile', async () => {
      const single = await exportBook(source, {...options, facingPages: false});
      expect(standingBreaks(single.typ)).toEqual([]);
      expect(single.compiles.length).toBe(c.compilesSingle);
      expect(single.pages.length).toBe(c.pagesSingle);
      expect(single.report).not.toMatch(
        /\| KEEP_(NOT_SETTLED|RECOMPILE_FAILED) \|/,
      );
    });
  },
);

describe(
  'US-053 AC-23 items 1, 4 and AC-20 (removed and added together, end to end)',
  {timeout: LIMIT},
  () => {
    const c = REMOVED_AND_ADDED;
    const {source, options} = ctxBook(c.spec);
    let run: Exported;
    let before: Exported['compiles'][number];
    beforeAll(async () => {
      run = await exportBook(source, options);
      before = run.compiles[c.compilesBefore - 1] as typeof before;
    }, LIMIT);

    it('(control) premise (SCAR-023): at the layout before the check the passes’ breaks stand, the fit test calls one unneeded, and two regions cross a spread with no break; the PDF of that layout shows them split', async () => {
      expect(laterIndex(run.compiles)).toBeGreaterThan(0);
      expect(run.compiles.length).toBeGreaterThanOrEqual(c.compilesBefore);
      expect(standingBreaks(before.source)).toEqual([...c.passBreaks]);
      expect(unneededStanding(before.source, before.spans)).toEqual([
        ...c.unneeded,
      ]);
      const now = across(before.spans);
      for (const line of c.late) expect(now).toContain(line);
      const shown = await compileWritten(before.source, run.files);
      expect(shown.pages.length).toBe(c.pagesBefore);
      expect(splitCtx(shown.pages, c.spec.units)).toEqual([1, 3]);
    });

    it('AC-23 items 1, 4: the written `.typ` has the late crossers’ breaks and not the unneeded one', () => {
      expect(standingBreaks(run.typ)).toEqual([...c.finalBreaks]);
    });

    it('(control) AC-23 items 1, 5: the check is one compile: the late crossers’ breaks go into the compile that takes the unneeded break out', () => {
      expect(run.compiles.length).toBe(c.compiles);
    });

    it(`(control) AC-23: the PDF has ${c.pagesFinal} pages (${c.pagesToday} today)`, () => {
      expect(run.pages.length).toBe(c.pagesFinal);
    });

    it('AC-23 (SCAR-015): in the PDF every kept region stands on one spread', () => {
      expect(splitCtx(run.pages, c.spec.units)).toEqual([]);
    });

    it('AC-23: no region crosses in the layout that is written (the removed break’s region included)', async () => {
      const written = await compileWritten(run.typ, run.files);
      expect(across(written.spans)).toEqual([]);
    });

    it('(control) AC-23 item 3: nothing is warned by the keep passes', () => {
      expect(run.report).not.toMatch(KEEP_WARNING);
    });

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
        expect(splitCtx(cli, c.spec.units)).toEqual([]);
      },
    );

    it('AC-23 item 6 (control): without facing pages there is no break and no extra compile', async () => {
      const single = await exportBook(source, {...options, facingPages: false});
      expect(standingBreaks(single.typ)).toEqual([]);
      expect(single.compiles.length).toBe(c.compilesSingle);
      expect(single.pages.length).toBe(c.pagesSingle);
    });
  },
);
