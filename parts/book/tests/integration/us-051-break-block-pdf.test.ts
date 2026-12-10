// US-051 AC-1, AC-2 — the `o2t-break` block with the real compiler: the block
// puts the next heading on the page its rule says (the US-025 page tables),
// and with facing pages off a side acts as a plain page break.
// Source of truth: docs/user-stories/US-051-section-break-from-note-frontmatter.md.
// Red until US-051 is implemented (G2, 2026-12-05).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  isBlank,
  pageOf,
} from '../support/book';

afterAll(() => disposeBookCompiler());

const BOOK = '# One\n\n## A\n\nText a.';
const block = (rule: string): string =>
  ['```o2t-break', rule, '```'].join('\n');
const BLOCK = block('right');

describe(
  'US-051 AC-1, AC-2 the block against the real compiler',
  {timeout: 120_000},
  () => {
    it('US-051 AC-1: block `right` before the second h1: p. 1 One, blank p. 2 (folio only), p. 3 Two', async () => {
      const source = `${BOOK}\n\n${BLOCK}\n\n# Two\n\n## C\n\nText c.`;
      const {pages} = await compileBook(source);
      expect(pages).toHaveLength(3);
      expect(pages[0]?.text).toContain('One');
      expect(isBlank(pages[1])).toBe(true);
      expect(pages[1]?.footer).toBe('2');
      expect(pages[2]?.text).toContain('Two');
      expect(pages[2]?.footer).toBe('3');
    });

    it('US-051 AC-2: facing pages off, block `page` before an h2: two pages, the h2 on p. 2, no blank page', async () => {
      // The filler fits on p. 1 on its own today; with the block, Sect moves to p. 2.
      const source = `# One\n\n${filler(3)}\n\n${block('page')}\n\n## Sect\n\nText s.`;
      const {pages} = await compileBook(source, {facingPages: false});
      expect(pages).toHaveLength(2);
      expect(pages[0]?.text).toContain('One');
      expect(pageOf(pages, 'Sect')).toBe(2);
      expect(isBlank(pages[0])).toBe(false);
      expect(isBlank(pages[1])).toBe(false);
    });
  },
);
