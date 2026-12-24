// US-053 AC-20 to AC-22 (amendment 2026-12-22, RPG Publisher #116) against the
// real compiler: the last check takes out every keep break that the fit test
// of AC-7b calls unneeded, after the passes have ended, and a page that only
// that break emptied is full again.
//
// End-to-end input (G4, 2026-12-23): the invented book `STALE_PIN_UNITS` of
// tests/support/keep-books.ts. 10 units, A5 print, facing pages, kept
// callouts, `images.minScale: 60`: the passes end after 7 compiles with the
// break of `Box 11` (line 214) standing although the fit test calls it
// unneeded (its break was taken out in pass 2, the region crossed without it,
// it was put back and pinned in pass 5); the text before it ends on page 14,
// a left page, the box stands on page 16 and page 15 is empty. Found by a
// search of about 10,000 exports of random kept-callout books (K = 10 to 18
// units, facing pages, `minScale` 60 and 100) with the title rule of AC-14b in
// place, then minimised by dropping units. The G2 input (13 units, found
// before D3) lost its stale pin when the box titles began to move with their
// pictures: its passes now end after 9 compiles with no unneeded break standing
// (G4 measured; this test file's premise control would have said so). The
// first search (G1, 4,200 exports) read "empty" with a reader that wanted an
// empty running header too and missed them (SCAR-028, see the reader test).
//
// Red until #116 is implemented: the feature assertions fail with an
// AssertionError. The tests named "(control)" and the reader checks pass
// today and must stay green. Invented text only (SCAR-035); generous limits
// (SCAR-030): the export of the book takes about 1.5 s alone; the CLI and the
// recompiles are a few seconds more; every test has its own in-memory host
// (SCAR-047: no shared folder).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md
// AC-20 to AC-22.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {resolvePageSetup} from '../../src/core/layout/page-setup';
import {disposeBookCompiler, filler} from '../support/book';
import {
  HEADING_UNITS,
  KEEP_BOTTOM,
  KEEP_TOP,
  MARKER_UNITS,
  MIXED_UNITS,
  OBLOCK_UNITS,
  REGIONS,
  STALE_PIN_EXTRA,
  STALE_PIN_LINE,
  STALE_PIN_UNITS,
  STALE_PUSH_LINE,
  STALE_PUSH_UNITS,
  cliPages,
  columnRecord,
  compileWritten,
  crossing,
  emptyBodyPages,
  exportBook,
  keepRecord,
  mixedBook,
  pairRecord,
  recordProblems,
  sectionBook,
  standingBreaks,
  textOf,
  typstCli,
  unitsBook,
  unneededStanding,
  withBreaks,
  type Exported,
} from '../support/keep-last-check';

afterAll(() => disposeBookCompiler());

/** What the passes alone leave, measured 2026-12-23 (see the file header). */
const PASSES_ONLY = {breaks: [9, 67, 180, 214], compiles: 7, pages: 16};

const SOURCE = unitsBook(STALE_PIN_UNITS);

describe(
  'US-053 AC-20 to AC-22: the stale-pin book, A5 print, minScale 60',
  {timeout: 300_000},
  () => {
    let run: Exported;
    let written: Awaited<ReturnType<typeof compileWritten>>;
    beforeAll(async () => {
      run = await exportBook(SOURCE, {extra: STALE_PIN_EXTRA});
      written = await compileWritten(run.typ, run.files);
    }, 300_000);

    // The readers are checked against compiles that no code under test has
    // touched: the break list is written by hand into the exported text.
    it('SCAR-028 (control): the readers see the empty page and the unneeded break in the layout the passes leave, and neither once the break is out', async () => {
      const left = await compileWritten(
        withBreaks(run.typ, PASSES_ONLY.breaks),
        run.files,
      );
      expect(emptyBodyPages(left.pages)).toEqual([15]);
      const typ = withBreaks(run.typ, PASSES_ONLY.breaks);
      expect(unneededStanding(typ, left.spans)).toEqual([STALE_PIN_LINE]);
      const region = left.spans.find((s) => s.line === STALE_PIN_LINE);
      expect(region?.pre?.page).toBe(14);
      expect(region?.start).toBe(16);
      const gone = await compileWritten(
        withBreaks(
          run.typ,
          PASSES_ONLY.breaks.filter((l) => l !== STALE_PIN_LINE),
        ),
        run.files,
      );
      expect(emptyBodyPages(gone.pages)).toEqual([]);
      expect(crossing(gone.spans)).toEqual([]);
      // AC-22: the same book without that one break is not longer.
      expect(gone.pages.length).toBeLessThanOrEqual(left.pages.length);
      for (const box of STALE_PIN_UNITS) {
        const text = textOf(gone.pages).join(' ');
        expect(text, `Box ${box[0]}`).toContain(`Box ${box[0]}`);
      }
    });

    it('AC-22 (SCAR-023 premise, control): the passes end by themselves — 7 compiles with no KEEP warning — so the input is the stale break and not the limit', () => {
      // The compiles of the run before the last check: the first seven.
      const passes = run.compiles.slice(0, PASSES_ONLY.compiles);
      expect(passes).toHaveLength(PASSES_ONLY.compiles);
      const last = passes[passes.length - 1]!;
      expect(standingBreaks(last.source)).toEqual(PASSES_ONLY.breaks);
      expect(unneededStanding(last.source, last.spans)).toEqual([
        STALE_PIN_LINE,
      ]);
      expect(run.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
    });

    it('AC-20, AC-22 (removed): the break that the passes left unneeded is out of the written layout', () => {
      expect(standingBreaks(run.typ)).not.toContain(STALE_PIN_LINE);
      expect(unneededStanding(run.typ, written.spans)).toEqual([]);
    });

    it('AC-20, AC-22 (removed), AC-15: no body page is empty, every box is in the PDF, the page count is the same or lower', () => {
      expect(emptyBodyPages(run.pages)).toEqual([]);
      expect(emptyBodyPages(written.pages)).toEqual([]);
      expect(run.pages.length).toBeLessThanOrEqual(PASSES_ONLY.pages);
      const text = textOf(run.pages).join(' ');
      for (const box of STALE_PIN_UNITS) {
        expect(text, `Box ${box[0]}`).toContain(`Box ${box[0]}`);
      }
    });

    it('AC-20 item 5: the check is one more compile after the passes, two at most, and no warning is added', () => {
      expect(run.compiles.length).toBeGreaterThanOrEqual(
        PASSES_ONLY.compiles + 1,
      );
      expect(run.compiles.length).toBeLessThanOrEqual(PASSES_ONLY.compiles + 2);
      expect(run.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
    });

    it('AC-20 item 4 (control): no region crosses a spread in the written layout', () => {
      expect(crossing(written.spans)).toEqual([]);
    });

    it('AC-20 item 7 (SCAR-021, control): the written `.typ` compiles to the pages the export wrote', () => {
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
    });

    it.skipIf(typstCli() === null)(
      'AC-20 item 7 (SCAR-046, SCAR-040): the written `.typ` compiled by the Typst CLI 0.14 has the pages of the PDF',
      () => {
        const cli = cliPages(run.typ, run.files);
        expect(cli.length).toBe(run.pages.length);
        expect(textOf(cli)).toEqual(textOf(run.pages));
        expect(emptyBodyPages(cli)).toEqual([]);
      },
    );

    it('AC-20 item 7 (SCAR-021): the check applied to its own result changes nothing — exporting the book again gives the same breaks, pages and number of compiles', async () => {
      const again = await exportBook(SOURCE, {extra: STALE_PIN_EXTRA});
      expect(standingBreaks(again.typ)).toEqual(standingBreaks(run.typ));
      expect(textOf(again.pages)).toEqual(textOf(run.pages));
      expect(again.compiles.length).toBe(run.compiles.length);
    });

    it('AC-20 item 6 (control): the same book without facing pages has no break, no extra compile, and no empty page', async () => {
      const single = await exportBook(SOURCE, {
        extra: STALE_PIN_EXTRA,
        facingPages: false,
      });
      expect(standingBreaks(single.typ)).toEqual([]);
      expect(emptyBodyPages(single.pages)).toEqual([]);
      for (const c of single.compiles) {
        expect(standingBreaks(c.source)).toEqual([]);
      }
      // The compiles of the image-fit loop only: one without a break list.
      expect(single.compiles.length).toBeLessThanOrEqual(4);
    });
  },
);

describe(
  'US-053 AC-20 items 4, 8 (#116 reopened): removing the stale break pushes the next box across',
  {timeout: 300_000},
  () => {
    let run: Exported;
    beforeAll(async () => {
      run = await exportBook(unitsBook(STALE_PUSH_UNITS), {
        extra: STALE_PIN_EXTRA,
      });
    }, 300_000);

    it('(control) the premise: with the passes’ breaks page 15 is empty; without the stale one alone the next box crosses', async () => {
      const left = await compileWritten(
        withBreaks(run.typ, PASSES_ONLY.breaks),
        run.files,
      );
      expect(emptyBodyPages(left.pages)).toEqual([15]);
      expect(crossing(left.spans)).toEqual([]);
      const gone = await compileWritten(
        withBreaks(
          run.typ,
          PASSES_ONLY.breaks.filter((l) => l !== STALE_PIN_LINE),
        ),
        run.files,
      );
      expect(crossing(gone.spans)).toEqual([STALE_PUSH_LINE]);
    });

    it('the pushed box gets its break: no page is empty, no box crosses, every box is in the PDF, no KEEP warning', async () => {
      expect(standingBreaks(run.typ)).toEqual([
        ...PASSES_ONLY.breaks.filter((l) => l !== STALE_PIN_LINE),
        STALE_PUSH_LINE,
      ]);
      expect(emptyBodyPages(run.pages)).toEqual([]);
      const written = await compileWritten(run.typ, run.files);
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
      expect(crossing(written.spans)).toEqual([]);
      const text = textOf(run.pages).join(' ');
      for (const box of STALE_PUSH_UNITS)
        expect(text, `Box ${box[0]}`).toContain(`Box ${box[0]}`);
      expect(run.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
    });

    it('item 8: a page that a needed break leaves empty is reported, and it is the page that is empty in the PDF', async () => {
      const needed = await exportBook(
        unitsBook([
          ...STALE_PIN_UNITS,
          [12, 4, 249, false, 2],
          [13, 5, 306, true, 6],
        ]),
        {extra: STALE_PIN_EXTRA},
      );
      expect(emptyBodyPages(needed.pages)).toEqual([17]);
      expect(needed.report).toContain(
        '| KEEP_PAGE_EMPTY | The keep-together region from line 260 starts on PDF page 18, the next left-hand page; page 17 before it holds no text |',
      );
    });
  },
);

/**
 * AC-21: every source of a region, the same expected result. Each book ends
 * its passes with a standing break that the fit test calls unneeded and an
 * empty body page (measured 2026-12-23, Typst 0.14.2; `passes` is the number
 * of compiles the passes make before the check, `line` the region).
 */
const SOURCES = [
  {
    name: 'heading marker (`### Skill n %% keep %%`), minScale 60',
    book: sectionBook(HEADING_UNITS, REGIONS.heading),
    extra: {images: {minScale: 60}},
    passes: 7,
    line: 477,
  },
  {
    name: '`%% keep %%` … `%% /keep %%` markers, minScale 100 (fit off); the passes stop at their limit',
    book: sectionBook(MARKER_UNITS, REGIONS.marker),
    extra: {images: {minScale: 100}},
    passes: 11,
    line: 579,
  },
  {
    name: '`o2t-keep` block, minScale 100 (fit off)',
    book: sectionBook(OBLOCK_UNITS, REGIONS.oblock),
    extra: {images: {minScale: 100}},
    passes: 8,
    line: 579,
  },
  {
    name: 'all four in a row (callouts, markers, heading markers, `o2t-keep` blocks), minScale 60 (SCAR-002: composed)',
    book: mixedBook(MIXED_UNITS),
    extra: {callouts: {default: {keep: true}}, images: {minScale: 60}},
    passes: 7,
    line: 534,
  },
] as const;

describe.each(SOURCES)('US-053 AC-21: $name', ({book, extra, passes, line}) => {
  let run: Exported;
  let written: Awaited<ReturnType<typeof compileWritten>>;
  beforeAll(async () => {
    run = await exportBook(book, {extra});
    written = await compileWritten(run.typ, run.files);
  }, 300_000);

  it('(control) the passes alone end with the break of the region standing, unneeded, and a body page empty — the premise', () => {
    const last = run.compiles[passes - 1]!;
    expect(last.ok).toBe(true);
    expect(standingBreaks(last.source)).toContain(line);
    expect(unneededStanding(last.source, last.spans)).toContain(line);
  });

  it('AC-20, AC-21: the written layout holds no standing break that the fit test calls unneeded, and no body page is empty', () => {
    expect(unneededStanding(run.typ, written.spans)).toEqual([]);
    expect(emptyBodyPages(run.pages)).toEqual([]);
  });

  it('AC-20 item 5, AC-21: the check is one more compile after the passes, two at most; no KEEP warning is added', () => {
    expect(run.compiles.length).toBeGreaterThanOrEqual(passes + 1);
    expect(run.compiles.length).toBeLessThanOrEqual(passes + 2);
    expect(run.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-21 (SCAR-046, control): the written `.typ` compiled again has the pages the PDF has', () => {
    expect(textOf(written.pages)).toEqual(textOf(run.pages));
    expect(crossing(written.spans)).toEqual([]);
  });

  it('AC-21 (control): the same book without facing pages has no break, no extra compile and no empty page', async () => {
    const single = await exportBook(book, {extra, facingPages: false});
    expect(standingBreaks(single.typ)).toEqual([]);
    expect(emptyBodyPages(single.pages)).toEqual([]);
    expect(single.compiles.length).toBeLessThanOrEqual(4);
  });
});

describe(
  'US-053 AC-21 (SCAR-019): a style set to `keep: false` against `callouts.default.keep: true`',
  {timeout: 300_000},
  () => {
    it('(control) the boxes of that style are no regions: no break stands, no region record, no compile beyond the image fit loop', async () => {
      const run = await exportBook(SOURCE, {
        extra: {
          callouts: {default: {keep: true}, example: {keep: false}},
          images: {minScale: 60},
        },
      });
      expect(standingBreaks(run.typ)).toEqual([]);
      expect(run.compiles.every((c) => c.spans.length === 0)).toBe(true);
      expect(emptyBodyPages(run.pages)).toEqual([]);
    });
  },
);

/**
 * SCAR-020, SCAR-028: the records that the stub tests of
 * tests/plugin/us-053-keep-last-check.test.ts construct by hand have the shape
 * of real ones. Compared here with the records of real compiles (the
 * recording compiler of `exportBook`): the same fields with the same types,
 * the text area of AC-22 (A5 print with margins top 20 mm and bottom 25 mm
 * plus the 3 mm bleed: 65.20 and 532.91 pt), and the relations that
 * `recordProblems` states, which the stub's scripted compiler checks for every
 * record it serves. Nothing here is red: it measures the test support, not the
 * feature.
 */
describe(
  'SCAR-020, SCAR-028: the constructed records of the stub tests have the shape of real ones',
  {timeout: 300_000},
  () => {
    const kinds = (o: object): string =>
      Object.entries(o)
        .map(([k, v]) => `${k}:${typeof v}`)
        .sort()
        .join(' ');
    const records = (run: Exported) =>
      run.compiles.flatMap((c) =>
        c.spans.map((span) => ({
          span: span as unknown as Parameters<typeof recordProblems>[0],
          standing: standingBreaks(c.source),
        })),
      );
    const problems = (run: Exported, facing = true): string[] =>
      records(run).flatMap(({span, standing}) =>
        recordProblems(span, standing.includes(span.line), facing).map(
          (p) => `line ${span.line}: ${p}`,
        ),
      );
    const geometry = (() => {
      const r = resolvePageSetup({
        trimSize: 'A5',
        margins: {top: 20, bottom: 25, inside: 15, outside: 16},
        gutter: 5,
        bleed: 3,
        slug: 0,
        facingPages: true,
      });
      if (!r.ok) throw new Error('bad page setup');
      return {...r.value, facingPages: true};
    })();

    let stale: Exported;
    let marker: Exported;
    let pair: Exported;
    let column: Exported;
    let text: Exported;
    beforeAll(async () => {
      stale = await exportBook(SOURCE, {extra: STALE_PIN_EXTRA});
      marker = await exportBook(sectionBook(MARKER_UNITS, REGIONS.marker), {
        extra: {images: {minScale: 100}},
      });
      pair = await exportBook(
        [
          '# Rules',
          filler(8, 'Pre'),
          'Intro words before the box.',
          [
            '> [!example] Lantern Drill',
            '> ![[grid.png|300]]',
            '> Tail words.',
          ].join('\n'),
          `After ${filler(6, 'Aft')}`,
        ].join('\n\n'),
        {
          extra: {
            images: {minScale: 60},
            callouts: {example: {keepWithPrevious: true, keep: true}},
          },
        },
      );
      column = await exportBook(
        [
          '# Book',
          filler(3, 'Pre'),
          '## Cols %% columns %%',
          '%% keep %%',
          filler(2, 'In'),
          '%% /keep %%',
          filler(3, 'Tail'),
        ].join('\n\n'),
        {},
      );
      text = await exportBook(
        ['# Rules', filler(8, 'Pre'), REGIONS.marker(1, 2)].join('\n\n'),
        {extra: {page: geometry}},
      );
    }, 300_000);

    it('(control) the relations of `recordProblems` hold for every record of real compiles — the stale-pin book, the marker book (some with their breaks standing, some without), a pair, a column region, and the same books without facing pages have none to check', async () => {
      for (const run of [stale, marker, pair, column, text]) {
        expect(records(run).length).toBeGreaterThan(0);
      }
      expect(problems(stale)).toEqual([]);
      expect(problems(marker)).toEqual([]);
      expect(problems(pair)).toEqual([]);
      expect(problems(column)).toEqual([]);
      expect(problems(text)).toEqual([]);
      // Both kinds of record are among them (the relations are not vacuous).
      const standing = records(marker).filter(({span, standing}) =>
        standing.includes(span.line),
      );
      expect(standing.length).toBeGreaterThan(0);
      expect(records(marker).length).toBeGreaterThan(standing.length);
      const single = await exportBook(SOURCE, {
        extra: STALE_PIN_EXTRA,
        facingPages: false,
      });
      expect(problems(single, false)).toEqual([]);
      expect(records(single).every(({span}) => span.pre === undefined)).toBe(
        true,
      );
    });

    it('(control) `recordProblems` is not vacuous: it names a record that no compile gives', () => {
      const real = records(marker).find(
        ({span, standing}) =>
          span.pre !== undefined && standing.includes(span.line),
      );
      expect(real).toBeDefined();
      const span = real?.span as NonNullable<typeof real>['span'];
      expect(recordProblems(span, true)).toEqual([]);
      // The same record read as one from a compile without the break: the
      // region does not start where its pre record is.
      expect(recordProblems(span, false).length).toBeGreaterThan(0);
      // The stub's old shape of a compile without the break (pre y 12 pt above
      // the start, as the first draft of the stub tests had it).
      const old = keepRecord(21, 44, 369.5, 45, 194.29, {page: 44, y: 357.5});
      expect(recordProblems(old, false)).toEqual([
        'no break: the pre record is not at the region’s start',
      ]);
      expect(
        recordProblems(keepRecord(21, 43, 400, 44, 100, null), true).length,
      ).toBeGreaterThan(0);
    });

    it('a region with a pre record: `keepRecord` has the fields and the types of the real record, and its pre record too', () => {
      const real = records(marker).find(({span}) => span.pre !== undefined)
        ?.span as NonNullable<ReturnType<typeof records>[number]>['span'];
      const made = keepRecord(21, 46, KEEP_TOP, 46, 357.7, {
        page: 44,
        y: 357.5,
      });
      expect(kinds(made)).toBe(kinds(real));
      expect(kinds(made.pre as object)).toBe(kinds(real.pre as object));
    });

    it('a pair: `pairRecord` has the fields and the types of the real record (no pre record, `spread: false`, `previous: true`)', () => {
      const real = records(pair).find(({span}) => span.previous === true)
        ?.span as NonNullable<ReturnType<typeof records>[number]>['span'];
      expect(real).toBeDefined();
      expect(kinds(pairRecord(21, 43, 400, 44, 100))).toBe(kinds(real));
      expect(pairRecord(21, 43, 400, 44, 100).spread).toBe(real.spread);
    });

    it('a region in a column: `columnRecord` has the fields and the types of the real record (no pre record, `column: true`, an x at its start and its end)', () => {
      const real = records(column).find(({span}) => span.column === true)
        ?.span as NonNullable<ReturnType<typeof records>[number]>['span'];
      expect(real).toBeDefined();
      expect(kinds(columnRecord(21, 44, 369.5, 44, 520))).toBe(kinds(real));
      expect(columnRecord(21, 44, 369.5, 44, 520).spread).toBe(real.spread);
      expect(real.startX).toBe(real.endX);
    });

    it('the text area of AC-22 (margins top 23 mm, bottom 28 mm of the 216 mm page): a real pre record has top 65.20, bottom 532.91 and a text size of 10 pt — the numbers of `KEEP_TOP`, `KEEP_BOTTOM` and `em: 10` in the constructed ones', () => {
      const pre = records(text).find(({span}) => span.pre !== undefined)?.span
        .pre;
      expect(pre).toBeDefined();
      expect(Math.abs((pre?.top ?? 0) - KEEP_TOP)).toBeLessThan(0.01);
      expect(Math.abs((pre?.bottom ?? 0) - KEEP_BOTTOM)).toBeLessThan(0.01);
      expect(pre?.em).toBe(10);
      const made = keepRecord(21, 46, KEEP_TOP, 46, 357.7, {
        page: 44,
        y: 357.5,
      });
      expect(made.pre?.em).toBe(10);
    });
  },
);
