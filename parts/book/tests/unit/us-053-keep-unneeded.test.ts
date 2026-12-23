// US-053 AC-7b (amendment 2026-12-08, #235) — a forced break that is no
// longer needed is taken out: the fit test on the pre/start/end records, one
// change per stretch, pinning, and where the pre record is written. The pass
// decision is a pure core function (`keepPass`, SCAR-031); the export run's
// loop around it: tests/plugin/us-053-keep-passes.test.ts (AC-7b block); the
// real compiler: tests/integration/us-053-keep-unneeded-pdf.test.ts.
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md AC-7b.
// Red until #235 is implemented (G2, 2026-12-08).
import {describe, expect, it} from 'vitest';
import {
  keepBreakUnneeded,
  keepPass,
  type KeepPassState,
  type KeepSpan,
} from '../../src/core/compile';
import {type ConvertSettings} from '../../src/core/convert';
import {A5_PRINT, SETTINGS, run} from '../support/convert';

// The story's page: A5, margins top 23 mm, bottom 28 mm; body text 10 pt.
const TOP = 65.2;
const BOTTOM = 532.91;
const EM = 10;

const pre = (page: number, y: number) => ({
  page,
  y,
  em: EM,
  top: TOP,
  bottom: BOTTOM,
});

/** A facing-pages span with positions; `crossing` spans set their pages. */
const at = (
  line: number,
  start: number,
  startY: number,
  end: number,
  endY: number,
  before?: {page: number; y: number},
): KeepSpan => ({
  line,
  spread: true,
  start,
  end,
  startY,
  endY,
  ...(before === undefined ? {} : {pre: pre(before.page, before.y)}),
});

/** A region whose break is unneeded (story example 1, moved to `line`). */
const unneeded = (line: number): KeepSpan =>
  at(line, 98, 65.2, 98, 207.73, {page: 96, y: 381.46});
/** A region whose break is needed (story example 2). */
const needed = (line: number): KeepSpan =>
  at(line, 66, 65.2, 66, 183.21, {page: 65, y: 486.57});
/** A region on one spread without a break, not crossing. */
const quiet = (line: number): KeepSpan => at(line, 20, 100, 20, 200);
/** A region crossing a spread boundary (3 → 4). */
const crossing = (line: number): KeepSpan => at(line, 3, 400, 4, 150);

const state = (over: Partial<KeepPassState> = {}): KeepPassState => ({
  breaks: [],
  dropped: [],
  removed: [],
  pinned: [],
  ...over,
});

describe('US-053 AC-7b the fit test (keepBreakUnneeded)', () => {
  it('US-053 AC-7b example 1: pre p. 96 (left) y 381.46, region 98 65.20→207.73 (h 142.54, room 607.17) → unneeded', () => {
    expect(keepBreakUnneeded(unneeded(20))).toBe(true);
  });

  it('US-053 AC-7b example 2: pre p. 65 (right) y 486.57, region 66 65.20→183.21 (h 118.01, room 34.34) → needed', () => {
    expect(keepBreakUnneeded(needed(20))).toBe(false);
  });

  it('US-053 AC-7b example 3: pre p. 40 (left) y 400, region h 620 over 42→43 (room 588.63) → needed', () => {
    // h = (532.91 − 65.20) + (217.49 − 65.20) = 620.00
    expect(
      keepBreakUnneeded(at(20, 42, 65.2, 43, 217.49, {page: 40, y: 400})),
    ).toBe(false);
  });

  it('US-053 AC-7b example 4: the break did nothing (start on the pre page) → not a candidate', () => {
    expect(
      keepBreakUnneeded(at(20, 40, 412, 40, 450, {page: 40, y: 400})),
    ).toBe(false);
  });

  it('US-053 AC-7b: a right-hand pre page has no spill — 1 pt inside the room → unneeded, 1 pt over → needed', () => {
    // pre p. 41 y 300 → y0 312, room 220.91; h + 12 must be ≤ 220.91.
    expect(
      keepBreakUnneeded(at(20, 42, 65.2, 42, 273.11, {page: 41, y: 300})),
    ).toBe(true);
    expect(
      keepBreakUnneeded(at(20, 42, 65.2, 42, 275.11, {page: 41, y: 300})),
    ).toBe(false);
  });

  it('US-053 AC-7b: the same region on a left pre page gains the right page as room → unneeded', () => {
    expect(
      keepBreakUnneeded(at(20, 42, 65.2, 42, 275.11, {page: 40, y: 300})),
    ).toBe(true);
  });

  it('US-053 AC-7b guard: a span without a pre record (records of 0.27.x) is never a candidate', () => {
    expect(keepBreakUnneeded(at(20, 98, 65.2, 98, 207.73))).toBe(false);
  });
});

describe('US-053 AC-7b one pass (keepPass)', () => {
  it('US-053 AC-7 kept: every fresh crossing of a pass gets its break at once', () => {
    const r = keepPass([crossing(5), crossing(9)], state(), true);
    expect(r.added).toEqual([5, 9]);
    expect(r.state.breaks).toEqual([5, 9]);
    expect(r.taken).toEqual([]);
  });

  it('US-053 AC-7b: an unneeded break is taken out and remembered as removed', () => {
    const r = keepPass([unneeded(5)], state({breaks: [5]}), true);
    expect(r.taken).toEqual([5]);
    expect(r.state.breaks).toEqual([]);
    expect(r.state.removed).toEqual([5]);
  });

  it('US-053 AC-7b: a needed break stays', () => {
    const r = keepPass([needed(5)], state({breaks: [5]}), true);
    expect(r.taken).toEqual([]);
    expect(r.state.breaks).toEqual([5]);
  });

  it('US-053 AC-7b example 5: two unneeded breaks in a row → only the first is taken in this pass', () => {
    const r = keepPass(
      [unneeded(5), unneeded(9)],
      state({breaks: [5, 9]}),
      true,
    );
    expect(r.taken).toEqual([5]);
    expect(r.state.breaks).toEqual([9]);
  });

  it('US-053 AC-7b: an unchanged break between them starts a new stretch → both unneeded ones are taken', () => {
    const r = keepPass(
      [unneeded(5), needed(9), unneeded(14)],
      state({breaks: [5, 9, 14]}),
      true,
    );
    expect(r.taken).toEqual([5, 14]);
    expect(r.state.breaks).toEqual([9]);
  });

  it('US-053 AC-7b: a region without a break between them does not start a new stretch', () => {
    const r = keepPass(
      [unneeded(5), quiet(7), unneeded(9)],
      state({breaks: [5, 9]}),
      true,
    );
    expect(r.taken).toEqual([5]);
  });

  it('US-053 AC-7b: a break added earlier in the same pass blocks a removal after it', () => {
    const r = keepPass([crossing(5), unneeded(9)], state({breaks: [9]}), true);
    expect(r.added).toEqual([5]);
    expect(r.taken).toEqual([]);
    expect(r.state.breaks).toEqual([5, 9]);
  });

  it('US-053 AC-7b: a drop (too long) earlier in the same pass blocks a removal after it', () => {
    const r = keepPass(
      [crossing(5), unneeded(9)],
      state({breaks: [5, 9]}),
      true,
    );
    expect(r.tooLong).toEqual([5]);
    expect(r.state.dropped).toEqual([5]);
    expect(r.taken).toEqual([]);
    expect(r.state.breaks).toEqual([9]);
  });

  it('US-053 AC-7b: the order of the spans does not matter (walked in line order)', () => {
    const r = keepPass(
      [unneeded(9), unneeded(5)],
      state({breaks: [5, 9]}),
      true,
    );
    expect(r.taken).toEqual([5]);
  });

  it('US-053 AC-7b pinning: a removed break whose region crosses again comes back and is pinned', () => {
    const r = keepPass([crossing(9)], state({removed: [9]}), true);
    expect(r.added).toEqual([9]);
    expect(r.tooLong).toEqual([]);
    expect(r.state.breaks).toEqual([9]);
    expect(r.state.pinned).toEqual([9]);
  });

  it('US-053 AC-7b pinning: the pass never takes out a pinned break, even when the fit test says unneeded (the last check, US-053 AC-20, is separate and runs after the passes)', () => {
    const r = keepPass(
      [unneeded(9)],
      state({breaks: [9], removed: [9], pinned: [9]}),
      true,
    );
    expect(r.taken).toEqual([]);
    expect(r.state.breaks).toEqual([9]);
  });

  it('US-053 AC-7b: nothing to do → no change', () => {
    const r = keepPass([needed(5), quiet(7)], state({breaks: [5]}), true);
    expect(r.added).toEqual([]);
    expect(r.tooLong).toEqual([]);
    expect(r.taken).toEqual([]);
    expect(r.state).toEqual(state({breaks: [5]}));
  });

  it('US-053 AC-7b guard: the state given is not changed (a new state is returned)', () => {
    const given = state({breaks: [5]});
    keepPass([unneeded(5)], given, true);
    expect(given).toEqual(state({breaks: [5]}));
  });

  it('US-053 AC-7 kept: facing pages off — a crossing region is too long (dropped); nothing is added or taken', () => {
    const off = (s: KeepSpan): KeepSpan => ({...s, spread: false});
    const r = keepPass(
      [off(at(5, 3, 400, 4, 150)), off(unneeded(9))],
      state(),
      false,
    );
    expect(r.tooLong).toEqual([5]);
    expect(r.added).toEqual([]);
    expect(r.taken).toEqual([]);
  });
});

describe('US-053 AC-7b the pre record', () => {
  const convertWith = (source: string, facingPages: boolean) =>
    run(source, {
      settings: {
        ...SETTINGS,
        page: {...A5_PRINT, facingPages},
      } as ConvertSettings,
    });
  const SOURCE =
    '# Book\n\nIntro text.\n\n### Sample Skill %% keep %%\n\nText.';
  const LINE = 5;

  it('US-053 AC-7b: facing pages on → the line before the break line is the pre record of the same region', async () => {
    const {typ} = await convertWith(SOURCE, true);
    const lines = typ.split('\n');
    const brk = lines.indexOf(
      `#if o2t-keep-break-before.contains(${LINE}) [#pagebreak(to: "even", weak: true)]`,
    );
    expect(brk).toBeGreaterThan(0);
    expect(lines[brk - 1]).toMatch(
      new RegExp(
        `^#context \\[#metadata\\(\\(line: ${LINE}, .*\\)\\) <o2t-keep-pre>\\]$`,
      ),
    );
    expect(typ.split('<o2t-keep-pre>').length - 1).toBe(1);
  });

  it('US-053 AC-7b guard: facing pages off → no pre record (no break line either)', async () => {
    const {typ} = await convertWith(SOURCE, false);
    expect(typ).not.toContain('<o2t-keep-pre>');
    expect(typ).not.toContain('o2t-keep-break-before.contains');
  });
});
