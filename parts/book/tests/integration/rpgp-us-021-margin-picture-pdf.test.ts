// RPG Publisher US-021 (#49, #99) AC-8 — the callout margin picture in the PDF:
// its height in lines of the title, its aspect ratio, its place (top level with
// the title's capitals on the outer side, or before the title inside the box),
// the foot rule, the missing picture, and a box split over pages, kept, nested,
// with an icon, in two columns and in a creature entry.
// Heights are compared with ±0.1 mm (AC-8 gives them to 0.01 mm: 2.28, 4.56,
// 11.41, 9.13), places with ±0.35 pt.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {afterAll, describe, expect, it} from 'vitest';
import {resolvePageSetup} from '../../src/core/layout/page-setup';
import {openPdf} from '../../src/core/pdf/reader';
import {
  BOOK_FONTS,
  MAP_PATH,
  TALL_PATH,
  bookCompiler,
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  type BookOptions,
  type CompiledBook,
} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {jpeg, png} from '../support/images';
import {entry, FEN_HARE_YAML} from '../support/entries';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {pagePaint} from '../support/pdf-paint';
import {
  HEIGHT_TOLERANCE_MM,
  PLACE_TOLERANCE,
  PT,
  RUNE_PATH,
  RUNE_SVG_PATH,
  SVG_FILL,
  capHeight,
  gif1x1,
  lineHeight,
  pictures,
  ratioPng,
  ratioSvg,
  webp1x1,
  type Picture,
} from '../support/rpgp-us-021-margin-picture';
import {exportBook} from '../support/rpgp-us-018';

afterAll(() => {
  disposeEntriesCompiler();
  disposeBookCompiler();
});

/**
 * Measured 2026-12-19 against a scratch prototype of the feature (the sweeps
 * run to the end only with it): the heaviest test, 32 compiles with a settle
 * check, takes 0.7 s alone and 2.0 s in a full parallel run of
 * `npm run test:book:integration` (1170 tests, 5 cores busy). 60 s leaves
 * 30 times that for a slower machine (SCAR-030).
 */
const HEAVY = {timeout: 60_000};

const BLEED = 3 * PT;
const OUTSIDE = A5_PRINT.margins.outside * PT;
const INSIDE = A5_PRINT.margins.inside * PT;
/** The foot of the text area of A5 print, from the top edge of the page. */
const FOOT = (216 - A5_PRINT.margins.bottom) * PT;
/** A page whose outer margin leaves no room for any picture. */
const NARROW = {
  over: {page: {...A5_PRINT, margins: {...A5_PRINT.margins, outside: 1}}},
};

/** A single-page book with no room in the margin. */
const NARROW_SINGLE = {
  facingPages: false,
  over: {
    page: {
      ...A5_PRINT,
      facingPages: false,
      margins: {...A5_PRINT.margins, outside: 1},
    },
  },
};
const RUNE2_PATH = 'Sample/assets/rune2.png';

const TALL_LINES = 6;
const SLIM = 0.25; // 3 lines: 2.9 mm wide, fits the margin for every size
const MID = 0.75; // 3 lines: 8.6 mm wide, fits the margin (≤ 11.1 mm)

/** A book with the `note` style showing the picture; `style` adds fields. */
function withPicture(
  style: Record<string, unknown> = {},
  more: BookOptions = {},
  bytes: Uint8Array = ratioPng(MID),
  more_callouts: Record<string, unknown> = {},
): BookOptions {
  return {
    ...more,
    images: {...more.images, [RUNE_PATH]: bytes},
    extra: {
      ...more.extra,
      callouts: {
        note: {marginIcon: RUNE_PATH, ...style},
        ...more_callouts,
      },
    },
  };
}

const NOTE = '> [!note] Tide watch\n> Keep the east lantern lit.';
const BARE = {title: {text: ''}};

interface Found {
  page: number;
  x: number;
  top: number;
}
const find = (book: {pages: PdfPage[]}, needle: string): Found[] =>
  book.pages.flatMap((page, index) =>
    page.runs
      .filter((run) => run.text.includes(needle))
      .map((run) => ({page: index, x: run.x, top: run.top})),
  );
const one = (book: {pages: PdfPage[]}, needle: string): Found => {
  const all = find(book, needle);
  expect(all, needle).toHaveLength(1);
  return all[0]!;
};

/** The pictures of the book of one shape (its width : height). */
const picturesOf = (
  book: CompiledBook,
  ratio: number,
): (Picture & {page: number})[] =>
  pictures(book.pdf).flatMap((list, page) =>
    list
      .filter((p) => Math.abs(p.width / p.height - ratio) < 0.02)
      .map((p) => ({...p, page})),
  );
const picture = (book: CompiledBook, ratio = MID): Picture & {page: number} => {
  const all = picturesOf(book, ratio);
  expect(all, `pictures of ${ratio}`).toHaveLength(1);
  return all[0]!;
};

const mmOf = (points: number): number => points / PT;
const near = (
  actual: number,
  expected: number,
  label: string,
  tol = PLACE_TOLERANCE,
) =>
  expect(
    Math.abs(actual - expected),
    `${label}: ${actual} vs ${expected}`,
  ).toBeLessThan(tol);

/** The picture lies wholly between the text area and the trimmed edge (2 mm clear). */
function expectInMargin(
  book: CompiledBook,
  pic: Picture & {page: number},
  side: 'left' | 'right',
): void {
  const {width} = book.pages[pic.page]!;
  if (side === 'right') {
    expect(pic.left).toBeGreaterThan(width - OUTSIDE);
    expect(pic.right).toBeLessThanOrEqual(width - BLEED - 2 * PT + 0.35);
  } else {
    expect(pic.right).toBeLessThan(OUTSIDE);
    expect(pic.left).toBeGreaterThanOrEqual(BLEED + 2 * PT - 0.35);
  }
}
/** Level with the capitals of the title's first line (or of the first line). */
const expectLevel = (pic: Picture, line: Found, size = 10): void =>
  near(
    pic.top,
    line.top - capHeight(size),
    'top of the picture and of the capitals',
  );
/** Inside the box: before the title, which sits on the picture's foot. */
function expectBeforeTitle(pic: Picture, title: Found, body: Found): void {
  near(pic.bottom, title.top, 'foot of the picture and baseline of the title');
  expect(pic.right, 'the title starts after the picture').toBeLessThanOrEqual(
    title.x + 0.35,
  );
  // At the start of the line: the left edge of the box's text, and inside the text area.
  near(pic.left, body.x, 'the picture starts where the text does', 0.6);
  // Nothing overlaps: the body's capitals start at or below the picture's foot.
  expect(body.top - capHeight()).toBeGreaterThanOrEqual(pic.bottom - 0.35);
}
/**
 * Every run, to compare two compiles: nothing moved. A word joiner (U+2060),
 * which holds the title to the picture on a long title, is not text.
 */
const runsOf = (book: {pages: PdfPage[]}) =>
  book.pages.flatMap((page, index) =>
    page.runs.map((run) => [
      index,
      run.text.replace(/\u2060/g, ''),
      Math.round(run.x * 10) / 10,
      Math.round(run.top * 10) / 10,
    ]),
  );
/** The files a compiled book needs beside its Typst. */
const filesOf = (
  book: CompiledBook,
  images: Record<string, Uint8Array>,
): Record<string, Uint8Array> =>
  Object.fromEntries(
    book.result.assets.map((use) => [use.to, images[use.from]!]),
  );

describe('RPG Publisher US-021 AC-8 the picture reader on known pages (SCAR-028)', () => {
  const SVG_TALL = new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="40" viewBox="0 0 10 40"><rect width="10" height="40" fill="${SVG_FILL}"/></svg>`,
  );

  it('reads a picture in a padded box and a placed one: place, size and ratio', async () => {
    const pdf = await compileSource(
      [
        '#set page(width: 100mm, height: 150mm, margin: 10mm)',
        '#pad(left: 12mm)[#v(20mm)#box(image("p.png", height: 8mm))]',
        '#place(top + left, dx: 50mm, dy: 100mm, image("p.png", width: 10mm))',
      ].join('\n'),
      {'p.png': ratioPng(0.75)},
    );
    const [first, second] = pictures(pdf)[0]!;
    expect(pictures(pdf)[0]).toHaveLength(2);
    near(mmOf(first!.left), 22, 'padded picture, left', 0.05);
    near(mmOf(first!.top), 30, 'padded picture, top', 0.05);
    near(mmOf(first!.height), 8, 'padded picture, height', 0.05);
    near(first!.width / first!.height, 0.75, 'padded picture, ratio', 0.001);
    near(mmOf(second!.left), 60, 'placed picture, left', 0.05);
    near(mmOf(second!.top), 110, 'placed picture, top', 0.05);
    near(mmOf(second!.width), 10, 'placed picture, width', 0.05);
    near(mmOf(second!.bottom), 110 + 10 / 0.75, 'placed picture, foot', 0.05);
  });

  it('reads the icon of a callout: 1 em high at the start of the title line, 0.4 em before the title', async () => {
    const book = await compileBook('# H\n\n> [!note] Tide watch\n> Lit.', {
      extra: {callouts: {note: {icon: MAP_PATH}}},
    });
    const [icon] = pictures(book.pdf)[0]!;
    expect(pictures(book.pdf)[0]).toHaveLength(1);
    near(icon!.height, 10, 'icon height', 0.05);
    near(icon!.width / icon!.height, 1.5, 'icon ratio', 0.001);
    // `PdfPage.images` reads the last matrix only; the sizes must agree.
    near(
      book.pages[0]!.images[0]!.height,
      icon!.height,
      'height as PdfPage.images',
      0.05,
    );
    near(icon!.right + 4, one(book, 'Tide watch').x, 'icon and title', 0.6);
  });

  it('reads an SVG picture by its painted bounds (the SVG is vector paths, not an image)', async () => {
    const pdf = await compileSource(
      '#set page(width: 100mm, height: 150mm, margin: 10mm)\n#image("a.svg", height: 20mm)',
      {'a.svg': SVG_TALL},
    );
    expect(pictures(pdf)[0]).toEqual([]);
    const painted = pagePaint(openPdf(pdf), 150)[0]!.paths.filter(
      (p) => p.kind === 'fill' && p.colour === SVG_FILL,
    );
    expect(painted).toHaveLength(1);
    near(painted[0]!.y1 - painted[0]!.y0, 20, 'svg height in mm', 0.05);
    near(painted[0]!.x1 - painted[0]!.x0, 5, 'svg width in mm', 0.05);
    near(painted[0]!.y0, 10, 'svg top in mm', 0.05);
  });
});

describe('RPG Publisher US-021 AC-8 the height in lines of the title', () => {
  const SOURCE = `# H\n\n${NOTE}`;

  it.each([
    // [marginIconLines, size of the title, height from AC-8 in mm]
    [undefined, 10, 2.28],
    [1, 10, 2.28],
    [1.5, 10, 4.56],
    [3, 10, 11.41],
    [3, 8, 9.13],
  ] as const)(
    'AC-8: marginIconLines %s with a title of %s pt is %s mm high, level with the capitals, in its own colours’ ratio',
    async (lines, size, expected) => {
      const style: Record<string, unknown> = {
        ...(lines === undefined ? {} : {marginIconLines: lines}),
        ...(size === 10 ? {} : {font: {size}}),
      };
      const book = await compileBook(SOURCE, withPicture(style));
      const pic = picture(book);
      near(mmOf(pic.height), expected, 'height in mm', HEIGHT_TOLERANCE_MM);
      near(pic.width / pic.height, MID, 'aspect ratio', 0.01);
      expectLevel(pic, one(book, 'Tide watch'), size);
      expectInMargin(book, pic, 'right');
    },
  );

  it.each([
    [10, 6, SLIM],
    [14, 3, SLIM],
    [10, 1, 3], // a wide picture: 3 : 1
  ] as const)(
    'AC-8: from the formula, a title of %s pt and %s lines (picture %s : 1) has the height N × cap + (N − 1) × leading and its ratio',
    async (size, lines, ratio) => {
      const book = await compileBook(
        SOURCE,
        withPicture(
          {marginIconLines: lines, font: {size}},
          {},
          ratioPng(ratio),
        ),
      );
      const pic = picture(book, ratio);
      near(
        mmOf(pic.height),
        mmOf(lineHeight(lines, size)),
        'height in mm',
        2 * HEIGHT_TOLERANCE_MM,
      );
      near(pic.width / pic.height, ratio, 'aspect ratio', 0.01);
      expectLevel(pic, one(book, 'Tide watch'), size);
    },
  );

  it('AC-8: the foot of an N-line picture is the baseline of line N of a title that wraps', async () => {
    const long =
      'Tide watch over the long eastern harbour wall and the stone steps down to the sea below the old lantern tower';
    const book = await compileBook(
      `# H\n\n> [!note] ${long}\n> Lit.`,
      withPicture({marginIconLines: 2}),
    );
    const title = one(book, 'Tide watch');
    const body = one(book, 'Lit.');
    const lines = [
      ...new Set(
        book.pages[0]!.runs.filter(
          (run) => run.top >= title.top - 0.1 && run.top < body.top - 1,
        ).map((run) => Math.round(run.top * 100) / 100),
      ),
    ].sort((a, b) => a - b);
    expect(lines.length, 'the title wraps').toBeGreaterThanOrEqual(2);
    const pic = picture(book);
    expectLevel(pic, title);
    near(pic.bottom, lines[1]!, 'foot of the picture and baseline of line 2');
    expectInMargin(book, pic, 'right');
  });

  it('AC-8: 10 lines, the greatest allowed, is as high as the formula says', async () => {
    const book = await compileBook(
      SOURCE,
      withPicture({marginIconLines: 10}, {}, ratioPng(SLIM)),
    );
    const pic = picture(book, SLIM);
    near(mmOf(pic.height), mmOf(lineHeight(10)), 'height in mm', 0.2);
    expectLevel(pic, one(book, 'Tide watch'));
    expectInMargin(book, pic, 'right');
  });

  it('AC-8: the size follows the chain: the style, an alias, the default style and the unknown type', async () => {
    const heading = (name: string): string => `> [!${name}] ${name}box\n> x`;
    const book = await compileBook(
      `# H\n\n${['note', 'tip', 'hint', 'bug', 'banana'].map(heading).join('\n\n')}`,
      {
        images: {[RUNE_PATH]: ratioPng(SLIM)},
        extra: {
          callouts: {
            default: {marginIcon: RUNE_PATH, marginIconLines: 3},
            tip: {marginIconLines: 1.5},
            note: {marginIconLines: 2},
          },
        },
      },
    );
    const expected: Record<string, number> = {
      note: 2,
      tip: 1.5,
      hint: 1.5,
      bug: 3,
      banana: 3,
    };
    const all = picturesOf(book, SLIM);
    expect(all).toHaveLength(5);
    for (const [name, lines] of Object.entries(expected)) {
      const title = one(book, `${name}box`);
      const pic = all.find(
        (p) => Math.abs(p.top - (title.top - capHeight())) < 1,
      );
      expect(pic, name).toBeDefined();
      near(
        mmOf(pic!.height),
        mmOf(lineHeight(lines)),
        `${name}: ${lines} lines`,
        2 * HEIGHT_TOLERANCE_MM,
      );
    }
  });

  it('AC-8: an SVG picture has the same height and ratio', async () => {
    const book = await compileBook(
      SOURCE,
      withPicture(
        {marginIcon: RUNE_SVG_PATH, marginIconLines: 3},
        {
          images: {[RUNE_SVG_PATH]: ratioSvg(SLIM)},
        },
      ),
    );
    const paint = pagePaint(openPdf(book.pdf), book.pages[0]!.height / PT)[0]!;
    const svg = paint.paths.filter(
      (p) => p.kind === 'fill' && p.colour === SVG_FILL,
    );
    expect(svg).toHaveLength(1);
    near(
      svg[0]!.y1 - svg[0]!.y0,
      11.41,
      'svg height in mm',
      HEIGHT_TOLERANCE_MM,
    );
    near(
      (svg[0]!.x1 - svg[0]!.x0) / (svg[0]!.y1 - svg[0]!.y0),
      SLIM,
      'svg ratio',
      0.01,
    );
  });
});

describe('RPG Publisher US-021 AC-8 in the outer margin', () => {
  const second = '> [!note] Night watch\n> Bar the gate.';

  it('AC-8: right and left pages of a facing book use their own outer side, level with their titles, and no text moves', async () => {
    const source = `# Harbour\n\n${NOTE}\n\n${filler(16)}\n\n${second}\n\n${filler(2)}`;
    const options = withPicture({marginIconLines: 3});
    const book = await compileBook(source, options);
    const plain = await compileBook(source, {images: options.images});
    const [right, left] = picturesOf(book, MID);
    expect(picturesOf(book, MID).map(({page}) => page)).toEqual([0, 1]);
    expectInMargin(book, right!, 'right');
    expectInMargin(book, left!, 'left');
    expectLevel(right!, one(book, 'Tide watch'));
    expectLevel(left!, one(book, 'Night watch'));
    expect(runsOf(book)).toEqual(runsOf(plain));
  });

  it('AC-8: a single-page preset uses the right side on every page', async () => {
    const source = `# Harbour\n\n${NOTE}\n\n${filler(16)}\n\n${second}`;
    const book = await compileBook(
      source,
      withPicture({}, {facingPages: false}),
    );
    const all = picturesOf(book, MID);
    expect(all.map(({page}) => page)).toEqual([0, 1]);
    for (const pic of all) expectInMargin(book, pic, 'right');
  });

  it('AC-8: a callout in a list stays in the margin, level with its title', async () => {
    const book = await compileBook(
      '# H\n\n1. First\n\n   > [!note] Tide watch\n   > Lit.',
      withPicture({marginIconLines: 3}),
    );
    const pic = picture(book);
    expectInMargin(book, pic, 'right');
    expectLevel(pic, one(book, 'Tide watch'));
  });

  it('AC-8: a box without a title has the picture level with the capitals of its first line, and no text moves', async () => {
    const source = '# H\n\n> [!note]\n> Keep the east lantern lit.\n\nAfter.';
    const options = withPicture({...BARE, marginIconLines: 2});
    const book = await compileBook(source, options);
    const plain = await compileBook(source, {
      images: options.images,
      extra: {callouts: {note: BARE}},
    });
    const pic = picture(book);
    expectInMargin(book, pic, 'right');
    near(
      pic.top,
      one(book, 'Keep the east').top - capHeight(),
      'top of the picture and of the first line',
      0.5,
    );
    near(
      mmOf(pic.height),
      mmOf(lineHeight(2)),
      'height',
      2 * HEIGHT_TOLERANCE_MM,
    );
    expect(runsOf(book)).toEqual(runsOf(plain));
  });

  it('AC-8: a box with both an icon and a margin picture shows the icon before the title and the picture in the margin', async () => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({icon: MAP_PATH, marginIconLines: 3}),
    );
    const all = pictures(book.pdf)[0]!;
    expect(all).toHaveLength(2);
    const icon = all.find((p) => Math.abs(p.width / p.height - 1.5) < 0.02)!;
    const pic = picture(book);
    const title = one(book, 'Tide watch');
    near(icon.right + 4, title.x, 'icon, then the title', 0.6);
    near(icon.height, 10, 'icon height', 0.05);
    expectInMargin(book, pic, 'right');
    expectLevel(pic, title);
    expect(pic.left).toBeGreaterThan(icon.right);
  });

  it('AC-8: with an icon and no room the picture and the icon are both before the title, the picture first', async () => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({icon: MAP_PATH, marginIconLines: 3}, NARROW),
    );
    const all = pictures(book.pdf)[0]!;
    expect(all).toHaveLength(2);
    const icon = all.find((p) => Math.abs(p.width / p.height - 1.5) < 0.02)!;
    const pic = picture(book);
    const title = one(book, 'Tide watch');
    expect(pic.right, 'picture, then icon').toBeLessThanOrEqual(
      icon.left + 0.35,
    );
    expect(icon.right, 'icon, then title').toBeLessThanOrEqual(title.x + 0.35);
    near(pic.bottom, title.top, 'the title stands on the picture’s foot');
  });

  it('AC-8: a thick border does not push the picture over the text area', async () => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({border: {width: 10}, marginIconLines: 3}),
    );
    const pic = picture(book);
    expectInMargin(book, pic, 'right');
    expect(pic.left).toBeGreaterThan(book.pages[0]!.width - OUTSIDE + 5);
  });

  it('AC-8: nested boxes have a picture each, once, level with their own titles and on one edge', async () => {
    const book = await compileBook(
      '# H\n\n> [!note] Outer\n> Words.\n>\n> > [!tip] Inner\n> > Deep.\n>\n> > [!bug] Plain\n> > None.',
      withPicture(
        {marginIconLines: 3},
        {images: {[RUNE2_PATH]: ratioPng(SLIM)}},
        ratioPng(MID),
        {tip: {marginIcon: RUNE2_PATH, marginIconLines: 1}},
      ),
    );
    const outer = picture(book, MID);
    const inner = picture(book, SLIM);
    expect(pictures(book.pdf)[0]).toHaveLength(2);
    expectInMargin(book, outer, 'right');
    expectLevel(outer, one(book, 'Outer'));
    expectLevel(inner, one(book, 'Inner'));
    near(inner.left, outer.left, 'one edge for both', 0.5);
    near(mmOf(inner.height), 2.28, 'inner height', HEIGHT_TOLERANCE_MM);
  });
});

describe('RPG Publisher US-021 AC-8 the margin or the inside, by the picture’s width', () => {
  // The margin needs the picture, the gap (0.5 em and half the border = 1.9 mm)
  // and 2 mm before the trimmed edge: A5 print has 15 mm there, so a picture of
  // up to 11.1 mm. A 3-line picture is 11.41 mm high.
  it.each([
    ['0.9 (10.3 mm wide)', 0.9, 'margin'],
    ['1.1 (12.6 mm wide)', 1.1, 'inside'],
  ] as const)('AC-8: a 3-line picture %s goes %s', async (_, ratio, place) => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({marginIconLines: 3}, {}, ratioPng(ratio)),
    );
    const pic = picture(book, ratio);
    if (place === 'margin') {
      expectInMargin(book, pic, 'right');
      expectLevel(pic, one(book, 'Tide watch'));
    } else {
      expectBeforeTitle(
        pic,
        one(book, 'Tide watch'),
        one(book, 'Keep the east'),
      );
    }
  });

  it.each([1, 3])(
    'AC-8: with no room in the margin a %s-line picture stands before the title, which sits on its foot, and nothing overlaps',
    async (lines) => {
      const source = `# H\n\n${NOTE}`;
      const options = withPicture({marginIconLines: lines}, NARROW);
      const book = await compileBook(source, options);
      const pic = picture(book);
      expectBeforeTitle(
        pic,
        one(book, 'Tide watch'),
        one(book, 'Keep the east'),
      );
      near(
        mmOf(pic.height),
        lineHeight(lines) / PT,
        'height',
        HEIGHT_TOLERANCE_MM,
      );
      // The title keeps its line count: the picture sits beside it.
      const plain = await compileBook(source, {
        ...NARROW,
        images: options.images,
      });
      expect(
        book.pages[0]!.runs.filter((r) => r.text.includes('Tide')),
      ).toHaveLength(
        plain.pages[0]!.runs.filter((r) => r.text.includes('Tide')).length,
      );
    },
  );

  it('AC-8: a box without a title and without room has the picture on a line of its own above the text', async () => {
    const source = '# H\n\n> [!note]\n> Keep the east lantern lit.';
    const options = withPicture({...BARE, marginIconLines: 3}, NARROW);
    const book = await compileBook(source, options);
    const plain = await compileBook(source, {
      ...NARROW,
      images: options.images,
      extra: {callouts: {note: BARE}},
    });
    const pic = picture(book);
    const line = one(book, 'Keep the east');
    near(pic.left, line.x, 'at the start of the text', 0.6);
    expect(line.top - capHeight()).toBeGreaterThanOrEqual(pic.bottom - 0.35);
    expect(line.top - one(plain, 'Keep the east').top).toBeGreaterThanOrEqual(
      pic.height - 0.5,
    );
  });
});

describe('RPG Publisher US-021 AC-8 the foot of the text area', () => {
  const TALL = 6; // lines
  const at = (lead: number): string =>
    `# H\n\n${Array.from({length: lead}, (_, i) => `Line ${i}.`).join('\n\n')}\n\n${NOTE}\n\n${filler(3)}`;

  it(
    'AC-8: a margin picture that would end below the text area moves up to end at its foot; otherwise it stays level with the capitals; the page is unchanged',
    async () => {
      const options = withPicture({marginIconLines: TALL}, {}, ratioPng(SLIM));
      let shifted = 0;
      let kept = 0;
      const sides = new Set<number>();
      // Lead 20 to 25 puts the title from 462 pt down to 74 pt of the next page.
      for (let lead = 18; lead <= 25; lead++) {
        const book = await compileBook(at(lead), options);
        const plain = await compileBook(at(lead), {images: options.images});
        const pic = picture(book, SLIM);
        const title = one(book, 'Tide watch');
        expect(title.page, `lead ${lead}`).toBe(pic.page);
        sides.add(pic.page);
        near(pic.height, lineHeight(TALL), `lead ${lead} height`, 0.6);
        const unshiftedFoot = title.top - capHeight() + lineHeight(TALL);
        if (unshiftedFoot > FOOT + 1) {
          shifted++;
          near(pic.bottom, FOOT, `lead ${lead}: foot at the text area’s foot`);
        } else if (unshiftedFoot < FOOT - 1) {
          kept++;
          expectLevel(pic, title);
        }
        expect(pic.bottom, `lead ${lead}`).toBeLessThanOrEqual(FOOT + 0.35);
        expectInMargin(book, pic, pic.page % 2 === 0 ? 'right' : 'left');
        expect(runsOf(book), `lead ${lead}: no text moves`).toEqual(
          runsOf(plain),
        );
      }
      expect(shifted).toBeGreaterThanOrEqual(2);
      expect(kept).toBeGreaterThanOrEqual(2);
      expect(sides, 'on a right and on a left page').toEqual(new Set([0, 1]));
    },
    HEAVY.timeout,
  );
});

describe('RPG Publisher US-021 AC-8 in two columns', () => {
  const column = (n: number): string =>
    `# H\n\n## Pier %% columns %%\n\n${Array.from({length: n}, (_, i) => `> [!note] Watch${i}\n> Keep the east lantern lit through the night.`).join('\n\n')}`;

  it(
    'AC-8: the outer column uses the margin, the inner one stands the picture before the title, on both sides of a spread (1 line: it settles)',
    async () => {
      const book = await compileBook(
        column(44),
        withPicture({marginIconLines: 1}),
      );
      const all = picturesOf(book, MID);
      expect(all).toHaveLength(44);
      const seen = new Set<string>();
      for (let i = 0; i < 44; i++) {
        const title = book.pages.flatMap((page, index) =>
          page.runs
            .filter((run) => new RegExp(`Watch${i}(?!\\d)`).test(run.text))
            .map((run) => ({page: index, x: run.x, top: run.top})),
        )[0]!;
        const right = title.page % 2 === 0;
        const second = title.x > book.pages[title.page]!.width / 2;
        const outer = right === second;
        const {width: pageWidth} = book.pages[title.page]!;
        const pic = all.find(
          (p) =>
            p.page === title.page &&
            (outer
              ? Math.abs(p.top - (title.top - capHeight())) < 1 &&
                (right ? p.left > pageWidth - OUTSIDE : p.right < OUTSIDE)
              : Math.abs(p.bottom - title.top) < 1 &&
                title.x - p.right > -0.35 &&
                title.x - p.right < 12),
        );
        expect(pic, `Watch${i}`).toBeDefined();
        if (outer) {
          expectInMargin(book, pic!, right ? 'right' : 'left');
        } else {
          // Before the title, inside the text area, on the column's own left.
          expect(pic!.right).toBeLessThanOrEqual(title.x + 0.35);
          expect(pic!.left).toBeGreaterThan(right ? INSIDE : OUTSIDE);
          expect(pic!.right).toBeLessThan(
            pageWidth - (right ? OUTSIDE : INSIDE),
          );
        }
        seen.add(`${right ? 'right' : 'left'} ${outer ? 'outer' : 'inner'}`);
      }
      expect(seen.size).toBe(4);
    },
    HEAVY.timeout,
  );

  it.each([
    // [what, title, lines, inline in both columns, the layout must settle]
    // A picture taller than one line costs height whenever it is inline, so
    // it stands before the title in both columns and the layout settles
    // (owner, 2026-12-19). A 1-line picture follows AC-6 as a character does.
    ['a short title, 3 lines', 'Tide watch', 3, true, true, MID],
    ['a short title, 1 line', 'Tide watch', 1, false, true, MID],
    [
      'a title that wraps only with the picture beside it',
      'Tide watch by the old sea wall',
      3,
      true,
      true,
      MID,
    ],
    ['no title', '', 3, true, true, MID],
    // Gap 1 (SCAR-002): the 1-line pictures of AC-6's two cases — a callout
    // without a title, and a title that just fills its line (a 4 : 1 picture
    // is 9.1 mm wide, as wide as the 3-line picture beside the same title).
    ['no title, 1 line', '', 1, true, true, MID],
    [
      'a title that just fills its line, 1 line (a 4 : 1 picture)',
      'Tide watch by the old sea wall',
      1,
      true,
      true,
      4,
    ],
  ] as const)(
    'AC-8 (SCAR-021): %s near a column end is placed and settles at every position',
    async (_, title, lines, always, settles, ratio) => {
      const sides = new Set<string>();
      const columns = new Set<boolean>();
      const bytes = ratioPng(ratio);
      for (let lead = 0; lead < 32; lead += title === 'Tide watch' ? 1 : 2) {
        const words = Array.from({length: lead}, (_u, i) => `Line ${i}.`).join(
          '\n\n',
        );
        const source = `# H\n\n## Pier %% columns %%\n\n${words}\n\n> [!note] ${title}\n> Beacon is lit.\n\n${filler(6)}`;
        const book = await compileBook(
          source,
          withPicture(
            {marginIconLines: lines, ...(title === '' ? BARE : {})},
            {},
            bytes,
          ),
        );
        if (settles) {
          const compiled = await bookCompiler().compile({
            file: 'main.typ',
            source: book.typ,
            files: filesOf(book, {[RUNE_PATH]: bytes}),
            fonts: [...BOOK_FONTS],
          });
          expect(compiled.ok && compiled.settled, `lead ${lead}`).toBe(true);
        }
        const pic = picture(book, ratio);
        const opening = one(book, title === '' ? 'Beacon' : 'Tide');
        expect(pic.page, `lead ${lead}`).toBe(opening.page);
        const {width} = book.pages[pic.page]!;
        const inMargin = pic.left > width - OUTSIDE || pic.right < OUTSIDE;
        if (inMargin) {
          expectInMargin(book, pic, pic.page % 2 === 0 ? 'right' : 'left');
          expectLevel(pic, opening);
        } else if (title === '') {
          near(pic.left, opening.x, `lead ${lead}: its own line`, 0.6);
          expect(pic.bottom).toBeLessThanOrEqual(
            opening.top - capHeight() + 0.35,
          );
        } else {
          near(pic.bottom, opening.top, `lead ${lead}: on the title`);
        }
        sides.add(inMargin ? 'margin' : 'inline');
        columns.add(opening.x > width / 2);
      }
      expect([...columns].sort()).toEqual([false, true]);
      expect([...sides].sort()).toEqual(
        always ? ['inline'] : ['inline', 'margin'],
      );
    },
    HEAVY.timeout,
  );
});

describe('RPG Publisher US-021 AC-8 in creature entries', () => {
  const BOXES = [
    '> [!note] Tide watch',
    '> Keep the lantern lit.',
    '',
    filler(3, 'Reed'),
    '',
    '> [!note] Night watch',
    '> Bar the gate.',
  ];
  // 1 line: as a character, AC-6 decides. A taller picture beside a statblock
  // is placed by the same rules (AC-8 "Composed"): see the next describe block.
  const callouts = {note: {marginIcon: RUNE_PATH, marginIconLines: 1}};

  it.each([
    // [pages, filler before, beside the statblock, below it]
    ['a right page', true, 0, 'inline', 'right margin'],
    ['a left page', true, 16, 'left margin', 'left margin'],
    ['a single page', false, 16, 'inline', 'right margin'],
  ] as const)(
    'AC-8: beside and below a statblock on %s the rules of AC-6 place the picture',
    async (_, facingPages, lead, beside, below) => {
      const yaml = FEN_HARE_YAML.filter((l) => !/^(illus|layout)/.test(l));
      const book = await compileEntries(
        `# Beasts\n\n${filler(lead)}\n\n${entry('### Fen Hare', yaml, BOXES)}`,
        {
          book: {facingPages},
          over: {callouts},
          images: {[RUNE_PATH]: ratioPng(MID)},
        },
      );
      expect(book.wraps[0]?.beside).toBeGreaterThan(0);
      const pics = pictures(book.pdf).flatMap((list, page) =>
        list
          .filter((p) => Math.abs(p.width / p.height - MID) < 0.02)
          .map((p) => ({...p, page})),
      );
      expect(pics).toHaveLength(2);
      const placed = pics.map((pic) => {
        const {width} = book.pages[pic.page]!;
        const title = ['Tide watch', 'Night watch']
          .flatMap((text) => find(book, text))
          .find(
            (t) =>
              t.page === pic.page &&
              (Math.abs(t.top - pic.bottom) < 1 ||
                Math.abs(t.top - capHeight() - pic.top) < 1),
          );
        expect(
          title,
          `a title for the picture on page ${pic.page}`,
        ).toBeDefined();
        const right = pic.left > width - OUTSIDE;
        if (right || pic.right < OUTSIDE) {
          near(pic.top, title!.top - capHeight(), 'level with the capitals');
          return right ? 'right margin' : 'left margin';
        }
        near(pic.bottom, title!.top, 'the title on the foot');
        expect(pic.right).toBeLessThanOrEqual(title!.x + 0.35);
        return 'inline';
      });
      expect(placed).toEqual([beside, below]);
    },
    HEAVY.timeout,
  );
});

describe('RPG Publisher US-021 AC-8 a taller picture in creature entries (SCAR-002)', () => {
  const BOXES = [
    '> [!note] Tide watch',
    '> Keep the lantern lit.',
    '',
    filler(3, 'Reed'),
    '',
    '> [!note] Night watch',
    '> Bar the gate.',
  ];
  const callouts = {note: {marginIcon: RUNE_PATH, marginIconLines: 3}};
  const settled = (book: {diagnostics: string[]}): boolean =>
    !book.diagnostics.some((d) => d.includes('layout did not converge'));
  /** Each picture of the book: in the margin, or before its title. */
  function placed(book: Awaited<ReturnType<typeof compileEntries>>): string[] {
    const pics = pictures(book.pdf).flatMap((list, page) =>
      list
        .filter((p) => Math.abs(p.width / p.height - MID) < 0.02)
        .map((p) => ({...p, page})),
    );
    return pics.map((pic) => {
      const {width} = book.pages[pic.page]!;
      const title = ['Tide watch', 'Night watch']
        .flatMap((text) => find(book, text))
        .find(
          (t) =>
            t.page === pic.page &&
            (Math.abs(t.top - pic.bottom) < 1 ||
              Math.abs(t.top - capHeight() - pic.top) < 1),
        );
      expect(
        title,
        `a title for the picture on page ${pic.page}`,
      ).toBeDefined();
      const right = pic.left > width - OUTSIDE;
      if (right || pic.right < OUTSIDE) {
        near(pic.top, title!.top - capHeight(), 'level with the capitals');
        return right ? 'right margin' : 'left margin';
      }
      near(pic.bottom, title!.top, 'the title on the foot');
      return 'inline';
    });
  }

  /**
   * AC-6 puts the picture inline wherever the statblock or an entry
   * illustration stands between the box and the outer margin ('inline'), and
   * in the margin where nothing does, whatever the picture's size ('margin':
   * the outer margin of that page; owner, 2026-12-20).
   */
  const accept = (expected: string, got: string): boolean =>
    expected === 'margin' ? got.endsWith(' margin') : expected === got;

  it.each([
    // [pages, filler before, beside the statblock, below it]
    ['a right page', true, 0, 'inline', 'right margin'],
    ['a left page', true, 16, 'left margin', 'left margin'],
    ['a single page', false, 16, 'inline', 'right margin'],
  ] as const)(
    'AC-8: a 3-line picture beside and below a statblock on %s is placed by the rules of AC-6, and the layout settles',
    async (_, facingPages, lead, beside, below) => {
      const yaml = FEN_HARE_YAML.filter((l) => !/^(illus|layout)/.test(l));
      const book = await compileEntries(
        `# Beasts\n\n${filler(lead)}\n\n${entry('### Fen Hare', yaml, BOXES)}`,
        {
          book: {facingPages},
          over: {callouts},
          images: {[RUNE_PATH]: ratioPng(MID)},
        },
      );
      expect(book.wraps[0]?.beside).toBeGreaterThan(0);
      expect(settled(book), book.diagnostics.join('\n')).toBe(true);
      const got = placed(book);
      expect(got).toHaveLength(2);
      expect(accept(beside, got[0]!), `beside: ${got[0]}`).toBe(true);
      expect(got[1]).toBe(below);
    },
    HEAVY.timeout,
  );

  it.each([
    [
      'facing pages, picture outside',
      true,
      ['inline', 'inline', 'inline', 'inline'],
    ],
    [
      'single pages, picture left, then right',
      false,
      ['margin', 'margin', 'inline', 'inline'],
    ],
  ] as const)(
    'AC-8: a 3-line picture beside an entry illustration on %s is placed by the rules of AC-6, and the layout settles',
    async (_, facingPages, sides) => {
      const yaml = [
        'might: 4',
        'layout: page-portrait',
        'illustration: "![](assets/slim.png)"',
      ];
      const book = await compileEntries(
        `# Beasts\n\n## Fen\n\nIntro.\n\n${entry('### Hare', yaml, BOXES)}\n\n${entry('### Wight', yaml, BOXES)}`,
        {
          book: {facingPages},
          over: {callouts, headingRules: {Beasts: 'entries'}},
          images: {
            [RUNE_PATH]: ratioPng(MID),
            'Sample/assets/slim.png': png(50, 200),
          },
        },
      );
      expect(book.places.map(({form}) => form)).toEqual(['columns', 'columns']);
      expect(settled(book), book.diagnostics.join('\n')).toBe(true);
      const got = placed(book);
      expect(got).toHaveLength(4);
      sides.forEach((expected, i) =>
        expect(accept(expected, got[i]!), `box ${i}: ${got[i]}`).toBe(true),
      );
    },
    HEAVY.timeout,
  );
});

describe('RPG Publisher US-021 AC-8 a picture that is missing', () => {
  const SOURCE = `# H\n\n${NOTE}\n\n> [!note] Night watch\n> Bar the gate.`;

  it.each([
    ['not found', undefined, 'was not found'],
    [
      'not an image',
      new TextEncoder().encode('not a picture'),
      'is not an image',
    ],
  ] as const)(
    'AC-8: a path that is %s warns once, the style’s name only; the box is drawn as without the picture',
    async (_, bytes, words) => {
      const callouts = {note: {marginIcon: RUNE_PATH}};
      const book = await compileBook(SOURCE, {
        extra: {callouts},
        ...(bytes && {images: {[RUNE_PATH]: bytes}}),
      });
      expect(
        book.result.warnings.map(({code, message}) => [code, message]),
      ).toEqual([
        [
          'CALLOUT_MARGIN_ICON_MISSING',
          `Margin icon "${RUNE_PATH}" of callout style "note" ${words}; the box is drawn without it`,
        ],
      ]);
      const plain = await compileBook(SOURCE);
      expect(pictures(book.pdf).flat()).toEqual([]);
      expect(runsOf(book)).toEqual(runsOf(plain));
      // Drawn: its fill (the colour of the built-in note style) and its text.
      expect(book.pages[0]!.fills).toContain('#e6f0fc');
      expect(book.pages[0]!.fills).toEqual(plain.pages[0]!.fills);
      expect(book.pages[0]!.text).toContain('Keep the east lantern lit.');
      expect(book.pages[0]!.text).toContain('Bar the gate.');
    },
  );
});

describe('RPG Publisher US-021 AC-8 once, at the opening of a box', () => {
  it.each([
    ['with a title, in the margin', {}, {}, 'Tide watch'],
    ['without a title, in the margin', BARE, {}, ''],
    ['with a title, before it (no room)', {}, NARROW, 'Tide watch'],
  ] as const)(
    'AC-8: a box across a page break %s has the picture once, on the page it opens',
    async (_, style, more, title) => {
      const body = filler(14, 'Tide').replace(/^/gm, '> ');
      for (let lead = 0; lead < 20; lead++) {
        const source = `# H\n\n${Array.from({length: lead}, (_u, i) => `Line ${i}.`).join('\n\n')}\n\n${filler(5)}\n\n> [!note] ${title}\n${body}`;
        const book = await compileBook(
          source,
          withPicture({...style, marginIconLines: 3}, more),
        );
        const pic = picture(book);
        const opening = find(book, title === '' ? 'Tide 0' : title)[0]!;
        expect(pic.page, `lead ${lead}`).toBe(opening.page);
        expect(find(book, 'Tide 13')[0]!.page).toBeGreaterThanOrEqual(pic.page);
        if (more === NARROW) near(pic.bottom, opening.top, `lead ${lead}`);
        else expectLevel(pic, opening);
      }
    },
    HEAVY.timeout,
  );

  it(
    'AC-8: keep: true keeps the box and its inside picture on one page',
    async () => {
      const style = {marginIcon: TALL_PATH, marginIconLines: 3};
      let split = 0;
      for (let lead = 8; lead <= 15; lead++) {
        const source = `# H\n\n${filler(lead)}\n\n> [!note] Tide watch\n${filler(5, 'Tide').replace(/^/gm, '> ')}`;
        const callouts = (keep: boolean) => ({
          ...NARROW_SINGLE,
          extra: {callouts: {note: {...style, keep}}},
        });
        // Without keep the box may split; the picture stays at the title.
        const loose = await compileBook(source, callouts(false));
        if (one(loose, 'Tide watch').page !== find(loose, 'Tide 4')[0]!.page)
          split++;
        const exported = await exportBook(source, callouts(true));
        const pdf = await compileSource(exported.typ, exported.files);
        const book = {pages: readPdfPages(pdf)};
        const title = one(book, 'Tide watch');
        expect(find(book, 'Tide 4')[0]?.page, `lead ${lead}`).toBe(title.page);
        const all = pictures(pdf).flatMap((list, page) =>
          list
            .filter((p) => Math.abs(p.width / p.height - 2 / 3) < 0.02)
            .map((p) => ({...p, page})),
        );
        expect(all, `lead ${lead}`).toHaveLength(1);
        expect(all[0]!.page).toBe(title.page);
        near(all[0]!.bottom, title.top, `lead ${lead}: the title on the foot`);
      }
      expect(split, 'some lead splits the box without keep').toBeGreaterThan(0);
    },
    HEAVY.timeout,
  );
});

describe('RPG Publisher US-021 AC-8 composed cases (SCAR-002)', () => {
  const bare = '> [!note]\n> Keep the east lantern lit.';

  it(
    'AC-8: a box without a title, 6 lines, at the page foot: the picture ends at the foot or stays level with the first line; no text moves',
    async () => {
      const at = (lead: number): string =>
        `# H\n\n${Array.from({length: lead}, (_, i) => `Line ${i}.`).join('\n\n')}\n\n${bare}\n\n${filler(3)}`;
      const options = withPicture(
        {...BARE, marginIconLines: 6},
        {},
        ratioPng(SLIM),
      );
      const plainOptions = {
        images: options.images,
        extra: {callouts: {note: BARE}},
      };
      let shifted = 0;
      let kept = 0;
      const sides = new Set<number>();
      for (let lead = 18; lead <= 26; lead++) {
        const book = await compileBook(at(lead), options);
        const plain = await compileBook(at(lead), plainOptions);
        const pic = picture(book, SLIM);
        const first = one(book, 'Keep the east');
        expect(first.page, `lead ${lead}`).toBe(pic.page);
        sides.add(pic.page);
        const unshiftedFoot = first.top - capHeight() + lineHeight(TALL_LINES);
        if (unshiftedFoot > FOOT + 1) {
          shifted++;
          near(pic.bottom, FOOT, `lead ${lead}: foot at the text area’s foot`);
        } else if (unshiftedFoot < FOOT - 1) {
          kept++;
          expectLevel(pic, first);
        }
        expect(pic.bottom, `lead ${lead}`).toBeLessThanOrEqual(FOOT + 0.35);
        expectInMargin(book, pic, pic.page % 2 === 0 ? 'right' : 'left');
        expect(runsOf(book), `lead ${lead}: no text moves`).toEqual(
          runsOf(plain),
        );
      }
      expect(shifted).toBeGreaterThanOrEqual(2);
      expect(kept).toBeGreaterThanOrEqual(2);
      expect(sides, 'on a right and on a left page').toEqual(new Set([0, 1]));
    },
    HEAVY.timeout,
  );

  it('AC-8: a title with bold, italic, a link, inline code and a footnote mark has one picture, level with it in the margin and before it with no room; nothing overlaps', async () => {
    const source =
      '# H\n\n> [!note] **Tide** _watch_ [lamp](https://example.org/lamp) `code` mark[^1]\n> Keep the east lantern lit.\n\n[^1]: A harbour note.';
    const margin = withPicture({marginIconLines: 3});
    const book = await compileBook(source, margin);
    const plain = await compileBook(source, {images: margin.images});
    const pic = picture(book);
    expect(pictures(book.pdf)[0]).toHaveLength(1);
    expectInMargin(book, pic, 'right');
    expectLevel(pic, one(book, 'Tide'));
    expect(runsOf(book)).toEqual(runsOf(plain));

    const inside = await compileBook(
      source,
      withPicture({marginIconLines: 3}, NARROW),
    );
    const inPic = picture(inside);
    expect(pictures(inside.pdf)[0]).toHaveLength(1);
    expectBeforeTitle(inPic, one(inside, 'Tide'), one(inside, 'Keep the east'));
    for (const word of ['watch', 'lamp', 'code', 'mark']) {
      expect(inside.pages[0]!.text, word).toContain(word);
      near(
        find(inside, word)[0]!.top,
        one(inside, 'Tide').top,
        `${word} on the title line`,
        0.6,
      );
    }
  });

  it('AC-8: one book with a character style and a picture style: the character box has the runs it has without the picture style', async () => {
    const source = `# H\n\n> [!tip] Lamp\n> Lit.\n\n${NOTE}\n\n> [!tip] Lamp two\n> Lit.`;
    const char = {tip: {marginIcon: '◆'}};
    const both = await compileBook(
      source,
      withPicture({marginIconLines: 3}, {}, ratioPng(MID), char),
    );
    const only = await compileBook(source, {extra: {callouts: char}});
    expect(runsOf(both)).toEqual(runsOf(only));
    expect(find(both, '◆')).toHaveLength(2);
    expect(find(both, '◆')).toEqual(find(only, '◆'));
    expect(picturesOf(both, MID)).toHaveLength(1);
    expectLevel(picture(both), one(both, 'Tide watch'));
  });

  describe.each([
    ['a left-aligned template', undefined],
    [
      'a centring template',
      '#let template(doc) = { set align(center); doc }\n',
    ],
  ])('AC-8: a first word wider than the box, %s', (_, template) => {
    // 25 letters at 40 pt are 457 pt wide on a text area of 322 pt; the
    // 1-line picture is 25.8 pt high, the 3-line one 129.4 pt.
    const WORD = 'Lanternkeepersassociation';
    const source = `# H\n\n> [!note] ${WORD}\n> Lit.`;
    const FONT = {font: {size: 40}};
    const options = (more: BookOptions): BookOptions =>
      template === undefined
        ? more
        : {
            ...more,
            over: {
              ...more.over,
              template: true,
              templateHook: true,
            } as BookOptions['over'],
            files: {'template.typ': new TextEncoder().encode(template)},
          };
    const wide = (outside: number): BookOptions => ({
      over: {
        page: {...A5_PRINT, margins: {...A5_PRINT.margins, outside}},
      },
    });

    it('stays on the first line beside a picture in the margin; no text moves', async () => {
      const plain = await compileBook(
        source,
        options({
          ...wide(60),
          extra: {callouts: {note: FONT}},
          images: {[RUNE_PATH]: ratioPng(MID)},
        }),
      );
      for (const lines of [1, 3]) {
        const book = await compileBook(
          source,
          options(withPicture({...FONT, marginIconLines: lines}, wide(60))),
        );
        const pic = picture(book);
        // In the 60 mm margin, 2 mm clear of the trimmed edge.
        expect(pic.left).toBeGreaterThan(book.pages[0]!.width - 60 * PT);
        expect(pic.right).toBeLessThanOrEqual(
          book.pages[0]!.width - BLEED - 2 * PT + 0.35,
        );
        expect(find(book, 'Lantern'), 'the word is not broken').toHaveLength(1);
        expectLevel(pic, one(book, 'Lantern'), 40);
        expect(runsOf(book), `${lines} lines: no text moves`).toEqual(
          runsOf(plain),
        );
      }
    });

    it('stays on the first line beside a picture before it: the title on the picture’s foot, the body below the picture', async () => {
      const plain = await compileBook(
        source,
        options({
          ...NARROW,
          extra: {callouts: {note: FONT}},
          images: {[RUNE_PATH]: ratioPng(MID)},
        }),
      );
      const plainTitle = one(plain, 'Lantern');
      const plainBody = one(plain, 'Lit.');
      for (const lines of [1, 3]) {
        const book = await compileBook(
          source,
          options(withPicture({...FONT, marginIconLines: lines}, NARROW)),
        );
        const pic = picture(book);
        const title = one(book, 'Lantern');
        const body = one(book, 'Lit.');
        expect(find(book, 'Lantern'), 'the word is not broken').toHaveLength(1);
        near(pic.height, lineHeight(lines, 40), `${lines} lines: height`, 0.6);
        near(pic.bottom, title.top, `${lines} lines: the title on the foot`);
        near(
          pic.top,
          plainTitle.top - capHeight(40),
          `${lines} lines: the title stays on its first line`,
        );
        near(
          pic.right,
          title.x,
          `${lines} lines: the picture is the title's neighbour`,
          0.6,
        );
        // The body sits below the picture, moved by what the picture adds to the line.
        expect(body.top - capHeight()).toBeGreaterThanOrEqual(
          pic.bottom - 0.35,
        );
        near(
          body.top - plainBody.top,
          pic.height - capHeight(40),
          `${lines} lines: the body moves by the picture's extra height`,
          0.6,
        );
        near(
          body.x,
          plainBody.x,
          `${lines} lines: the body keeps its place sideways`,
          0.6,
        );
      }
    });
  });
});

describe('RPG Publisher US-021 AC-8 tall pictures of boxes that follow each other (Q1)', () => {
  const BOXES = ['Lamp', 'Rope', 'Oar']
    .map((name) => `> [!note] ${name}\n> x`)
    .join('\n\n');
  const SOURCE = `# H\n\n${BOXES}`;
  /** Every run but a character icon's, to compare with the book of characters. */
  const withoutGlyphs = (book: {pages: PdfPage[]}) =>
    runsOf(book).filter((run) => String(run[1]).trim() !== '◆');

  it.each([
    // [lines, the gap to the next picture in mm; negative = overlap] (AC-8)
    [3, 5.2],
    [6, -8.5],
  ] as const)(
    'AC-8: three one-line boxes in a row with %s-line pictures: %s mm to the next picture, in the margin, level, and no text moves',
    async (lines, gap) => {
      const book = await compileBook(
        SOURCE,
        withPicture({marginIconLines: lines}, {}, ratioPng(SLIM)),
      );
      const all = picturesOf(book, SLIM).sort((a, b) => a.top - b.top);
      expect(all).toHaveLength(3);
      for (const [i, name] of ['Lamp', 'Rope', 'Oar'].entries()) {
        expectInMargin(book, all[i]!, 'right');
        expectLevel(all[i]!, one(book, name));
      }
      for (const [i, pic] of all.slice(0, 2).entries())
        near(mmOf(all[i + 1]!.top - pic.bottom), gap, `gap ${i + 1}`, 0.25);
      // No text moves: the book with a character icon has the same runs.
      const glyphs = await compileBook(SOURCE, {
        extra: {callouts: {note: {marginIcon: '◆'}}},
      });
      expect(find(glyphs, '◆')).toHaveLength(3);
      expect(runsOf(book)).toEqual(withoutGlyphs(glyphs));
      // Accepted without a warning (owner, 2026-12-19).
      expect(book.result.warnings).toEqual([]);
    },
  );

  it('AC-8: 10 lines overlap the next picture by more than 20 mm and still move no text and give no warning', async () => {
    const book = await compileBook(
      SOURCE,
      withPicture({marginIconLines: 10}, {}, ratioPng(SLIM)),
    );
    const drawn = picturesOf(book, SLIM);
    expect(drawn, 'one picture per box').toHaveLength(3);
    const [first, second] = drawn.sort((a, b) => a.top - b.top);
    expect(mmOf(first!.bottom - second!.top)).toBeGreaterThan(20);
    const plain = await compileBook(SOURCE, {images: withPicture().images});
    expect(runsOf(book)).toEqual(runsOf(plain));
    expect(book.result.warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-8 a picture wider than the box (Q2)', () => {
  /** The inner width of the box (its width less its two insets) from its fill. */
  function innerWidth(book: CompiledBook, bodyX: number): number {
    const paint = pagePaint(openPdf(book.pdf), book.pages[0]!.height / PT)[0]!;
    const fill = paint.paths.filter(
      (p) => p.kind === 'fill' && p.colour === '#e6f0fc',
    );
    expect(fill, 'the box fill').toHaveLength(1);
    const left = fill[0]!.x0 * PT;
    return (fill[0]!.x1 - fill[0]!.x0) * PT - 2 * (bodyX - left);
  }
  /** No text starts inside the picture's rectangle (Nothing overlaps, AC-8). */
  function expectNoOverlap(book: CompiledBook, pic: Picture): void {
    for (const run of book.pages[0]!.runs)
      expect(
        run.x > pic.left + 0.5 &&
          run.x < pic.right - 0.5 &&
          run.top > pic.top + 1 &&
          run.top < pic.bottom - 1,
        `${run.text.trim()} at ${run.x}, ${run.top} lies on the picture`,
      ).toBe(false);
  }

  it('AC-8: a 3 : 1 picture of 10 lines inside the box is drawn at the inner width, its shape kept, so lower than 10 lines; nothing overlaps', async () => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({marginIconLines: 10}, {}, ratioPng(3)),
    );
    const pic = picture(book, 3);
    const body = one(book, 'Keep the east');
    near(
      pic.width,
      innerWidth(book, body.x),
      'width = the inner width of the box',
      0.6,
    );
    near(pic.width / pic.height, 3, 'aspect ratio', 0.01);
    expect(pic.height, 'lower than 10 lines').toBeLessThan(lineHeight(10) - PT);
    near(pic.left, body.x, 'at the start of the text', 0.6);
    // Wholly inside the text area, and the text below or beside it.
    expect(pic.left).toBeGreaterThanOrEqual(INSIDE - 0.35);
    expect(pic.right).toBeLessThanOrEqual(
      book.pages[0]!.width - OUTSIDE + 0.35,
    );
    expect(body.top - capHeight()).toBeGreaterThanOrEqual(pic.bottom - 0.35);
    // The title starts on the picture's foot and, with no room beside it,
    // wraps to the next title line (owner, 2026-12-20).
    near(
      one(book, 'Tide watch').top,
      pic.bottom + lineHeight(2) - lineHeight(1),
      'the title on the line after the picture foot',
      1,
    );
    near(
      one(book, 'Tide watch').x,
      body.x,
      'the title at the start of the text',
      0.6,
    );
    expectNoOverlap(book, pic);
    expect(pictures(book.pdf)[0]).toHaveLength(1);
  });

  it('AC-8: the same without a title: the picture has its own line at the inner width', async () => {
    const book = await compileBook(
      '# H\n\n> [!note]\n> Keep the east lantern lit.',
      withPicture({...BARE, marginIconLines: 10}, {}, ratioPng(3)),
    );
    const pic = picture(book, 3);
    const line = one(book, 'Keep the east');
    near(
      pic.width,
      innerWidth(book, line.x),
      'width = the inner width of the box',
      0.6,
    );
    near(pic.width / pic.height, 3, 'aspect ratio', 0.01);
    expect(pic.height, 'lower than 10 lines').toBeLessThan(lineHeight(10) - PT);
    expect(line.top - capHeight()).toBeGreaterThanOrEqual(pic.bottom - 0.35);
    expectNoOverlap(book, pic);
  });

  it('AC-8: a picture that is not wider than the box is not shrunk: 3 : 1 at 3 lines is 11.41 mm high', async () => {
    const book = await compileBook(
      `# H\n\n${NOTE}`,
      withPicture({marginIconLines: 3}, {}, ratioPng(3)),
    );
    const pic = picture(book, 3);
    near(mmOf(pic.height), 11.41, 'height in mm', HEIGHT_TOLERANCE_MM);
    expectBeforeTitle(pic, one(book, 'Tide watch'), one(book, 'Keep the east'));
  });
});

describe('RPG Publisher US-021 AC-8 the leading of the template and the room at the edge (SCAR-019)', () => {
  const template = (leading: string): BookOptions => ({
    over: {template: true, templateHook: true} as BookOptions['over'],
    files: {
      'template.typ': new TextEncoder().encode(
        `#let template(doc) = { set par(leading: ${leading}); doc }\n`,
      ),
    },
  });

  it.each([
    // [lines, leading]: N × cap + (N − 1) × leading, here 1.2 em (AC-8: "a
    // template that sets its own leading changes the height with it")
    [3, 1.2, 15.29],
    [1.5, 1.2, 5.53],
    [1, 1.2, 2.28],
  ] as const)(
    'AC-8: %s lines with a template whose leading is %s em are %s mm high, level with the capitals',
    async (lines, leading, expected) => {
      const book = await compileBook(
        `# H\n\n${NOTE}`,
        withPicture(
          {marginIconLines: lines},
          template(`${leading}em`),
          ratioPng(SLIM),
        ),
      );
      const pic = picture(book, SLIM);
      near(mmOf(pic.height), expected, 'height in mm', HEIGHT_TOLERANCE_MM);
      near(
        pic.height,
        lineHeight(lines, 10, leading),
        'height from the formula',
        0.3,
      );
      expectLevel(pic, one(book, 'Tide watch'));
      expectInMargin(book, pic, 'right');
    },
  );

  it('AC-8: the room ends at the trimmed edge: with an outer margin of 13 mm, bleed and slug do not count (9.1 mm of picture fits, 9.7 mm does not)', async () => {
    const at = async (bleed: number, slug: number, ratio: number) => {
      const page = resolvePageSetup({
        trimSize: 'A5',
        margins: {top: 18, bottom: 22, inside: 15, outside: 13},
        bleed,
        slug,
        facingPages: true,
      });
      if (!page.ok) throw new Error(page.errors[0]?.message);
      const book = await compileBook(
        `# H\n\n${NOTE}`,
        withPicture(
          {marginIconLines: 3},
          {over: {page: page.value}},
          ratioPng(ratio),
        ),
      );
      return {book, pic: picture(book, ratio)};
    };
    for (const [bleed, slug] of [
      [0, 0],
      [10, 0],
      [3, 10],
    ] as const) {
      // 3 lines at 0.75 are 8.6 mm wide, at 0.85 9.7 mm; the limit is 13 − 1.9 − 2 = 9.1 mm.
      const fits = await at(bleed, slug, MID);
      const {width} = fits.book.pages[0]!;
      expect(
        fits.pic.left,
        `bleed ${bleed}, slug ${slug}: in the margin`,
      ).toBeGreaterThan(width - (13 + bleed + slug) * PT);
      const edge = width - (bleed + slug) * PT;
      expect(
        fits.pic.right,
        `bleed ${bleed}, slug ${slug}: 2 mm clear of the trimmed edge`,
      ).toBeLessThanOrEqual(edge - 2 * PT + 0.35);
      const over = await at(bleed, slug, 0.85);
      expectBeforeTitle(
        over.pic,
        one(over.book, 'Tide watch'),
        one(over.book, 'Keep the east'),
      );
    }
  });
});

describe('RPG Publisher US-021 AC-8 the five kinds of picture (SCAR-040)', () => {
  const KINDS: [string, string, Uint8Array, number][] = [
    ['png', 'Sample/assets/rune.png', ratioPng(0.75), 0.75],
    ['jpg', 'Sample/assets/rune.jpg', jpeg(), 1.5],
    ['gif', 'Sample/assets/rune.gif', gif1x1(), 1],
    ['webp', 'Sample/assets/rune.webp', webp1x1(), 1],
  ];

  it.each(KINDS)(
    'AC-8: a %s picture is drawn 2 lines high with its ratio kept, level in the margin',
    async (_, path, bytes, ratio) => {
      const book = await compileBook(`# H\n\n${NOTE}`, {
        images: {[path]: bytes},
        extra: {callouts: {note: {marginIcon: path, marginIconLines: 2}}},
      });
      expect(book.result.warnings).toEqual([]);
      const all = pictures(book.pdf)[0]!;
      expect(all, 'one picture').toHaveLength(1);
      const pic = {...all[0]!, page: 0};
      near(
        mmOf(pic.height),
        mmOf(lineHeight(2)),
        'height in mm',
        2 * HEIGHT_TOLERANCE_MM,
      );
      near(pic.width / pic.height, ratio, 'aspect ratio', 0.01);
      expectLevel(pic, one(book, 'Tide watch'));
      expectInMargin(book, pic, 'right');
    },
  );

  it('AC-8: an SVG picture is drawn 3 lines high with its ratio kept, level in the margin', async () => {
    const book = await compileBook(`# H\n\n${NOTE}`, {
      images: {[RUNE_SVG_PATH]: ratioSvg(MID)},
      extra: {
        callouts: {note: {marginIcon: RUNE_SVG_PATH, marginIconLines: 3}},
      },
    });
    const paint = pagePaint(openPdf(book.pdf), book.pages[0]!.height / PT)[0]!;
    const svg = paint.paths.filter(
      (p) => p.kind === 'fill' && p.colour === SVG_FILL,
    );
    expect(svg).toHaveLength(1);
    near(svg[0]!.y1 - svg[0]!.y0, 11.41, 'height in mm', HEIGHT_TOLERANCE_MM);
    near(
      (svg[0]!.x1 - svg[0]!.x0) / (svg[0]!.y1 - svg[0]!.y0),
      MID,
      'ratio',
      0.01,
    );
    near(
      svg[0]!.y0 * PT,
      one(book, 'Tide watch').top - capHeight(),
      'level with the capitals',
    );
  });
});

describe('RPG Publisher US-021 AC-8 the written Typst', () => {
  it('AC-8 (SCAR-046): the exported Typst with its files, compiled again, draws the same picture and pages', async () => {
    const source = `# H\n\n> [!note] Tide watch\n> Keep the east lantern lit.\n\n## Pier %% columns %%\n\n${NOTE}\n\n${filler(4)}`;
    const exported = await exportBook(source, {
      extra: {callouts: {note: {marginIcon: TALL_PATH, marginIconLines: 3}}},
    });
    expect(
      Object.keys(exported.files).filter((f) => /\.png$/.test(f)),
    ).toHaveLength(1);
    const again = await compileSource(exported.typ, exported.files);
    const pages = readPdfPages(again);
    expect(pages.map((p) => p.text)).toEqual(exported.pages.map((p) => p.text));
    const all = pictures(again).flat();
    expect(all).toHaveLength(2);
    for (const pic of all) {
      near(mmOf(pic.height), 11.41, 'height', HEIGHT_TOLERANCE_MM);
      near(pic.width / pic.height, 2 / 3, 'ratio', 0.01);
    }
  });
});
