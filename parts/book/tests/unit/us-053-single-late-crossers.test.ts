// US-053 AC-24 (owner D1, 2026-12-24, RPG Publisher #119): on single pages the
// last check also runs for late crossers — a pair of RPG Publisher US-017
// (`keepWithPrevious`) or a column region (US-018 D2) that the column balancing
// or the footnote repair pushed across a page (or its column) after the keep
// passes ended — and AC-23 item 3's warning text is neutral ("kept together",
// not "kept on one spread"). The decisions are pure functions in core
// (SCAR-031: a test reaches them there).
//
// What the code step changes, as these tests read it (decided at G2, 2026-12-24,
// with the story; the names are looked up at run time, so that every test is
// red at an assertion — "… is exported by core/compile" or a wrong answer —
// and never at an import; if the code step names something differently, the
// name is the only thing to change here):
//
// 1. `keepLateCrossers(before, after, breaks, dropped, facingPages)` no longer
//    answers `[]` without facing pages. On single pages a late crosser is a
//    pair or a column region (AC-24 item 1); a region of the text is never one
//    there (it is one unbreakable block that Typst moves whole, AC-23 item 6).
//    With facing pages it is as before (#117).
// 2. A new helper
//      keepCheckBreakLines(spans, late, facingPages): number[]
//    says which late crossers get a forced break in the check's first compile:
//    with facing pages every one (AC-23 item 1); on single pages only the pairs
//    (AC-24 items 2 and 3: a column region gets no break and no compile — a
//    break cannot move an unbreakable block out of its column). `spans` are the
//    records of the layout about to be written (they say which line is a pair);
//    ascending order, inputs unchanged. Without a pair among the late crossers
//    on single pages the list is empty, and the export makes no compile.
// 3. `keepCheckSplit(passes, checked, first, unneeded, dropped, facingPages)`
//    no longer answers three empty lists without facing pages. On single pages
//    `back` is always empty (no break of a pair or column region is ever
//    unneeded and nothing is taken out there), `pushed` holds the PAIRS that
//    cross in the check's first compile although they have no break in `first`
//    (AC-24 item 2), and `rest` holds every other region that crosses there and
//    did not cross in the passes' last compile — a pair whose break stands, and
//    a column region (it has no break to be given: it only warns, item 4).
// 4. `keepCheckNotSettledWarning(line)`: the text is the neutral one of AC-24
//    item 4, on facing pages and on single pages alike (the function does not
//    know the page mode).
//
// "(control)" tests pass today and must stay green: they pin what AC-24 leaves
// as it is (the passes' own treatment of pairs and column regions on single
// pages, the late crossers of facing pages, the fit test never calling a pair's
// or column region's break unneeded). Records come from `keepRecord`,
// `pairRecord` and `columnRecord` (tests/support/keep-books.ts, shape checked
// against real compiles by the integration tests); a record on single pages is
// `spread: false` without a pre record. Invented numbers only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-24.
import {describe, expect, it} from 'vitest';
import {
  keepCheckNotSettledWarning,
  keepLastCheckLines,
  keepNewlyCrossing,
  keepPass,
} from '../../src/core/compile';
import {
  columnRecord,
  keepRecord,
  pairRecord,
  type RecordedSpan,
} from '../support/keep-books';

type Fn = (...args: never[]) => unknown;

/** A function of core/compile by name; the assertion is the first thing every test does. */
async function core<T extends Fn>(name: string, what: string): Promise<T> {
  const module = (await import('../../src/core/compile')) as Record<
    string,
    unknown
  >;
  expect(
    typeof module[name],
    `${name} (${what}) is exported by core/compile`,
  ).toBe('function');
  return module[name] as T;
}

type LateFn = (
  before: readonly unknown[],
  after: readonly unknown[],
  breaks: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
) => number[];
const late = () =>
  core<LateFn>('keepLateCrossers', 'the late crossers, AC-23/AC-24');

type BreakLinesFn = (
  spans: readonly unknown[],
  late: readonly number[],
  facingPages: boolean,
) => number[];
const breakLines = () =>
  core<BreakLinesFn>(
    'keepCheckBreakLines',
    'the late crossers that get a forced break, AC-24 items 2 and 3',
  );

type Split = {back: number[]; pushed: number[]; rest: number[]};
type SplitFn = (
  passes: readonly unknown[],
  checked: readonly unknown[],
  first: readonly number[],
  unneeded: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
) => Split;
const split = () =>
  core<SplitFn>('keepCheckSplit', 'the split of the check’s first compile');

/** A pair on one page (single pages: page 4), whole. */
const pairQuiet = (line: number, page = 4) =>
  pairRecord(line, page, 100, page, 300);
/** … crossing a page (4 → 5), no break. */
const pairCrosses = (line: number, from = 4) =>
  pairRecord(line, from, 400, from + 1, 100);
/** … on its page with its break standing (starts at the top). */
const pairPlaced = (line: number, page = 5) =>
  pairRecord(line, page, 65.2, page, 200);

/** A column region in its column on one page. */
const colQuiet = (line: number, page = 4) =>
  columnRecord(line, page, 300, page, 400);
/** … pushed into the next column (same page, the end more than 10 pt right of the start). */
const colNextColumn = (line: number, page = 4) => ({
  ...columnRecord(line, page, 480, page, 120),
  endX: 220,
});
/** … pushed to the next page. */
const colNextPage = (line: number, from = 4) =>
  columnRecord(line, from, 480, from + 1, 120);
/** … running over the page foot (measured in the PDF at G2: `over`, same column). */
const colOver = (line: number, page = 4): RecordedSpan =>
  ({
    ...columnRecord(line, page, 463, page, 567),
    over: true,
  }) as RecordedSpan;

/** A region of the text on single pages: one unbreakable block, no pre record. */
const textQuiet = (line: number, page = 4): RecordedSpan =>
  keepRecord(line, page, 100, page, 200, null, {spread: false});
const textCrosses = (line: number, from = 4): RecordedSpan =>
  keepRecord(line, from, 400, from + 1, 100, null, {spread: false});

describe('US-053 AC-24 item 1: the late crossers of single pages', () => {
  it('a pair that crosses a page after the later pass, did not cross in the passes’ last compile, has no break and is not dropped, is a late crosser', async () => {
    const f = await late();
    expect(f([pairQuiet(21)], [pairCrosses(21)], [], [], false)).toEqual([21]);
  });

  it('a column region pushed into the next column, onto the next page or over the page foot is a late crosser', async () => {
    const f = await late();
    expect(f([colQuiet(21)], [colNextColumn(21)], [], [], false)).toEqual([21]);
    expect(f([colQuiet(21)], [colNextPage(21)], [], [], false)).toEqual([21]);
    expect(f([colQuiet(21)], [colOver(21)], [], [], false)).toEqual([21]);
  });

  it('several, pairs and column regions together, in ascending line order whatever the order of the records', async () => {
    const f = await late();
    expect(
      f(
        [pairQuiet(40), colQuiet(21), pairQuiet(30)],
        [pairCrosses(40), colNextColumn(21), pairQuiet(30)],
        [],
        [],
        false,
      ),
    ).toEqual([21, 40]);
  });

  it('a region of the text is never a late crosser on single pages: it is one unbreakable block (AC-23 item 6), whatever its records say', async () => {
    const f = await late();
    expect(f([textQuiet(21)], [textCrosses(21)], [], [], false)).toEqual([]);
    expect(
      f(
        [textQuiet(21), pairQuiet(30)],
        [textCrosses(21), pairCrosses(30)],
        [],
        [],
        false,
      ),
    ).toEqual([30]);
  });

  it('a pair or column region that crossed in the passes’ last compile is not one (it has its break, or warned there) — next to one that is', async () => {
    const f = await late();
    expect(f([pairCrosses(21)], [pairCrosses(21)], [], [], false)).toEqual([]);
    expect(f([colNextColumn(21)], [colNextColumn(21)], [], [], false)).toEqual(
      [],
    );
    expect(
      f(
        [pairCrosses(21), colNextColumn(22), pairQuiet(30, 6)],
        [pairCrosses(21), colNextColumn(22), pairCrosses(30, 6)],
        [],
        [],
        false,
      ),
    ).toEqual([30]);
  });

  it('one with its break standing is not one, nor is one whose keep rule is dropped (KEEP_TOO_LONG)', async () => {
    const f = await late();
    expect(f([pairQuiet(21)], [pairCrosses(21)], [21], [], false)).toEqual([]);
    expect(f([pairQuiet(21)], [pairCrosses(21)], [], [21], false)).toEqual([]);
    expect(f([colQuiet(21)], [colNextColumn(21)], [], [21], false)).toEqual([]);
    expect(
      f(
        [pairQuiet(21), pairQuiet(30)],
        [pairCrosses(21), pairCrosses(30, 6)],
        [30],
        [],
        false,
      ),
    ).toEqual([21]);
  });

  it('on single pages a page is the unit: (4 → 5) crosses, (5 → 5) does not, and there is no spread: (2 → 3) crosses too', async () => {
    const f = await late();
    expect(
      f(
        [pairQuiet(1, 2), pairQuiet(2, 4), pairQuiet(3, 5)],
        [
          pairRecord(1, 2, 400, 3, 100),
          pairRecord(2, 4, 400, 4, 500),
          pairRecord(3, 5, 100, 6, 100),
        ],
        [],
        [],
        false,
      ),
    ).toEqual([1, 3]);
  });

  it('(control) nothing to do: the same layout, a pair that moved onto its break, or no records give none', async () => {
    const f = await late();
    expect(
      f(
        [pairQuiet(21), colQuiet(30)],
        [pairQuiet(21), colQuiet(30)],
        [],
        [],
        false,
      ),
    ).toEqual([]);
    expect(f([pairCrosses(21)], [pairPlaced(21)], [21], [], false)).toEqual([]);
    expect(f([], [], [], [], false)).toEqual([]);
  });

  it('records that are not whole (no line, start or end) are never a late crosser, whole ones next to them are', async () => {
    const f = await late();
    expect(
      f(
        [pairQuiet(21), pairQuiet(30, 6)],
        [
          {line: 21, start: 3, previous: true},
          {start: 3, end: 4},
          {line: 21},
          pairCrosses(30, 6),
        ],
        [],
        [],
        false,
      ),
    ).toEqual([30]);
  });

  it('it changes none of its inputs (SCAR-038)', async () => {
    const f = await late();
    const before = [pairQuiet(21)];
    const after = [pairCrosses(21)];
    const breaks = [5];
    const dropped = [6];
    const copy = JSON.stringify([before, after, breaks, dropped]);
    expect(f(before, after, breaks, dropped, false)).toEqual([21]);
    expect(JSON.stringify([before, after, breaks, dropped])).toBe(copy);
  });

  it('(control) facing pages: as for #117, a pair crossing a page and a column region pushed right are late crossers, a region of the text crossing a spread too', async () => {
    const f = await late();
    expect(f([pairQuiet(21, 44)], [pairCrosses(21, 43)], [], [], true)).toEqual(
      [21],
    );
    expect(f([colQuiet(21)], [colNextColumn(21)], [], [], true)).toEqual([21]);
    expect(
      f(
        [keepRecord(30, 20, 100, 20, 200)],
        [keepRecord(30, 3, 400, 4, 100)],
        [],
        [],
        true,
      ),
    ).toEqual([30]);
  });
});

describe('US-053 AC-24 items 2 and 3: which late crossers get a forced break', () => {
  it('on single pages a pair gets its break, a column region gets none', async () => {
    const f = await breakLines();
    const spans = [pairCrosses(21), colNextColumn(30)];
    expect(f(spans, [21, 30], false)).toEqual([21]);
    expect(f([colNextColumn(30)], [30], false)).toEqual([]);
    expect(f([pairCrosses(21)], [21], false)).toEqual([21]);
  });

  it('several pairs, ascending whatever the order given', async () => {
    const f = await breakLines();
    const spans = [pairCrosses(40, 6), colOver(30), pairCrosses(21)];
    expect(f(spans, [40, 21, 30], false)).toEqual([21, 40]);
  });

  it('without late crossers the list is empty (no compile is made)', async () => {
    const f = await breakLines();
    expect(f([pairQuiet(21)], [], false)).toEqual([]);
    expect(f([], [], false)).toEqual([]);
  });

  it('with facing pages, unchanged from AC-23 item 1, every late crosser gets its break, a column region too', async () => {
    const f = await breakLines();
    const spans = [
      keepRecord(21, 3, 400, 4, 100),
      colNextColumn(30),
      pairCrosses(40, 43),
    ];
    expect(f(spans, [21, 30, 40], true)).toEqual([21, 30, 40]);
  });

  it('it changes none of its inputs', async () => {
    const f = await breakLines();
    const spans = [pairCrosses(21), colNextColumn(30)];
    const given = [30, 21];
    const copy = JSON.stringify([spans, given]);
    expect(f(spans, given, false)).toEqual([21]);
    expect(JSON.stringify([spans, given])).toBe(copy);
  });
});

describe('US-053 AC-24 items 2, 4: what the check does with the regions crossing in its first compile on single pages', () => {
  it('a pair with no break in the first compile that the added breaks pushed across is `pushed`', async () => {
    const f = await split();
    expect(
      f(
        [pairQuiet(21), pairQuiet(30, 6)],
        [pairPlaced(21), pairCrosses(30, 6)],
        [21],
        [],
        [],
        false,
      ),
    ).toEqual({back: [], pushed: [30], rest: []});
  });

  it('a pair that crosses although its break stands in the first compile is `rest` (it warns), whether it stood before or the check added it', async () => {
    const f = await split();
    const still = pairCrosses(21);
    expect(f([pairPlaced(21)], [still], [21], [], [], false)).toEqual({
      back: [],
      pushed: [],
      rest: [21],
    });
    expect(f([pairQuiet(21)], [still], [21], [], [], false)).toEqual({
      back: [],
      pushed: [],
      rest: [21],
    });
  });

  it('a column region crossing in the first compile is `rest` (it has no break to be given, so it is never `pushed`): it warns', async () => {
    const f = await split();
    expect(f([colQuiet(21)], [colNextColumn(21)], [], [], [], false)).toEqual({
      back: [],
      pushed: [],
      rest: [21],
    });
    expect(
      f([colQuiet(21)], [colNextColumn(21)], [], [], [], false).pushed,
    ).toEqual([]);
  });

  it('the cases at once, each ascending and disjoint, `back` empty', async () => {
    const f = await split();
    expect(
      f(
        [pairQuiet(21), pairQuiet(30), colQuiet(40), pairQuiet(50, 7)],
        [
          pairPlaced(21),
          pairCrosses(30),
          colNextColumn(40),
          pairCrosses(50, 7),
        ],
        [21, 30],
        [],
        [],
        false,
      ),
    ).toEqual({back: [], pushed: [50], rest: [30, 40]});
  });

  it('a region that crossed in the passes’ last compile, or whose keep rule is dropped, is in none (a pair next to them is `pushed`)', async () => {
    const f = await split();
    expect(
      f(
        [pairCrosses(21), pairQuiet(22), colQuiet(23), pairQuiet(30, 6)],
        [
          pairCrosses(21),
          pairCrosses(22),
          colNextColumn(23),
          pairCrosses(30, 6),
        ],
        [],
        [],
        [22, 23],
        false,
      ),
    ).toEqual({back: [], pushed: [30], rest: []});
  });

  it('a region of the text is in none on single pages, a pair next to it is `pushed`', async () => {
    const f = await split();
    expect(
      f(
        [textQuiet(21), pairQuiet(30, 6)],
        [textCrosses(21), pairCrosses(30, 6)],
        [],
        [],
        [],
        false,
      ),
    ).toEqual({back: [], pushed: [30], rest: []});
  });

  it('it changes none of its inputs', async () => {
    const f = await split();
    const passes = [pairQuiet(21)];
    const checked = [pairCrosses(21)];
    const first = [5];
    const unneeded: number[] = [];
    const dropped = [6];
    const copy = JSON.stringify([passes, checked, first, unneeded, dropped]);
    expect(f(passes, checked, first, unneeded, dropped, false)).toEqual({
      back: [],
      pushed: [21],
      rest: [],
    });
    expect(JSON.stringify([passes, checked, first, unneeded, dropped])).toBe(
      copy,
    );
  });
});

describe('US-053 AC-24 item 4, AC-23 item 3 (owner D2, 2026-12-24): the neutral text', () => {
  const TEXT = (line: number) =>
    `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`;

  it('the warning is KEEP_NOT_SETTLED at the opener line with the neutral text, whatever the page mode', () => {
    expect(keepCheckNotSettledWarning(21)).toEqual({
      code: 'KEEP_NOT_SETTLED',
      message: TEXT(21),
      line: 21,
    });
    expect(keepCheckNotSettledWarning(1234).message).toBe(TEXT(1234));
  });

  it('the text no longer says “spread”: a pair or a column region is not kept on one spread', () => {
    expect(keepCheckNotSettledWarning(21).message).not.toContain('one spread');
  });
});

describe('US-053 AC-24 (control): what stays as it is', () => {
  it('(control, AC-24 premise) the passes treat a pair on single pages by giving it a break, and a column region by dropping it as too long', () => {
    const state = {breaks: [], dropped: [], removed: [], pinned: []};
    const step = keepPass(
      [pairCrosses(21), colNextColumn(30), textCrosses(40)],
      state,
      false,
    );
    expect(step.added).toEqual([21]);
    expect(step.state.breaks).toEqual([21]);
    expect(step.tooLong).toEqual([30, 40]);
    expect(step.state.dropped).toEqual([30, 40]);
  });

  it('(control, AC-24 item 6) the fit test never calls a pair’s or a column region’s break unneeded: nothing is taken out on single pages', () => {
    expect(
      keepLastCheckLines(
        [pairPlaced(21), colQuiet(30), textQuiet(40)],
        [21, 30, 40],
      ),
    ).toEqual([]);
  });

  it('(control) a pair crossing a page and a column region pushed right are newly crossing without facing pages, as the passes read them', () => {
    expect(
      keepNewlyCrossing([pairQuiet(21)], [pairCrosses(21)], [], false),
    ).toEqual([21]);
    expect(
      keepNewlyCrossing([colQuiet(21)], [colNextColumn(21)], [], false),
    ).toEqual([21]);
    expect(
      keepNewlyCrossing([colQuiet(21)], [colQuiet(21)], [], false),
    ).toEqual([]);
  });
});

describe('US-053 AC-24 items 2, 3, 6 (G4, found by the mutation run): decisions of the helpers that no other test guarded', () => {
  it('`keepCheckBreakLines` gives each line once, ascending, on single pages and on facing pages', async () => {
    const f = await breakLines();
    expect(
      f([pairCrosses(30), pairCrosses(21)], [30, 21, 30, 21], false),
    ).toEqual([21, 30]);
    expect(f([], [30, 21, 30], true)).toEqual([21, 30]);
  });

  it('`keepCheckSplit` takes nothing out on single pages, even when a caller names an unneeded break: a pair whose break stands is `rest`, `back` stays empty', async () => {
    const f = await split();
    expect(
      f([pairQuiet(21)], [pairCrosses(21)], [21], [21], [], false),
    ).toEqual({back: [], pushed: [], rest: [21]});
  });

  it('`keepCheckSplit` reads which line is a pair from the layout that was checked, not from the passes’ records', async () => {
    const f = await split();
    expect(f([], [pairCrosses(21)], [], [], [], false)).toEqual({
      back: [],
      pushed: [21],
      rest: [],
    });
  });
});
