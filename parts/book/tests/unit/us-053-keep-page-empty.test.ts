// US-053 AC-20 item 8 (amendment 2026-12-24, RPG Publisher #116 reopened):
// `keepPageEmptyWarnings` reads, from the records of the layout that stands,
// which standing breaks leave a page without text. Constructed records (pure).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-20.
import {describe, expect, it} from 'vitest';
import {keepPageEmptyWarnings} from '../../src/core/compile';
import {KEEP_TOP, keepRecord, pairRecord} from '../support/keep-books';

const at = (line: number, pre: number, start: number) =>
  keepRecord(line, start, KEEP_TOP, start, 300, {page: pre, y: 400});
const lines = (spans: readonly unknown[], breaks: readonly number[]) =>
  keepPageEmptyWarnings(spans, breaks).map((w) => w.line);

describe('US-053 AC-20 item 8: keepPageEmptyWarnings', () => {
  it('names the region’s line, its page and the empty page before it', () => {
    expect(keepPageEmptyWarnings([at(456, 44, 46)], [456])).toEqual([
      {
        code: 'KEEP_PAGE_EMPTY',
        message:
          'The keep-together region from line 456 starts on PDF page 46, the next left-hand page; page 45 before it holds no text',
        line: 456,
      },
    ]);
  });

  it('a region that starts on the page after its text, or on the same page, leaves none', () => {
    expect(lines([at(5, 43, 44), at(9, 46, 46)], [5, 9])).toEqual([]);
  });

  it('a region without a standing break is not reported, however far it starts (a chapter opener or a page break moved it)', () => {
    expect(lines([at(5, 44, 46), at(9, 50, 52)], [9])).toEqual([9]);
  });

  it('several are reported in line order, whatever the order of the records', () => {
    expect(lines([at(90, 50, 52), at(5, 44, 46)], [90, 5])).toEqual([5, 90]);
  });

  it('a pair writes no pre record and is never reported; no records give no warning', () => {
    expect(lines([pairRecord(7, 44, 100, 46, 200)], [7])).toEqual([]);
    expect(lines([], [7])).toEqual([]);
  });
});
