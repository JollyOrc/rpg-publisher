// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up (2026-12-21)
// to rpgp-issue-101-marginalia-picture-pdf.test.ts, read back from the PDF on
// facing and single pages: F1 the place of a text-only row and of a row of
// text, ornament and picture at the four alignments (AC-10 places "the whole
// row"); F2 the running header, on at level 1 and 3, is not touched by the
// two settings; F7 a body of 8 pt, and a picture whose height equals D within
// the tolerance of 0.01 pt; F8 another body font (DejaVu Sans Mono), with
// numbers measured on their own with Typst CLI 0.14.2 (probe in
// ~/Documents/Scratch/rpg-publisher/issue-101/g3-tests/font/run.sh: cap height
// 6.8379 pt at 9 pt, 8.2055 pt at 10.8 pt, leading 0.65 em, D = 0.3 × bottom
// margin + the footer's cap height: 28.098 pt at 25 mm and 10 pt, 29.465 pt at
// 25 mm and 12 pt, 23.846 pt at 20 mm and 10 pt; a digit 5.418 pt at 9 pt).
// Red until #101 is implemented; the controls (named so) pass today. Invented
// text only (SCAR-035).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {
  chapter,
  folioOf,
  folioWidth,
  footerPicture,
  footerSize,
  furniture,
  geometry,
  HEAVY,
  mark,
  pictureHeight,
  PAGE_BREAKS,
  roomD,
  SIDES,
  textArea,
  type Align,
} from '../support/rpgp-issue-101';

afterAll(disposeBookCompiler);

/** The width of `Watch ◆ pier` at 9 pt (Libertinus Serif; read from a compile of 1.4.2's `beside`, probe g3-tests/probe.json). */
const TEXT_ROW = 'Watch ◆ pier';
const TEXT_ROW_WIDTH = 48.645;
/** The mixed row: text, ornament, picture (a 2 : 1 file, 35.4 pt wide at 2 lines). */
const MIXED_ROW = 'Watch ◆ ![[wide.png]]';

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 (F1) the place of text-only and mixed rows (%s pages)',
  HEAVY,
  (name, side) => {
    const facing = name === 'facing';
    // The two-digit folios 11 and 12 (a right and a left page, or single).
    const INDEXES = facing ? [10, 11] : [11];
    const em = footerSize();
    const fw = folioWidth(2);

    /** Where the row's near edge stands, by AC-10's Place table. */
    function expected(align: Align, index: number, folioX: number) {
      const [textLeft, textRight] = textArea(index, facing);
      const rightPage = facing && index % 2 === 0;
      const beside = rightPage
        ? ({edge: 'right', at: folioX - em} as const)
        : ({edge: 'left', at: folioX + fw + em} as const);
      if (align === 'beside') return beside;
      if (align === 'center')
        return facing
          ? ({edge: 'mid', at: (textLeft + textRight) / 2} as const)
          : beside;
      if (align === 'left')
        return facing && !rightPage
          ? ({edge: 'right', at: textRight} as const)
          : ({edge: 'left', at: textLeft} as const);
      // `right`: the outside is the folio's side on facing pages.
      return facing ? beside : ({edge: 'right', at: textRight} as const);
    }

    /** The row's left and right edge on page `index` (text first, then any picture). */
    function edges(
      page: Awaited<ReturnType<typeof compileBook>>['pages'][number],
      mixed: boolean,
    ) {
      const first = page.footerRuns.find((r) => r.text.includes('Watch'))!;
      if (mixed) {
        const picture = footerPicture(page);
        return {left: first.x, right: picture.right, run: first};
      }
      return {left: first.x, right: first.x + TEXT_ROW_WIDTH, run: first};
    }

    function check(
      pages: Awaited<ReturnType<typeof compileBook>>['pages'],
      align: Align,
      mixed: boolean,
    ) {
      for (const index of INDEXES) {
        const page = pages[index]!;
        const label = `${mixed ? 'mixed' : 'text-only'} row, ${align}, page ${index + 1}`;
        const folio = folioOf(page, index);
        const row = edges(page, mixed);
        const want = expected(align, index, folio.x);
        const got =
          want.edge === 'left'
            ? row.left
            : want.edge === 'right'
              ? row.right
              : (row.left + row.right) / 2;
        expect(got, label).toBeCloseTo(want.at, 0);
        // One baseline with the folio, at the footer's size.
        expect(row.run.top, label).toBeCloseTo(folio.top, 1);
        expect(row.run.size, label).toBeCloseTo(em, 2);
        // Never nearer than 1 em to the folio.
        const clear =
          row.right <= folio.x - em + 0.5 ||
          row.left >= folio.x + fw + em - 0.5;
        expect(clear, `${label} keeps 1 em from the folio`).toBe(true);
      }
    }

    const book = (row: string) => compileBook(chapter(row, 12), side);

    it.each([
      ['text-only', TEXT_ROW, false],
      ['mixed', MIXED_ROW, true],
    ] as const)(
      'AC-10 control (F1): a %s row with `beside` stands as it stood at 1.4.2, beside the folio',
      async (_, row, mixed) => {
        const {pages} = await book(row);
        check(pages, 'beside', mixed);
      },
    );

    for (const align of ['left', 'center'] as const)
      for (const [kind, row, mixed] of [
        ['text-only', TEXT_ROW, false],
        ['mixed', MIXED_ROW, true],
      ] as const)
        it(
          align === 'center' && !facing
            ? `AC-10 control (F1): \`center\` on single pages is beside the folio, which is centred there: a ${kind} row`
            : `AC-10 (F1): \`${align}\`: a ${kind} row is placed as a whole (text and picture, not the picture alone)`,
          async () => {
            const {pages} = await compileBook(chapter(row, 12), {
              ...side,
              furniture: furniture(undefined, align),
            });
            check(pages, align, mixed);
          },
        );

    it.each([
      ['text-only', TEXT_ROW, false],
      ['mixed', MIXED_ROW, true],
    ] as const)(
      facing
        ? 'AC-10 control (F1): `right` on facing pages is beside the folio: a %s row'
        : 'AC-10 (F1): `right` on single pages puts a %s row at the right text edge',
      async (_, row, mixed) => {
        const {pages} = await compileBook(chapter(row, 12), {
          ...side,
          furniture: furniture(undefined, 'right'),
        });
        check(pages, 'right', mixed);
      },
    );

    it('AC-10 control (F1): `left`, `center` and `right` print the same words as `beside` and leave the folio where it was', async () => {
      const beside = await book(TEXT_ROW);
      for (const align of ['left', 'center', 'right'] as const) {
        const {pages} = await compileBook(chapter(TEXT_ROW, 12), {
          ...side,
          furniture: furniture(undefined, align),
        });
        expect(pages.map((p) => p.footer)).toEqual(
          beside.pages.map((p) => p.footer),
        );
        // The folio does not move.
        for (const index of INDEXES)
          expect(folioOf(pages[index]!, index), align).toEqual(
            folioOf(beside.pages[index]!, index),
          );
      }
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 (F2) the running header is not touched (%s pages)',
  HEAVY,
  (_, side) => {
    const SECTIONS = [
      `# Rules\n\n${mark('Watch ![[map.png]]')}\n\nBodyRules.`,
      '## Combat\n\nBodyCombat.',
      `### Ranged\n\n${mark('![[wide.png]]')}\n\nBodyRanged.`,
      '### Melee\n\nBodyMelee.',
      '## Magic\n\nBodyMagic.',
    ].join('\n\n');
    const PAGES: BookOptions = {
      ...side,
      extra: {breakBefore: {...PAGE_BREAKS.breakBefore, h3: 'page'}},
    };
    const seen = (pages: Awaited<ReturnType<typeof compileBook>>['pages']) =>
      pages.map((p) => [p.header, p.headerFont, p.headerSize, p.runs]);

    it.each([1, 3])(
      'AC-10 control (F2): with the running header on at level %s the header text and its place are the same with and without the two settings, and with no declarations',
      async (level) => {
        const header = {runningHeader: true, runningHeaderLevel: level};
        const without = await compileBook(SECTIONS, {
          ...PAGES,
          furniture: furniture(undefined, undefined, header),
        });
        const withKeys = await compileBook(SECTIONS, {
          ...PAGES,
          furniture: furniture(3, 'right', header),
        });
        const plain = await compileBook(
          SECTIONS.replace(/%% chapter-marginalia:.*%%\n\n/g, ''),
          {...PAGES, furniture: furniture(undefined, undefined, header)},
        );
        expect(without.pages.some((p) => p.header !== '')).toBe(true);
        expect(seen(withKeys.pages)).toEqual(seen(without.pages));
        expect(seen(withKeys.pages)).toEqual(seen(plain.pages));
      },
    );
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 (F7) a body of 8 pt and the edge of the fit (%s pages)',
  HEAVY,
  (_, side) => {
    const one = `# Harbour\n\n${mark('![[map.png]]')}\n\nText.`;

    it.each([
      // lines, the height drawn (AC-10: D = 26.0 pt at 25 mm and 8 pt)
      [2, 14.16, 'fits'],
      [3, 23.58, 'fits'],
      [4, 26.0, 'is drawn at D'],
      [10, 26.0, 'is drawn at D'],
    ])(
      'AC-10 (F7): %s lines at an 8 pt body, bottom 25 mm → %s pt high (%s)',
      async (lines, height) => {
        const {pages} = await compileBook(one, {
          ...side,
          ...geometry(25, 8, side.facingPages),
          furniture: furniture(lines),
        });
        const picture = footerPicture(pages[0]!);
        expect(picture.height).toBeCloseTo(height, 1);
        expect(picture.height).toBeCloseTo(
          Math.min(pictureHeight(lines, 8), roomD(25, 8)),
          1,
        );
        expect(picture.bottom).toBeCloseTo(folioOf(pages[0]!, 0).top, 1);
        expect(picture.width / picture.height).toBeCloseTo(3 / 2, 2);
      },
    );

    it.each([
      // bottom margin in mm: 2 lines (17.694 pt) equal D at 13.8427 mm
      [13.8427, 17.69, 'D equals the height'],
      [13.84, 17.69, 'D is 0.003 pt under the height: within the tolerance'],
      [13.8, 17.66, 'D is 0.04 pt under the height: shrunk'],
    ])(
      'AC-10 (F7): 2 lines at bottom %s mm are drawn %s pt high (%s)',
      async (mm, height) => {
        const {pages} = await compileBook(one, {
          ...side,
          ...geometry(mm, 10, side.facingPages),
          furniture: furniture(2),
        });
        const picture = footerPicture(pages[0]!);
        expect(picture.height).toBeCloseTo(height, 1);
        expect(picture.top).toBeGreaterThan(
          pages[0]!.height - (mm * 72) / 25.4 - 0.05,
        );
      },
    );
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 (F8) another body font, DejaVu Sans Mono (%s pages)',
  HEAVY,
  (_, side) => {
    const dejavu = (mm: number, body: number): BookOptions => {
      const facingPages = side.facingPages;
      const fonts = structuredClone(DEFAULT_FONTS);
      fonts.body.family = 'DejaVu Sans Mono';
      fonts.body.size = body;
      return {
        over: {
          page: geometry(mm, body, facingPages).over!.page!,
          fonts,
        },
      };
    };
    const one = `# Harbour\n\n${mark('![[map.png]]')}\n\nText.`;
    // Measured on their own (Typst CLI 0.14.2, g3-tests/font/run.sh).
    const CAP9 = 6.8379;
    const LEAD9 = 5.85;
    const two = 2 * CAP9 + LEAD9;
    const three = 3 * CAP9 + 2 * LEAD9;

    it('AC-10 control (F8): the footer takes the body font: a digit of the folio is 5.418 pt wide, not Libertinus Serif’s 4.185 pt', async () => {
      const {pages} = await compileBook(chapter(null, 12), {
        ...side,
        ...dejavu(25, 10),
      });
      const facing = side.facingPages === true;
      const index = facing ? 10 : 11;
      const folio = folioOf(pages[index]!, index);
      const [textLeft, textRight] = textArea(index, facing);
      // Facing right page: the folio ends at the text edge; single: it is centred.
      const width = facing
        ? textRight - folio.x
        : 2 * ((textLeft + textRight) / 2 - folio.x);
      expect(width).toBeCloseTo(2 * 5.418, 1);
    });

    it('AC-10 (F8): 2 lines at a 10 pt body are 19.53 pt high (not 17.7), 3 lines are drawn at this font’s own D of 28.10 pt', async () => {
      const at = async (lines: number) => {
        const {pages} = await compileBook(one, {
          ...side,
          ...dejavu(25, 10),
          furniture: furniture(lines),
        });
        return {
          picture: footerPicture(pages[0]!),
          folio: folioOf(pages[0]!, 0),
        };
      };
      const first = await at(2);
      expect(first.picture.height).toBeCloseTo(two, 1);
      expect(first.picture.height).toBeCloseTo(19.53, 1);
      expect(first.picture.bottom).toBeCloseTo(first.folio.top, 1);
      expect(three).toBeGreaterThan(28.098);
      const second = await at(3);
      expect(second.picture.height).toBeCloseTo(28.098, 1);
      expect(second.picture.bottom).toBeCloseTo(second.folio.top, 1);
    });

    it('AC-10 (F8): at a 12 pt body (cap 8.2055 pt, D 29.465 pt) 2 lines are 23.43 pt, 3 lines are drawn at D', async () => {
      const at = async (lines: number) => {
        const {pages} = await compileBook(one, {
          ...side,
          ...dejavu(25, 12),
          furniture: furniture(lines),
        });
        return footerPicture(pages[0]!).height;
      };
      expect(await at(2)).toBeCloseTo(2 * 8.2055 + 0.65 * 10.8, 1);
      expect(await at(3)).toBeCloseTo(29.465, 1);
    });

    it('AC-10 (F8): the same 3 lines at 20 mm are drawn at 23.85 pt, so the rule reads the font and the margin together', async () => {
      const {pages} = await compileBook(one, {
        ...side,
        ...dejavu(20, 10),
        furniture: furniture(3),
      });
      expect(footerPicture(pages[0]!).height).toBeCloseTo(23.846, 1);
    });
  },
);
