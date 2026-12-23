// RPG Publisher US-017 AC-5 (amendment 2026-12-22, #116) against the real
// compiler: a box that sets `keepWithPrevious` keeps its introductory
// paragraph, its title and its first picture on one page; the title rule of
// Book US-016 AC-14b and the pair rule do not compete; and a pair writes no
// pre record, so the last check of Book US-053 AC-20 never calls its break
// unneeded (plugin side: tests/plugin/us-053-keep-last-check.test.ts, the
// control “a pair … is never called unneeded”).
//
// Measured 2026-12-22 (G1) and again 2026-12-23 (G2): 4 layouts (single and
// facing pages, kept and unkept) × 31 positions, A5 print, `minScale` 60, a
// generated 800 × 800 px picture at 300 px: the three are never apart. All
// tests here pass today and must stay green after #116 (nothing is red: AC-5
// only states that the new rule leaves the pair as it is). Invented text only
// (SCAR-035); explicit time limit (SCAR-030): 31 exports per layout, 0.4 s
// each.
// Source of truth: docs/user-stories/US-017-keep-callout-with-previous.md AC-5.
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler, filler, convertBook} from '../support/book';
import {exportBook} from '../support/keep-last-check';

afterAll(() => disposeBookCompiler());

const SWEEP = 900_000;

const source = (n: number): string =>
  [
    '# Rules',
    filler(n, 'Pre'),
    'Intro words before the box.',
    ['> [!example] Lantern Drill', '> ![[grid.png|300]]', '> Tail words.'].join(
      '\n',
    ),
    `After ${filler(6, 'Aft')}`,
  ].join('\n\n');

const extra = (keep: boolean) => ({
  images: {minScale: 60},
  callouts: {
    example: {keepWithPrevious: true, ...(keep ? {keep: true} : {})},
  },
});

describe(
  'RPG Publisher US-017 AC-5: the pair of a paragraph and a box',
  {timeout: SWEEP},
  () => {
    for (const facing of [true, false]) {
      for (const keep of [false, true]) {
        it(`(control) facing ${String(facing)}, keep ${String(keep)}: the introductory paragraph, the title and the picture stand on one page, at 0 to 30 paragraphs before`, async () => {
          const apart: string[] = [];
          for (let n = 0; n <= 30; n++) {
            const run = await exportBook(source(n), {
              facingPages: facing,
              extra: extra(keep),
            });
            const page = (needle: string): number =>
              run.pages.findIndex((p) => p.text.includes(needle)) + 1;
            const pic = run.pages.findIndex((p) => p.hasImage) + 1;
            const pages = [page('Intro words'), page('Drill'), pic];
            expect(Math.min(...pages), `n = ${n}`).toBeGreaterThan(0);
            if (new Set(pages).size !== 1)
              apart.push(`n=${n}: ${pages.join('/')}`);
          }
          expect(apart).toEqual([]);
        });
      }
    }

    it('(control) a pair writes no pre record: its region has no `<o2t-keep-pre>` line, so the last check never reads it (read in blocks.ts, measured here in the written Typst)', async () => {
      const result = await convertBook(source(12), {
        facingPages: true,
        extra: extra(false),
      });
      expect(result.typ).not.toContain('<o2t-keep-pre>');
    });
  },
);
