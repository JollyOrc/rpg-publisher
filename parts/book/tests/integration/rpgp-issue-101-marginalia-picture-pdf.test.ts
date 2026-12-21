// RPG Publisher US-021 (#49, #101, first step) AC-10 — the size and the place
// of the chapter picture, read back from the PDF on facing and on single
// pages: the height in lines (the sizes come from AC-10's rule, N × cap height
// + (N − 1) × leading at the footer's size), the foot on the folio's baseline,
// small files enlarged, the fit against the text area's foot (D = 0.3 × bottom
// margin + 0.592 × body size), the place of each alignment on right, left and
// single pages with the gap of 1 em to the folio, the room of a very wide
// picture, and the controls. Red until #101 is implemented (G2, 2026-12-21);
// the controls pass today. The picture is read through `footerImages` (every
// open `cm`), checked on a known page in rpgp-us-021-marginalia-fit-pdf.test.ts
// (SCAR-028). Warnings, composed books and the other routes are in
// rpgp-issue-101-marginalia-picture-composed-pdf.test.ts. Invented text only
// (SCAR-035).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {png} from '../support/images';
import {
  chapter,
  drawnHeight,
  folioOf,
  folioWidth,
  footerPicture,
  footerSize,
  furniture,
  geometry,
  HEAVY,
  mark,
  pictureHeight,
  roomD,
  SIDES,
  textArea,
  TEXT_WIDTH_PT,
  type Align,
} from '../support/rpgp-issue-101';

afterAll(disposeBookCompiler);

/** The text area's foot of the A5 test book at bottom margin `mm`. */
const textFoot = (page: {height: number}, mm: number): number =>
  page.height - (mm * 72) / 25.4;

/** A chapter of one page whose marginalia is `row`. */
const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 the height of the picture (%s pages)',
  HEAVY,
  (_, side) => {
    it('AC-10: with nothing set a 300 × 200 and a 200 × 300 px picture are 2 lines high, 26.5 × 17.7 and 11.8 × 17.7 pt, standing on the folio’s baseline', async () => {
      for (const [file, ratio] of [
        ['map', 3 / 2],
        ['tall', 2 / 3],
      ] as const) {
        const {pages} = await compileBook(onePage(`![[${file}.png]]`), side);
        const folio = folioOf(pages[0]!, 0);
        const picture = footerPicture(pages[0]!, file);
        expect(picture.height, file).toBeCloseTo(pictureHeight(2), 1);
        expect(picture.height, file).toBeCloseTo(17.7, 1);
        expect(picture.width, file).toBeCloseTo(17.7 * ratio, 1);
        // The foot stands on the folio's baseline (not a fifth below it).
        expect(picture.bottom, file).toBeCloseTo(folio.top, 1);
      }
    });

    it.each([
      [1, 5.9],
      [1.5, 11.8],
      [2, 17.7],
    ])(
      'AC-10: %s line(s) at a 10 pt body: %s pt high, aspect kept, foot on the baseline',
      async (lines, expected) => {
        const {pages} = await compileBook(onePage('![[map.png]]'), {
          ...side,
          furniture: furniture(lines),
        });
        const picture = footerPicture(pages[0]!);
        expect(picture.height).toBeCloseTo(expected, 1);
        expect(picture.width / picture.height).toBeCloseTo(3 / 2, 2);
        expect(picture.bottom).toBeCloseTo(folioOf(pages[0]!, 0).top, 1);
        expect(picture.top).toBeGreaterThan(textFoot(pages[0]!, 25) - 0.05);
      },
    );

    it.each([
      // lines, bottom margin (mm), body (pt), the height drawn, text of the case
      [3, 30, 10, 29.5, 'fits'],
      [2, 25, 12, 21.2, 'fits at 12 pt'],
      [1, 25, 12, 7.1, '1 line at 12 pt'],
      [2, 14, 10, 17.7, '2 lines fit a 14 mm margin'],
      [3, 25, 10, 27.2, '3 lines are drawn at D (2.8 lines)'],
      [4, 25, 10, 27.2, '4 lines are drawn at D too'],
      [10, 25, 10, 27.2, '10 lines are drawn at D'],
      [3, 18, 10, 21.2, '3 lines at 18 mm: 2.3 lines'],
      [3, 20, 10, 22.9, '3 lines at 20 mm'],
      [3, 25, 12, 28.4, '3 lines at 12 pt: 2.5 lines'],
      [2, 13, 10, 17.0, 'the default 2 lines at 13 mm: 1.9 lines'],
    ])(
      'AC-10: %s lines, bottom %s mm, body %s pt → %s pt high (%s)',
      async (lines, mm, body, expected) => {
        const {pages} = await compileBook(onePage('![[map.png]]'), {
          ...side,
          ...geometry(mm, body, side.facingPages),
          furniture: furniture(lines),
        });
        const page = pages[0]!;
        const picture = footerPicture(page);
        expect(picture.height).toBeCloseTo(expected, 1);
        expect(picture.height).toBeCloseTo(drawnHeight(lines, mm, body), 1);
        // Aspect kept: a shrunk picture is narrower, not squeezed.
        expect(picture.width / picture.height).toBeCloseTo(3 / 2, 2);
        // The foot on the baseline, the top never above the text area's foot.
        expect(picture.bottom).toBeCloseTo(folioOf(page, 0).top, 1);
        expect(picture.top).toBeGreaterThan(textFoot(page, mm) - 0.05);
        if (pictureHeight(lines, body) > roomD(mm, body))
          expect(picture.top).toBeCloseTo(textFoot(page, mm), 1);
      },
    );

    it('AC-10: a file smaller than the height is enlarged to it, aspect kept', async () => {
      const images = {'Sample/assets/dot.png': png(6, 4)};
      for (const [lines, height] of [
        [2, 17.7],
        [1, 5.9],
      ] as const) {
        const {pages} = await compileBook(onePage('![[dot.png]]'), {
          ...side,
          images,
          furniture: furniture(lines),
        });
        const picture = footerPicture(pages[0]!);
        expect(picture.height).toBeCloseTo(height, 1);
        expect(picture.width / picture.height).toBeCloseTo(3 / 2, 2);
      }
    });

    it('AC-10: a row of text, an ornament and a picture stands on one baseline, in source order, the words at the footer’s size', async () => {
      const {pages} = await compileBook(
        onePage('Watch ◆ ![[map.png]] pier'),
        side,
      );
      const page = pages[0]!;
      const folio = folioOf(page, 0);
      const picture = footerPicture(page);
      expect(picture.height).toBeCloseTo(17.7, 1);
      expect(picture.bottom).toBeCloseTo(folio.top, 1);
      const watch = page.footerRuns.find((r) => r.text.includes('Watch'))!;
      const pier = page.footerRuns.find((r) => r.text.includes('pier'))!;
      for (const run of [watch, pier]) {
        expect(run.top).toBeCloseTo(folio.top, 1);
        expect(run.size).toBeCloseTo(footerSize(), 2);
      }
      expect(watch.x).toBeLessThan(picture.left);
      expect(picture.right).toBeLessThan(pier.x + 0.5);
      expect(page.footer).toMatch(/Watch.*◆.*pier/u);
    });

    it('AC-10: the picture is the same on every page of its chapter, and the folio keeps its place and size', async () => {
      const source = `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n${filler(45)}`;
      const plain = await compileBook(`# Harbour\n\n${filler(45)}`, side);
      const {pages} = await compileBook(source, {
        ...side,
        furniture: furniture(3, 'right'),
      });
      expect(pages.length).toBeGreaterThan(2);
      expect(pages).toHaveLength(plain.pages.length);
      const heights = new Set<string>();
      for (const [i, page] of pages.entries()) {
        expect(folioOf(page, i)).toEqual(folioOf(plain.pages[i]!, i));
        heights.add(footerPicture(page).height.toFixed(2));
      }
      expect(heights.size).toBe(1);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 the place of the row (%s pages)',
  HEAVY,
  (name, side) => {
    const facing = name === 'facing';
    // The two-digit folios 11 and 12 (a right and a left page, or single).
    const INDEXES = facing ? [10, 11] : [11];
    const BOOK = chapter('![[wide.png]]', 12);

    it.each(['beside', 'left', 'center', 'right'] as const)(
      'AC-10: a 2 : 1 picture, 35.4 × 17.7 pt, with `%s`',
      async (align: Align) => {
        const {pages} = await compileBook(BOOK, {
          ...side,
          furniture: furniture(undefined, align),
        });
        for (const index of INDEXES) {
          const page = pages[index]!;
          const label = `${align}, page ${index + 1}`;
          const folio = folioOf(page, index);
          const picture = footerPicture(page, label);
          const [textLeft, textRight] = textArea(index, facing);
          const size = footerSize();
          const fw = folioWidth(2);
          expect(picture.width, label).toBeCloseTo(35.4, 0);
          expect(picture.bottom, label).toBeCloseTo(folio.top, 1);
          const rightPage = facing && index % 2 === 0;
          // Where the folio is: the outer edge, or centred on a single page.
          if (rightPage) expect(folio.x + fw, label).toBeCloseTo(textRight, 0);
          else if (facing) expect(folio.x, label).toBeCloseTo(textLeft, 0);
          else
            expect(folio.x + fw / 2, label).toBeCloseTo(
              (textLeft + textRight) / 2,
              0,
            );
          const middle = (picture.left + picture.right) / 2;
          if (align === 'center' && facing) {
            expect(middle, label).toBeCloseTo((textLeft + textRight) / 2, 0);
          } else if (align === 'left' && rightPage) {
            // `left` is the inside: the text area's left edge.
            expect(picture.left, label).toBeCloseTo(textLeft, 0);
          } else if (align === 'left' && facing) {
            // On a left page the inside is the right edge.
            expect(picture.right, label).toBeCloseTo(textRight, 0);
          } else if (align === 'left') {
            expect(picture.left, label).toBeCloseTo(textLeft, 0);
          } else if (align === 'right' && !facing) {
            expect(picture.right, label).toBeCloseTo(textRight, 0);
          } else if (rightPage) {
            // `beside` (and `right` on facing pages, and `center` on a
            // single page): 1 em from the folio, on its inner side.
            expect(folio.x - picture.right, label).toBeCloseTo(size, 0);
          } else {
            expect(picture.left - (folio.x + fw), label).toBeCloseTo(size, 0);
          }
        }
      },
    );

    it('AC-10: the row never comes nearer than 1 em to the folio, at any alignment', async () => {
      for (const align of ['beside', 'left', 'center', 'right'] as const) {
        const {pages} = await compileBook(BOOK, {
          ...side,
          furniture: furniture(undefined, align),
        });
        for (const index of INDEXES) {
          const folio = folioOf(pages[index]!, index);
          const picture = footerPicture(pages[index]!, `${align} ${index}`);
          const fw = folioWidth(2);
          const clear =
            picture.right <= folio.x - footerSize() + 0.3 ||
            picture.left >= folio.x + fw + footerSize() - 0.3;
          expect(clear, `${align}, page ${index + 1}`).toBe(true);
        }
      }
    });

    it('AC-10: the folio stays where it was whatever `marginaliaAlign` says', async () => {
      const plain = await compileBook(chapter(null, 12), side);
      for (const align of ['beside', 'left', 'center', 'right'] as const) {
        const {pages} = await compileBook(BOOK, {
          ...side,
          furniture: furniture(undefined, align),
        });
        for (const index of INDEXES)
          expect(folioOf(pages[index]!, index), align).toEqual(
            folioOf(plain.pages[index]!, index),
          );
      }
    });

    it('AC-10: "centre" prints as "center"', async () => {
      const a = await compileBook(BOOK, {
        ...side,
        furniture: furniture(undefined, 'centre'),
      });
      const b = await compileBook(BOOK, {
        ...side,
        furniture: furniture(undefined, 'center'),
      });
      const row = (p: (typeof a.pages)[number]) => p.footerImages;
      expect(a.pages.map(row)).toEqual(b.pages.map(row));
      expect(footerPicture(a.pages[INDEXES[0]!]!).width).toBeCloseTo(35.4, 0);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 the room of a very wide picture (%s pages)',
  HEAVY,
  (name, side) => {
    const facing = name === 'facing';
    const images = {'Sample/assets/banner.png': png(800, 20)};
    const BANNER = chapter('![[banner.png]]', 12);
    const index = facing ? 10 : 11;
    const size = footerSize();
    const fw = folioWidth(2);

    it.each(['beside', 'left', 'right'] as const)(
      'AC-10: a 40 : 1 banner with `%s` is scaled to the room beside the folio (about 302.9 pt facing, 147.0 single), 2 lines high before the scale',
      async (align) => {
        const {pages} = await compileBook(BANNER, {
          ...side,
          images,
          furniture: furniture(undefined, align),
        });
        const page = pages[index]!;
        const folio = folioOf(page, index);
        const picture = footerPicture(page);
        const [textLeft, textRight] = textArea(index, facing);
        // The room is measured from the text width, also on single pages.
        const room = facing
          ? TEXT_WIDTH_PT - fw - size
          : (TEXT_WIDTH_PT - fw) / 2 - size;
        expect(picture.width).toBeGreaterThan(room - 0.8);
        expect(picture.width).toBeLessThan(room + 0.8);
        expect(picture.width / picture.height).toBeCloseTo(40, 0);
        expect(picture.bottom).toBeCloseTo(folio.top, 1);
        // Scaled as a whole towards its anchor: still 1 em from the folio.
        if (facing && index % 2 === 0)
          expect(folio.x - picture.right).toBeGreaterThan(size - 0.3);
        if (!facing && align === 'left')
          expect(picture.right).toBeLessThan(folio.x - size + 0.3);
        if (!facing && align !== 'left')
          expect(picture.left).toBeGreaterThan(folio.x + fw + size - 0.3);
        void textLeft;
        void textRight;
      },
    );

    it('AC-10: at `center` on facing pages the banner has the width between 1 em beyond the folio on both sides (about 285 pt)', async () => {
      if (!facing) return;
      const {pages} = await compileBook(BANNER, {
        ...side,
        images,
        furniture: furniture(undefined, 'center'),
      });
      const picture = footerPicture(pages[index]!);
      const room = TEXT_WIDTH_PT - 2 * (fw + size);
      // AC-10 counts the folio as 9.0 pt (284.3); measured it is 8.37 pt.
      expect(picture.width).toBeGreaterThan(room - 1.6);
      expect(picture.width).toBeLessThan(room + 0.8);
      const [textLeft, textRight] = textArea(index, true);
      expect((picture.left + picture.right) / 2).toBeCloseTo(
        (textLeft + textRight) / 2,
        0,
      );
    });
  },
);

describe('RPG Publisher US-021 AC-10 controls: what stays as at 1.4.2', () => {
  const GOLD = {
    // Measured 2026-12-21 on the 1.4.2 build (scratch g2/text.probe.ts):
    // `Watch ◆` beside the folio, x of the run and of the folio, 9 pt, baseline.
    facingRight: {row: 340.41, folio: 381.33},
    facingLeft: {row: 64.21, folio: 51.02},
    single: {row: 236.45, folio: 223.26},
    top: 568.6,
  };

  it.each([
    ['facing', true],
    ['single', false],
  ])(
    'AC-10 control: a text-only row stands where it stood at 1.4.2, with `beside` set or not and whatever the lines are (%s)',
    async (_, facingPages) => {
      const source = `# Harbour\n\n${mark('Watch ◆')}\n\n${filler(45)}`;
      const options: BookOptions = {facingPages};
      const plain = await compileBook(source, options);
      for (const set of [
        furniture(),
        furniture(2, 'beside'),
        furniture(7, 'beside'),
      ]) {
        const {pages} = await compileBook(source, {...options, furniture: set});
        expect(pages.map((p) => p.footerRuns)).toEqual(
          plain.pages.map((p) => p.footerRuns),
        );
      }
      for (const [i, page] of plain.pages.slice(0, 3).entries()) {
        const row = page.footerRuns.find((r) => r.text.includes('Watch'))!;
        const folio = folioOf(page, i);
        const want = !facingPages
          ? GOLD.single
          : i % 2 === 0
            ? GOLD.facingRight
            : GOLD.facingLeft;
        expect(row.x).toBeCloseTo(want.row, 1);
        expect(folio.x).toBeCloseTo(want.folio, 1);
        expect(row.top).toBeCloseTo(GOLD.top, 1);
        expect(row.size).toBeCloseTo(9, 2);
        expect(folio.top).toBeCloseTo(GOLD.top, 1);
      }
    },
  );

  it.each([true, false])(
    'AC-10 control: a book with no declarations has the same pages whatever the two settings are (facing=%s)',
    async (facingPages) => {
      const source = `# Harbour\n\n${filler(45)}`;
      const plain = await compileBook(source, {facingPages});
      const set = await compileBook(source, {
        facingPages,
        furniture: furniture(7, 'right'),
      });
      expect(set.typ).toBe(plain.typ);
      expect(
        set.pages.map((p) => [p.footerRuns, p.footerImages, p.runs]),
      ).toEqual(plain.pages.map((p) => [p.footerRuns, p.footerImages, p.runs]));
    },
  );

  it('AC-10 control: a page without a number prints no picture, whatever the alignment says (front matter without folios)', async () => {
    const {pages} = await compileBook(
      `# Imprint\n\n${mark('![[map.png]]')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('![[map.png]]')}\n\nText.`,
      {
        furniture: furniture(3, 'right'),
        extra: {
          headingRules: {Imprint: 'colophon'},
          book: {romanFrontMatter: false},
        },
      },
    );
    const front = pages.findIndex((p) => p.text.includes('Printed by'));
    expect(front).toBeGreaterThan(-1);
    expect(pages[front]!.footerImages).toEqual([]);
    expect(pages[front]!.footer.trim()).toBe('');
  });
});
