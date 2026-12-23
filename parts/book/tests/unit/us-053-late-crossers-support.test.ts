// The support code of the #117 tests (RPG Publisher, US-053 AC-23):
// `tests/support/late-crossers.ts` is pure (no fonts: the root test of Publish
// Game imports it) and writes the invented books from parameters; its column
// sections and footnote heads are copies of `section`/`sweepBook`
// (tests/support/rpgp-us-018.ts) and `blockSource`
// (tests/support/rpgp-issue-104.ts), which read fonts when imported. The
// layouts that the G2 search measured (page numbers, lines) hold only while
// the copies give the same text; this test is the "why" if they ever differ
// (SCAR-028, as tests/unit/us-053-keep-books-support.test.ts for `filler`).
// Nothing here is red: it states the support code's own contract.
import {describe, expect, it} from 'vitest';
import {
  COLUMN_SECTIONS,
  LATE_BOOKS,
  columnHead,
  columnSection,
  footnoteHead,
  lateUnits,
} from '../support/late-crossers';
import {sweepBook, section} from '../support/rpgp-us-018';
import {blockSource} from '../support/rpgp-issue-104';

describe('tests/support/late-crossers.ts: the pure books give the text of the originals', () => {
  it('a column section: `columnSection(i, n)` is `section(i, n, true)`', () => {
    for (const [i, n] of [
      [0, 2],
      [1, 9],
      [2, 26],
      [5, 0],
    ] as const) {
      expect(columnSection(i, n)).toBe(section(i, n, true));
    }
  });

  it('a column head: `columnHead(lead)` is `sweepBook(lead, [[2, true], [9, true], [26, true]])`', () => {
    expect(COLUMN_SECTIONS).toEqual([2, 9, 26]);
    for (const lead of [0, 2, 6, 10]) {
      expect(columnHead(lead)).toBe(
        sweepBook(lead, [
          [2, true],
          [9, true],
          [26, true],
        ]),
      );
    }
    expect(columnHead(4, [3, 8])).toBe(
      sweepBook(4, [
        [3, true],
        [8, true],
      ]),
    );
  });

  it('a footnote head: `footnoteHead(kind, shape, pos)` is `blockSource(kind, shape, pos)` for every kind and the two shapes the books use', () => {
    for (const kind of ['paragraph', 'list item', 'quote'] as const) {
      for (const shape of ['first', 'lastButOne'] as const) {
        for (const pos of [21, 22, 23, 47, 48, 49]) {
          expect(footnoteHead(kind, shape, pos)).toBe(
            blockSource(kind, shape, pos),
          );
        }
      }
    }
  });

  it('the kept units are written as the G0 sweep wrote them (a heading `### Skill k %% keep %%` after `## Part k`)', () => {
    expect(lateUnits([[3, 1, 2]])).toBe(
      [
        '## Part 3',
        'P3- 0 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
        '### Skill 3 %% keep %%',
        'S3- 0 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.\n\nS3- 1 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      ].join('\n\n'),
    );
  });

  it('the measured books are all there: 3 column books and 4 footnote books, each with at least one late crosser', () => {
    expect(LATE_BOOKS.filter((b) => b.pass === 'column balancing')).toHaveLength(
      3,
    );
    expect(LATE_BOOKS.filter((b) => b.pass === 'footnote repair')).toHaveLength(
      4,
    );
    for (const book of LATE_BOOKS) {
      expect(book.late.length, book.name).toBeGreaterThan(0);
    }
  });
});
