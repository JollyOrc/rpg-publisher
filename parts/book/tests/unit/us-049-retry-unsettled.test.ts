// US-049 AC-1 to AC-7 — the pure parts of retrying unsettled images after a
// settled pinned compile: the extra compile steps (`retrySteps`: the single
// retries in document order, then one neighbouring pair) and the keep rule
// (`keepRetry`: settles AND fewer unsettled, tie-break fewer pages). The
// functions are looked up by their expected names (red until the code, as in
// tests/unit/us-028-settle.test.ts). The export loop itself lives in
// src/plugin/run-export.ts (plugin side) and is pinned red in
// tests/plugin/us-049-retry-export.test.ts; the AC-14 composed cases land
// end-to-end with the code tickets (G3/G4), as US-048 did.
// Source of truth: docs/user-stories/US-049-retry-unsettled-images.md.
import {describe, expect, it} from 'vitest';
import * as compile from '../../src/core/compile';

type Hint = {key: string; d: string; r: number};
type Step = {mode: 'seeded' | 'pinned'; hints: Hint[]};
type Warning = {code: string; message: string; line: number};
type Score = {settled: boolean | undefined; unsettled: number; pages: number};

/** The function `name` of `core/compile` (red until the code). */
const fn = <T>(name: string): T => {
  const found = (compile as unknown as Record<string, unknown>)[name];
  if (typeof found !== 'function') throw new Error(`${name} is not defined`);
  return found as T;
};
const value = <T>(name: string): T => {
  const found = (compile as unknown as Record<string, unknown>)[name];
  if (found === undefined) throw new Error(`${name} is not defined`);
  return found as T;
};

/** US-049 AC-1, AC-2, AC-5, AC-6: the extra steps after a settled pinned result (red until the code). */
const retrySteps = (
  result: Step,
  decisions: unknown[],
  budget: number,
): Step[] =>
  fn<(r: Step, d: unknown[], b: number) => Step[]>('retrySteps')(
    result,
    decisions,
    budget,
  );

/** US-049 AC-3, AC-9: the keep rule (red until the code). */
const keepRetry = (best: Score, candidate: Score): boolean =>
  fn<(b: Score, c: Score) => boolean>('keepRetry')(best, candidate);

/** A decision as the helper writes it (US-028 AC-17), with want/wr. */
const dec = (
  n: number,
  d: string,
  r = 1,
  want = d,
  wr = r,
): Record<string, unknown> => ({
  d,
  line: 10 * n,
  name: `img${n}.png`,
  key: `o2t-fit-${n}`,
  r,
  want,
  wr,
});

const pinnedResult = (): Step => ({
  mode: 'pinned',
  hints: [
    {key: 'o2t-fit-1', d: 'move', r: 1},
    {key: 'o2t-fit-2', d: 'float', r: 1},
  ],
});
const seededResult = (): Step => ({mode: 'seeded', hints: []});

/** The hints of `step` by key. */
const hintOf = (step: Step, key: string): Hint | undefined =>
  step.hints.find((h) => h.key === key);

describe('US-049 AC-1, AC-6 the trigger and the budget (retrySteps)', () => {
  it('US-049 AC-1: a seeded result gets no retries, even with images wanting otherwise', () => {
    expect(
      retrySteps(seededResult(), [dec(1, 'move', 1, 'full', 1)], 8),
    ).toEqual([]);
  });

  it('US-049 AC-1: a pinned result with zero unsettled images gets no retries', () => {
    expect(
      retrySteps(pinnedResult(), [dec(1, 'move'), dec(2, 'float')], 8),
    ).toEqual([]);
    // a difference within 0.001 counts as settled too
    expect(
      retrySteps(pinnedResult(), [dec(1, 'shrink', 0.8, 'shrink', 0.8009)], 8),
    ).toEqual([]);
  });

  it('US-049 AC-1, AC-5: one unsettled image → one single retry, no pair (no neighbouring pair exists)', () => {
    const steps = retrySteps(pinnedResult(), [dec(1, 'move', 1, 'full', 1)], 8);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.mode).toBe('pinned');
  });

  it('US-049 AC-1: 3 unsettled → 3 singles + 1 pair (4 extra compiles); 2 unsettled → 2 singles + 1 pair', () => {
    const three = [
      dec(4, 'move', 1, 'full', 1),
      dec(7, 'shrink', 0.8, 'float', 1),
      dec(9, 'float', 1, 'move', 1),
    ];
    expect(retrySteps(pinnedResult(), three, 8)).toHaveLength(4);
    const two = [dec(1, 'move', 1, 'full', 1), dec(2, 'float', 1, 'full', 1)];
    expect(retrySteps(pinnedResult(), two, 8)).toHaveLength(3);
  });

  it('US-049 AC-6: 12 unsettled with budget 8 → 8 singles + 1 pair (9 extra compiles); the first 8 in document order get the singles', () => {
    const twelve = Array.from({length: 12}, (_, i) =>
      dec(i + 1, 'move', 1, 'full', 1),
    );
    const steps = retrySteps(pinnedResult(), twelve, 8);
    expect(steps).toHaveLength(9);
    for (let i = 0; i < 8; i++) {
      const pinnedKeys = steps[i]?.hints
        .filter((h) => h.d === 'full')
        .map((h) => h.key);
      expect(pinnedKeys, `single ${i + 1}`).toEqual([`o2t-fit-${i + 1}`]);
    }
    // the pair pins o2t-fit-1 and o2t-fit-2, the remaining 4 are never pinned alone
    expect(
      steps[8]?.hints.filter((h) => h.d === 'full').map((h) => h.key),
    ).toEqual(['o2t-fit-1', 'o2t-fit-2']);
  });

  it('US-049 AC-6: the budget cap is the constant 8', () => {
    expect(value<number>('RETRY_BUDGET_CAP')).toBe(8);
  });
});

describe('US-049 AC-2 the single retries', () => {
  it('US-049 AC-2: the singles run in the document order of the unsettled list and pin exactly one image to its want, wr; every other image is seeded with the result decisions (d, r)', () => {
    const decisions = [
      dec(1, 'full', 1),
      dec(4, 'move', 1, 'full', 1),
      dec(7, 'shrink', 0.8, 'float', 1),
      dec(9, 'float', 1, 'shrink', 0.54),
    ];
    const steps = retrySteps(pinnedResult(), decisions, 8);
    expect(steps.slice(0, 3).map((s) => s.mode)).toEqual([
      'pinned',
      'pinned',
      'pinned',
    ]);
    // single 1 pins o2t-fit-4; the others carry the result's decisions
    expect(steps[0]?.hints).toEqual([
      {key: 'o2t-fit-1', d: 'full', r: 1},
      {key: 'o2t-fit-4', d: 'full', r: 1},
      {key: 'o2t-fit-7', d: 'shrink', r: 0.8},
      {key: 'o2t-fit-9', d: 'float', r: 1},
    ]);
    // single 2 pins o2t-fit-7 to its want (float, 1)
    expect(hintOf(steps[1] as Step, 'o2t-fit-7')).toEqual({
      key: 'o2t-fit-7',
      d: 'float',
      r: 1,
    });
    expect(hintOf(steps[1] as Step, 'o2t-fit-4')).toEqual({
      key: 'o2t-fit-4',
      d: 'move',
      r: 1,
    });
    // single 3 pins o2t-fit-9 to its want (shrink, 0.54)
    expect(hintOf(steps[2] as Step, 'o2t-fit-9')).toEqual({
      key: 'o2t-fit-9',
      d: 'shrink',
      r: 0.54,
    });
  });

  it('US-049 AC-2 (SCAR-023): values that are not the helper’s record are left out of the retry hints', () => {
    const steps = retrySteps(
      pinnedResult(),
      [
        dec(1, 'move', 1, 'full', 1),
        {d: 'move', line: 3, name: 'x.png'},
        'text',
        null,
      ],
      8,
    );
    expect(steps).toHaveLength(1);
    expect(steps[0]?.hints).toEqual([{key: 'o2t-fit-1', d: 'full', r: 1}]);
  });
});

describe('US-049 AC-5 the pair retry', () => {
  it('US-049 AC-5: the pair is the first two adjacent entries of the unsettled list, pinned together; later unsettled images stay seeded', () => {
    // unsettled o2t-fit-4 and o2t-fit-5 (both line 12, one paragraph), o2t-fit-9 (line 30)
    const decisions = [
      dec(4, 'move', 1, 'full', 1),
      dec(5, 'shrink', 0.85, 'float', 1),
      dec(9, 'float', 1, 'move', 1),
    ];
    const steps = retrySteps(pinnedResult(), decisions, 8);
    expect(steps).toHaveLength(4); // 3 singles + 1 pair
    const pair = steps[3] as Step;
    expect(pair.mode).toBe('pinned');
    expect(hintOf(pair, 'o2t-fit-4')).toEqual({
      key: 'o2t-fit-4',
      d: 'full',
      r: 1,
    });
    expect(hintOf(pair, 'o2t-fit-5')).toEqual({
      key: 'o2t-fit-5',
      d: 'float',
      r: 1,
    });
    expect(hintOf(pair, 'o2t-fit-9')).toEqual({
      key: 'o2t-fit-9',
      d: 'float',
      r: 1,
    });
  });
});

describe('US-049 AC-3, AC-9 the keep rule (keepRetry)', () => {
  const best: Score = {settled: true, unsettled: 3, pages: 348};

  it('US-049 AC-3: settles with fewer unsettled, same pages → kept', () => {
    expect(keepRetry(best, {settled: true, unsettled: 1, pages: 348})).toBe(
      true,
    );
  });

  it('US-049 AC-3: settles with fewer unsettled, more pages → kept (fewer unsettled decides, the tie-break is only for equal counts)', () => {
    expect(keepRetry(best, {settled: true, unsettled: 1, pages: 350})).toBe(
      true,
    );
  });

  it('US-049 AC-3: settles with equal unsettled, fewer pages → kept (tie-break)', () => {
    expect(
      keepRetry(
        {settled: true, unsettled: 1, pages: 348},
        {
          settled: true,
          unsettled: 1,
          pages: 347,
        },
      ),
    ).toBe(true);
  });

  it('US-049 AC-3: settles with equal unsettled, more pages → rejected (348 → 350)', () => {
    expect(
      keepRetry(
        {settled: true, unsettled: 1, pages: 348},
        {
          settled: true,
          unsettled: 1,
          pages: 350,
        },
      ),
    ).toBe(false);
  });

  it('US-049 AC-3: settles with equal unsettled and equal pages → rejected (not strictly better)', () => {
    expect(
      keepRetry(
        {settled: true, unsettled: 1, pages: 348},
        {
          settled: true,
          unsettled: 1,
          pages: 348,
        },
      ),
    ).toBe(false);
  });

  it('US-049 AC-3: settles with more unsettled → rejected, even with fewer pages', () => {
    // the evolved best of the AC-3 example: retry 1 kept with 1 unsettled, 348 pages
    const evolved: Score = {settled: true, unsettled: 1, pages: 348};
    expect(keepRetry(evolved, {settled: true, unsettled: 2, pages: 340})).toBe(
      false,
    );
    expect(keepRetry(evolved, {settled: true, unsettled: 3, pages: 340})).toBe(
      false,
    );
  });

  it('US-049 AC-9: a retry that does not settle is rejected (settled false), and a stuck one (warnings unread, settled undefined) too', () => {
    expect(keepRetry(best, {settled: false, unsettled: 0, pages: 348})).toBe(
      false,
    );
    expect(
      keepRetry(best, {settled: undefined, unsettled: 0, pages: 348}),
    ).toBe(false);
  });
});

describe('US-049 AC-4, AC-7 and the US-028 guards (green today)', () => {
  const unsettled = (decisions: unknown[]): Warning[] =>
    fn<(d: unknown[]) => Warning[]>('unsettledFitWarnings')(decisions);
  const nextFitCompile = (
    step: Step,
    settled: boolean | undefined,
    decisions: unknown[] | undefined,
  ): Step | null | 'stuck' =>
    fn<(s: Step, settled?: boolean, d?: unknown[]) => Step | null | 'stuck'>(
      'nextFitCompile',
    )(step, settled, decisions);

  it('US-049 AC-4, AC-7 (guard): the kept result’s warnings are its own IMAGE_FIT_UNSETTLED, in the US-028 AC-20 form, unchanged', () => {
    // the kept retry of AC-3: 1 unsettled of its own records
    expect(
      unsettled([
        dec(1, 'shrink', 0.8, 'shrink', 0.8),
        dec(9, 'float', 1, 'move', 1),
      ]),
    ).toEqual([
      {
        code: 'IMAGE_FIT_UNSETTLED',
        message:
          'Image "img9.png" was kept at the top of the next page so that the layout settles; on its own it would move to the next page',
        line: 90,
      },
    ]);
    // AC-4: no keepable retry → the original result’s warnings stay as today
    expect(
      unsettled([dec(4, 'move', 1, 'full', 1), dec(7, 'move', 1, 'full', 1)]),
    ).toHaveLength(2);
  });

  it('US-028 AC-15 guard: nextFitCompile is unchanged — a settled pinned compile is the result, a stuck one is stuck, a seeded change seeds the next', () => {
    const pinned = pinnedResult();
    expect(
      nextFitCompile(pinned, true, [dec(1, 'move', 1, 'full', 1)]),
    ).toBeNull();
    expect(
      nextFitCompile(pinned, false, [dec(1, 'move'), dec(2, 'float')]),
    ).toBe('stuck');
    expect(
      nextFitCompile(seededResult(), false, [dec(1, 'shrink', 0.8)]),
    ).toEqual({
      mode: 'seeded',
      hints: [{key: 'o2t-fit-1', d: 'shrink', r: 0.8}],
    });
  });

  it('US-028 AC-15 guard (SCAR-039): a record without want/wr is left out of the next compile’s hints, as today', () => {
    expect(
      nextFitCompile(seededResult(), false, [
        dec(1, 'float', 1),
        {d: 'float', line: 3, name: 'x.png', key: 'o2t-fit-9', r: 1},
      ]),
    ).toEqual({
      mode: 'seeded',
      hints: [{key: 'o2t-fit-1', d: 'float', r: 1}],
    });
  });

  it('US-028 AC-15 guard: the compile limit stays 30 (AC-11: the notices keep `of up to 30` during retries)', () => {
    expect(value<number>('FIT_COMPILE_LIMIT')).toBe(30);
  });
});
