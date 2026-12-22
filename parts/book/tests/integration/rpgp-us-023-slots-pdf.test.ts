// RPG Publisher US-023 (#107) AC-1, AC-2, AC-5 (sizes), AC-6, AC-7 (page
// number), AC-4 (counting) — slots, items and rows in the PDF (test plan 11 to
// 14): the three slots of a header and of a footer in the place the story says
// (the left text edge, the centre of the text area, the right text edge, on the
// baseline of today's header and footer), the order and the 1 em gap of the
// items at 9, 8 and 12 pt, the room and the wrapping (the numbers of the
// example of AC-6, the footer's wrap measured at G2), and the page number item
// on every page that has one, with roman and unnumbered front matter, on a
// cover with an override, in a header, twice, and the counting that follows the
// items. Every position is read from the PDF (`headerRuns`, `headerImages`,
// `footerRuns`, tried on a known page in
// unit/rpgp-us-023-reader-measures.test.ts, SCAR-028) and compared with the
// story's own numbers (widths measured by Typst, the baselines, the edges of the
// text area). Red until #107 is implemented (G2, 2026-12-22): the new keys are
// ignored today, so the built-in is drawn and every check fails at the item that
// is missing; the controls (named so) pass today. Invented text only (SCAR-035);
// explicit time limits (SCAR-030); no folder is shared between files (SCAR-047).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  edges,
  folioWidth,
  footerBaseline,
  GEOS,
  HEAVY,
  headerBaseline,
  heightAt,
  LANTERN,
  LONG_TITLE,
  pageSize,
  readGolden,
  roleBook,
  ROLES,
  slotBook,
  snapshot,
  textWidth,
  textsOf,
  W,
  WIDTH_9,
  WRAP_LINE_GAP,
  compileRoles,
  type Geo,
  type Run,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

/** `got` within `tol` pt of `want`. */
const near = (label: string, got: number, want: number, tol = 0.3): void => {
  expect(Math.abs(got - want), `${label}: ${got} against ${want}`).toBeLessThan(
    tol,
  );
};
const runNamed = (runs: readonly Run[], text: string): Run => {
  const run = runs.find((r) => r.text.trim() === text);
  expect(
    run,
    `a run "${text}" among ${JSON.stringify(textsOf(runs))}`,
  ).toBeDefined();
  return run!;
};
const picture = (page: PdfPage, which: 'header' | 'footer', at = 0) => {
  const list = which === 'header' ? page.headerImages : page.footerImages;
  expect(list.length, `the ${which} has picture ${at + 1}`).toBeGreaterThan(at);
  const image = list[at]!;
  return {
    ...image,
    width: image.right - image.left,
    height: image.bottom - image.top,
  };
};
const H9 = headerBaseline(21);
const F9 = footerBaseline(pageSize(A5).h, 25, 9);

/** E2 (AC-6, AC-9): text left, the running header centred, a picture right. */
const E2 = `header:
  left: [{text: "Lantern Coast"}]
  centre: [runningHeader]
  right: [{picture: {path: "${LANTERN}", lines: 2}}]
  size: 9
  color: "#444444"
footer:
  right: [marginalia, pageNumber]
rowVerticalAlign: bottom`;

describe.each([
  ['facing', true],
  ['single', false],
])(
  'US-023 AC-1, AC-6 the three slots of the header (E2, %s pages)',
  HEAVY,
  (_, facing) => {
    it('AC-6, AC-9: the words at the left text edge, the title centred on the text area, the 26.54 × 17.69 pt picture at the right text edge with its foot on the baseline 41.67 pt from the top; on a left-hand page of a facing book the words and the picture swap sides', async () => {
      const {pages} = await slotBook(E2, {facing, n: 4});
      for (const i of [1, 2]) {
        const page = pages[i]!;
        const e = edges(A5, i, facing);
        const mirrored = facing && i % 2 === 1;
        const words = runNamed(page.headerRuns, 'Lantern Coast');
        const title = runNamed(page.headerRuns, `Sec${i + 1}`);
        const lantern = picture(page, 'header');
        const at = `${_} page ${i + 1}`;
        near(`${at}: the words' baseline`, words.top, H9, 0.06);
        near(`${at}: the title's baseline`, title.top, H9, 0.06);
        near(`${at}: the picture's foot`, lantern.bottom, H9, 0.06);
        near(`${at}: the picture's top`, lantern.top, 23.98, 0.07);
        near(`${at}: the picture's width`, lantern.width, 26.54, 0.06);
        near(`${at}: the picture's height`, lantern.height, 17.69, 0.06);
        near(
          `${at}: the title is centred on the text area`,
          title.x + (await textWidth(`Sec${i + 1}`)) / 2,
          e.centre,
        );
        if (mirrored) {
          near(
            `${at}: the words end at the right text edge`,
            words.x + WIDTH_9.lanternCoast,
            e.right,
          );
          near(
            `${at}: the picture starts at the left text edge`,
            lantern.left,
            e.left,
          );
        } else {
          near(`${at}: the words start at the left text edge`, words.x, e.left);
          near(
            `${at}: the picture ends at the right text edge`,
            lantern.right,
            e.right,
          );
        }
      }
    });

    it('AC-8: on a chapter opening the running title is not there; the words and the picture are', async () => {
      const {pages} = await slotBook(E2, {facing, n: 4});
      const page = pages[0]!;
      expect(textsOf(page.headerRuns)).toEqual(['Lantern Coast']);
      expect(page.headerImages).toHaveLength(1);
    });

    it('AC-5: the colour of the half is the text colour of its runs (#444444), and the footer is not coloured by it', async () => {
      const {pages} = await slotBook(E2, {facing, n: 4});
      expect(pages[2]!.headerFills).toContain('#444444');
      expect(pages[2]!.footerFills).not.toContain('#444444');
    });
  },
);

describe(
  'US-023 AC-1 a header of one, two or three slots, an empty list, none',
  HEAVY,
  () => {
    const word = '[{text: "Lantern Coast"}]';

    it.each([false, true])(
      'AC-1: one slot at a time: left, centre and right stand at their places (facing=%s, a right-hand page)',
      async (facing) => {
        const at = facing ? 2 : 1;
        const e = edges(A5, at, facing);
        const left = await slotBook(`header:\n  left: ${word}`, {facing, n: 4});
        const centre = await slotBook(`header:\n  centre: ${word}`, {
          facing,
          n: 4,
        });
        const right = await slotBook(`header:\n  right: ${word}`, {
          facing,
          n: 4,
        });
        for (const book of [left, centre, right])
          expect(
            textsOf(book.pages[at]!.headerRuns),
            'only the item written is printed',
          ).toEqual(['Lantern Coast']);
        near(
          'left',
          runNamed(left.pages[at]!.headerRuns, 'Lantern Coast').x,
          e.left,
        );
        near(
          'centre',
          runNamed(centre.pages[at]!.headerRuns, 'Lantern Coast').x +
            WIDTH_9.lanternCoast / 2,
          e.centre,
        );
        near(
          'right',
          runNamed(right.pages[at]!.headerRuns, 'Lantern Coast').x +
            WIDTH_9.lanternCoast,
          e.right,
        );
      },
    );

    it('AC-1: two slots (left and right) and three slots print each item once, none moved by the others', async () => {
      const two = await slotBook(
        'header:\n  left: [{text: "Lantern Coast"}]\n  right: [{text: "Harbour Watch"}]',
        {facing: false, n: 3},
      );
      expect(textsOf(two.pages[1]!.headerRuns)).toEqual([
        'Lantern Coast',
        'Harbour Watch',
      ]);
      const e = edges(A5, 1, false);
      near(
        'the left of two',
        runNamed(two.pages[1]!.headerRuns, 'Lantern Coast').x,
        e.left,
      );
      near(
        'the right of two',
        runNamed(two.pages[1]!.headerRuns, 'Harbour Watch').x +
          WIDTH_9.harbourWatch,
        e.right,
      );
      const three = await slotBook(
        'header:\n  left: [{text: "Lantern Coast"}]\n  centre: [runningHeader]\n  right: [{text: "Harbour Watch"}]',
        {facing: false, n: 3},
      );
      expect(textsOf(three.pages[1]!.headerRuns)).toEqual([
        'Lantern Coast',
        'Sec2',
        'Harbour Watch',
      ]);
      near(
        'the title of three',
        runNamed(three.pages[1]!.headerRuns, 'Sec2').x +
          (await textWidth('Sec2')) / 2,
        e.centre,
      );
    });

    it('AC-1: a slot written as `[]` or `none` is empty, and a header with only empty slots is explicit: the built-in running header is not built', async () => {
      for (const body of [
        'header:\n  left: []',
        'header:\n  centre: none',
        'header: none',
        'header:\n  left: []\n  centre: []\n  right: []',
      ]) {
        const {pages} = await slotBook(body, {facing: true, n: 4});
        for (const [i, page] of pages.entries())
          expect(
            page.headerRuns,
            `${body.replace(/\n/g, ' ')}: page ${i + 1}`,
          ).toEqual([]);
      }
    });

    it.each([
      'header: {}',
      'header:\n  size: 9',
      'header:\n  color: "#444444"\n  font: body',
    ])(
      'AC-1 control: `%s` has no slot written, so it is not explicit: today’s running header is built (in its style, AC-5)',
      async (body) => {
        const {pages} = await slotBook(body, {facing: true, n: 4});
        expect(textsOf(pages[2]!.headerRuns)).toEqual(['Sec3']);
        near('the baseline', pages[2]!.headerRuns[0]!.top, H9, 0.06);
      },
    );

    it('AC-1 control: an explicit header leaves the footer the built-in’s (the halves are independent)', async () => {
      const {pages} = await slotBook(`header:\n  left: ${word}`, {
        facing: true,
        n: 6,
      });
      const built = readGolden().scenarios['chapter facing geometry default']!;
      // The golden book has the declaration `Watch ◆ ![[map.png]]`; the text of the folio and its side are the same.
      expect(pages.map((p) => p.footerRuns.length > 0)).toEqual(
        built.map((p) => p.fr.length > 0),
      );
      expect(textsOf(pages[2]!.footerRuns)).toContain('Watch');
      expect(textsOf(pages[2]!.footerRuns)).toContain('3');
    });

    it.each([
      ['top16-bottom16', 16],
      ['default', 21],
      ['top26', 26],
      ['no-bleed-top13', 13],
      ['body12', 21],
      ['body8', 21],
    ])(
      'AC-6, AC-9: the baseline of a header item at geometry "%s" is 0.7 × the Typst top margin (%s mm), at any size (measured at G2 on today’s header)',
      async (name, top) => {
        const geo = GEOS[name] as Geo;
        const {pages} = await slotBook(`header:\n  left: ${word}`, {
          facing: false,
          n: 3,
          geo,
        });
        const run = runNamed(pages[1]!.headerRuns, 'Lantern Coast');
        near(name, run.top, headerBaseline(top), 0.06);
        near(
          `${name}: the default size is 0.9 × the body size`,
          run.size,
          0.9 * geo.body,
          0.01,
        );
      },
    );

    it.each([
      ['default', 25],
      ['top16-bottom16', 16],
      ['body12', 25],
      ['body8', 25],
      ['no-bleed-top13', 25],
    ])(
      'AC-6: the baseline of a footer item at geometry "%s" is the folio’s today (the text area’s foot + 0.3 × the bottom margin + the cap height)',
      async (name, bottom) => {
        const geo = GEOS[name] as Geo;
        const {pages} = await slotBook(`footer:\n  left: ${word}`, {
          facing: false,
          n: 3,
          geo,
        });
        const run = runNamed(pages[1]!.footerRuns, 'Lantern Coast');
        near(
          name,
          run.top,
          footerBaseline(pageSize(geo).h, bottom, 0.9 * geo.body),
          0.06,
        );
      },
    );

    it('AC-6 control: a half with no slot written and no style key is the built-in: the footer stays the folio of today', async () => {
      const {pages} = await slotBook('footer: {}', {
        facing: false,
        n: 3,
        row: null,
      });
      near('the folio', runNamed(pages[1]!.footerRuns, '2').top, F9, 0.06);
    });
  },
);

describe(
  'US-023 AC-2, AC-6 the order and the gap of the items of a slot',
  HEAVY,
  () => {
    it.each([9, 8, 12])(
      'AC-6: three items stand in the written order on one baseline, 1 em (= %s pt) apart: text, the page number, text (single page, footer)',
      async (size) => {
        const {pages} = await slotBook(
          `footer:\n  left: [{text: "Lantern Coast"}, pageNumber, {text: "Harbour"}]\n  size: ${size}`,
          {facing: false, n: 11, row: null},
        );
        const page = pages[10]!;
        const e = edges(A5, 10, false);
        const [a, number, c] = page.footerRuns;
        expect(textsOf(page.footerRuns)).toEqual([
          'Lantern Coast',
          '11',
          'Harbour',
        ]);
        const wa = await textWidth('Lantern Coast', size);
        const wn = await textWidth('11', size);
        near('first at the left edge', a!.x, e.left);
        near('the gap after the first', number!.x - (a!.x + wa), size, 0.2);
        near('the gap after the number', c!.x - (number!.x + wn), size, 0.2);
        for (const run of [a!, number!, c!]) {
          near(
            'one baseline',
            run.top,
            footerBaseline(pageSize(A5).h, 25, size),
            0.06,
          );
          near('the size of the half', run.size, size, 0.01);
        }
      },
    );

    it('AC-6: the same order in a header and in a slot on the right (the right slot ends at the right text edge), 9 pt', async () => {
      const {pages} = await slotBook(
        'header:\n  right: [{text: "Lantern Coast"}, {text: "Harbour Watch"}]',
        {facing: false, n: 3, row: null},
      );
      const page = pages[1]!;
      const e = edges(A5, 1, false);
      const [a, b] = page.headerRuns;
      expect(textsOf(page.headerRuns)).toEqual([
        'Lantern Coast',
        'Harbour Watch',
      ]);
      near(
        'the last ends at the right text edge',
        b!.x + WIDTH_9.harbourWatch,
        e.right,
      );
      near('1 em apart', b!.x - (a!.x + WIDTH_9.lanternCoast), 9, 0.2);
      near('one baseline', a!.top, b!.top, 0.01);
    });

    it('AC-2: a page number twice: `right: [pageNumber, pageNumber]` prints it twice, 1 em apart, the second at the right edge', async () => {
      const {pages} = await slotBook(
        'footer:\n  right: [pageNumber, pageNumber]',
        {facing: false, n: 12, row: null},
      );
      const page = pages[11]!;
      const e = edges(A5, 11, false);
      expect(textsOf(page.footerRuns)).toEqual(['12', '12']);
      const [a, b] = page.footerRuns;
      near(
        'the second ends at the right edge',
        b!.x + folioWidth(2, 10),
        e.right,
      );
      near('1 em apart', b!.x - (a!.x + folioWidth(2, 10)), 9, 0.2);
    });

    it('AC-2, AC-6: text next to a picture next to the marginalia row: written order on one baseline, 1 em apart, every picture’s foot on the baseline', async () => {
      const {pages} = await slotBook(
        `footer:\n  left: [{text: "Lantern Coast"}, {picture: {path: "${LANTERN}", lines: 1}}, marginalia]`,
        {facing: false, n: 4, row: 'Watch ![[flag.png]]'},
      );
      const page = pages[3]!;
      const e = edges(A5, 3, false);
      const text = runNamed(page.footerRuns, 'Lantern Coast');
      const watch = runNamed(page.footerRuns, 'Watch');
      const first = picture(page, 'footer', 0);
      const flag = picture(page, 'footer', 1);
      near('the text at the left edge', text.x, e.left);
      near(
        'a gap before the first picture',
        first.left - (text.x + WIDTH_9.lanternCoast),
        9,
        0.2,
      );
      near(
        'the first picture is one line high (5.92 pt) and 3 : 2',
        first.height,
        heightAt(1, 9),
        0.06,
      );
      near('and 8.88 pt wide', first.width, heightAt(1, 9) * 1.5, 0.06);
      near('a gap before the marginalia row', watch.x - first.right, 9, 0.2);
      expect(
        flag.left,
        'the row’s picture comes after its text',
      ).toBeGreaterThan(watch.x);
      near(
        'the row’s picture is 2 lines high',
        flag.height,
        heightAt(2, 9),
        0.06,
      );
      for (const [label, foot] of [
        ['first', first.bottom],
        ['row', flag.bottom],
        ['text', watch.top],
      ] as const)
        near(`${label} on the baseline`, foot, F9, 0.06);
      near('the text of the item on the same baseline', text.top, F9, 0.06);
    });
  },
);

describe(
  'US-023 AC-6 the room of a slot, the wrap and the scale',
  HEAVY,
  () => {
    const E2_LONG = `header:
  left: [{text: "Lantern Coast"}]
  centre: [runningHeader]
  right: [{picture: {path: "${LANTERN}"}}]`;
    const longBook = {
      facing: false,
      source: `# Harbour\n\nBodyHarbour.\n\n## ${LONG_TITLE}\n\nBody2.\n\n## Short\n\nBody3.`,
    };

    it('AC-6: the title of 200.24 pt is 1.73 pt too wide for the centre of E2 (198.51 pt): it wraps onto two lines, the last on the header baseline 11.77 pt below the first', async () => {
      const {pages} = await slotBook(E2_LONG, longBook);
      const page = pages[1]!;
      const lines = page.headerRuns.filter(
        (r) => r.text.trim() !== 'Lantern Coast',
      );
      expect(
        lines.length,
        `title lines in ${JSON.stringify(textsOf(page.headerRuns))}`,
      ).toBe(2);
      const tops = lines.map((r) => r.top).sort((a, b) => a - b);
      near('the last line on the baseline', tops[1]!, H9, 0.1);
      near(
        'the first line 11.77 pt above',
        tops[1]! - tops[0]!,
        WRAP_LINE_GAP,
        0.1,
      );
      near(
        'the words stay on the baseline',
        runNamed(page.headerRuns, 'Lantern Coast').top,
        H9,
        0.1,
      );
      expect(lines.map((r) => r.text.trim()).join(' ')).toBe(LONG_TITLE);
      // The text itself is not scaled.
      for (const run of page.headerRuns) near('size', run.size, 9, 0.01);
    });

    it('AC-6 control: the same title in the built-in header (centre only, room 320.31 pt) stands on one line', async () => {
      const {pages} = await slotBook('header: {}', longBook);
      const page = pages[1]!;
      expect(page.headerRuns.map((r) => r.text.trim())).toEqual([LONG_TITLE]);
      near('on the baseline', page.headerRuns[0]!.top, H9, 0.06);
    });

    it('AC-6: the centre of an explicit header with only the running header has the room W: the title stands on one line; so does a left slot alone with a text wider than the centre of E2 (W, not the centre’s room)', async () => {
      const centre = await slotBook(
        'header:\n  centre: [runningHeader]',
        longBook,
      );
      expect(textsOf(centre.pages[1]!.headerRuns)).toEqual([LONG_TITLE]);
      const wide =
        'Lantern Coast Guild of Keepers and the Harbour Watch by the Tide';
      const width = await textWidth(wide);
      expect(
        width,
        'the text is wider than 198.51 pt and narrower than W',
      ).toBeGreaterThan(198.51);
      expect(width).toBeLessThan(W);
      const left = await slotBook(
        `header:\n  left: [{text: "${wide}"}]`,
        longBook,
      );
      expect(textsOf(left.pages[1]!.headerRuns)).toEqual([wide]);
    });

    it('AC-6: with the centre empty a side has W − the other side − g: two titles of 200.24 pt wrap (111.07 pt each), one title beside a short text does not (259.41 pt)', async () => {
      const both = await slotBook(
        `header:\n  left: [{text: "${LONG_TITLE}"}]\n  right: [{text: "${LONG_TITLE}"}]`,
        {facing: false, n: 2, row: null},
      );
      const page = both.pages[1]!;
      const e = edges(A5, 1, false);
      const leftLines = page.headerRuns.filter((r) => r.x < e.centre - 5);
      const rightLines = page.headerRuns.filter((r) => r.x >= e.centre - 5);
      expect(leftLines.length, 'the left title wraps').toBeGreaterThan(1);
      expect(rightLines.length, 'the right title wraps').toBeGreaterThan(1);
      for (const run of leftLines)
        expect(
          run.x + (await textWidth(run.text.trim())),
          'inside its room',
        ).toBeLessThan(e.left + (W - 200.24 - 9) + 0.5);
      const beside = await slotBook(
        `header:\n  left: [{text: "${LONG_TITLE}"}]\n  right: [{text: "Lantern Coast"}]`,
        {facing: false, n: 2, row: null},
      );
      expect(textsOf(beside.pages[1]!.headerRuns)).toEqual([
        LONG_TITLE,
        'Lantern Coast',
      ]);
    });

    it('AC-6 (measured at G2): the lines of a wrapped footer text stand below the first, which is on the footer baseline, 11.77 pt apart', async () => {
      const text = `${LONG_TITLE} and the Lantern Coast Guild of Keepers again and more`;
      const {pages} = await slotBook(`footer:\n  left: [{text: "${text}"}]`, {
        facing: false,
        n: 2,
        row: null,
      });
      const page = pages[1]!;
      const lines = [...page.footerRuns].sort((a, b) => a.top - b.top);
      expect(lines.length).toBe(2);
      near('the first line on the baseline', lines[0]!.top, F9, 0.06);
      near(
        'the second below it',
        lines[1]!.top - lines[0]!.top,
        WRAP_LINE_GAP,
        0.1,
      );
      near(
        'both start at the left edge',
        lines[1]!.x,
        edges(A5, 1, false).left,
      );
    });

    it.each([
      ['header', 41.67],
      ['footer', F9],
    ] as const)(
      'AC-6: a picture wider than its room is scaled to it, aspect kept, the foot on the baseline (%s: a 40 : 1 banner alone has the room W; beside a text of 51.90 pt the room W − 51.90 − 9)',
      async (half, baseline) => {
        const alone = await slotBook(
          `${half}:\n  left: [{picture: {path: "Sample/assets/banner.png"}}]`,
          {facing: false, n: 3, row: null},
        );
        const a = picture(alone.pages[1]!, half);
        near('alone: the width is the room W', a.width, W, 0.4);
        near('alone: aspect 40 : 1', a.height * 40, a.width, 0.2);
        near('alone: foot on the baseline', a.bottom, baseline, 0.06);
        const beside = await slotBook(
          `${half}:\n  left: [{picture: {path: "Sample/assets/banner.png"}}]\n  right: [{text: "Lantern Coast"}]`,
          {facing: false, n: 3, row: null},
        );
        const b = picture(beside.pages[1]!, half);
        near(
          'beside a text: the room W − 51.90 − 9',
          b.width,
          W - WIDTH_9.lanternCoast - 9,
          0.4,
        );
        near('beside a text: aspect 40 : 1', b.height * 40, b.width, 0.2);
        const text = runNamed(
          half === 'header'
            ? beside.pages[1]!.headerRuns
            : beside.pages[1]!.footerRuns,
          'Lantern Coast',
        );
        near('the text is not scaled', text.size, 9, 0.01);
      },
    );

    it('AC-6: a marginalia row wider than its room is scaled as one (its text too, aspect kept): `left: [marginalia]` beside `right: [pageNumber]` on a banner declaration', async () => {
      const {pages} = await slotBook(
        'footer:\n  left: [marginalia]\n  right: [pageNumber]',
        {
          facing: false,
          n: 3,
          row: 'Watch ![[banner.png]]',
        },
      );
      const page = pages[1]!;
      const e = edges(A5, 1, false);
      const banner = picture(page, 'footer');
      const text = runNamed(page.footerRuns, 'Watch');
      const number = runNamed(page.footerRuns, '2');
      near('the row starts at the left text edge', text.x, e.left);
      expect(
        banner.right,
        'the row ends before the number, one gap away',
      ).toBeLessThanOrEqual(number.x - 9 + 0.5);
      near('aspect 40 : 1', banner.height * 40, banner.width, 0.3);
      expect(text.size, 'the row’s text is scaled with it').toBeLessThan(9);
      near('the number is not scaled', number.size, 9, 0.01);
      near('the foot on the baseline', banner.bottom, F9, 0.1);
    });
  },
);

describe('US-023 AC-2, AC-4, AC-7 the page number item', HEAVY, () => {
  const only = 'footer:\n  right: [pageNumber]';
  const numbers = (runs: readonly Run[]): string[] =>
    textsOf(runs).filter((t) => /^(\d+|[ivxlc]+)$/.test(t));

  it.each([true, false])(
    'AC-2: `right: [pageNumber]` prints the number as the folio prints it today on every page that has one: roman in the roman front matter, arabic after, none on the cover, the placed picture’s page and a full-image page (roles, facing=%s)',
    async (facing) => {
      const {pages} = await roleBook(only, {facing});
      const want =
        readGolden().scenarios[
          `roles ${facing ? 'facing' : 'single'} roman=true fullImageHeader=false`
        ]!;
      expect(pages.map((p) => textsOf(p.footerRuns))).toEqual(
        want.map((p) =>
          p.fr
            .map((r) => r[0].trim())
            .filter((t) => /^(\d+|[ivxlc]+)$/.test(t)),
        ),
      );
      // The page reached by the slots at all: the colophon prints its roman number.
      expect(
        textsOf(
          pages[ROLES[facing ? 'facing' : 'single'].colophon]!.footerRuns,
        ),
      ).toEqual(['iii']);
    },
  );

  it('AC-7: on a page whose numbering is none (`front: none`) the item prints nothing and a text next to it prints', async () => {
    const {pages} = await roleBook(
      'footer:\n  left: [{text: "Lantern Coast"}]\n  right: [pageNumber]',
      {facing: false, roman: false},
    );
    const table = ROLES.single;
    for (const at of [table.colophon, table.contents]) {
      expect(textsOf(pages[at]!.footerRuns), `page ${at + 1}`).toEqual([
        'Lantern Coast',
      ]);
      expect(pages[at]!.labelShown).toBe(false);
    }
    expect(textsOf(pages[table.chapterOpening]!.footerRuns)).toEqual([
      'Lantern Coast',
      '1',
    ]);
  });

  it('AC-7, AC-12: a cover with an override prints the text and not the number (the cover’s numbering is none)', async () => {
    const {pages} = await roleBook(
      `footer:\n  right: [pageNumber]\nparts:\n  cover:\n    footer:\n      left: [{text: "Lantern Coast"}]\n      right: [pageNumber]`,
      {facing: true},
    );
    expect(textsOf(pages[ROLES.facing.cover]!.footerRuns)).toEqual([
      'Lantern Coast',
    ]);
  });

  it('AC-2: the page number in a header, arabic after the front matter, beside the built-in footer', async () => {
    const {pages} = await slotBook('header:\n  right: [pageNumber]', {
      facing: false,
      n: 4,
    });
    expect(numbers(pages[2]!.headerRuns)).toEqual(['3']);
    expect(textsOf(pages[2]!.footerRuns)).toContain('3');
    near(
      'on the header baseline',
      runNamed(pages[2]!.headerRuns, '3').top,
      H9,
      0.06,
    );
  });

  it('AC-4: counting follows the items, not `page.folios`: an explicit footer without a `pageNumber` item counts as page numbers off (the labels run on from 1 over the whole book, as with `folios: false`)', async () => {
    const off = await roleBook('folios: false', {facing: true});
    const text = await roleBook('footer:\n  left: [{text: "Lantern Coast"}]', {
      facing: true,
    });
    expect(text.pages.map((p) => [p.labelShown, p.label])).toEqual(
      off.pages.map((p) => [p.labelShown, p.label]),
    );
    // And not the labels of a book with page numbers on (the chapter restarts at 1).
    expect(text.pages[ROLES.facing.chapterOpening]!.label).toBe(
      ROLES.facing.chapterOpening + 1,
    );
  });

  it('AC-4: `page.folios: false` with a `pageNumber` item in an explicit footer: page numbers on: the cover unnumbered, roman front matter, the chapter restarts at 1', async () => {
    const on = await roleBook('folios: false\nfooter:\n  right: [pageNumber]', {
      facing: true,
    });
    const table = ROLES.facing;
    expect(on.pages[table.cover]!.labelShown).toBe(false);
    expect(textsOf(on.pages[table.colophon]!.footerRuns)).toEqual(['iii']);
    expect(on.pages[table.chapterOpening]!.label).toBe(1);
    expect(textsOf(on.pages[table.chapterOpening]!.footerRuns)).toEqual(['1']);
  });

  it('AC-4: a `pageNumber` item in a header counts too, the footer having none', async () => {
    const on = await roleBook(
      'folios: false\nheader:\n  right: [pageNumber]\nfooter:\n  left: [{text: "Lantern Coast"}]',
      {facing: true},
    );
    expect(on.pages[ROLES.facing.chapterOpening]!.label).toBe(1);
    expect(on.pages[ROLES.facing.cover]!.labelShown).toBe(false);
  });

  it('control: the same book written with the old keys only prints the golden pages (the instruments of this block read the role book)', async () => {
    const {pages} = await compileRoles({facing: true});
    const want =
      readGolden().scenarios['roles facing roman=true fullImageHeader=false']!;
    expect(snapshot(pages).map((p) => p.footer)).toEqual(
      want.map((p) => p.footer),
    );
  });
});
