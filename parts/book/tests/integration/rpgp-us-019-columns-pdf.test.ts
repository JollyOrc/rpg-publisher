// RPG Publisher US-019 (#48, ticket #69) AC-11, D8 — placed pictures inside a
// two-column section, further cases in the PDF (added at #69; the story's
// examples, the composed case and the sweep are in
// rpgp-us-019-place-pdf.test.ts): a paragraph with text around its pictures,
// two pictures in one paragraph, a placement by a region or a kind, pictures
// that are not placed (callout, kept passage, missing file) and the compiles.
// Through the export with the real compiler (`rpgp-us-018.ts`). Cases the
// story does not settle are marked "chosen" (docs/technical/tests.md, "#69
// coded"). Time limits (SCAR-030): measured 2026-12-15 an export 0.05 to 0.3 s
// with the feature; 60 s per test, 120 s for the compile sweep.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md.
import {afterAll, describe, expect, it} from 'vitest';
import {withColumnsUnbalanced} from '../../src/core/compile/columns';
import {
  BOOK_IMAGES,
  FURNITURE_ON,
  compileSource,
  convertBook,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {readPdfPages} from '../support/pdf';
import {exportBook as exportWith, type Exported} from '../support/rpgp-us-018';
import {
  expectEveryParagraphOnce,
  isPicturePage,
  labels,
  overlaps,
  pageHolding,
  picturePages,
} from '../support/rpgp-us-019-place';

afterAll(() => disposeBookCompiler());

const HEAVY = {timeout: 60_000};
const SWEEP = {timeout: 120_000};

const exportBook = (
  source: string,
  options: BookOptions = {},
): Promise<Exported> =>
  exportWith(source, {furniture: FURNITURE_ON, ...options}, {});

const BLEED = '![[map.png|bleed]]';
/**
 * Two lines of text; a one-line paragraph before the picture is in the
 * "page of the picture is full" cases below.
 */
const LONG =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua';

/** A column section: `lead` paragraphs, `middle`, `tail` paragraphs, then Tides. */
const section = (lead: number, middle: string, tail: number): string =>
  [
    '# Harbour',
    '',
    '## Shoals %% columns %%',
    '',
    filler(lead, 'Bw'),
    '',
    middle,
    '',
    filler(tail, 'Aw'),
    '',
    '## Tides',
    '',
    filler(2, 'Tw'),
  ].join('\n');

const ALL = (lead: number, tail: number, extra: string[] = []): string[] => [
  ...labels('Bw', lead),
  ...extra,
  ...labels('Aw', tail),
  ...labels('Tw', 2),
];
const PREFIXES = ['Bw', 'Mid', 'Aw', 'Tw'];

describe(
  'RPG Publisher US-019 AC-11 (#69) text and pictures in one paragraph of a column section',
  HEAVY,
  () => {
    it('AC-11 (chosen): a paragraph with text on both sides of a bleed picture: both halves stay in the columns, every word once, in order; picture page 2 free of text', async () => {
      const run = await exportBook(
        section(6, `Mid 0 ${LONG} ${BLEED} Mid 1 consectetur.`, 10),
      );
      expect(run.pages).toHaveLength(3);
      expect(picturePages(run.pages)).toEqual([2]);
      expect(isPicturePage(run.pages[1])).toBe(true);
      // Both halves of the paragraph print on page 1, before the picture's page.
      expect(pageHolding(run.pages, 'Mid 0')).toBe(1);
      expect(pageHolding(run.pages, 'Mid 1')).toBe(1);
      expect(run.pages[0]!.text).toContain('consectetur.');
      expectEveryParagraphOnce(
        run.pages,
        ALL(6, 10, ['Mid 0', 'Mid 1']),
        PREFIXES,
      );
      expect(overlaps(run.pages)).toEqual([]);
    });

    it('AC-11 (chosen): two pictures in one paragraph (bleed, then page): two picture pages in that order, the three text parts in the columns, every word once', async () => {
      const run = await exportBook(
        section(
          6,
          `Mid 0 ${LONG} ${BLEED} Mid 1 ${LONG} ![[map.png|page]] Mid 2 elit.`,
          4,
        ),
      );
      expect(picturePages(run.pages)).toEqual([2, 3]);
      expect(run.pages[1]!.images[0]!.width).toBeCloseTo(918, 0);
      expect(run.pages[2]!.images[0]!.width).toBeCloseTo(300, 0);
      for (const n of [1, 2]) expect(run.pages[n]!.text.trim()).toBe('');
      expectEveryParagraphOnce(
        run.pages,
        ALL(6, 4, ['Mid 0', 'Mid 1', 'Mid 2']),
        PREFIXES,
      );
      expect(overlaps(run.pages)).toEqual([]);
    });

    it('AC-11: a picture that stands alone in its paragraph and a paragraph of text that holds one cut the section alike (one picture page each)', async () => {
      const alone = await exportBook(section(6, BLEED, 10));
      const joined = await exportBook(
        section(6, `Mid 0 ${LONG} ${BLEED} Mid 1`, 10),
      );
      for (const run of [alone, joined]) {
        expect(picturePages(run.pages)).toEqual([2]);
        expect(pageHolding(run.pages, 'Tides')).toBe(3);
      }
    });
  },
);

describe(
  'RPG Publisher US-019 AC-11 (#69) the placement comes from a region or a kind',
  HEAVY,
  () => {
    const example = (middle: string) => section(6, middle, 10);
    const check = (run: Exported) => {
      expect(run.pages).toHaveLength(3);
      expect(picturePages(run.pages)).toEqual([2]);
      expect(isPicturePage(run.pages[1])).toBe(true);
      expect(pageHolding(run.pages, 'Tides')).toBe(3);
      expectEveryParagraphOnce(run.pages, ALL(6, 10), ['Bw', 'Aw', 'Tw']);
      expect(overlaps(run.pages)).toEqual([]);
    };

    it('AC-11: `%% images bleed %%` around the picture: the same pages as an own piece', async () => {
      check(
        await exportBook(
          example('%% images bleed %%\n\n![[map.png]]\n\n%% /images %%'),
        ),
      );
    });

    it('AC-11: a kind with `place: bleed`: the same pages as an own piece', async () => {
      check(
        await exportBook(example('![[map.png|kind plate]]'), {
          extra: {images: {kinds: {plate: {place: 'bleed'}}}},
        }),
      );
    });

    it('AC-11 (control): an own piece gives the same pages', async () => {
      check(await exportBook(example(BLEED)));
    });
  },
);

describe(
  'RPG Publisher US-019 AC-11 (#69) a picture that is not placed does not interrupt the columns',
  HEAVY,
  () => {
    const cases: [string, string][] = [
      [
        'a callout of the section (IMAGE_PLACE_IGNORED)',
        `> [!note] Tide table\n> Text.\n>\n> ${BLEED}`,
      ],
      [
        'a kept passage of the section (KEEP_BREAK_DROPPED)',
        `%% keep %%\n\nKept text.\n\n${BLEED}\n\n%% /keep %%`,
      ],
      ['a missing file', '![[nowhere.png|bleed]]'],
    ];
    for (const [where, middle] of cases) {
      it(`AC-11: ${where}: no page of its own, the section keeps its two columns, every paragraph once`, async () => {
        const run = await exportBook(section(6, middle, 10));
        expect(run.pages.filter((p) => isPicturePage(p))).toEqual([]);
        expect(run.pages.every((p) => p.text.trim() !== '')).toBe(true);
        expectEveryParagraphOnce(run.pages, ALL(6, 10), ['Bw', 'Aw', 'Tw']);
        expect(overlaps(run.pages)).toEqual([]);
      });
    }
  },
);

// With half a point left free on the picture's page, the bundled Typst 0.14.2
// ran the box or columns after the picture through that rest and stopped with
// "tags weren't properly closed" (measured 2026-12-15). The picture's slot
// is as high as the text area, so nothing is left.
describe('RPG Publisher US-019 AC-2, AC-11 (#69) the page of the picture is full', () => {
  const quoted = filler(8, 'Aw')
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n');
  const CASES: [string, (lead: number) => string][] = [
    [
      'a one-line paragraph, the picture, columns resumed',
      (n) => section(n, `Mid-1 word\n\n${BLEED}`, 8),
    ],
    [
      'a picture above a column section',
      (n) =>
        `# Harbour\n\n${filler(n, 'Bw')}\n\n${BLEED}\n\n## Shoals %% columns %%\n\n${filler(12, 'Aw')}\n\n## Tides\n\n${filler(2, 'Tw')}`,
    ],
    [
      'a picture above a long callout, no columns',
      (n) =>
        `# Harbour\n\n${filler(n, 'Bw')}\n\nMid-1 word\n\n${BLEED}\n\n> [!note] Tide table\n${quoted}`,
    ],
  ];
  for (const [what, make] of CASES) {
    for (const form of ['export', 'preview'] as const) {
      it(
        `AC-2, AC-11: ${what}: 0 to 14 paragraphs before it compile, one text-free picture page (${form} columns)`,
        async () => {
          for (let lead = 0; lead <= 14; lead++) {
            const result = await convertBook(make(lead), {
              furniture: FURNITURE_ON,
            });
            const files = Object.fromEntries(
              result.assets.map((use) => [
                use.to,
                BOOK_IMAGES[use.from] as Uint8Array,
              ]),
            );
            const typ =
              form === 'preview'
                ? withColumnsUnbalanced(result.typ)
                : result.typ;
            const pages = readPdfPages(await compileSource(typ, files));
            const pics = picturePages(pages);
            expect(pics, `lead ${lead}`).toHaveLength(1);
            expect(isPicturePage(pages[pics[0]! - 1]), `lead ${lead}`).toBe(
              true,
            );
          }
        },
        SWEEP.timeout,
      );
    }
  }
});

describe('RPG Publisher US-019 AC-11 (#69) compiles', HEAVY, () => {
  // D4 of US-018: the first compile and at most three balancing compiles.
  // A placed picture adds none of its own (measured 2026-12-15, bundled
  // Typst 0.14.2: the 6/10 example 1 compile, the 20/30 example 1).
  const LIMIT = 1 + 3;

  it('AC-11: the 6/10 and the 20/30 examples compile within the balancing budget of US-018', async () => {
    for (const [piece, lead, tail] of [
      [BLEED, 6, 10],
      ['![[map.png|page]]', 20, 30],
    ] as const) {
      const run = await exportBook(section(lead, piece, tail));
      expect(run.compiles, `${lead}/${tail}`).toBeLessThanOrEqual(LIMIT);
    }
  });

  it(
    'AC-11 (SCAR-021): across the page edge (0 to 24 paragraphs before a bleed picture) every export compiles within the budget',
    async () => {
      for (let lead = 0; lead <= 24; lead++) {
        const run = await exportBook(section(lead, BLEED, 8));
        expect(run.compiles, `lead ${lead}`).toBeLessThanOrEqual(LIMIT);
      }
    },
    SWEEP.timeout,
  );
});
