// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up
// (2026-12-21): the exact texts of MARGINALIA_PICTURE_SHRUNK and of the
// no-room message in Book's export report (F9; the three source forms and the
// preset's name are pinned in tests/integration/rpgp-issue-101-routes-followup
// at the root, where the preset and the Defaults exist), and the edges of the
// rule that the first G2 tests left open (F7): a set value with a fraction in
// the message (3.5 lines), a body of 8 pt, a picture whose height equals D
// within the tolerance of 0.01 pt (no warning) and one 0.04 pt over it
// (warning), and another body font (F8: DejaVu Sans Mono, numbers measured on
// their own with Typst CLI 0.14.2: cap 6.8379 pt at 9 pt, D 28.098 pt at
// 25 mm and 10 pt, so 3 lines shrink to 2.6 lines). Red until #101 is
// implemented; the controls (named so) pass today. Invented text only
// (SCAR-035); every export has its own sources (SCAR-047).
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {png} from '../support/images';
import {exportBook} from '../support/rpgp-us-018';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {
  footerPicture,
  furniture,
  geometry,
  HEAVY,
  linesThatFit,
  mark,
  noRoomPattern,
  reportRows,
  roomD,
  shrunkPattern,
} from '../support/rpgp-issue-101';

afterAll(disposeBookCompiler);

const IMAGES = {'Sample/assets/lantern.png': png(40, 20)};
const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;
const shrunk = (report: string) =>
  reportRows(report, 'MARGINALIA_PICTURE_SHRUNK');
const exported = (source: string, options: BookOptions = {}) =>
  exportBook(
    source,
    {...options, images: {...IMAGES, ...options.images}},
    {
      readAsset: async (from: string) =>
        IMAGES[from as keyof typeof IMAGES] ?? BOOK_IMAGES[from],
    },
  );

describe(
  'RPG Publisher US-021 AC-10 (F9) the texts of the two messages (export report)',
  HEAVY,
  () => {
    it('AC-10 (F9): 3 lines at 25 mm: the whole text, with one of the three source forms, no other parenthesis', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        furniture: furniture(3),
      });
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(shrunkPattern(3, 2.8));
      expect(rows[0]!.line).toBe(3);
    });

    it('AC-10 (F9, Q4): no room (D under 1 pt): the whole text of the owner, with one of the three source forms', async () => {
      const out = await exported(onePage('Watch ![[map.png]] pier'), {
        ...geometry(0, 1),
        furniture: furniture(2),
      });
      expect(roomD(0, 1)).toBeLessThan(1);
      const rows = shrunk(out.report);
      expect(out.pages[0]!.footerImages).toEqual([]);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(noRoomPattern(2));
      expect(rows[0]!.line).toBe(3);
    });

    it('AC-10 control (F9): the builders of the two texts are written out by the owner’s words (the story’s example)', () => {
      expect(
        shrunkPattern(3, 2.8).test(
          'The chapter marginalia picture is set to 3 lines (page.marginaliaPictureLines of preset "Book") but only 2.8 lines fit between the page number and the text; it is printed at 2.8 lines',
        ),
      ).toBe(true);
      expect(
        shrunkPattern(3, 2.8).test(
          'The chapter marginalia picture is set to 3 lines (page.marginaliaPictureLines in the Defaults) but only 2.8 lines fit between the page number and the text; it is printed at 2.8 lines',
        ),
      ).toBe(true);
      expect(
        shrunkPattern(2, 1.9).test(
          'The chapter marginalia picture is set to 2 lines (built-in 2) but only 1.9 lines fit between the page number and the text; it is printed at 1.9 lines',
        ),
      ).toBe(true);
      expect(
        noRoomPattern(2).test(
          'The chapter marginalia picture is set to 2 lines (page.marginaliaPictureLines of preset "Book") but no room is left between the page number and the text; it is not printed (a larger bottom margin gives it room)',
        ),
      ).toBe(true);
      // A parenthesis of another wording does not pass.
      expect(
        shrunkPattern(3, 2.8).test(
          'The chapter marginalia picture is set to 3 lines (x) but only 2.8 lines fit between the page number and the text; it is printed at 2.8 lines',
        ),
      ).toBe(false);
    });
  },
);

describe(
  'RPG Publisher US-021 AC-10 (F7) the edges of the rule, in the report',
  HEAVY,
  () => {
    it('AC-10 (F7): a set value with a fraction is named as typed: 3.5 lines, of which 2.8 fit at 25 mm', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        furniture: furniture(3.5),
      });
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(shrunkPattern(3.5, 2.8));
      expect(rows[0]!.message).toContain('set to 3.5 lines');
    });

    it.each([
      // lines, bottom mm, body: the picture is shrunk
      [4, 25, 8],
      [10, 25, 8],
    ])(
      'AC-10 (F7): %s lines at bottom %s mm and an 8 pt body: the lines that fit (D = 26.0 pt) are rounded down',
      async (lines, mm, body) => {
        const out = await exported(onePage('![[map.png]]'), {
          ...geometry(mm, body),
          furniture: furniture(lines),
        });
        const rows = shrunk(out.report);
        expect(linesThatFit(roomD(mm, body), body)).toBe(3.2);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.message).toMatch(shrunkPattern(lines, 3.2));
        expect(footerPicture(out.pages[0]!).height).toBeCloseTo(26.0, 1);
      },
    );

    it('AC-10 (F7): 3 lines at an 8 pt body fit (23.6 pt under D = 26.0 pt): no warning, and the picture is as high as asked', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        ...geometry(25, 8),
        furniture: furniture(3),
      });
      expect(footerPicture(out.pages[0]!).height).toBeCloseTo(23.58, 1);
      expect(shrunk(out.report)).toEqual([]);
    });

    it.each([
      // bottom margin in mm: D − 2 lines (17.694 pt) is 0, 0.003 and −0.037 pt
      [13.8427, 'D equals the height'],
      [13.84, 'D is 0.003 pt under the height, within the 0.01 pt tolerance'],
    ])(
      'AC-10 (F7): 2 lines at bottom %s mm give no warning (%s)',
      async (mm) => {
        const out = await exported(onePage('![[map.png]]'), {
          ...geometry(mm),
          furniture: furniture(2),
        });
        expect(footerPicture(out.pages[0]!).height).toBeCloseTo(17.69, 1);
        expect(shrunk(out.report)).toEqual([]);
      },
    );

    it('AC-10 (F7): 2 lines at bottom 13.8 mm (D = 17.657 pt, 0.04 pt under) warn, and say 1.9 lines, not 2.0', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        ...geometry(13.8),
        furniture: furniture(2),
      });
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(shrunkPattern(2, 1.9));
      expect(footerPicture(out.pages[0]!).height).toBeCloseTo(17.657, 1);
    });
  },
);

describe(
  'RPG Publisher US-021 AC-10 (F8) the message names the lines of another font',
  HEAVY,
  () => {
    const dejavu = (mm: number, body: number): BookOptions => {
      const fonts = structuredClone(DEFAULT_FONTS);
      fonts.body.family = 'DejaVu Sans Mono';
      fonts.body.size = body;
      return {over: {...geometry(mm, body).over, fonts}};
    };

    it('AC-10 (F8): 3 lines in DejaVu Sans Mono at 25 mm and 10 pt (D 28.098 pt; 3 lines are 32.2 pt) shrink to 2.6 lines', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        ...dejavu(25, 10),
        furniture: furniture(3),
      });
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(shrunkPattern(3, 2.6));
      expect(footerPicture(out.pages[0]!).height).toBeCloseTo(28.098, 1);
    });

    it('AC-10 (F8): 2 lines in DejaVu Sans Mono (19.5 pt) fit under D = 28.098 pt: no warning', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        ...dejavu(25, 10),
        furniture: furniture(2),
      });
      expect(footerPicture(out.pages[0]!).height).toBeCloseTo(19.526, 1);
      expect(shrunk(out.report)).toEqual([]);
    });
  },
);
