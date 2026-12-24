// US-053 AC-23 (RPG Publisher #117, amendment 2026-12-23): the decision of the
// last check about a "late crosser", as a pure function (SCAR-031: decisions
// live in core, where a test reaches them). A late crosser is a region that
// crosses in the layout the export is about to write — by the rule of its kind
// (`keepNewlyCrossing`/`keepPass`: a spread for a region of the text, a page
// for a pair of RPG Publisher US-017, a page or its column for a column
// region, US-018 D2) — that did **not** cross in the last compile of the
// passes, has no forced break standing and is not dropped.
//
// The function the code step adds is named here, as this test reads it:
//
//   keepLateCrossers(before, after, breaks, dropped, facingPages): number[]
//
// `before` = the spans of the passes' last compile, `after` = the spans of the
// layout about to be written, `breaks` = the forced breaks standing, `dropped`
// = the regions whose keep rule is dropped. It returns the opener lines in
// ascending order; without facing pages it returns none (the check does not
// run there, AC-23 item 6; owner Q1). It is looked up by name at run time, so
// that the whole file is red at an assertion — "keepLateCrossers is exported
// by core/compile" — and not at an import (the way the G2 tests of #116 and
// #118 name what the code step will add). If the code step names it
// differently, the name is the only thing to change here.
//
// G3 (2026-12-23) adds the second decision of the check as a pure function too
// (SCAR-031: the shell must only run compiles):
//
//   keepCheckSplit(passes, checked, first, unneeded, dropped, facingPages)
//     : {back: number[]; pushed: number[]; rest: number[]}
//
// The regions that cross in the check's first compile (`checked`) and did not
// cross in the passes' last compile (`passes`) — `keepNewlyCrossing` — split by
// what the check does with them (AC-23 items 2, 3; AC-20 item 4): `back` the
// regions whose unneeded break the check took out (`unneeded`) and that cross
// without it: the break goes back; `pushed` those with no break in `first`
// (the break list of that compile) that the added breaks pushed across: they
// get theirs; `rest` those that cross although their break stands in `first`
// (standing before, or added by the check, which did not help): they warn
// KEEP_NOT_SETTLED. Ascending order in each; without facing pages all three
// are empty. Looked up by name, as `keepLateCrossers`.
//
// The tests named "(control)" pass today: they pin the helper this one is
// built on (`keepNewlyCrossing`, #116) for the kinds of region AC-23 names.
// Records come from `keepRecord`, `pairRecord` and `columnRecord`
// (tests/support/keep-books.ts), whose shape is checked against real compiles
// by the integration test of #116. Invented numbers only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-23.
import {describe, expect, it} from 'vitest';
import {keepNewlyCrossing} from '../../src/core/compile';
import {
  columnRecord,
  keepRecord,
  pairRecord,
  type RecordedSpan,
} from '../support/keep-books';

type LateFn = (
  before: readonly unknown[],
  after: readonly unknown[],
  breaks: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
) => number[];

/** The function under test, by name; the assertion is the first thing every test does. */
async function lateCrossers(): Promise<LateFn> {
  const core = (await import('../../src/core/compile')) as Record<
    string,
    unknown
  >;
  expect(
    typeof core.keepLateCrossers,
    'keepLateCrossers (the late crossers of AC-23) is exported by core/compile',
  ).toBe('function');
  return core.keepLateCrossers as LateFn;
}

/** A region of the text on facing pages: on one spread. */
const quiet = (line: number): RecordedSpan =>
  keepRecord(line, 20, 100, 20, 200);
/** … crossing a spread (3 → 4), no break. */
const crosses = (line: number): RecordedSpan =>
  keepRecord(line, 3, 400, 4, 100);
/** … on one spread with its break standing. */
const placed = (line: number): RecordedSpan =>
  keepRecord(line, 4, 65.2, 4, 200, {page: 3, y: 500});

describe('US-053 AC-23: the late crossers of a layout', () => {
  it('a region crossing a spread after the later pass, not crossing in the passes’ last compile, with no break and not dropped, is a late crosser', async () => {
    const late = await lateCrossers();
    expect(late([quiet(21)], [crosses(21)], [], [], true)).toEqual([21]);
  });

  it('several, in ascending line order whatever the order of the records', async () => {
    const late = await lateCrossers();
    expect(
      late(
        [quiet(40), quiet(21), quiet(30)],
        [crosses(40), crosses(21), quiet(30)],
        [],
        [],
        true,
      ),
    ).toEqual([21, 40]);
  });

  it('a region that crossed in the passes’ last compile is not a late crosser (it has its break, or warned KEEP_NOT_SETTLED or KEEP_TOO_LONG there)', async () => {
    const late = await lateCrossers();
    expect(late([crosses(21)], [crosses(21)], [], [], true)).toEqual([]);
  });

  it('a region with its break standing is not a late crosser, nor is one whose keep rule is dropped', async () => {
    const late = await lateCrossers();
    expect(late([quiet(21)], [crosses(21)], [21], [], true)).toEqual([]);
    expect(late([quiet(21)], [crosses(21)], [], [21], true)).toEqual([]);
    expect(
      late([quiet(21), quiet(30)], [crosses(21), crosses(30)], [30], [], true),
    ).toEqual([21]);
  });

  it('spreads by AC-7: (2 → 3) is one spread and no crossing, (3 → 4) and (1 → 2) cross', async () => {
    const late = await lateCrossers();
    const span = (line: number, start: number, end: number) =>
      keepRecord(line, start, 300, end, 100);
    expect(
      late(
        [span(1, 2, 2), span(2, 2, 2), span(3, 1, 1)],
        [span(1, 2, 3), span(2, 3, 4), span(3, 1, 2)],
        [],
        [],
        true,
      ),
    ).toEqual([2, 3]);
  });

  it('a region taller than a page that the later pass moved (`over`) is a late crosser', async () => {
    const late = await lateCrossers();
    expect(
      late(
        [quiet(21)],
        [{...keepRecord(21, 20, 100, 20, 540), over: true}],
        [],
        [],
        true,
      ),
    ).toEqual([21]);
  });

  it('a pair (RPG Publisher US-017) crosses a page, not a spread: (43 → 44) is a late crosser on facing pages, (44 → 44) and the right-hand page of a spread are not', async () => {
    const late = await lateCrossers();
    expect(
      late(
        [pairRecord(21, 44, 100, 44, 300), pairRecord(30, 45, 100, 45, 300)],
        [pairRecord(21, 43, 400, 44, 100), pairRecord(30, 45, 400, 45, 520)],
        [],
        [],
        true,
      ),
    ).toEqual([21]);
  });

  it('a column region (US-018 D2) crosses a page or its column: the end right of the start (more than 10 pt) or on a later page is a late crosser, the same x on one page is not', async () => {
    const late = await lateCrossers();
    const pushedRight = {...columnRecord(21, 44, 480, 44, 120), endX: 220};
    const stays = columnRecord(30, 44, 300, 44, 400);
    expect(
      late(
        [
          columnRecord(21, 44, 300, 44, 400),
          columnRecord(30, 44, 300, 44, 400),
        ],
        [pushedRight, stays],
        [],
        [],
        true,
      ),
    ).toEqual([21]);
    expect(
      late(
        [columnRecord(21, 44, 300, 44, 400)],
        [columnRecord(21, 43, 480, 44, 120)],
        [],
        [],
        true,
      ),
    ).toEqual([21]);
  });

  it('without facing pages only the pair is one: the text region’s record next to it is never one (AC-24 item 1, #119)', async () => {
    const late = await lateCrossers();
    expect(
      late(
        [pairRecord(21, 44, 100, 44, 300), quiet(30)],
        [
          pairRecord(21, 43, 400, 44, 100),
          keepRecord(30, 3, 400, 4, 100, null),
        ],
        [],
        [],
        false,
      ),
    ).toEqual([21]);
  });

  it('nothing to do: the same layout, or a region that moved onto its break, gives none', async () => {
    const late = await lateCrossers();
    expect(
      late([quiet(21), quiet(30)], [quiet(21), quiet(30)], [], [], true),
    ).toEqual([]);
    expect(late([crosses(21)], [placed(21)], [21], [], true)).toEqual([]);
    expect(late([], [], [], [], true)).toEqual([]);
  });

  it('records that are not whole (no line, start or end) are never a late crosser', async () => {
    const late = await lateCrossers();
    expect(
      late(
        [quiet(21)],
        [{line: 21, start: 3}, {start: 3, end: 4}, {line: 21}],
        [],
        [],
        true,
      ),
    ).toEqual([]);
  });

  it('it changes none of its inputs (a lookup that reports, SCAR-038, is not what the check wants)', async () => {
    const late = await lateCrossers();
    const before = [quiet(21)];
    const after = [crosses(21)];
    const breaks = [5];
    const dropped = [6];
    const copy = JSON.stringify([before, after, breaks, dropped]);
    late(before, after, breaks, dropped, true);
    expect(JSON.stringify([before, after, breaks, dropped])).toBe(copy);
  });
});

type SplitFn = (
  passes: readonly unknown[],
  checked: readonly unknown[],
  first: readonly number[],
  unneeded: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
) => {back: number[]; pushed: number[]; rest: number[]};

async function splitFn(): Promise<SplitFn> {
  const core = (await import('../../src/core/compile')) as Record<
    string,
    unknown
  >;
  expect(
    typeof core.keepCheckSplit,
    'keepCheckSplit (the split of the check’s first compile, AC-23 items 2 and 3) is exported by core/compile',
  ).toBe('function');
  return core.keepCheckSplit as SplitFn;
}

describe('US-053 AC-23 items 2, 3 and AC-20 item 4: what the check does with the regions crossing in its first compile', () => {
  it('a region whose unneeded break the check took out and that crosses without it goes `back`', async () => {
    const split = await splitFn();
    expect(split([quiet(21)], [crosses(21)], [], [21], [], true)).toEqual({
      back: [21],
      pushed: [],
      rest: [],
    });
  });

  it('a region with no break in the first compile that the added breaks pushed across is `pushed`', async () => {
    const split = await splitFn();
    expect(
      split(
        [quiet(21), quiet(30)],
        [placed(21), crosses(30)],
        [21],
        [],
        [],
        true,
      ),
    ).toEqual({back: [], pushed: [30], rest: []});
  });

  it('a region that crosses although its break stands in the first compile is `rest`, whether the break stood before or the check added it (it warns KEEP_NOT_SETTLED)', async () => {
    const split = await splitFn();
    const long = keepRecord(21, 4, 65.2, 6, 100, {page: 3, y: 400});
    expect(split([placed(21)], [long], [21], [], [], true)).toEqual({
      back: [],
      pushed: [],
      rest: [21],
    });
    expect(split([quiet(21)], [long], [21], [], [], true)).toEqual({
      back: [],
      pushed: [],
      rest: [21],
    });
  });

  it('the three at once, each ascending and disjoint', async () => {
    const split = await splitFn();
    const long = (line: number) =>
      keepRecord(line, 4, 65.2, 6, 100, {page: 3, y: 400});
    expect(
      split(
        [quiet(40), quiet(21), quiet(30), quiet(50), quiet(60)],
        [crosses(40), crosses(21), long(30), crosses(50), quiet(60)],
        [30],
        [21, 50],
        [],
        true,
      ),
    ).toEqual({back: [21, 50], pushed: [40], rest: [30]});
  });

  it('a region that crossed in the passes’ last compile, or whose keep rule is dropped, is in none', async () => {
    const split = await splitFn();
    expect(split([crosses(21)], [crosses(21)], [], [], [], true)).toEqual({
      back: [],
      pushed: [],
      rest: [],
    });
    expect(split([quiet(21)], [crosses(21)], [], [], [21], true)).toEqual({
      back: [],
      pushed: [],
      rest: [],
    });
  });

  it('without facing pages the pair is pushed, nothing goes back or rests (AC-24 item 2, #119)', async () => {
    const split = await splitFn();
    expect(
      split(
        [pairRecord(21, 44, 100, 44, 300)],
        [pairRecord(21, 43, 400, 44, 100)],
        [],
        [],
        [],
        false,
      ),
    ).toEqual({back: [], pushed: [21], rest: []});
  });

  it('it changes none of its inputs', async () => {
    const split = await splitFn();
    const passes = [quiet(21)];
    const checked = [crosses(21)];
    const first = [5];
    const unneeded = [21];
    const dropped = [6];
    const copy = JSON.stringify([passes, checked, first, unneeded, dropped]);
    split(passes, checked, first, unneeded, dropped, true);
    expect(JSON.stringify([passes, checked, first, unneeded, dropped])).toBe(
      copy,
    );
  });
});

describe('US-053 AC-23 item 3, AC-20 (control): the warning set and the “put back” set come from `keepNewlyCrossing`', () => {
  it('(control) a region of the text crossing a spread now and not before is newly crossing; one that crossed before is not; one whose keep rule is dropped is left out', () => {
    expect(keepNewlyCrossing([quiet(21)], [crosses(21)], [], true)).toEqual([
      21,
    ]);
    expect(keepNewlyCrossing([crosses(21)], [crosses(21)], [], true)).toEqual(
      [],
    );
    expect(keepNewlyCrossing([quiet(21)], [crosses(21)], [21], true)).toEqual(
      [],
    );
  });

  it('(control) a pair crosses a page and a column region a page or its column, as the passes read them (`keepPass`)', () => {
    expect(
      keepNewlyCrossing(
        [pairRecord(21, 44, 100, 44, 300)],
        [pairRecord(21, 43, 400, 44, 100)],
        [],
        true,
      ),
    ).toEqual([21]);
    expect(
      keepNewlyCrossing(
        [columnRecord(21, 44, 300, 44, 400)],
        [{...columnRecord(21, 44, 480, 44, 120), endX: 220}],
        [],
        true,
      ),
    ).toEqual([21]);
    expect(
      keepNewlyCrossing(
        [columnRecord(21, 44, 300, 44, 400)],
        [columnRecord(21, 44, 300, 44, 400)],
        [],
        true,
      ),
    ).toEqual([]);
  });
});
