// RPG Publisher US-021 (#49, #106) AC-11 — where a picture of the folio row
// stands against the row's text, read back from the PDF with Book's reader
// (`footerRuns`, `footerImages`) on facing (right and left) and single pages:
// `bottom` the foot on the baseline, `top` the top at the cap height above it,
// `center` the middle at half the cap height; the text never moves (every
// footer run, every body line, the picture's x and the page count equal to
// `bottom`, SCAR-021); a 1-line picture stands in the same place under all
// three; the same distances on every page; 12 pt body; and the controls: the
// reader against known numbers (SCAR-028) and `bottom`, set or built-in, at
// the positions of 8bb6176 (#101; golden numbers read from that build on
// 2026-12-21, SCAR-027). The limits and the warning are in
// rpgp-issue-106-row-limits-pdf.test.ts, composed rows and the other routes in
// rpgp-issue-106-row-composed-pdf.test.ts. Red until #106 is implemented (G2,
// 2026-12-21); the controls (named so) pass today. Invented text only
// (SCAR-035); explicit time limits (SCAR-030); every compile has its own
// sources (SCAR-047).
//
// The numbers (A5 print, body 10 pt, cap 5.922 pt): 2 lines 17.694 pt; `top`
// 5.92 above and 11.77 below the baseline, `center` 11.81 above and 5.89
// below; 3 lines (29.46) `top` 5.92 and 23.54, `center` 17.69 and 11.77 (G0,
// scratch issue-106/g0); body 12 pt (cap 7.106): 2 lines (21.23) `top` 7.11 and
// 14.13, `center` 14.17 and 7.06 (G2, scratch issue-106/g2/b12.txt).
import {afterAll, describe, expect, it} from 'vitest';
import {compileBook, disposeBookCompiler, filler} from '../support/book';
import type {PdfPage} from '../support/pdf';
import {
  against,
  capHeight,
  chapter,
  drawn,
  expectReach,
  folioOf,
  furniture,
  geometry,
  HEAVY,
  mark,
  pictureHeight,
  reach,
  ROW_ALIGNS,
  SIDES,
  type RowAlign,
} from '../support/rpgp-issue-106';

afterAll(disposeBookCompiler);

const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;
const r2 = (n: number): number => Math.round(n * 100) / 100;
/** What a reader sees of a page's footer, rounded to 0.01 pt. */
const footerOf = (page: PdfPage) => ({
  runs: page.footerRuns.map((r) => [r.text, r2(r.x), r2(r.top), r2(r.size)]),
  images: page.footerImages.map((i) => [
    r2(i.left),
    r2(i.right),
    r2(i.top),
    r2(i.bottom),
  ]),
});

describe(
  'RPG Publisher US-021 AC-11 controls: the reader and `bottom` at the positions of 8bb6176',
  HEAVY,
  () => {
    it('AC-11 control (SCAR-028): the reader gives the cap height and the 2-line height of the story, the foot on the baseline (568.60 pt from the top)', async () => {
      const {pages} = await compileBook(onePage('![[map.png]]'), {
        furniture: furniture(1),
      });
      const one = against(pages[0]!, 0);
      expect(one.baseline).toBeCloseTo(568.6, 1);
      expect(one.picture.height).toBeCloseTo(5.92, 2);
      expect(one.picture.height).toBeCloseTo(capHeight(), 2);
      expect(one.below).toBeCloseTo(0, 1);
      const two = await compileBook(onePage('![[map.png]]'), {});
      const own = against(two.pages[0]!, 0);
      expect(own.picture.height).toBeCloseTo(17.69, 2);
      expect(own.above).toBeCloseTo(17.69, 2);
      expect(own.below).toBeCloseTo(0, 1);
    });

    // Read from the build of 8bb6176 (HEAD at G0 and G2 of #106): the chapter
    // `Watch ◆ ![[map.png]] pier`, twelve pages, the default 2 lines.
    const GOLD = {
      facing: {
        0: {
          runs: [
            ['Watch ◆ ', 294.89, 568.6, 9],
            [' pier', 355.6, 568.6, 9],
            ['1', 381.33, 568.6, 9],
          ],
          images: [[329.05, 355.6, 550.91, 568.6]],
        },
        10: {
          runs: [
            ['Watch ◆ ', 290.71, 568.6, 9],
            [' pier', 351.41, 568.6, 9],
            ['11', 377.14, 568.6, 9],
          ],
          images: [[324.87, 351.41, 550.91, 568.6]],
        },
        11: {
          runs: [
            ['12', 51.02, 568.6, 9],
            ['Watch ◆ ', 68.39, 568.6, 9],
            [' pier', 129.1, 568.6, 9],
          ],
          images: [[102.56, 129.1, 550.91, 568.6]],
        },
      },
      single: {
        0: {
          runs: [
            ['1', 223.26, 568.6, 9],
            ['Watch ◆ ', 236.45, 568.6, 9],
            [' pier', 297.15, 568.6, 9],
          ],
          images: [[270.61, 297.15, 550.91, 568.6]],
        },
        11: {
          runs: [
            ['12', 221.17, 568.6, 9],
            ['Watch ◆ ', 238.54, 568.6, 9],
            [' pier', 299.24, 568.6, 9],
          ],
          images: [[272.7, 299.24, 550.91, 568.6]],
        },
      },
    } as const;

    it.each(SIDES)(
      'AC-11 control (SCAR-027): with `bottom` set, and with nothing set, every footer run and picture of the %s pages is where 8bb6176 puts it',
      async (name, side) => {
        const set = await compileBook(
          chapter('Watch ◆ ![[map.png]] pier', 12),
          {
            ...side,
            furniture: furniture(undefined, 'bottom'),
          },
        );
        const unset = await compileBook(
          chapter('Watch ◆ ![[map.png]] pier', 12),
          side,
        );
        expect(set.pages).toHaveLength(12);
        for (const [index, want] of Object.entries(GOLD[name as 'facing'])) {
          expect(
            footerOf(set.pages[Number(index)]!),
            `set, page ${index}`,
          ).toEqual(want);
          expect(
            footerOf(unset.pages[Number(index)]!),
            `unset, page ${index}`,
          ).toEqual(want);
        }
        expect(set.pages.map((p) => p.footer)).toEqual(
          unset.pages.map((p) => p.footer),
        );
      },
    );

    it('AC-11 control: `bottom` at 3 lines is drawn at D (27.18 pt) with the top at the text area’s foot, as in AC-10', async () => {
      const {pages} = await compileBook(onePage('![[map.png]]'), {
        furniture: furniture(3, 'bottom'),
      });
      const seen = against(pages[0]!, 0);
      expect(seen.picture.height).toBeCloseTo(27.18, 1);
      expect(seen.picture.top).toBeCloseTo(541.42, 1);
      expect(seen.below).toBeCloseTo(0, 1);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-11 where the picture stands (%s pages)',
  HEAVY,
  (_, side) => {
    it.each([
      // lines, alignment, above the baseline, below it (G0, 10 pt body)
      [2, 'bottom', 17.69, 0],
      [2, 'top', 5.92, 11.77],
      [2, 'center', 11.81, 5.89],
      [3, 'top', 5.92, 23.54],
      [3, 'center', 17.69, 11.77],
    ] as const)(
      'AC-11: %s lines under %s: %s pt above the baseline, %s pt below (measured at G0)',
      async (lines, align, above, below) => {
        for (const file of ['map', 'tall']) {
          const {pages} = await compileBook(onePage(`![[${file}.png]]`), {
            ...side,
            furniture: furniture(lines, align),
          });
          const seen = against(pages[0]!, 0, file);
          expectReach(seen, {above, below}, `${file} ${lines} ${align}`);
          // Never squeezed: the aspect of the file is kept.
          expect(seen.picture.width / seen.picture.height, file).toBeCloseTo(
            file === 'map' ? 3 / 2 : 2 / 3,
            2,
          );
          expect(seen.picture.height, file).toBeCloseTo(
            pictureHeight(lines),
            1,
          );
        }
      },
    );

    it('AC-11: with nothing set the picture stands on the baseline (`bottom` is the built-in)', async () => {
      const {pages} = await compileBook(onePage('![[map.png]]'), side);
      expectReach(against(pages[0]!, 0), {above: 17.69, below: 0}, 'default');
    });

    it.each(ROW_ALIGNS)(
      'AC-11: %s: a 300 × 200 and a 200 × 300 px picture at 1, 2, 3 and 4 lines stand where the rule puts them (drawn at the limit where the lines do not fit)',
      async (align) => {
        for (const file of ['map', 'tall']) {
          for (const lines of [1, 2, 3, 4]) {
            const {pages} = await compileBook(onePage(`![[${file}.png]]`), {
              ...side,
              furniture: furniture(lines, align),
            });
            const label = `${file}, ${lines} lines, ${align}`;
            const seen = against(pages[0]!, 0, label);
            const height = drawn(lines, align);
            expect(seen.picture.height, label).toBeCloseTo(height, 1);
            expectReach(seen, reach(align, height), label);
          }
        }
      },
    );

    it.each([
      ['top', 7.11, 14.13],
      ['center', 14.17, 7.06],
      ['bottom', 21.23, 0],
    ] as const)(
      'AC-11: body 12 pt (cap 7.11 pt), 2 lines under %s: %s pt above, %s pt below (measured at G2)',
      async (align, above, below) => {
        const {pages} = await compileBook(onePage('![[map.png]]'), {
          ...side,
          ...geometry(25, 12, side.facingPages),
          furniture: furniture(2, align),
        });
        expectReach(against(pages[0]!, 0), {above, below}, `12 pt ${align}`);
      },
    );

    it('AC-11: "centre" is read as "center"', async () => {
      const plain = await compileBook(onePage('![[map.png]]'), {
        ...side,
        furniture: furniture(2, 'center'),
      });
      const spelled = await compileBook(onePage('![[map.png]]'), {
        ...side,
        furniture: furniture(2, 'centre'),
      });
      expectReach(
        against(spelled.pages[0]!, 0),
        {above: 11.81, below: 5.89},
        'centre',
      );
      expect(footerOf(spelled.pages[0]!)).toEqual(footerOf(plain.pages[0]!));
    });

    it.each(ROW_ALIGNS)(
      'AC-11: %s: the picture stands at the same distances on every page of its chapter, the same page number place and size',
      async (align) => {
        const source = `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n${filler(45)}`;
        const plain = await compileBook(source, {
          ...side,
          furniture: furniture(2),
        });
        const {pages} = await compileBook(source, {
          ...side,
          furniture: furniture(2, align),
        });
        expect(pages.length).toBeGreaterThan(2);
        expect(pages).toHaveLength(plain.pages.length);
        const seen = new Set<string>();
        for (const [i, page] of pages.entries()) {
          const at = against(page, i);
          seen.add(`${at.above.toFixed(2)}/${at.below.toFixed(2)}`);
          expect(folioOf(page, i)).toEqual(folioOf(plain.pages[i]!, i));
        }
        expect(seen.size).toBe(1);
        expectReach(
          against(pages[0]!, 0),
          reach(align, drawn(2, align)),
          align,
        );
      },
    );
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-11 the text never moves (%s pages)',
  HEAVY,
  (_, side) => {
    const BOOK = chapter('Watch ◆ ![[map.png]] pier', 12);

    it.each([
      [2, 'top'],
      [2, 'center'],
      [3, 'top'],
      [3, 'center'],
    ] as const)(
      'AC-11: %s lines under %s: every footer run, every body line, the picture’s x, the footer text and the page count are those of `bottom`; only the picture’s y differs',
      async (lines, align) => {
        const base = await compileBook(BOOK, {
          ...side,
          furniture: furniture(lines, 'bottom'),
        });
        const moved = await compileBook(BOOK, {
          ...side,
          furniture: furniture(lines, align),
        });
        expect(moved.pages).toHaveLength(base.pages.length);
        // A picture of another height is of another width (aspect kept): at
        // 3 lines `bottom` shrinks to D (2.8 lines) where `top` and `center`
        // fit, so the row is 3.43 pt wider and its words stand that far apart
        // (measured at G4: 277.23 against 280.66 pt). The x of the runs is
        // compared only where the picture has the same height; the folio's
        // place, and every run's text, size and baseline, always.
        const same =
          Math.abs(drawn(lines, align) - drawn(lines, 'bottom')) < 0.01;
        const plainRuns = (runs: (typeof moved.pages)[number]['footerRuns']) =>
          runs.map(({text, size, top}) => ({text, size, top}));
        for (const [i, page] of moved.pages.entries()) {
          const was = base.pages[i]!;
          const label = `page ${i + 1}`;
          if (same) expect(page.footerRuns, label).toEqual(was.footerRuns);
          else {
            expect(plainRuns(page.footerRuns), label).toEqual(
              plainRuns(was.footerRuns),
            );
            expect(folioOf(page, i).x, label).toBe(folioOf(was, i).x);
          }
          expect(page.runs, label).toEqual(was.runs);
          expect(page.footer, label).toBe(was.footer);
          expect(page.text, label).toBe(was.text);
          expect(page.header, label).toBe(was.header);
          expect(page.footerImages, label).toHaveLength(
            was.footerImages.length,
          );
          for (const [k, image] of page.footerImages.entries()) {
            if (!same) continue;
            expect(image.left, label).toBeCloseTo(was.footerImages[k]!.left, 2);
            expect(image.right, label).toBeCloseTo(
              was.footerImages[k]!.right,
              2,
            );
          }
        }
        // The picture itself did move (not a test that passes on nothing).
        const page = moved.pages[0]!;
        expect(page.footerImages).toHaveLength(1);
        expect(page.footerImages[0]!.bottom).not.toBeCloseTo(
          base.pages[0]!.footerImages[0]!.bottom,
          0,
        );
        // And the words stand on the folio's baseline beside it.
        const run = page.footerRuns.find((r) => r.text.includes('Watch'))!;
        expect(run.top).toBeCloseTo(folioOf(page, 0).top, 1);
      },
    );

    it('AC-11: the 1-line picture is identical under all three alignments (it is as high as the capitals)', async () => {
      const seen: Record<string, ReturnType<typeof footerOf>> = {};
      for (const align of ROW_ALIGNS) {
        const {pages} = await compileBook(BOOK, {
          ...side,
          furniture: furniture(1, align),
        });
        seen[align] = footerOf(pages[0]!);
        expect(pages[0]!.footerImages, align).toHaveLength(1);
      }
      expect(seen.top).toEqual(seen.bottom);
      expect(seen.center).toEqual(seen.bottom);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-11 (F2) the key against `marginaliaAlign` (%s pages)',
  HEAVY,
  (_, side) => {
    // 2 lines: the same height, so the same width, under all three alignments
    // at 25 mm (at 3 lines `bottom` shrinks to D and its row is narrower, so
    // its words stand elsewhere; measured at G4).
    const BOOK = chapter('Watch ◆ ![[map.png]] pier', 4);
    it.each(
      (['beside', 'left', 'center', 'right'] as const).flatMap((position) =>
        (['top', 'center'] as const).map((align) => [position, align] as const),
      ),
    )(
      'AC-11 (F2): row position %s under %s: the row stands where it stands under `bottom` (every footer run and the picture’s x), only the picture’s y follows the rule',
      async (position, align) => {
        const base = await compileBook(BOOK, {
          ...side,
          furniture: furniture(2, 'bottom', {}, position),
        });
        const moved = await compileBook(BOOK, {
          ...side,
          furniture: furniture(2, align, {}, position),
        });
        expect(moved.pages).toHaveLength(base.pages.length);
        for (const [i, page] of moved.pages.entries()) {
          const was = base.pages[i]!;
          const label = `${position} ${align}, page ${i + 1}`;
          expect(page.footerRuns, label).toEqual(was.footerRuns);
          expect(page.footerImages, label).toHaveLength(1);
          expect(page.footerImages[0]!.left, label).toBeCloseTo(
            was.footerImages[0]!.left,
            2,
          );
          expect(page.footerImages[0]!.right, label).toBeCloseTo(
            was.footerImages[0]!.right,
            2,
          );
          expectReach(
            against(page, i, label),
            reach(align, drawn(2, align)),
            label,
          );
        }
      },
    );

    it.each(['beside', 'left', 'center', 'right'] as const)(
      'AC-11 control (F2): row position %s under `bottom` has the picture’s foot on the baseline on every page',
      async (position) => {
        const {pages} = await compileBook(BOOK, {
          ...side,
          furniture: furniture(3, 'bottom', {}, position),
        });
        for (const [i, page] of pages.entries()) {
          expectReach(
            against(page, i, `${position}, page ${i + 1}`),
            {above: drawn(3, 'bottom'), below: 0},
            `${position}, page ${i + 1}`,
          );
        }
      },
    );
  },
);

describe('RPG Publisher US-021 AC-11 the folio and the body are not touched by the key (control, SCAR-021)', () => {
  it('AC-11 control: a book with no declaration has the same pages whatever `rowVerticalAlign` is', async () => {
    const source = `# Harbour\n\n${filler(30)}`;
    const plain = await compileBook(source, {});
    for (const align of ROW_ALIGNS) {
      const {pages} = await compileBook(source, {
        furniture: furniture(undefined, align),
      });
      expect(pages.map(footerOf), align).toEqual(plain.pages.map(footerOf));
      expect(
        pages.map((p) => p.runs),
        align,
      ).toEqual(plain.pages.map((p) => p.runs));
    }
  });

  it.each(['top', 'center'] as const)(
    'AC-11 control: a row of text only has the same runs under %s as under `bottom`',
    async (align: RowAlign) => {
      const base = await compileBook(chapter('Watch ◆ pier', 12), {
        furniture: furniture(undefined, 'bottom'),
      });
      const {pages} = await compileBook(chapter('Watch ◆ pier', 12), {
        furniture: furniture(undefined, align),
      });
      expect(pages.map(footerOf)).toEqual(base.pages.map(footerOf));
      expect(pages.every((p) => p.footerImages.length === 0)).toBe(true);
    },
  );
});
