// US-016 AC-14b (amendment 2026-12-22, RPG Publisher #116, owner D3) against
// the real compiler: the title of a callout stays on the page of its first
// picture. Before, a picture directly after the title that the fit rule
// (US-028) pushed to the next page left the title alone at the foot of its
// page.
//
// Every assertion reads the pages of an export through `runExport` (fit loop
// and keep passes as in the plugin). A5 print, `images.minScale` 60 unless the
// case says otherwise, a generated 800 × 800 px picture shown at 300 px,
// `n` filler paragraphs of two lines before the box (n = 0 to 30; "stranded":
// the title's page has no picture). Measured 2026-12-22 (G1) and again here
// (G2, 2026-12-23; the second picture sizes, the two-line title and the other
// margins are G2's, SCAR-009, SCAR-019):
//
//   case                                   stranded n before #116
//   unkept, single or facing, 300 px       10–13, 26–29
//   kept, facing, 300 px                   26–29
//   kept, single, 300 px                   none (control)
//   minScale 100 (fit off), the three      none (control)
//   unkept facing, 200 px                  11–13, 27–29
//   unkept facing, 420 px                  8–13, 24–29, 39, 40
//   unkept facing, minScale 80             9–13, 24–29, 39, 40
//   two-line title, unkept / kept facing   10–13, 25–28, 40 / 25–28
//   other margins (28/32/20/12 mm), facing 8–12, 22–25, 35–38
//   A6 (margins 14/16/12/10 mm), facing    5–6, 12–13, 19–20, 26–27, 33–34, 40
//   A4 (margins 20/21/20/20 mm), single    18–21, 40
//   in a quote, unkept/kept, any layout    8–12, 24–28
//   in a callout, unkept facing / single   9–12, 25–28 (kept facing: 25–28; kept single: none)
//   in a list item, unkept/kept, any       9–13, 25–28
//   outer callout's title, then picture    10–13, 26–29 (kept facing: 26–29; kept single: none)
//
// Red until #116 is implemented: the sweeps that must find no stranded title
// fail with an AssertionError naming the positions. "(control)" tests pass
// today and must stay green. Invented text only (SCAR-035); every sweep has
// an explicit time limit (SCAR-030): about 0.4 s per export, 41 per sweep.
// Source of truth: parts/book/docs/user-stories/US-016-callout-styles.md AC-14b.
import {afterAll, describe, expect, it} from 'vitest';
import {resolvePageSetup} from '../../src/core/layout/page-setup';
import {disposeBookCompiler, filler} from '../support/book';
import {exportBook} from '../support/keep-last-check';
import type {PdfPage} from '../support/pdf';

afterAll(() => disposeBookCompiler());

const SWEEP = 900_000;

interface Setup {
  facing: boolean;
  keep: boolean;
  minScale: number;
  width: number;
  title: string;
  page?: {
    trimSize: string;
    margins: {top: number; bottom: number; inside: number; outside: number};
    gutter: number;
    bleed: number;
  };
}

const TITLE = 'Lantern Drill';
const LONG_TITLE =
  'The Lantern Drill of the Winding Harbour Road at Midnight in the Long Autumn Rain';
const A5 = {
  trimSize: 'A5',
  margins: {top: 18, bottom: 22, inside: 15, outside: 15},
  gutter: 5,
  bleed: 3,
};

const BASE: Setup = {
  facing: true,
  keep: false,
  minScale: 60,
  width: 300,
  title: TITLE,
};

type Shape = 'title+pic' | 'notitle+pic' | 'title+text+pic';

const boxOf = (shape: Shape, setup: Setup): string => {
  const pic = `> ![[grid.png|${setup.width}]]`;
  switch (shape) {
    case 'title+pic':
      return [`> [!example] ${setup.title}`, pic, '> Tail words.'].join('\n');
    case 'notitle+pic':
      return ['> [!example] ', pic, '> Tail words.'].join('\n');
    case 'title+text+pic':
      return [
        `> [!example] ${setup.title}`,
        '> Light the wick first.',
        pic,
        '> Tail words.',
      ].join('\n');
  }
};

/** The pages of an export of one box after `n` filler paragraphs. */
async function pagesOf(
  setup: Setup,
  n: number,
  shape: Shape = 'title+pic',
  box?: string,
): Promise<{pages: PdfPage[]; report: string}> {
  const source = `# Rules\n\n${filler(n, 'Pre')}\n\n${box ?? boxOf(shape, setup)}\n\nAfter ${filler(6, 'Aft')}`;
  const geometry =
    setup.page === undefined
      ? undefined
      : (() => {
          const r = resolvePageSetup({
            ...setup.page,
            slug: 0,
            facingPages: setup.facing,
          });
          if (!r.ok) throw new Error('bad page setup');
          return {...r.value, facingPages: setup.facing};
        })();
  const run = await exportBook(source, {
    facingPages: setup.facing,
    extra: {
      images: {minScale: setup.minScale},
      ...(setup.keep ? {callouts: {default: {keep: true}}} : {}),
      ...(geometry === undefined ? {} : {page: geometry}),
    },
  });
  return {pages: run.pages, report: run.report};
}

const pageHaving = (pages: PdfPage[], needle: string): number =>
  pages.findIndex((p) => p.text.includes(needle)) + 1;
const picturePages = (pages: PdfPage[]): number[] =>
  pages.map((p, i) => (p.hasImage ? i + 1 : 0)).filter((p) => p > 0);

/** The positions in `range` where the title's page has no picture. */
async function stranded(
  setup: Setup,
  range: readonly number[],
  key = 'Drill',
  box?: string,
): Promise<{n: number; title: number; pictures: number[]}[]> {
  const out: {n: number; title: number; pictures: number[]}[] = [];
  for (const n of range) {
    const {pages} = await pagesOf(setup, n, 'title+pic', box);
    const title = pageHaving(pages, key);
    const pictures = picturePages(pages);
    expect(title, `n = ${n}: the title is in the PDF`).toBeGreaterThan(0);
    expect(pictures.length, `n = ${n}: the picture is in the PDF`).toBe(1);
    if (!pictures.includes(title)) out.push({n, title, pictures});
  }
  return out;
}

const upTo = (max: number): number[] =>
  Array.from({length: max + 1}, (_, i) => i);
const span = (from: number, to: number): number[] =>
  Array.from({length: to - from + 1}, (_, i) => from + i);

describe(
  'US-016 AC-14b: a title, then a picture — the title goes with its picture',
  {timeout: SWEEP},
  () => {
    it('unkept box, facing pages, 300 px, minScale 60: no title alone at a page foot at 0 to 30 paragraphs before', async () => {
      expect(await stranded(BASE, upTo(30))).toEqual([]);
    });

    it('unkept box, single pages, 300 px, minScale 60: the same', async () => {
      expect(await stranded({...BASE, facing: false}, upTo(30))).toEqual([]);
    });

    it('kept box (`callouts.default.keep`), facing pages: the same (a kept region may run over its spread; the title still goes with its picture)', async () => {
      expect(await stranded({...BASE, keep: true}, upTo(30))).toEqual([]);
    });

    it('(control) kept box, single pages: the unbreakable wrapper moves the whole box — never stranded, as before', async () => {
      expect(
        await stranded({...BASE, keep: true, facing: false}, upTo(30)),
      ).toEqual([]);
    });

    it('(control) minScale 100 (fit off), the three layouts: never stranded, as before', async () => {
      for (const setup of [
        {...BASE, minScale: 100},
        {...BASE, minScale: 100, facing: false},
        {...BASE, minScale: 100, keep: true},
      ]) {
        expect(await stranded(setup, upTo(30))).toEqual([]);
      }
    });

    it('SCAR-009: another picture size — 200 px and 420 px (unkept, facing)', async () => {
      expect(
        await stranded({...BASE, width: 200}, [
          ...span(9, 14),
          ...span(25, 30),
        ]),
      ).toEqual([]);
      expect(
        await stranded({...BASE, width: 420}, [
          ...span(6, 14),
          ...span(22, 30),
          ...span(38, 40),
        ]),
      ).toEqual([]);
    });

    it('SCAR-019: another minScale — 80 (unkept, facing)', async () => {
      expect(
        await stranded({...BASE, minScale: 80}, [
          ...span(7, 14),
          ...span(22, 30),
          ...span(38, 40),
        ]),
      ).toEqual([]);
    });

    it('SCAR-009: a two-line title, unkept and kept (facing)', async () => {
      const two = {...BASE, title: LONG_TITLE};
      const range = [...span(8, 14), ...span(23, 30), 40];
      expect(await stranded(two, range, 'Winding Harbour')).toEqual([]);
      expect(
        await stranded({...two, keep: true}, range, 'Winding Harbour'),
      ).toEqual([]);
    });

    it('SCAR-009: other margins and other page sizes — 28/32/20/12 mm margins, A6, A4 single (unkept)', async () => {
      expect(
        await stranded(
          {
            ...BASE,
            page: {
              ...A5,
              margins: {top: 28, bottom: 32, inside: 20, outside: 12},
            },
          },
          [...span(6, 14), ...span(20, 26), ...span(33, 39)],
        ),
      ).toEqual([]);
      expect(
        await stranded(
          {
            ...BASE,
            width: 200,
            page: {
              ...A5,
              trimSize: 'A6',
              margins: {top: 14, bottom: 16, inside: 12, outside: 10},
            },
          },
          [
            ...span(4, 7),
            ...span(11, 14),
            ...span(18, 21),
            ...span(25, 28),
            ...span(32, 35),
            40,
          ],
        ),
      ).toEqual([]);
      // Margins that differ by 1 mm: equal margins on all four sides make the
      // fit helper fail with `minScale` under 100 (RPG Publisher #118, a bug
      // of its own, not fixed here).
      expect(
        await stranded(
          {
            ...BASE,
            facing: false,
            page: {
              trimSize: 'A4',
              margins: {top: 20, bottom: 21, inside: 20, outside: 20},
              gutter: 0,
              bleed: 0,
            },
          },
          [...span(16, 23), 40],
        ),
      ).toEqual([]);
    });

    // The helper that writes a callout also writes it inside a quote, another
    // callout and a list item; measured 2026-12-23 (G2): the same stranding.
    it('AC-14b: a callout in a quote, in another callout, in a list item, and a callout whose title is followed by its picture and then an inner callout — the same rule (unkept and kept, facing and single)', async () => {
      const nested: Record<string, {box: string; range: number[]}> = {
        'in a quote': {
          box: '> > [!example] Lantern Drill\n> > ![[grid.png|300]]\n> > Tail words.',
          range: [...span(6, 14), ...span(22, 30)],
        },
        'in a callout': {
          box: '> [!note] Outer\n> > [!example] Lantern Drill\n> > ![[grid.png|300]]\n> > Tail words.',
          range: [...span(7, 14), ...span(23, 30)],
        },
        'in a list item': {
          box: '- Item one\n\n  > [!example] Lantern Drill\n  > ![[grid.png|300]]\n  > Tail words.',
          range: [...span(7, 14), ...span(23, 30)],
        },
        'outer title, picture, inner callout': {
          box: '> [!note] Lantern Drill\n> ![[grid.png|300]]\n> > [!example] Inner\n> > Tail words.',
          range: [...span(8, 14), ...span(24, 30)],
        },
      };
      for (const [name, {box, range}] of Object.entries(nested)) {
        for (const setup of [
          BASE,
          {...BASE, facing: false},
          {...BASE, keep: true},
        ]) {
          expect(
            await stranded(setup, range, 'Drill', box),
            `${name}, facing ${String(setup.facing)}, keep ${String(setup.keep)}`,
          ).toEqual([]);
        }
      }
    });

    it('AC-14b: no warning code is added and the layout settles: no IMAGE_FIT_UNSETTLED, no LAYOUT_NOT_SETTLED, no KEEP_ warning, at the positions that strand a title today', async () => {
      for (const setup of [BASE, {...BASE, keep: true}]) {
        for (const n of [10, 11, 12, 13, 26, 27, 28, 29]) {
          const {report} = await pagesOf(setup, n);
          expect(report, `n = ${n}`).not.toContain('IMAGE_FIT_UNSETTLED');
          expect(report, `n = ${n}`).not.toContain('LAYOUT_NOT_SETTLED');
          expect(report, `n = ${n}`).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
        }
      }
    });
  },
);

describe(
  'US-016 AC-14b: the cases that stay as they are',
  {timeout: SWEEP},
  () => {
    it('(control) a title, then text, then the picture: the title stays with its text; only the picture may move on alone — in the three layouts, 0 to 30', async () => {
      for (const setup of [
        BASE,
        {...BASE, facing: false},
        {...BASE, keep: true},
      ]) {
        for (const n of upTo(30)) {
          const {pages} = await pagesOf(setup, n, 'title+text+pic');
          expect(
            pageHaving(pages, 'Drill'),
            `n = ${n}, facing ${String(setup.facing)}, keep ${String(setup.keep)}`,
          ).toBe(pageHaving(pages, 'Light the wick first'));
        }
      }
    });

    it('(control) a box without a title: the picture moves alone as today — the page of the picture at 0 to 30 paragraphs, unkept, facing (measured 2026-12-22 and 2026-12-23)', async () => {
      const at: number[] = [];
      for (const n of upTo(30)) {
        const {pages} = await pagesOf(BASE, n, 'notitle+pic');
        at.push(picturePages(pages)[0] ?? 0);
      }
      // 0–9 on page 1, 10–25 on page 2, 26–30 on page 3 (G1's table of the
      // same book, unchanged).
      expect(at).toEqual([
        ...Array(10).fill(1),
        ...Array(16).fill(2),
        ...Array(5).fill(3),
      ]);
    });

    it('AC-14b “no shrinking” (control): a title and a picture taller than the text area together — the picture is as high as in the same box without a title, the title stays on its page; minScale 60 and 100', async () => {
      for (const minScale of [60, 100]) {
        const tall = (title: string): string =>
          `> [!example] ${title}\n> ![[tall.png]]\n> Tail words.`;
        const height = async (title: string): Promise<number> => {
          const {pages} = await pagesOf(
            {...BASE, minScale},
            4,
            'title+pic',
            tall(title),
          );
          const drawn = pages.flatMap((p) => p.images);
          expect(drawn, `minScale ${minScale}: one picture`).toHaveLength(1);
          return drawn[0]!.height;
        };
        const withTitle = await height(TITLE);
        const without = await height('');
        expect(withTitle, `minScale ${minScale}`).toBeCloseTo(without, 1);
      }
    });
  },
);
