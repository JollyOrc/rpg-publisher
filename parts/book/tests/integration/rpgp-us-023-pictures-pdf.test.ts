// RPG Publisher US-023 (#107) AC-9 (pictures), AC-5 (style) — the picture item
// in the header and the footer (test plan 17 to 20): its height by the lines at
// the half's own size, its place under the three `page.rowVerticalAlign`
// values, the header limits of the story's table at 16, 21 and 26 mm with
// bleed and at 21 mm without, the edges of a limit (0.003 pt under, 0.04 pt
// over), no room under 1 pt, the default 2 lines at a top margin of 17.4 and
// 17.6 mm, and the style keys (size, colour, font) on explicit and built-in
// halves. Positions are read from the PDF (`headerImages`, `footerImages`,
// `headerRuns`; the reader is tried in unit/rpgp-us-023-reader-measures.test.ts,
// SCAR-028); the numbers are the story's, the center and no-bleed rows of the
// table were computed from the measured baselines and are confirmed here at G2.
// Red until #107 is implemented (G2, 2026-12-22): the new keys are ignored
// today, so no picture is drawn in the header and every check fails at the
// picture that is missing; the controls (named so) pass today. Invented text
// only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  capAt,
  edges,
  footerBaseline,
  HEAVY,
  headerBaseline,
  headerDrawn,
  headerMax,
  headerSide,
  heightAt,
  LANTERN,
  linesAt,
  pageSize,
  reachAt,
  roomT,
  slotBookCompiled as slotBook,
  textWidth,
  type Geo,
  type RowAlign,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const near = (label: string, got: number, want: number, tol = 0.07): void => {
  expect(Math.abs(got - want), `${label}: ${got} against ${want}`).toBeLessThan(
    tol,
  );
};
const ALIGNS: RowAlign[] = ['bottom', 'top', 'center'];
const pic = (lines?: number): string =>
  `{picture: {path: "${LANTERN}"${lines === undefined ? '' : `, lines: ${lines}`}}}`;
/** The lines at which a 9 pt picture is exactly `h` pt high. */
const exactLines = (h: number): number => (h + 5.85) / (1.308 * 9);

const picOf = (page: PdfPage, half: 'header' | 'footer') => {
  const list = half === 'header' ? page.headerImages : page.footerImages;
  expect(list.length, `the ${half} has a picture`).toBeGreaterThan(0);
  const i = list[0]!;
  return {
    ...i,
    width: i.right - i.left,
    height: i.bottom - i.top,
  };
};
const shrunkOf = (result: {warnings: readonly {code: string}[]}) =>
  result.warnings.filter(
    (w) => w.code === 'MARGINALIA_PICTURE_SHRUNK',
  ) as unknown as {code: string; line: number; message: string}[];

describe('US-023 AC-9 height and place of a picture', HEAVY, () => {
  it.each(
    (['header', 'footer'] as const).flatMap((half) =>
      ALIGNS.map((align) => [half, align] as const),
    ),
  )(
    'AC-9: the %s picture of 2 lines is 26.54 × 17.69 pt and stands by `rowVerticalAlign: %s` against the baseline (bottom: the foot on it; top: the top at the capitals; center: the middle at half the cap height)',
    async (half, align) => {
      const {pages, result} = await slotBook(
        `${half}:\n  right: [${pic()}]\nrowVerticalAlign: ${align}`,
        {n: 3},
      );
      const p = picOf(pages[1]!, half);
      const base =
        half === 'header'
          ? headerBaseline(21)
          : footerBaseline(pageSize(A5).h, 25, 9);
      const reach = reachAt(align, 17.69);
      near('width', p.width, 26.54);
      near('height', p.height, 17.69);
      near('the top above the baseline', base - p.top, reach.above);
      near('the foot below the baseline', p.bottom - base, reach.below);
      expect(shrunkOf(result), 'nothing is shrunk at 21 / 25 mm').toEqual([]);
    },
  );

  it('AC-9, AC-6: the text of the slot never moves with the alignment (a text beside the picture stays on the baseline)', async () => {
    for (const align of ALIGNS) {
      const {pages} = await slotBook(
        `header:\n  left: [{text: "Lantern Coast"}]\n  right: [${pic()}]\nrowVerticalAlign: ${align}`,
        {n: 3},
      );
      const words = pages[1]!.headerRuns.find(
        (r) => r.text.trim() === 'Lantern Coast',
      );
      expect(words, 'the words are printed').toBeDefined();
      near(align, words!.top, headerBaseline(21), 0.06);
    }
  });

  // G4 follow-up (2026-12-22). Old: title "= 38.18 pt", 21 mm top margin,
  // asserted 39.288 pt; at 21 mm the `top` limit (T + cap = 25.76 pt) is below
  // the 3 lines, so the test measured the limit, not the line rule, and 38.18
  // was a wrong number (heightAt(3, 12) = 3 × 7.896 + 2 × 7.8 = 39.29 pt). New:
  // a 40 mm top margin, where T + cap = 0.3 × 40 mm + 7.9 pt = 41.9 pt >=
  // 39.29 pt, so nothing is shrunk and the height is the line rule's.
  it('AC-9: lines are N × cap + (N − 1) × leading at the half’s own size: 12 pt header, 3 lines = 39.29 pt (40 mm top margin: T + cap = 41.9 pt, no limit applies)', async () => {
    const {pages} = await slotBook(
      `header:\n  right: [${pic(3)}]\n  size: 12\nrowVerticalAlign: top`,
      {n: 3, geo: {...A5, top: 40}},
    );
    expect(roomT(40) + capAt(12)).toBeGreaterThanOrEqual(heightAt(3, 12));
    near('height', picOf(pages[1]!, 'header').height, heightAt(3, 12));
  });
});

/** The geometries of the story's table. */
const TABLE: {name: string; geo: Geo}[] = [
  {name: '16 mm (13 + 3)', geo: {...A5, top: 16}},
  {name: '21 mm (18 + 3)', geo: {...A5, top: 21}},
  {name: '26 mm (23 + 3)', geo: {...A5, top: 26}},
  {name: '21 mm, no bleed', geo: {...A5, top: 21, bleed: 0}},
];

describe('US-023 AC-9 the header limits (the story’s table)', HEAVY, () => {
  it('AC-9 control: the table’s numbers from the formulas (bottom, top, center maxima)', () => {
    const rows = TABLE.map(({geo}) =>
      ALIGNS.map((a) => headerMax(a, geo.top, geo.bleed + geo.slug)),
    );
    const want = [
      [14.74, 19.53, 23.56],
      [24.66, 23.78, 41.64],
      [34.58, 28.03, 50.14],
      [33.17, 23.78, 41.64],
    ];
    rows.forEach((row, i) =>
      row.forEach((v, j) =>
        near(`${TABLE[i]!.name} ${ALIGNS[j]}`, v, want[i]![j]!, 0.011),
      ),
    );
  });

  describe.each(TABLE)('$name', ({geo}) => {
    it.each(ALIGNS)(
      'AC-9: 3 lines (29.46 pt) under `%s` are drawn at the limit or whole, with the foot or the top where the alignment puts them, and the warning names the side that ran out',
      async (align) => {
        const edge = geo.bleed + geo.slug;
        const {pages, result} = await slotBook(
          `header:\n  right: [${pic(3)}]\nrowVerticalAlign: ${align}`,
          {n: 3, geo},
        );
        const p = picOf(pages[1]!, 'header');
        const drawn = headerDrawn(3, align, geo.top, edge);
        const base = headerBaseline(geo.top);
        const reach = reachAt(align, drawn);
        near('height', p.height, drawn);
        near('above the baseline', base - p.top, reach.above);
        near('below the baseline', p.bottom - base, reach.below);
        const warns = shrunkOf(result);
        if (heightAt(3, 9) > headerMax(align, geo.top, edge) + 0.01) {
          expect(warns, 'one warning').toHaveLength(1);
          const side = headerSide(align, geo.top, edge);
          const lines = linesAt(drawn, 9).toFixed(1);
          expect(warns[0]!.message).toContain('page.header.right[1]');
          expect(warns[0]!.message).toContain(`only ${lines} lines fit`);
          expect(warns[0]!.message).toContain(
            side === 'text'
              ? 'between the header and the text'
              : 'below the trim edge',
          );
          expect(warns[0]!.message).toContain(`printed at ${lines} lines`);
        } else {
          expect(warns, 'it fits: no warning').toEqual([]);
        }
      },
    );
  });
});

describe('US-023 AC-9 the edges of a limit and no room', HEAVY, () => {
  it.each([
    ['bottom', 24.66],
    ['top', 23.78],
  ] as const)(
    'AC-9: a height equal to the `%s` limit (%s pt) or above it by 0.003 pt fits, 0.04 pt above does not',
    async (align, max) => {
      const fits = await slotBook(
        `header:\n  right: [${pic(exactLines(max + 0.003))}]\nrowVerticalAlign: ${align}`,
        {n: 3},
      );
      expect(shrunkOf(fits.result), '0.003 over fits').toEqual([]);
      const over = await slotBook(
        `header:\n  right: [${pic(exactLines(max + 0.04))}]\nrowVerticalAlign: ${align}`,
        {n: 3},
      );
      expect(shrunkOf(over.result), '0.04 over warns once').toHaveLength(1);
      near(
        'drawn at the limit',
        picOf(over.pages[1]!, 'header').height,
        max,
        0.02,
      );
    },
  );

  it('AC-9: with less than 1 pt of room (top margin 8.6 mm, bottom) no picture is drawn, the rest of the slot is, and the warning says so', async () => {
    const {pages, result} = await slotBook(
      `header:\n  right: [{text: "Lantern Coast"}, ${pic()}]\nrowVerticalAlign: bottom`,
      {n: 3, geo: {...A5, top: 8.6}},
    );
    expect(pages[1]!.headerImages, 'no picture').toHaveLength(0);
    expect(pages[1]!.headerRuns.map((r) => r.text.trim())).toContain(
      'Lantern Coast',
    );
    const warns = shrunkOf(result);
    expect(warns).toHaveLength(1);
    expect(warns[0]!.message).toContain('no room is left');
    expect(warns[0]!.message).toContain('it is not printed');
  });

  it.each([
    [17.4, true],
    [17.6, false],
  ])(
    'AC-9: the default 2 lines under `bottom` at a top margin of %s mm: the warning is %s (U < 17.69 pt under 17.5 mm with bleed)',
    async (top, warns) => {
      const {pages, result} = await slotBook(`header:\n  right: [${pic()}]`, {
        n: 3,
        geo: {...A5, top},
      });
      expect(pages[1]!.headerImages, 'the picture is drawn').toHaveLength(1);
      expect(shrunkOf(result)).toHaveLength(warns ? 1 : 0);
    },
  );

  it('AC-9: the same picture in the footer keeps the limits of US-021 (25 mm bottom: 3 lines are 27.18 pt = 2.8 lines, warned once)', async () => {
    const {pages, result} = await slotBook(`footer:\n  left: [${pic(3)}]`, {
      n: 3,
    });
    near('height', picOf(pages[1]!, 'footer').height, 27.18, 0.06);
    const warns = shrunkOf(result);
    expect(warns).toHaveLength(1);
    expect(warns[0]!.message).toContain('2.8 lines');
  });
});

describe('US-023 AC-5 the style of a half', HEAVY, () => {
  it('AC-5: `header.size: 12` and a colour set the size and the colour of the title (fill #445566); the baseline stays 0.7 × the top margin', async () => {
    const {pages} = await slotBook(
      'header:\n  centre: [runningHeader]\n  size: 12\n  color: "#445566"',
      {n: 3},
    );
    const run = pages[1]!.headerRuns.find((r) => r.text.trim() === 'Sec2');
    expect(run, 'the title').toBeDefined();
    expect((run as {size: number}).size).toBeCloseTo(12, 1);
    near('baseline', run!.top, headerBaseline(21), 0.06);
    expect(pages[1]!.headerFills).toContain('#445566');
  });

  it('AC-5: `colour` is accepted for `color`', async () => {
    const {pages} = await slotBook(
      'header:\n  centre: [runningHeader]\n  colour: "#445566"',
      {n: 3},
    );
    expect(pages[1]!.headerFills).toContain('#445566');
  });

  it('AC-5: a colour does not recolour a picture (the picture is drawn at the size it has without the colour)', async () => {
    const plain = await slotBook(`header:\n  right: [${pic()}]`, {n: 3});
    const coloured = await slotBook(
      `header:\n  right: [${pic()}]\n  color: "#445566"`,
      {n: 3},
    );
    const a = picOf(plain.pages[1]!, 'header');
    const b = picOf(coloured.pages[1]!, 'header');
    near('width', b.width, a.width);
    near('height', b.height, a.height);
  });

  it('AC-5: `footer.font: code` alone styles today’s page number (the built-in half, not explicit; single pages: centred): the digit is set in DejaVu Sans Mono and centred by its own width', async () => {
    const {pages} = await slotBook('footer:\n  font: code', {
      n: 3,
      facing: false,
    });
    const run = pages[1]!.footerRuns.find((r) => r.text.trim() === '2');
    expect(run, 'the number').toBeDefined();
    const width = await textWidth('2', 9, 'DejaVu Sans Mono');
    near(
      'centred by the width of a mono digit',
      run!.x + width / 2,
      edges(A5, 1, false).centre,
      0.1,
    );
  });

  it('AC-5 control: `font: heading` with no family for the heading role is the body family (nothing changes)', async () => {
    const a = await slotBook('footer:\n  font: heading', {n: 3});
    const b = await slotBook('', {n: 3});
    expect(a.pages.map((p) => p.footerRuns.map((r) => [r.text, r.x]))).toEqual(
      b.pages.map((p) => p.footerRuns.map((r) => [r.text, r.x])),
    );
  });

  it('AC-5: the gap of two items is 1 em at the half’s size: at 12 pt the second item starts 12 pt after the first ends', async () => {
    const {pages} = await slotBook(
      'footer:\n  left: [{text: "Lantern Coast"}, {text: "Harbour"}]\n  size: 12',
      {n: 3, facing: false},
    );
    const first = pages[1]!.footerRuns.find((r) => r.text.includes('Lantern'));
    const second = pages[1]!.footerRuns.find((r) => r.text.includes('Harbour'));
    expect(first && second, 'both are printed').toBeTruthy();
    const w = await textWidth('Lantern Coast', 12);
    near('gap', second!.x - (first!.x + w), 12, 0.3);
  });
});

/**
 * AC-9 Missing (SCAR-033, added at G3, 2026-12-22): the path of a header
 * picture is read like `marginIcon` (US-021 AC-8): the same classes of path
 * give the same found / not found (the table of
 * `unit/rpgp-us-021-margin-picture` "a path is read like the path of icon"),
 * a path that is not found is never joined as text, and the rest of the slot
 * is printed.
 */
describe(
  'US-023 AC-9 the path of a picture is classified like marginIcon (SCAR-033)',
  HEAVY,
  () => {
    it.each([
      ['a plain vault path', LANTERN, true],
      ['a path from the vault root with a leading /', `/${LANTERN}`, true],
      ['a path with ../', `../${LANTERN}`, false],
      ['a backslash path', LANTERN.split('/').join('\\\\'), false],
      ['a home path', '~/lantern.png', false],
      ['a URL', 'https://example.org/lantern.png', false],
      [
        'a name in the wrong case',
        LANTERN.replace('lantern', 'LANTERN').replace('Sample', 'sample'),
        false,
      ],
      [
        'a path as the note writes it, from its own folder',
        'assets/lantern.png',
        false,
      ],
    ])(
      'AC-9: %s is found or not as for marginIcon (found: %s), warns `PAGE_PICTURE_MISSING` once when it is not, and prints the text beside it',
      async (_, path, found) => {
        const {pages, result} = await slotBook(
          `header:\n  right: [{text: "Lantern Coast"}, {picture: {path: "${path}"}}]`,
          {n: 3},
        );
        const page = pages[1]!;
        expect(
          page.headerRuns.map((r) => r.text.trim()),
          'the text of the slot is printed',
        ).toContain('Lantern Coast');
        expect(page.headerImages.length > 0, `${path} is drawn`).toBe(found);
        const missing = result.warnings.filter(
          (w) => w.code === 'PAGE_PICTURE_MISSING',
        );
        expect(missing, path).toHaveLength(found ? 0 : 1);
      },
    );
  },
);
