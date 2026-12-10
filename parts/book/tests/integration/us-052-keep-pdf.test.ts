// US-052 AC-4 — keep-together against the real compiler: a kept region that
// does not fit the rest of the page moves as one piece — its heading and its
// last line share one page (on facing pages that page may be the right page of
// the spread). Without facing pages it moves to the next page. AC-5's
// too-long re-compile is plugin-side (tests/plugin/us-052-keep-too-long.test.ts);
// its real-compiler verification is the G5 book run (US-049 precedent, SCAR-045).
// Source of truth: docs/user-stories/US-052-keep-together.md.
// Test plan: docs/drafts/US-052-test-plan.md. Red until US-052 is implemented
// (G2, 2026-12-06).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  pageOf,
} from '../support/book';

afterAll(() => disposeBookCompiler());

// In the vault the writer writes `%% keep %%`; Obsidian delivers `<!-- keep -->`.
const KEEP = '<!-- keep -->';
const END = '<!-- /keep -->';

// A region that splits across pages without the keep (heading near the foot
// of p. 1, tail on p. 2) but fits one page with it.
const REGION = `${KEEP}\n\n### Example\n\n${filler(10, 'Region')}\n\nRegionEnd.\n\n${END}`;

describe(
  'US-052 AC-4 the keep region against the real compiler',
  {timeout: 120_000},
  () => {
    it('US-052 AC-4: facing pages on, the region stays within one spread (Example and RegionEnd share a spread)', async () => {
      const source = `# One\n\n${filler(4)}\n\n${REGION}\n\nAfter.`;
      const {pages} = await compileBook(source);
      const spread = (p: number) => Math.ceil(p / 2);
      expect(spread(pageOf(pages, 'Example'))).toBe(
        spread(pageOf(pages, 'RegionEnd')),
      );
      expect(pageOf(pages, 'Example')).toBeGreaterThan(0);
    });

    it('US-052 AC-4: facing pages off, the region moves to a later page unsplit', async () => {
      const source = `# One\n\n${filler(10)}\n\n${REGION}`;
      const {pages} = await compileBook(source, {facingPages: false});
      expect(pageOf(pages, 'Example')).toBe(pageOf(pages, 'RegionEnd'));
      expect(pageOf(pages, 'Example')).toBeGreaterThan(1);
    });
  },
);
