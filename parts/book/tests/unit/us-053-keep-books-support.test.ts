// The support code of the #116 tests (RPG Publisher, US-053 AC-20 to AC-22):
// `filler` of tests/support/keep-books.ts (pure, no fonts: the root tests of
// Publish Game import it) is a copy of `filler` of tests/support/book.ts (it
// reads fonts when imported). The invented books of the keep tests are built
// from the first, the older tests from the second; if the two ever differ, the
// layouts that the G2 search measured (page numbers, positions) change without
// any test saying why. This test is that "why" (SCAR-028).
// Nothing here is red: it states the support code's own contract.
import {describe, expect, it} from 'vitest';
import {filler as bookFiller} from '../support/book';
import {filler as keepFiller} from '../support/keep-books';

describe('tests/support: the two `filler` functions give the same text', () => {
  it('for 0, 1 and 14 paragraphs with the default word', () => {
    for (const n of [0, 1, 14]) {
      expect(keepFiller(n)).toBe(bookFiller(n));
    }
  });

  it('for a given word, as the invented books call it (`P3-`, `S17-`, `End`)', () => {
    for (const word of ['P3-', 'S17-', 'End', 'K1-']) {
      expect(keepFiller(6, word)).toBe(bookFiller(6, word));
    }
  });
});
