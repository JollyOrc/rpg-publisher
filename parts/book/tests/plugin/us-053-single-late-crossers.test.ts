// US-053 AC-24 (owner D1, 2026-12-24, RPG Publisher #119) in the plugin: on
// single pages the last check of AC-20/AC-23 also runs for late crossers — a
// pair of RPG Publisher US-017 (`keepWithPrevious`) or a column region
// (US-018 D2) that the column balancing or the footnote repair pushed across a
// page (or its column) after the keep passes ended. A late crosser that is a
// pair gets its break in one compile (`#pagebreak(weak: true)`, inside a column
// stretch `#colbreak(weak: true)`; the break list is the same line of the
// source), a pair pushed on by that break gets one in a second compile, a
// column region gets no break and no compile; whatever still crosses warns
// KEEP_NOT_SETTLED with the neutral text of owner D2; at most 2 compiles, once,
// no loop; skipped after a failed re-compile of the passes; a failing compile
// keeps the layout from before the check.
//
// A scripted compiler (tests/support/keep-scripted.ts) as in
// tests/plugin/us-053-late-crossers.test.ts (#117), with column balancing
// records so that a compile of the balancing comes between the passes and the
// check. SCAR-032: this file is where the states that no real book reaches are
// tested — a failing first or second compile of the check, a pair pushed on
// twice, the check skipped after failed passes, a pair whose break stands and
// that crosses only after the balancing, a column region pushed by a pair's
// break; the real compiler reaches a late crosser pair after each later pass, a
// pair pushed on, a pair that its break does not settle and a column region
// (tests/integration/us-053-single-late-crossers-pdf.test.ts, with the search
// that found them). The footnote repair and the column balancing lead to the
// same place in `runExport` (the layout it is about to write); the scripted
// compiler stands for either, and the end-to-end file has both.
//
// SCAR-028: the records are constructed (`pairRecord`, `columnRecord`,
// tests/support/keep-books.ts, whose shape the integration tests check
// against real compiles); the scripted compiler refuses a record that no real
// compile gives (last test). Invented numbers only (SCAR-035).
//
// Red until #119 is implemented: every test that expects the check's compile or
// the warning fails with an AssertionError. "(control)" tests describe what
// must stay as it is: they pass today and must stay green.
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-24.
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

/** A pair whole on page `page` (single pages: the page is the unit). */
const quiet = (line: number, page = 4) =>
  pairRecord(line, page, 100, page, 300);
/** A pair crossing a page: `from` → `from + 1`. */
const cross = (line: number, from = 4) =>
  pairRecord(line, from, 400, from + 1, 100);
/** A pair on one page whose bottom is at `endY`: the next break pushes it over the foot. */
const nearFoot = (line: number, page: number) =>
  pairRecord(line, page, 300, page, 520);
/** A pair with its break: at the top of its page. */
const placed = (line: number, page = 5) =>
  pairRecord(line, page, TOP, page, 200);

/** A column region in its column. */
const colQuiet = (line: number, page = 4) =>
  columnRecord(line, page, 300, page, 400);
/** … pushed into the next column. */
const colCross = (line: number, page = 4) => ({
  ...columnRecord(line, page, 480, page, 120),
  endX: 220,
});
/** … in its column again (the compile a break of a pair gave). */
const colNearFoot = (line: number, page = 4) =>
  columnRecord(line, page, 400, page, 520);

/** The balancing compile, answering `columns: 'bad'` and then `'fits'`. */
const script = (...answers: Answer[]): Answer[] => answers;
const failed: Answer = {
  breaks: [],
  ok: false,
  kind: 'typst',
  error: 'the check compile failed',
};
const single = (host: FakeHost, compiler: Parameters<typeof options>[1]) =>
  options(host, compiler, false);
const NEUTRAL = (line: number) =>
  `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`;
const NOT_SETTLED = /\| KEEP_NOT_SETTLED \|/;

describe('US-053 AC-24 items 1, 2: a pair that the later pass pushed across a page gets its break in one compile', () => {
  it('(control) nothing to do: pairs and a column region that all stay on their page make no compile for the check, the balanced compile is written, no warning (2 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), colQuiet(30)], columns: 'bad'},
      {breaks: [], spans: [quiet(21), colQuiet(30)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('item 2: the pair that crosses after the balancing gets its break; one compile is made for it, of the source of the balanced compile with the break added, and its result is written (3 compiles, no warning)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21)], columns: 'bad'},
        {breaks: [], spans: [cross(21)], columns: 'fits'},
        {breaks: [21], spans: [placed(21)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(sources[2]).toBe(withKeepBreakBefore(sources[1] as string, [21]));
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(written(host)).toBe(sources[2]);
    expect(pdf(host)).toEqual(PDF(3));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('item 2: two late pairs get their breaks in the same compile (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21), quiet(30, 7)], columns: 'bad'},
        {breaks: [], spans: [cross(21), cross(30, 7)], columns: 'fits'},
        {breaks: [21, 30], spans: [placed(21), placed(30, 8)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('item 2: only the pair that crosses gets a break; the quiet one before it keeps none (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(9, 3), quiet(21)], columns: 'bad'},
        {breaks: [], spans: [quiet(9, 3), cross(21)], columns: 'fits'},
        {breaks: [21], spans: [quiet(9, 3), placed(21)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('item 2: a break the passes gave stands next to the new one: the compile of the check has both (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [cross(9, 3), quiet(21, 6)]},
        {breaks: [9], spans: [placed(9, 4), quiet(21, 6)], columns: 'bad'},
        {breaks: [9], spans: [placed(9, 4), cross(21, 6)], columns: 'fits'},
        {breaks: [9, 21], spans: [placed(9, 4), placed(21, 7)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(breaksOf(written(host) as string)).toEqual([9, 21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('item 2 (the facing-pages rule is not used): a pair crossing from an even page to the next, (2 → 3), crosses a page on single pages and gets its break (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21, 2)], columns: 'bad'},
        {breaks: [], spans: [cross(21, 2)], columns: 'fits'},
        {breaks: [21], spans: [placed(21, 3)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });
});

describe('US-053 AC-24 item 2: a pair pushed on by the added breaks gets its break in a second compile', () => {
  it('pushed on (constructed): the first break pushes the second pair across; the second compile adds its break and is the result (4 compiles, no warning)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21), quiet(30, 6)], columns: 'bad'},
        {breaks: [], spans: [cross(21), nearFoot(30, 6)], columns: 'fits'},
        {breaks: [21], spans: [placed(21), cross(30, 6)]},
        {breaks: [21, 30], spans: [placed(21), placed(30, 7)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(sources[3]).toBe(
      withKeepBreakBefore(sources[1] as string, [21, 30]),
    );
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('pushed on twice: still at most two compiles, no third; the pair still crossing in the result warns KEEP_NOT_SETTLED at its opener line with the neutral text and stays as compiled (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {
          breaks: [],
          spans: [quiet(21), quiet(30, 6), quiet(40, 8)],
          columns: 'bad',
        },
        {
          breaks: [],
          spans: [cross(21), nearFoot(30, 6), quiet(40, 8)],
          columns: 'fits',
        },
        {
          breaks: [21],
          spans: [placed(21), cross(30, 6), nearFoot(40, 8)],
        },
        {
          breaks: [21, 30],
          spans: [placed(21), placed(30, 7), cross(40, 8)],
        },
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([40]);
    expect(report(host)).toContain(NEUTRAL(40));
  });
});

describe('US-053 AC-24 item 3: a column region gets no break and no compile', () => {
  it('alone: no compile is added, the balanced compile is written, KEEP_NOT_SETTLED at its opener line with the neutral text, once (2 compiles, empty break list)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [colQuiet(21)], columns: 'bad'},
      {breaks: [], spans: [colCross(21)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(NEUTRAL(21));
  });

  it('a column region pushed onto the next page, or over the page foot, warns the same (2 compiles each)', async () => {
    for (const pushed of [
      columnRecord(21, 4, 480, 5, 120),
      {...columnRecord(21, 4, 463, 4, 567), over: true},
    ]) {
      const host = new FakeHost();
      const {compiler, sources, wrong} = scripted([
        {breaks: [], spans: [colQuiet(21)], columns: 'bad'},
        {breaks: [], spans: [pushed], columns: 'fits'},
      ]);
      await runExport(single(host, compiler));
      expect(wrong).toEqual([]);
      expect(sources).toHaveLength(2);
      expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    }
  });

  it('with a late pair: the compile is made for the pair only, its break only is added; the column region, still crossing in that compile, warns, and the compile is the result (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [colQuiet(21), quiet(30, 6)], columns: 'bad'},
        {breaks: [], spans: [colCross(21), cross(30, 6)], columns: 'fits'},
        {breaks: [30], spans: [colCross(21), placed(30, 7)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(sources[2]).toBe(withKeepBreakBefore(sources[1] as string, [30]));
    expect(breaksOf(written(host) as string)).toEqual([30]);
    expect(written(host)).toBe(sources[2]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });

  it('with a late pair, and the pair’s break puts the column region in its column: no warning (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [colQuiet(21), quiet(30, 6)], columns: 'bad'},
        {breaks: [], spans: [colCross(21), cross(30, 6)], columns: 'fits'},
        {breaks: [30], spans: [colQuiet(21), placed(30, 7)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('the pair’s break pushes a column region across (no break to give it): no second compile, the compile is the result, the region warns (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21), colQuiet(30, 6)], columns: 'bad'},
        {breaks: [], spans: [cross(21), colNearFoot(30, 6)], columns: 'fits'},
        {breaks: [21], spans: [placed(21), colCross(30, 6)]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(written(host)).toBe(sources[2]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([30]);
  });
});

describe('US-053 AC-24 item 4: a late crosser never ends the export silently', () => {
  it('a pair whose break does not settle it (it crosses with its break, a column stretch pair that runs into the next column on its new page): one compile, KEEP_NOT_SETTLED at its opener line, the layout with the break stays (3 compiles)', async () => {
    const host = new FakeHost();
    // A pair inside a column stretch (measured in a real compile, G2: `column:
    // true` with the x of its start and end): on its new page it runs on into
    // the next column.
    const stillCrossing = {
      ...pairRecord(21, 5, TOP, 5, 150),
      column: true,
      startX: 65.2,
      endX: 232.4,
    };
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [quiet(21)], columns: 'bad'},
        {breaks: [], spans: [cross(21)], columns: 'fits'},
        {breaks: [21], spans: [stillCrossing]},
      ),
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(written(host)).toBe(sources[2]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(NEUTRAL(21));
  });

  it('a pair whose break already stands and that crosses only after the later pass warns, with no compile added for it (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
      {breaks: [21], spans: [cross(21, 5)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });

  it('(control) a pair that crosses although its break stands is dropped as too long by the passes and is never a late crosser: KEEP_TOO_LONG once, no break, nothing from the check (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [cross(21)]},
      {breaks: [], spans: [cross(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(counts(report(host))).toEqual({KEEP_TOO_LONG: 1});
    expect(breaksOf(written(host) as string)).toEqual([]);
  });
});

describe('US-053 AC-24 item 5: a failing compile inside the check, and the skip', () => {
  it('the first compile of the check fails: the layout from before stands, KEEP_RECOMPILE_FAILED with Typst’s message once, and KEEP_NOT_SETTLED for the pair of that layout (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {...failed, breaks: [21]},
    ]);
    await runExport(single(host, compiler));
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

  it('the second compile of the check fails although the first succeeded: the layout from before the check stands, KEEP_RECOMPILE_FAILED once and KEEP_NOT_SETTLED for that layout’s late pair only, not for the pair the first compile’s break pushed (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 6)], columns: 'bad'},
      {breaks: [], spans: [cross(21), nearFoot(30, 6)], columns: 'fits'},
      {breaks: [21], spans: [placed(21), cross(30, 6)]},
      {...failed, breaks: [21, 30]},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(counts(report(host))).toEqual({
      KEEP_NOT_SETTLED: 1,
      KEEP_RECOMPILE_FAILED: 1,
    });
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });

  it('a column region and a pair in the layout from before a failing check: both warn, in ascending line order (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [colQuiet(21), quiet(30, 6)], columns: 'bad'},
      {breaks: [], spans: [colCross(21), cross(30, 6)], columns: 'fits'},
      {...failed, breaks: [30]},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[1]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21, 30]);
    expect(counts(report(host)).KEEP_RECOMPILE_FAILED).toBe(1);
  });

  it('(control) the check is skipped after a failed re-compile of the passes: KEEP_RECOMPILE_FAILED, the balanced compile written, no compile for a late pair and no KEEP_NOT_SETTLED (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21), quiet(30, 6)], columns: 'bad'},
      {...failed, breaks: [21]},
      {breaks: [], spans: [cross(21), cross(30, 6)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[2]);
    expect(report(host)).toContain('KEEP_RECOMPILE_FAILED');
    expect(report(host)).not.toContain('KEEP_NOT_SETTLED');
  });
});

describe('US-053 AC-24 item 6: what is not touched', () => {
  it('(control) a region of the text on single pages is one unbreakable block: a record that says it crosses after the balancing (it cannot happen) gets no break and no compile', async () => {
    const host = new FakeHost();
    const text = (line: number, page: number, endPage: number) =>
      keepRecord(line, page, 400, endPage, 100, null, {spread: false});
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [text(21, 4, 4)], columns: 'bad'},
        {breaks: [], spans: [text(21, 4, 5)], columns: 'fits'},
      ),
      {deliberate: true},
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(report(host)).not.toMatch(NOT_SETTLED);
  });

  it('(control) the removal of unneeded breaks stays on facing pages: a pair’s break that stands on single pages is never taken out (3 compiles, the break stays)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
      {breaks: [21], spans: [placed(21)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('(control) an export that has no later pass and no late crosser: the passes’ compiles only, as before (2 compiles for one pair break)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [cross(21)]},
      {breaks: [21], spans: [placed(21)]},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });
});

describe('US-053 AC-24 item 4, AC-23 item 3 (owner D2): the neutral text on facing pages too', () => {
  it('a late crosser of facing pages that its break does not settle warns with the neutral text, not “kept on one spread” (3 compiles)', async () => {
    const host = new FakeHost();
    const region = (
      line: number,
      start: number,
      startY: number,
      end: number,
      endY: number,
      pre?: {page: number; y: number},
    ) => keepRecord(line, start, startY, end, endY, pre);
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [region(21, 20, 100, 20, 200)], columns: 'bad'},
      {breaks: [], spans: [region(21, 3, 400, 4, 100)], columns: 'fits'},
      {
        breaks: [21],
        spans: [region(21, 4, TOP, 6, 100, {page: 3, y: 400})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(NEUTRAL(21));
    expect(report(host)).not.toContain('could not be kept on one spread');
  });

  it('(control) the passes’ own KEEP_NOT_SETTLED keeps its text (“within 10 passes”): AC-24 changes the check’s text only', async () => {
    const text = await import('../../src/core/compile');
    expect(text.keepNotSettledWarning(21).message).toBe(
      'The keep-together region from line 21 could not be placed within 10 passes; it may be split',
    );
  });
});

describe('US-053 AC-24 item 6 (G4, found by the mutation run): a decision of the shell that no other test guarded', () => {
  it('a region of the text that crosses a page and a spread alike in the layout written is never warned on single pages (2 compiles, no keep row)', async () => {
    const host = new FakeHost();
    const text = (line: number, page: number, endPage: number) =>
      keepRecord(line, page, 400, endPage, 100, null, {spread: false});
    const {compiler, sources, wrong} = scripted(
      script(
        {breaks: [], spans: [text(21, 5, 5)], columns: 'bad'},
        {breaks: [], spans: [text(21, 5, 6)], columns: 'fits'},
      ),
      {deliberate: true},
    );
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });
});

describe('SCAR-020, SCAR-028: the constructed records of this file', () => {
  it('(control, SCAR-028) every record the scripted compiler served has the shape and the relations of a real one (tests/support/keep-books.ts `recordProblems`, checked against real compiles in tests/integration/us-053-single-late-crossers-pdf.test.ts)', () => {
    expect(UNREAL).toEqual([]);
  });
});
