// US-053 AC-25 (owner, 2026-12-24, RPG Publisher #119, found at G4): the last
// check never prints text over text. The balancing (RPG Publisher US-018) gives
// a column stretch a fixed height; a break that the check adds or takes out
// changes what stands in the stretch afterwards, so the stretch can run past its
// block over the text below it. The layout the check is about to accept (after
// its first or its second compile) is tested with the balancing's own rule
// (`columnSegments`, `segmentFits`); if a balanced segment does not fit, the
// layout from before the check stands, as after a failing compile (AC-23 item
// 5): the PDF, the `.typ` and its breaks are those from before, no further
// compile is made, every region that crosses in that layout and did not cross in
// the passes' last compile warns KEEP_NOT_SETTLED with the neutral text, and
// there is no KEEP_RECOMPILE_FAILED (nothing failed).
//
// The scripted compiler (tests/support/keep-scripted.ts) serves the column
// records of each compile: `columns: 'bad'` is a segment that does not fit,
// `'fits'` one that does, none is a compile without column records. The
// balancing of the export (compiles before the check) ends on the first answer
// with `'fits'`; the check's compiles come after it. Records are constructed
// (SCAR-028: the integration file us-053-text-over-text-pdf.test.ts has real
// ones; `recordProblems` checks the shape, last test). Invented numbers only
// (SCAR-035). Red until #119 AC-25 is implemented: an AssertionError at the
// layout that is written; "(control)" tests pass today and must stay green.
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-25.
import {describe, expect, it} from 'vitest';
import {withKeepBreakBefore} from '../../src/core/compile';
import {runExport} from '../../src/plugin/run-export';
import {KEEP_TOP, keepRecord, pairRecord} from '../support/keep-books';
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
const NEUTRAL = (line: number) =>
  `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`;

/** Single pages: a pair whole on a page, crossing a page, with its break at the top of its page. */
const quiet = (line: number, page = 4) =>
  pairRecord(line, page, 100, page, 300);
const cross = (line: number, from = 4) =>
  pairRecord(line, from, 400, from + 1, 100);
const nearFoot = (line: number, page: number) =>
  pairRecord(line, page, 300, page, 520);
const placed = (line: number, page = 5) =>
  pairRecord(line, page, TOP, page, 200);
const single = (host: FakeHost, compiler: Parameters<typeof options>[1]) =>
  options(host, compiler, false);

/** Facing pages: a region of the text on one spread, crossing a spread, with its break. */
const fquiet = (line: number, page = 20) =>
  keepRecord(line, page, 100, page, 200);
const fcross = (line: number, from = 3) =>
  keepRecord(line, from, 400, from + 1, 100);
const fplaced = (line: number, pre = 3) =>
  keepRecord(line, pre + 1, TOP, pre + 1, 200, {page: pre, y: 500});
const withBreak21 = keepRecord(21, 46, TOP, 46, 357.7, {page: 44, y: 357.5});
const withoutBreak21 = keepRecord(21, 44, 369.5, 45, 194.29, {
  page: 44,
  y: 369.5,
});
const crossing21 = keepRecord(21, 43, 400, 44, 100);

describe('US-053 AC-25 items 1 to 3: the first compile of the check does not fit', () => {
  it('single pages: a late pair’s break is not accepted when its stretch no longer fits; the layout from before stands — the balanced compile, no break — and the pair warns (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(sources[2]).toBe(withKeepBreakBefore(sources[1] as string, [21]));
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(NEUTRAL(21));
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('facing pages: the same (a region of the text crossing a spread after the balancing; 3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [fquiet(21)], columns: 'bad'},
      {breaks: [], spans: [fcross(21)], columns: 'fits'},
      {breaks: [21], spans: [fplaced(21)], columns: 'bad'},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(report(host)).toContain(NEUTRAL(21));
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('item 4: another region whose break the same check would have added stays as it was and is warned too (two late pairs, 3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 7)], columns: 'bad'},
      {breaks: [], spans: [cross(21), cross(30, 7)], columns: 'fits'},
      {
        breaks: [21, 30],
        spans: [placed(21), placed(30, 8)],
        columns: 'bad',
      },
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(written(host)).toBe(sources[1]);
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21, 30]);
  });

  it('item 3: a pair that does not cross in the layout that stands is not warned: only what crosses there (a pair that crossed already when the passes ended keeps its own warning from the passes, not the check’s)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 7)], columns: 'bad'},
      {breaks: [], spans: [cross(21), quiet(30, 7)], columns: 'fits'},
      {
        breaks: [21],
        spans: [placed(21), quiet(30, 7)],
        columns: 'bad',
      },
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
  });
});

describe('US-053 AC-25 items 1, 2: the second compile of the check', () => {
  it('the second compile does not fit: the layout from before the check stands (not the first compile), 4 compiles, the pair that crosses there warns, no more compile', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 6)], columns: 'bad'},
      {breaks: [], spans: [cross(21), nearFoot(30, 6)], columns: 'fits'},
      {breaks: [21], spans: [placed(21), cross(30, 6)], columns: 'fits'},
      {
        breaks: [21, 30],
        spans: [placed(21), placed(30, 7)],
        columns: 'bad',
      },
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[1]);
    expect(pdf(host)).toEqual(PDF(2));
    expect(breaksOf(written(host) as string)).toEqual([]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([21]);
    expect(counts(report(host))).toEqual({KEEP_NOT_SETTLED: 1});
  });

  it('the first compile does not fit but the second is needed and fits: the second is accepted, nothing is warned (4 compiles; the intermediate compile is not tested)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21), quiet(30, 6)], columns: 'bad'},
      {breaks: [], spans: [cross(21), nearFoot(30, 6)], columns: 'fits'},
      {breaks: [21], spans: [placed(21), cross(30, 6)], columns: 'bad'},
      {
        breaks: [21, 30],
        spans: [placed(21), placed(30, 7)],
        columns: 'fits',
      },
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('(control) a second compile that fits and still crosses is accepted and warned as before: the layout stands (4 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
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
        columns: 'fits',
      },
      {
        breaks: [21, 30],
        spans: [placed(21), placed(30, 7), cross(40, 8)],
        columns: 'fits',
      },
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(4);
    expect(written(host)).toBe(sources[3]);
    expect(linesOf(report(host), 'KEEP_NOT_SETTLED')).toEqual([40]);
  });
});

describe('US-053 AC-25 item 3: the removal of an unneeded break (AC-20) alone', () => {
  // The passes of AC-22: region 21 pinned with an unneeded break, 30 with its
  // break; the balancing is the 4th and 5th compile.
  const passesOf = (balanced: Answer): Answer[] => [
    {breaks: [], spans: [crossing21, fcross(30, 51), fquiet(40, 62)]},
    {
      breaks: [21, 30],
      spans: [withBreak21, fplaced(30, 51), fquiet(40, 62)],
    },
    {
      breaks: [30],
      spans: [crossing21, fplaced(30, 51), fquiet(40, 62)],
    },
    {
      breaks: [21, 30],
      spans: [withBreak21, fplaced(30, 51), fquiet(40, 62)],
      columns: 'bad',
    },
    balanced,
  ];
  const balanced: Answer = {
    breaks: [21, 30],
    spans: [withBreak21, fplaced(30, 51), fquiet(40, 62)],
    columns: 'fits',
  };

  it('the compile that takes the unneeded break out does not fit: the layout from before stands with the break in it, only its empty page is reported (AC-20 item 8), no further compile (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passesOf(balanced),
      {
        breaks: [30],
        spans: [withoutBreak21, fplaced(30, 51), fquiet(40, 62)],
        columns: 'bad',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[4]);
    expect(pdf(host)).toEqual(PDF(5));
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(counts(report(host))).toEqual({KEEP_PAGE_EMPTY: 1});
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([21]);
  });

  it('(control) the same compile with a segment that fits is accepted: the break is out (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passesOf(balanced),
      {
        breaks: [30],
        spans: [withoutBreak21, fplaced(30, 51), fquiet(40, 62)],
        columns: 'fits',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[5]);
    expect(breaksOf(written(host) as string)).toEqual([30]);
  });

  it('the compile that takes the break out and the one that puts it back (a second compile): the second does not fit, the layout from before stands, its empty page is reported (AC-20 item 8) (7 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passesOf(balanced),
      {
        breaks: [30],
        spans: [crossing21, fplaced(30, 51), fquiet(40, 62)],
        columns: 'fits',
      },
      {
        breaks: [21, 30],
        spans: [withBreak21, fplaced(30, 51), fquiet(40, 62)],
        columns: 'bad',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(written(host)).toBe(sources[4]);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(counts(report(host))).toEqual({KEEP_PAGE_EMPTY: 1});
    expect(linesOf(report(host), 'KEEP_PAGE_EMPTY')).toEqual([21]);
  });
});

describe('US-053 AC-25 items 1, 5: a compile without column records, and what is not touched', () => {
  it('(control) a check compile with no column records has nothing to test: it is accepted (3 compiles, the break stands)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {breaks: [21], spans: [placed(21)]},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(written(host)).toBe(sources[2]);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('(control) a check compile whose segments fit is accepted (3 compiles, the break stands, no warning)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {breaks: [21], spans: [placed(21)], columns: 'fits'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(written(host)).toBe(sources[2]);
    expect(breaksOf(written(host) as string)).toEqual([21]);
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('the rule is no failure: no KEEP_RECOMPILE_FAILED, and the written .typ is the layout from before, not a text with the check’s breaks', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [quiet(21)], columns: 'bad'},
      {breaks: [], spans: [cross(21)], columns: 'fits'},
      {breaks: [21], spans: [placed(21)], columns: 'bad'},
    ]);
    await runExport(single(host, compiler));
    expect(wrong).toEqual([]);
    expect(report(host)).not.toContain('KEEP_RECOMPILE_FAILED');
    expect(written(host)).not.toBe(sources[2]);
  });
});

describe('SCAR-028: the constructed records of this file', () => {
  it('(control) every record the scripted compiler served has the shape and the relations of a real one', () => {
    expect(UNREAL).toEqual([]);
  });
});
