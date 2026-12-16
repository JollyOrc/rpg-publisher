import {expect} from 'vitest';
import type {PdfPage} from './pdf';

export const SPREAD = '%% spread %%';
export const BEFORE = 'Before the harbour table.';
export const AFTER = 'After the harbour table.';

export function harbourTable(columns = 5, rowCount = 3, tag = 'Dock'): string {
  const header = Array.from(
    {length: columns},
    (_, col) => tag + 'Head' + (col + 1),
  );
  const rows = Array.from({length: rowCount}, (_, row) =>
    header.map((_, col) => {
      const label = tag + 'Row' + (row + 1) + 'Col' + (col + 1);
      const wraps =
        columns >= 4 &&
        ((row === 0 && col === columns - 1) || (row === 1 && col === 0));
      return wraps
        ? label + ' the lantern stays lit through dangerous weather'
        : label;
    }),
  );
  return [header, header.map(() => '---'), ...rows]
    .map((row) => '| ' + row.join(' | ') + ' |')
    .join('\n');
}

export function harbourBook(table = harbourTable(), marker = SPREAD): string {
  return ['# Lantern Coast', BEFORE, marker, table, AFTER].join('\n\n');
}

/** Match a warning detail row without fixing the as-yet unspecified code. */
export function warningReason(
  report: string,
  reason: RegExp,
  ...lines: number[]
): void {
  const details = report
    .split('\n')
    .filter((row) => /\| \d+ \|$/.test(row) && row.split('|').length === 5);
  expect(details).toHaveLength(1);
  expect(details[0]).toMatch(reason);
  expect(lines).toContain(Number(details[0]?.match(/\| (\d+) \|$/)?.[1]));
}

/** Check the full reading content of a paired table, including aligned row starts. */
export function expectPair(
  pages: readonly PdfPage[],
  leftNumber: number,
  columns = 5,
  rowCount = 3,
  tag = 'Dock',
): void {
  expect(
    pages.length,
    'the right-hand spread page exists',
  ).toBeGreaterThanOrEqual(leftNumber + 1);
  const left = pages[leftNumber - 1]!;
  const right = pages[leftNumber]!;
  expect(left.text).toContain(tag + 'Head1');
  expect(right.text).toContain(tag + 'Head' + columns);
  const split = Math.ceil(columns / 2);
  const pattern = new RegExp(tag + '(?:Head\\d+|Row\\d+Col\\d+)', 'g');
  const expected = (first: number, last: number) => {
    const indices = Array.from(
      {length: last - first + 1},
      (_, offset) => first + offset,
    );
    return [
      ...indices.map((col) => tag + 'Head' + col),
      ...Array.from({length: rowCount}, (_, row) =>
        indices.map((col) => tag + 'Row' + (row + 1) + 'Col' + col),
      ).flat(),
    ];
  };
  expect(left.text.match(pattern)).toEqual(expected(1, split));
  expect(right.text.match(pattern)).toEqual(expected(split + 1, columns));
  expect(
    pages
      .map((page) => page.text)
      .join(' ')
      .match(pattern),
  ).toHaveLength(columns * (rowCount + 1));
  const baseline = (page: PdfPage, suffix: string): number => {
    const run = page.runs.find((candidate) =>
      candidate.text.includes(tag + suffix),
    );
    expect(run, tag + suffix).toBeDefined();
    return run!.top;
  };
  expect(baseline(left, 'Head1')).toBeCloseTo(
    baseline(right, 'Head' + (split + 1)),
    0,
  );
  for (let row = 1; row <= rowCount; row++) {
    expect(baseline(left, 'Row' + row + 'Col1')).toBeCloseTo(
      baseline(right, 'Row' + row + 'Col' + (split + 1)),
      0,
    );
  }
  expect(left.text).not.toContain('%%');
  expect(right.text).not.toContain('%%');
}
