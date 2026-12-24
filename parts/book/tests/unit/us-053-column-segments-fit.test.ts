// US-053 AC-25: `columnSegmentsFit` is the one test every accept point of the
// last check uses — the balancing's own rule (`columnSegments`, `segmentFits`)
// over the column records of a compile: every balanced segment fits; an
// unbalanced segment (the balancing gave up) always fits; no records, nothing to
// test. Records are the shape the Typst side writes (the integration file
// us-053-text-over-text-pdf.test.ts has real ones). Invented numbers only.
import {describe, expect, it} from 'vitest';
import * as core from '../../src/core/compile';
import {columnSegments, segmentFits} from '../../src/core/compile';
import {columnRecords} from '../support/keep-scripted';

const start = (key: string, over: Record<string, unknown> = {}) => ({
  key,
  part: 'start',
  page: 3,
  y: 100,
  line: 5,
  slack: 0,
  ln: 12,
  top: 65.2,
  bottom: 532.91,
  off: false,
  ...over,
});
const at = (key: string, part: string, page: number, y: number) => ({
  key,
  part,
  page,
  y,
});

/** Asserts the export exists (an assertion, not a TypeError), then calls it. */
function columnSegmentsFit(records: readonly unknown[]): boolean {
  const fn = (core as Record<string, unknown>).columnSegmentsFit;
  expect(fn).toBeTypeOf('function');
  return (fn as (r: readonly unknown[]) => boolean)(records);
}

describe('US-053 AC-25: columnSegmentsFit', () => {
  it('a balanced segment whose block ends inside its page fits', () => {
    expect(columnSegmentsFit(columnRecords(false))).toBe(true);
  });

  it('a balanced segment whose block runs past the foot of its page does not fit (and is the same answer as segmentFits per segment)', () => {
    const records = columnRecords(true);
    expect(columnSegmentsFit(records)).toBe(false);
    expect(columnSegments(records).map(segmentFits)).toEqual([false]);
  });

  it('a block whose text after it starts before the block ends (it runs over it) does not fit', () => {
    const records = [
      start('a'),
      at('a', 'end', 3, 300),
      at('a', 'after', 3, 290),
    ];
    expect(columnSegmentsFit(records)).toBe(false);
  });

  it('one segment that does not fit among segments that do: not fit', () => {
    const ok = columnRecords(false);
    const bad = columnRecords(true).map((r) => ({
      ...(r as object),
      key: 'k2',
    }));
    expect(columnSegmentsFit([...ok, ...bad])).toBe(false);
    expect(
      columnSegmentsFit([
        ...ok,
        ...ok.map((r) => ({...(r as object), key: 'k3'})),
      ]),
    ).toBe(true);
  });

  it('an unbalanced segment (off) always fits, even when it runs past the page', () => {
    const records = columnRecords(true).map((r) =>
      (r as {part: string}).part === 'start'
        ? {...(r as object), off: true}
        : r,
    );
    expect(columnSegmentsFit(records)).toBe(true);
  });

  it('(control) no records, nothing to test: fits', () => {
    expect(columnSegmentsFit([])).toBe(true);
  });

  it('invalid records are ignored like the balancing ignores them: fits', () => {
    expect(
      columnSegmentsFit([
        null,
        7,
        'x',
        {part: 'end'},
        {key: 'z', part: 'start'},
      ]),
    ).toBe(true);
  });
});
