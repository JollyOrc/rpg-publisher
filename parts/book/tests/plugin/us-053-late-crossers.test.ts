// US-053 AC-23 (amendment 2026-12-23, RPG Publisher #117) in the plugin: the
// last check of AC-20 also gives a forced break to a "late crosser" — a region
// that the column balancing (US-018) or the footnote repair (US-022 AC-11)
// pushed across a spread after the keep passes had ended — in its first
// compile, a region pushed on by those breaks in a second compile, and warns
// KEEP_NOT_SETTLED for what still crosses; at most 2 compiles, once.
//
// A scripted compiler (tests/support/keep-scripted.ts) as in
// tests/plugin/us-053-keep-last-check.test.ts (#116), with column balancing
// records, so that a compile of the balancing comes between the passes and the
// check. SCAR-028: the records are constructed from the numbers of the story
// (A5 print, top 65.20, bottom 532.91, 10 pt text; the AC-22 regions of #116);
// their shape and relations are the ones of real records: the scripted
// compiler refuses any other (last test of this file), and the integration
// test tests/integration/us-053-late-crossers-pdf.test.ts reaches the same
// states end to end with the real compiler — a late crosser, a region pushed
// on, a break taken out and a break added in one check (SCAR-032: the
// "pushed twice" and "put back with a late crosser" states are not reached
// end to end; see that file's header for the search).
//
// Amended after the owner's G2 answers (2026-12-23; G3 checked this file
// against them): item 3 — a region whose forced break already stood when the
// passes ended and that crosses only after the later passes warns
// KEEP_NOT_SETTLED, and no compile is added for it (describe "item 3: a region
// whose break stands"); item 5 — a failing first or second compile of the
// check keeps the layout from before the check, warns KEEP_RECOMPILE_FAILED
// and KEEP_NOT_SETTLED for each late crosser of that layout (the literal
// reading G2 tested, confirmed by the owner; titles say so).
//
// Red until #117 is implemented: every test that expects the check's compile
// or the warning fails with an AssertionError. "(control)" tests describe what
// must stay as it is: they pass today and must stay green. Invented numbers
// only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-23.
import {describe, expect, it} from 'vitest';
import {withKeepBreakBefore} from '../../src/core/compile';
import {runExport} from '../../src/plugin/run-export';
import {
  KEEP_TOP,
  columnRecord,
  keepRecord,
  pairRecord,
} from '../support/keep-books';
import {
  FakeHost,
  PDF,
  UNREAL,
  breaksOf,
  counts,
  linesOf,
  options,
  pdf,
  report,
  scripted,
  written,
  type Answer,
} from '../support/keep-scripted';

const TOP = KEEP_TOP;
const rec = keepRecord;

/** On one spread, no break: spreads {2, 3}, {4, 5} … (AC-7). */
const quiet = (line: number, page = 20) => rec(line, page, 100, page, 200);
/** Crossing a spread: `from` is a right-hand page (odd), the region goes on to `from + 1`. */
const cross = (line: number, from = 3) => rec(line, from, 400, from + 1, 100);
/** With its break: on the left page after `pre` (an odd pre page gives the next page). */
const placed = (line: number, pre = 3) =>
  rec(line, pre + 1, TOP, pre + 1, 200, {page: pre, y: 500});
/** Crossing although its break stands (too long for a spread). */
const tooLong = (line: number, pre = 3) =>
  rec(line, pre + 1, TOP, pre + 3, 100, {page: pre, y: 400});

/** The AC-22 region of #116 (line 21): needed or not, by the fit test. */
const withBreak21 = rec(21, 46, TOP, 46, 357.7, {page: 44, y: 357.5});
const withoutBreak21 = rec(21, 44, 369.5, 45, 194.29, {page: 44, y: 369.5});
const crossing21 = rec(21, 43, 400, 44, 100);

/** A script: the answers to the compiles in order (the balancing is asked for by the answer with `columns: 'bad'`). */
const script = (...answers: Answer[]): Answer[] => answers;

describe('US-053 AC-23 items 1 and 2: a late crosser gets its break in the first compile of the check', () => {
  it('(control) the compile of the column balancing comes after the passes, with the same break list', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [quiet(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });

  it('(control) nothing to do: a book whose regions all stay on one spread makes no compile for the check, and the written text is the balanced compile', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [quiet(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-23 item 1: the region that crosses after the balancing gets its break; one compile is made for it and its result is written (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21)], columns: 'bad'},
        {breaks: [], spans: [cross(21)], columns: 'fits'},
        {breaks: [21], spans: [placed(21)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(sources[2]).toBe(withKeepBreakBefore(sources[1] as string, [21]));
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(written(host)).toBe(sources[2]);
    expect(pdf(host)).toEqual(PDF(3));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-23 item 1: two late crossers get their breaks in the same compile (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21), quiet(30, 48)], columns: 'bad'},
        {
          breaks: [],
          spans: [cross(21), cross(30, 49)],
          columns: 'fits',
        },
        {breaks: [21, 30], spans: [placed(21), placed(30, 49)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-23 item 1: only the region that crosses gets a break; the quiet one before it keeps none (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(9), quiet(21)], columns: 'bad'},
        {breaks: [], spans: [quiet(9), cross(21)], columns: 'fits'},
        {breaks: [21], spans: [quiet(9), placed(21)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('AC-23 item 1: a pair (RPG Publisher US-017) pushed across a page gets its break (3 compiles); it writes no pre record, so it is never called unneeded', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [pairRecord(21, 44, 100, 44, 300)], columns: 'bad'},
        {
          breaks: [],
          spans: [pairRecord(21, 43, 400, 44, 100)],
          columns: 'fits',
        },
        {breaks: [21], spans: [pairRecord(21, 44, TOP, 44, 200)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('AC-23 item 1: a column region (US-018 D2) pushed into the next column gets its break (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {
          breaks: [],
          spans: [columnRecord(21, 44, 300, 44, 400)],
          columns: 'bad',
        },
        {
          breaks: [],
          spans: [{...columnRecord(21, 44, 480, 44, 120), endX: 220}],
          columns: 'fits',
        },
        {breaks: [21], spans: [columnRecord(21, 44, TOP, 44, 200)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });
});

describe('US-053 AC-23 item 2: a region pushed on by the added breaks gets its break in a second compile', () => {
  it('pushed on (constructed): the first break pushes the second region across; the second compile adds its break and is the result (4 compiles, no warning)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21), quiet(30, 48)], columns: 'bad'},
        {
          breaks: [],
          spans: [cross(21), rec(30, 49, 300, 49, 520)],
          columns: 'fits',
        },
        {breaks: [21], spans: [placed(21), cross(30, 49)]},
        {breaks: [21, 30], spans: [placed(21), placed(30, 49)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(sources[3]).toBe(
      withKeepBreakBefore(sources[1] as string, [21, 30]),
    );
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('pushed on twice: still at most two compiles, no third; the region still crossing in the result warns KEEP_NOT_SETTLED at its opener line and stays as compiled (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {
          breaks: [],
          spans: [quiet(21), quiet(30, 48), quiet(40, 58)],
          columns: 'bad',
        },
        {
          breaks: [],
          spans: [cross(21), rec(30, 49, 300, 49, 520), quiet(40, 58)],
          columns: 'fits',
        },
        {
          breaks: [21],
          spans: [placed(21), cross(30, 49), rec(40, 59, 300, 59, 520)],
        },
        {
          breaks: [21, 30],
          spans: [placed(21), placed(30, 49), cross(40, 59)],
        },
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([40]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });
});

describe('US-053 AC-23 item 3: a late crosser never ends the export silently', () => {
  it('its break does not help (the region crosses with its break): one compile, KEEP_NOT_SETTLED at its opener line, the layout stays as compiled', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21)], columns: 'bad'},
        {breaks: [], spans: [cross(21)], columns: 'fits'},
        {breaks: [21], spans: [tooLong(21)]},
      ),
    );
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(
      'The keep-together region from line 21 was moved by the column balancing or the footnote repair and could not be kept together; it may be split',
    );
  });

  it('(control) a region that already crossed when the passes ended is not a late crosser: the passes’ limit warns once, the balanced compile is the result (12 compiles, one KEEP_NOT_SETTLED)', async () => {
    // As the limit test of tests/plugin/us-053-keep-last-check.test.ts: every
    // compile moves a new region (lines 20, 21, …) across a spread; region 30
    // crosses in the passes’ last compile (the 11th) and is warned there.
    const crossing = (j: number) => rec(20 + j, 3, 300, 4, 200);
    const done = (j: number) => rec(20 + j, 4, TOP, 5, 200, {page: 3, y: 500});
    const answers: Answer[] = Array.from({length: 11}, (_, i) => ({
      breaks: i === 0 ? [] : Array.from({length: i}, (_, j) => 20 + j),
      spans: [...Array.from({length: i}, (_, j) => done(j)), crossing(i)],
      ...(i === 10 ? {columns: 'bad' as const} : {}),
    }));
    answers.push({
      breaks: Array.from({length: 10}, (_, j) => 20 + j),
      spans: [...Array.from({length: 10}, (_, j) => done(j)), crossing(10)],
      columns: 'fits',
    });
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(answers);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(12);
    expect(written(host)).toBe(sources[11]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([30]);
  });

  it('(control) a region dropped as too long is not a late crosser: KEEP_TOO_LONG once, no break, no compile for it (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [tooLong(21)]},
      {breaks: [], spans: [cross(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(counts(report(host))).toEqual({KEEP_TOO_LONG: 1});
  });
});

describe('US-053 AC-23 items 1, 2, 4: a break taken out and a break added in one check', () => {
  // The passes of AC-22 (removed): region 21 pinned with an unneeded break;
  // the compile of the balancing (5th) then moves region 30 across a spread.
  const passes: Answer[] = [
    {breaks: [], spans: [crossing21, quiet(30, 52)]},
    {breaks: [21], spans: [withBreak21, quiet(30, 52)]},
    {breaks: [], spans: [crossing21, quiet(30, 52)]},
    {breaks: [21], spans: [withBreak21, quiet(30, 52)], columns: 'bad'},
    {
      breaks: [21],
      spans: [withBreak21, cross(30, 51)],
      columns: 'fits',
    },
  ];

  it('(control) without the late crosser the check is #116’s: one compile takes the unneeded break out (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes.slice(0, 4),
      {breaks: [21], spans: [withBreak21, quiet(30, 52)], columns: 'fits'},
      {breaks: [], spans: [withoutBreak21, quiet(30, 52)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });

  it('removed and added together (constructed): one compile takes 21 out and adds 30, and it is the result (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {breaks: [30], spans: [withoutBreak21, placed(30, 51)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(sources[5]).toBe(withKeepBreakBefore(sources[4] as string, [30]));
    expect(breaksOf(written(host) as string)).toEqual([30]);
    expect(pdf(host)).toEqual(PDF(6));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-20 item 8: the break of the late crosser, added in the first compile, leaves a page empty: reported at its line, not at the break taken out (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {
        breaks: [30],
        spans: [withoutBreak21, rec(30, 52, TOP, 53, 150, {page: 50, y: 530})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(counts(report(host))).toEqual({KEEP_PAGE_EMPTY: 1});
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([30]);
  });

  it('removed and added together, and the removed break’s region crosses without it: one more compile with exactly that break back and the late break (7 compiles); the page it leaves empty is reported (AC-20 item 8)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {breaks: [30], spans: [crossing21, placed(30, 51)]},
      {breaks: [21, 30], spans: [withBreak21, placed(30, 51)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(sources[6]).toBe(
      withKeepBreakBefore(sources[4] as string, [21, 30]),
    );
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(pdf(host)).toEqual(PDF(7));
    expect(counts(report(host))).toEqual({KEEP_PAGE_EMPTY: 1});
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([21]);
  });

  it('removed and added together, and a third region crosses in the first compile: it gets its break in the second (7 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes.slice(0, 3),
      {
        breaks: [21],
        spans: [withBreak21, quiet(30, 52), quiet(40, 62)],
        columns: 'bad',
      },
      {
        breaks: [21],
        spans: [withBreak21, cross(30, 51), rec(40, 61, 300, 61, 520)],
        columns: 'fits',
      },
      {breaks: [30], spans: [withoutBreak21, placed(30, 51), cross(40, 61)]},
      {
        breaks: [30, 40],
        spans: [withoutBreak21, placed(30, 51), placed(40, 61)],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(breaksOf(written(host) as string)).toEqual([30, 40]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });
});

describe('US-053 AC-23 item 5: a failing compile inside the check, and the skip', () => {
  const failed: Answer = {
    breaks: [],
    ok: false,
    kind: 'typst',
    error: 'the check compile failed',
  };

  it('item 5 (owner, G2 question 1): the first compile of the check fails: the layout from before stands, KEEP_RECOMPILE_FAILED with Typst’s message once, and KEEP_NOT_SETTLED for the late crosser of that layout (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {...failed, breaks: [21]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(report(host)).toContain('the check compile failed');
    expect(counts(report(host))).toEqual({
      KEEP_NOT_SETTLED: 1,
      KEEP_RECOMPILE_FAILED: 1,
    });
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });

  it('item 5 (owner, G2 question 1): the second compile of the check fails although the first succeeded: the layout from before the check stands (the late crosser as the balancing left it, not the first check compile), KEEP_RECOMPILE_FAILED once and KEEP_NOT_SETTLED for that layout’s late crosser only, not for the region the first compile’s break pushed (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 48)], columns: 'bad'},
      {
        breaks: [],
        spans: [cross(21), rec(30, 49, 300, 49, 520)],
        columns: 'fits',
      },
      {breaks: [21], spans: [placed(21), cross(30, 49)]},
      {...failed, breaks: [21, 30]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(counts(report(host))).toEqual({
      KEEP_NOT_SETTLED: 1,
      KEEP_RECOMPILE_FAILED: 1,
    });
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });

  it('(control) the check is skipped after a failed re-compile of the passes: KEEP_RECOMPILE_FAILED, the balanced compile written, no compile for a late crosser (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21), quiet(30, 48)], columns: 'bad'},
      {...failed, breaks: [21]},
      {breaks: [], spans: [cross(21), cross(30, 49)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(report(host)).toContain('KEEP_RECOMPILE_FAILED');
    expect(report(host)).not.toContain('KEEP_NOT_SETTLED');
  });
});

describe('US-053 AC-23 item 3 (owner, G2 question 2): a region whose break already stands and that crosses only after the later passes', () => {
  // No end-to-end input exists (G2 searched ~4,700 books: a break that the
  // passes decided is the region's own start, and the later passes did not
  // move one across); the cases are constructed. The region is not a late
  // crosser (its break stands), it did not cross in the passes' last compile:
  // KEEP_NOT_SETTLED at its opener line, no compile added for it.
  const late30 = (n = 30) => cross(n, 49);

  it('alone: no compile is added; the balanced compile is written; KEEP_NOT_SETTLED at its opener line, once (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
      {breaks: [21], spans: [tooLong(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(pdf(host)).toEqual(PDF(3));
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
    expect(report(host)).toContain(
      'The keep-together region from line 21 was moved by the column balancing or the footnote repair and could not be kept together; it may be split',
    );
  });

  it('(control) the same book with the region staying on its spread after the balancing: no compile, no warning (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
      {breaks: [21], spans: [placed(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('with a late crosser before it: the check compiles for the late crosser, and the region whose break stands, still across in that compile, warns (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), cross(30, 49)]},
      {breaks: [30], spans: [quiet(21), placed(30, 49)], columns: 'bad'},
      {
        breaks: [30],
        spans: [cross(21), tooLong(30, 51)],
        columns: 'fits',
      },
      {breaks: [21, 30], spans: [placed(21), tooLong(30, 51)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(sources[3]).toBe(
      withKeepBreakBefore(sources[2] as string, [21, 30]),
    );
    expect(written(host)).toBe(sources[3]);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([30]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('with a late crosser before it, and the check’s compile puts the region on its spread: no warning (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), cross(30, 49)]},
      {breaks: [30], spans: [quiet(21), placed(30, 49)], columns: 'bad'},
      {
        breaks: [30],
        spans: [cross(21), tooLong(30, 51)],
        columns: 'fits',
      },
      {breaks: [21, 30], spans: [placed(21), placed(30, 51)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[3]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('with an unneeded break (AC-20) taken out in the same check: the compile is made for that, the result is written (AC-20 item 4: nothing newly across because of it), and the region whose break stands still warns (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [crossing21, cross(30, 51)]},
      {breaks: [21, 30], spans: [withBreak21, placed(30, 51)]},
      {breaks: [30], spans: [crossing21, placed(30, 51)]},
      {
        breaks: [21, 30],
        spans: [withBreak21, placed(30, 51)],
        columns: 'bad',
      },
      {
        breaks: [21, 30],
        spans: [withBreak21, tooLong(30, 51)],
        columns: 'fits',
      },
      {breaks: [30], spans: [withoutBreak21, tooLong(30, 51)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[5]);
    expect(breaksOf(written(host) as string)).toEqual([30]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([30]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('two such regions warn once each, in ascending line order (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21), late30()]},
      {
        breaks: [21, 30],
        spans: [placed(21), placed(30, 49)],
        columns: 'bad',
      },
      {
        breaks: [21, 30],
        spans: [tooLong(21), tooLong(30, 49)],
        columns: 'fits',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21, 30]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 2});
  });

  it('without facing pages a pair whose break stands and that crosses after the balancing gets no extra compile and one warning (3 compiles, the balanced compile written; AC-24 item 4, #119)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [pairRecord(21, 43, 400, 44, 100)]},
      {
        breaks: [21],
        spans: [pairRecord(21, 44, TOP, 44, 200)],
        columns: 'bad',
      },
      {
        breaks: [21],
        spans: [pairRecord(21, 44, TOP, 45, 100)],
        columns: 'fits',
      },
    ]);
    await runExport(options(host, compiler, false));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('(control) after a failed re-compile of the passes the check is skipped, and so is the warning (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21), quiet(30, 48)], columns: 'bad'},
      {breaks: [21], ok: false, kind: 'typst', error: 'passes failed'},
      {breaks: [], spans: [cross(21), cross(30, 49)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(counts(report(host))).toEqual({KEEP_RECOMPILE_FAILED: 1});
  });
});

describe('US-053 AC-23 item 6, AC-24: single pages', () => {
  it('without facing pages a pair that the balancing pushes across a page gets its break and one more compile (3 compiles, the written .typ lists 21, no keep warning; AC-24 item 2, #119)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [pairRecord(21, 44, 100, 44, 300)], columns: 'bad'},
      {
        breaks: [],
        spans: [pairRecord(21, 43, 400, 44, 100)],
        columns: 'fits',
      },
      {breaks: [21], spans: [pairRecord(21, 44, TOP, 44, 200)]},
    ]);
    await runExport(options(host, compiler, false));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('(control) without facing pages a column region pushed into the next column gets no break and no compile (2 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [columnRecord(21, 44, 300, 44, 400)], columns: 'bad'},
      {
        breaks: [],
        spans: [{...columnRecord(21, 44, 480, 44, 120), endX: 220}],
        columns: 'fits',
      },
    ]);
    await runExport(options(host, compiler, false));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });
});

describe('US-053 AC-20 item 4, AC-23 items 3, 4 (G4, found by the mutation run): decisions of the check that no other test guarded', () => {
  // The first four compiles are the passes of AC-22 (21 pinned with an
  // unneeded break; 30 with its break); the balancing is the 4th and 5th.
  const passesOf = (balanced: Answer): Answer[] => [
    {breaks: [], spans: [crossing21, cross(30, 51), quiet(40, 62)]},
    {breaks: [21, 30], spans: [withBreak21, placed(30, 51), quiet(40, 62)]},
    {breaks: [30], spans: [crossing21, placed(30, 51), quiet(40, 62)]},
    {
      breaks: [21, 30],
      spans: [withBreak21, placed(30, 51), quiet(40, 62)],
      columns: 'bad',
    },
    balanced,
  ];

  it('AC-20 item 4 (no late crosser): the check takes an unneeded break out, the removal pushes another region across and its own break does not put it right: the layout from before the check stands, the empty page is reported (7 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passesOf({
        breaks: [21, 30],
        spans: [withBreak21, placed(30, 51), quiet(40, 62)],
        columns: 'fits',
      }),
      {breaks: [30], spans: [withoutBreak21, placed(30, 51), cross(40, 61)]},
      {
        breaks: [30, 40],
        spans: [withoutBreak21, placed(30, 51), tooLong(40, 61)],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(written(host)).toBe(sources[4]);
    expect(pdf(host)).toEqual(PDF(5));
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(counts(report(host))).toEqual({KEEP_PAGE_EMPTY: 1});
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([21]);
  });

  it('AC-23 item 3 with AC-20 item 4: a region whose break stands crosses after the balancing, an unneeded break is taken out and goes back: the second compile is the result, the region warns once (7 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passesOf({
        breaks: [21, 30],
        spans: [withBreak21, tooLong(30, 51), quiet(40, 62)],
        columns: 'fits',
      }),
      {breaks: [30], spans: [crossing21, tooLong(30, 51), quiet(40, 62)]},
      {breaks: [21, 30], spans: [withBreak21, tooLong(30, 51), quiet(40, 62)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(written(host)).toBe(sources[6]);
    expect(pdf(host)).toEqual(PDF(7));
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([30]);
    expect(counts(report(host))).toEqual({
      KEEP_NOT_SETTLED: 1,
      KEEP_PAGE_EMPTY: 1,
    });
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([21]);
  });

  it('AC-23 item 3: a region whose keep rule is dropped (KEEP_TOO_LONG) and that crosses after the balancing, though not in the passes’ last compile, gives no KEEP_NOT_SETTLED (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [tooLong(21)]},
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(counts(report(host))).toEqual({KEEP_TOO_LONG: 1});
  });

  it('AC-23 item 5: the second compile of the check fails: the written text is the layout from before, not the second compile’s source (4 compiles)', async () => {
    const host = new FakeHost();
    const failed: Answer = {
      breaks: [],
      ok: false,
      kind: 'typst',
      error: 'the check compile failed',
    };
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 48)], columns: 'bad'},
      {
        breaks: [],
        spans: [cross(21), rec(30, 49, 300, 49, 520)],
        columns: 'fits',
      },
      {breaks: [21], spans: [placed(21), cross(30, 49)]},
      {...failed, breaks: [21, 30]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
  });
});

describe('SCAR-020, SCAR-028: the constructed records of this file', () => {
  it('every record the scripted compiler served has the shape and the relations of a real one (tests/support/keep-books.ts `recordProblems`, checked against real compiles in tests/integration/us-053-keep-last-check-pdf.test.ts)', () => {
    expect(UNREAL).toEqual([]);
  });
});
