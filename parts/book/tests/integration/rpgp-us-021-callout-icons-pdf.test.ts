// RPG Publisher US-021 (#49, #80) AC-6 — callout margin icons in the PDF: the
// glyph between the text area and the trimmed edge on left, right and single
// pages, inline where it does not fit and in the inner column, once per
// callout, and never a change to the text around it.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {afterAll, describe, expect, it} from 'vitest';
import {resolvePageSetup} from '../../src/core/layout/page-setup';
import {
  BOOK_FONTS,
  bookCompiler,
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  type BookOptions,
  type CompiledBook,
} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {entry, FEN_HARE_YAML} from '../support/entries';
import {
  compileEntries,
  disposeEntriesCompiler,
  type CompiledEntries,
} from '../support/entries-pdf';
import {png} from '../support/images';
import {readPdfPages, type PdfPage, type PdfRun} from '../support/pdf';
import {exportBook, PT_PER_MM} from '../support/rpgp-us-018';

afterAll(() => {
  disposeEntriesCompiler();
  disposeBookCompiler();
});

/** One compile takes about 0.3 s alone; a sweep is up to 64 of them. */
const HEAVY = {timeout: 240_000};
const ICON = {note: {marginIcon: '◆'}};
const icons = (
  more: Partial<BookOptions> = {},
  callouts: Record<string, unknown> = ICON,
): BookOptions => ({...more, extra: {...more.extra, callouts}});

const BLEED = 3 * PT_PER_MM;
const OUTSIDE = A5_PRINT.margins.outside * PT_PER_MM;
const INSIDE = A5_PRINT.margins.inside * PT_PER_MM;
/** No glyph of these tests is wider than 1em of the 10 pt body text. */
const EM = 10;

const NOTE = '> [!note] Tide watch\n> Keep the east lantern lit.';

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

/** The glyph lies wholly between the text area and the trimmed edge. */
function expectInMargin(
  book: CompiledBook | {pages: PdfPage[]},
  glyph: Found,
  side: 'left' | 'right',
): void {
  const {width} = book.pages[glyph.page]!;
  if (side === 'right') {
    expect(glyph.x).toBeGreaterThan(width - OUTSIDE);
    expect(glyph.x + EM).toBeLessThan(width - BLEED);
  } else {
    expect(glyph.x).toBeGreaterThan(BLEED);
    expect(glyph.x + EM).toBeLessThan(OUTSIDE);
  }
}
/** Inside the text area of its page. */
function expectInText(book: CompiledBook, glyph: Found, facing = true): void {
  const {width} = book.pages[glyph.page]!;
  const even = facing && glyph.page % 2 === 1;
  expect(glyph.x).toBeGreaterThan(even ? OUTSIDE : INSIDE);
  expect(glyph.x + EM).toBeLessThan(width - (even ? INSIDE : OUTSIDE));
}

/** Every run but the glyph's, to compare with the book without icons. */
const others = (book: CompiledBook): [number, string, number, number][] =>
  book.pages.flatMap((page, index) =>
    page.runs
      .filter((run: PdfRun) => run.text.trim() !== '◆')
      .map((run): [number, string, number, number] => [
        index,
        run.text,
        Math.round(run.x * 10) / 10,
        Math.round(run.top * 10) / 10,
      ]),
  );

describe('RPG Publisher US-021 AC-6 in the outer margin', () => {
  it('AC-6: right and left pages of a facing book use their own outer side', async () => {
    const source = `# Harbour\n\n${NOTE}\n\n${filler(16)}\n\n> [!note] Night watch\n> Bar the gate.\n\n${filler(2)}`;
    const book = await compileBook(source, icons());
    const glyphs = find(book, '◆');
    expect(glyphs.map(({page}) => page)).toEqual([0, 1]);
    expectInMargin(book, glyphs[0]!, 'right');
    expectInMargin(book, glyphs[1]!, 'left');
    expect(glyphs[0]!.top).toBeCloseTo(one(book, 'Tide watch').top, 1);
    expect(glyphs[1]!.top).toBeCloseTo(one(book, 'Night watch').top, 1);
    expect(others(book)).toEqual(others(await compileBook(source)));
  });

  it('AC-6: a single-page preset uses the right side on every page', async () => {
    const source = `# Harbour\n\n${NOTE}\n\n${filler(16)}\n\n> [!note] Night watch\n> Bar the gate.`;
    const options = {facingPages: false};
    const book = await compileBook(source, icons(options));
    const glyphs = find(book, '◆');
    expect(glyphs.map(({page}) => page)).toEqual([0, 1]);
    for (const glyph of glyphs) expectInMargin(book, glyph, 'right');
    expect(others(book)).toEqual(others(await compileBook(source, options)));
  });

  it('AC-6: the room ends at the trimmed edge, so bleed and slug do not count', async () => {
    const at = async (bleed: number, slug: number): Promise<CompiledBook> => {
      const page = resolvePageSetup({
        trimSize: 'A5',
        margins: {top: 18, bottom: 22, inside: 15, outside: 5},
        bleed,
        slug,
        facingPages: true,
      });
      if (!page.ok) throw new Error(page.errors[0]?.message);
      return compileBook(`# H\n\n${NOTE}`, icons({over: {page: page.value}}));
    };
    for (const book of [await at(0, 0), await at(10, 0), await at(3, 10)]) {
      const glyph = one(book, '◆');
      expect(Math.abs(glyph.x - one(book, 'Tide watch').x)).toBeLessThan(20);
    }
  });

  it('AC-6: the glyph stays clear of a thick border and beside an indented callout', async () => {
    const book = await compileBook(
      `# H\n\n1. First\n\n   > [!note] Tide watch\n   > Lit.`,
      icons({}, {note: {marginIcon: '◆', border: {width: 10}}}),
    );
    const glyph = one(book, '◆');
    expectInMargin(book, glyph, 'right');
    expect(glyph.x).toBeGreaterThan(book.pages[0]!.width - OUTSIDE + 5);
    expect(glyph.top).toBeCloseTo(one(book, 'Tide watch').top, 1);
  });

  it('AC-6: a title over several lines, with an icon picture and with a larger font keeps the glyph on its first line', async () => {
    const long =
      'Tide watch over the long eastern harbour wall and the stone steps down to the sea below the old lantern tower';
    const book = await compileBook(
      `# H\n\n> [!note] ${long}\n> Lit.`,
      icons(
        {},
        {
          note: {
            marginIcon: '◆',
            icon: 'Sample/assets/map.png',
            font: {size: 14},
          },
        },
      ),
    );
    const glyph = one(book, '◆');
    expect(glyph.x).toBeGreaterThan(book.pages[0]!.width - OUTSIDE);
    expect(glyph.x + 14).toBeLessThan(book.pages[0]!.width - BLEED);
    expect(glyph.top).toBeCloseTo(one(book, 'Tide watch').top, 1);
    expect(book.pages[0]!.images).toHaveLength(1);
  });

  it('AC-6: inline, the glyph stands apart from the title', async () => {
    const page = {...A5_PRINT, margins: {...A5_PRINT.margins, outside: 1}};
    const book = await compileBook(`# H\n\n${NOTE}`, icons({over: {page}}));
    expect(book.pages[0]!.text).toMatch(/◆\s+Tide watch/u);
  });
});

describe('RPG Publisher US-021 AC-6 in two columns', () => {
  const column = (n: number): string =>
    `# H\n\n## Pier %% columns %%\n\n${Array.from({length: n}, (_, i) => `> [!note] Watch${i}\n> Keep the east lantern lit through the night.`).join('\n\n')}`;

  it(
    'AC-6: the outer column uses the margin, the inner one the title line, on both sides of a spread',
    async () => {
      const book = await compileBook(column(44), icons());
      const glyphs = find(book, '◆');
      expect(glyphs).toHaveLength(44);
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
        const glyph = glyphs.find(
          (g) =>
            g.page === title.page &&
            Math.abs(g.top - title.top) < 1 &&
            (outer
              ? right
                ? g.x > book.pages[g.page]!.width - OUTSIDE
                : g.x < OUTSIDE
              : Math.abs(g.x - title.x) < 20),
        );
        expect(glyph, `Watch${i}`).toBeDefined();
        if (outer) expectInMargin(book, glyph!, right ? 'right' : 'left');
        else expectInText(book, glyph!);
        seen.add(`${right ? 'right' : 'left'} ${outer ? 'outer' : 'inner'}`);
      }
      expect(seen.size).toBe(4);
    },
    HEAVY.timeout,
  );

  it.each([
    // [title, inline in both columns]
    ['a short title', 'Tide watch', false],
    [
      'a title that wraps only with the glyph',
      'Tide watch by the old sea wall',
      true,
    ],
    ['no title', '', true],
  ] as const)(
    'AC-6 (SCAR-021): %s near a column end settles at every position',
    async (_, title, always) => {
      const sides = new Set<string>();
      const columns = new Set<boolean>();
      for (let lead = 0; lead < 32; lead++) {
        const words = Array.from(
          {length: lead},
          (_unused, i) => `Line ${i}.`,
        ).join('\n\n');
        const source = `# H\n\n## Pier %% columns %%\n\n${words}\n\n> [!note] ${title}\n> Beacon is lit.\n\n${filler(6)}`;
        const book = await compileBook(
          source,
          icons({}, {note: {marginIcon: '◆', title: {text: ''}}}),
        );
        const compiled = await bookCompiler().compile({
          file: 'main.typ',
          source: book.typ,
          files: {},
          fonts: [...BOOK_FONTS],
        });
        expect(compiled.ok && compiled.settled, `lead ${lead}`).toBe(true);
        const glyph = one(book, '◆');
        const opening = one(book, title === '' ? 'Beacon' : 'Tide');
        expect(glyph.page, `lead ${lead}`).toBe(opening.page);
        const {width} = book.pages[glyph.page]!;
        const inMargin = glyph.x > width - OUTSIDE || glyph.x + EM < OUTSIDE;
        if (inMargin) {
          expectInMargin(book, glyph, glyph.page % 2 === 0 ? 'right' : 'left');
        } else {
          expect(Math.abs(glyph.x - opening.x), `lead ${lead}`).toBeLessThan(
            20,
          );
        }
        expect(Math.abs(glyph.top - opening.top), `lead ${lead}`).toBeLessThan(
          title === '' ? 20 : 1,
        );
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

describe('RPG Publisher US-021 AC-6 a glyph from another font (#81)', () => {
  // The bundled body font has no ❖; the one that replaces it is taller.
  it('AC-6: it takes the same places as one of the body font and moves no text', async () => {
    const source = `# H\n\n## Pier %% columns %%\n\n${Array.from({length: 24}, (_, i) => `> [!note] Watch${i}\n> Keep the lantern lit.`).join('\n\n')}`;
    const at = async (glyph: string) => {
      const book = await compileBook(
        source,
        icons({}, {note: {marginIcon: glyph}}),
      );
      const inMargin = find(book, glyph).map(({page, x}) => {
        const {width} = book.pages[page]!;
        return x > width - OUTSIDE || x + EM < OUTSIDE;
      });
      const bodies = find(book, 'Keep the lantern').map(({page, x, top}) => [
        page,
        Math.round(x),
        Math.round(top * 10),
      ]);
      return {inMargin, bodies};
    };
    const other = await at('❖');
    expect(other).toEqual(await at('◆'));
    expect(new Set(other.inMargin)).toEqual(new Set([true, false]));
  });
});

describe('RPG Publisher US-021 AC-6 once, at the opening', () => {
  const bare = {note: {marginIcon: '◆', title: {text: ''}}};

  it('AC-6: a callout without a title has the glyph at its first line and the same text', async () => {
    const source = `# H\n\n> [!note]\n> Keep the east lantern lit.\n\nAfter.`;
    const book = await compileBook(source, icons({}, bare));
    const glyph = one(book, '◆');
    expectInMargin(book, glyph, 'right');
    expect(glyph.top).toBeCloseTo(one(book, 'Keep the east').top, 0);
    expect(others(book)).toEqual(
      others(await compileBook(source, icons({}, {note: {title: {text: ''}}}))),
    );
  });

  it('AC-6: without a title and without room the glyph has a line of its own in the box', async () => {
    const book = await compileBook(
      `# H\n\n> [!note]\n> Keep the east lantern lit.`,
      icons(
        {
          over: {
            page: {...A5_PRINT, margins: {...A5_PRINT.margins, outside: 1}},
          },
        },
        bare,
      ),
    );
    const glyph = one(book, '◆');
    const line = one(book, 'Keep the east');
    expect(glyph.x).toBeCloseTo(line.x, 0);
    expect(glyph.top).toBeLessThan(line.top);
  });

  it.each([
    ['with a title', ICON, 'Tide watch'],
    ['without a title', bare, ''],
  ])(
    'AC-6: a callout across a page break, %s, has it once, on the page it opens',
    async (_, callouts, title) => {
      const body = filler(14, 'Tide').replace(/^/gm, '> ');
      for (let lead = 0; lead < 20; lead++) {
        const source = `# H\n\n${Array.from({length: lead}, (_unused, i) => `Line ${i}.`).join('\n\n')}\n\n${filler(5)}\n\n> [!note] ${title}\n${body}`;
        const book = await compileBook(source, icons({}, callouts));
        const glyph = one(book, '◆');
        const opening = find(book, title === '' ? 'Tide 0' : title)[0]!;
        expect(glyph.page, `lead ${lead}`).toBe(opening.page);
        expect(glyph.top).toBeCloseTo(opening.top, 0);
        expectInMargin(book, glyph, glyph.page % 2 === 0 ? 'right' : 'left');
        expect(find(book, 'Tide 13')[0]!.page).toBeGreaterThanOrEqual(
          glyph.page,
        );
      }
    },
    HEAVY.timeout,
  );

  it('AC-6: a nested callout has its own glyph once, beside its own title', async () => {
    const book = await compileBook(
      `# H\n\n> [!note] Outer\n> Words.\n>\n> > [!tip] Inner\n> > Deep.\n>\n> > [!bug] Plain\n> > None.`,
      icons({}, {note: {marginIcon: '◆'}, tip: {marginIcon: '❖'}}),
    );
    const outer = one(book, '◆');
    const inner = one(book, '❖');
    expect(outer.top).toBeCloseTo(one(book, 'Outer').top, 1);
    expect(inner.top).toBeCloseTo(one(book, 'Inner').top, 1);
    expectInMargin(book, outer, 'right');
    expect(inner.x).toBeCloseTo(outer.x, 0);
  });
});

describe('RPG Publisher US-021 AC-6 around other rules', () => {
  it('AC-6: a template that centres its text leaves the glyph in the margin', async () => {
    const book = await compileBook(`# H\n\n${NOTE}`, {
      ...icons({over: {template: true, templateHook: true}}),
      files: {
        'template.typ': new TextEncoder().encode(
          '#let template(doc) = { set align(center); doc }\n',
        ),
      },
    });
    expect(one(book, 'Tide watch').x).toBeGreaterThan(INSIDE + 60);
    expectInMargin(book, one(book, '◆'), 'right');
  });

  it('AC-6: a centring template keeps the sides of the columns and the first line of a long title', async () => {
    const centred: BookOptions = {
      ...icons({over: {template: true, templateHook: true}}),
      files: {
        'template.typ': new TextEncoder().encode(
          '#let template(doc) = { set align(center); doc }\n',
        ),
      },
    };
    const boxes = Array.from(
      {length: 24},
      (_, i) => `> [!note] W${i}.\n> Lit.`,
    ).join('\n\n');
    const book = await compileBook(
      `# H\n\n## Pier %% columns %%\n\n${boxes}`,
      centred,
    );
    let inner = 0;
    let outer = 0;
    book.pages.forEach((page, index) => {
      const right = index % 2 === 0;
      const glyphs = page.runs.filter((run) => run.text.includes('◆'));
      const titles = page.runs.filter((run) => /W\d/.test(run.text));
      expect(glyphs).toHaveLength(titles.length);
      for (const title of titles) {
        const isOuter = right === title.x > page.width / 2;
        const level = glyphs.filter((g) => Math.abs(g.top - title.top) < 1);
        if (isOuter) {
          outer++;
          const glyph = level.find((g) => g.x > title.x === right)!;
          expectInMargin(
            book,
            {page: index, ...glyph},
            right ? 'right' : 'left',
          );
        } else {
          inner++;
          const near = level.filter((g) => Math.abs(g.x - title.x) < 20);
          expect(near, title.text).toHaveLength(1);
        }
      }
    });
    expect(outer).toBeGreaterThan(5);
    expect(inner).toBeGreaterThan(5);
    expect(book.pages.length).toBeGreaterThan(1);

    const long = await compileBook(
      `# H\n\n> [!note] Tide watch by the old sea wall and the stone steps ${'Lanternkeepersassociation'.repeat(2)}\n> Lit.`,
      centred,
    );
    const short = await compileBook(`# H\n\n${NOTE}`, centred);
    expect(one(long, '◆').x).toBeCloseTo(one(short, '◆').x, 1);
  });

  it('AC-6: a style without a glyph beside one with it is drawn as before', async () => {
    const boxes = Array.from(
      {length: 8},
      (_, i) => `> [!bug] Plain${i}\n> None.`,
    ).join('\n\n');
    const source = `# H\n\n${NOTE}\n\n## Pier %% columns %%\n\n${boxes}`;
    const book = await compileBook(source, icons());
    expect(find(book, '◆')).toHaveLength(1);
    expect(others(book)).toEqual(others(await compileBook(source)));
  });

  it('AC-6: with and without a title the glyph has the same place and weight in the left margin', async () => {
    const at = async (text: string): Promise<number> => {
      const book = await compileBook(
        `# H\n\n${filler(20)}\n\n> [!note] ${text}\n> Lit.`,
        icons({}, {note: {marginIcon: 'W', title: {text: ''}}}),
      );
      const glyph = one(book, 'W');
      expect(glyph.page).toBe(1);
      return glyph.x;
    };
    expect(await at('')).toBeCloseTo(await at('Tide'), 1);
  });

  it('AC-6: a first word wider than the box stays on the first line', async () => {
    const source = '# H\n\n> [!note] Lanternkeepersassociation\n> Lit.';
    const font = {font: {size: 40}};
    const plain = await compileBook(source, icons({}, {note: font}));
    const book = await compileBook(
      source,
      icons(
        {
          over: {
            page: {...A5_PRINT, margins: {...A5_PRINT.margins, outside: 60}},
          },
        },
        {note: {...font, marginIcon: '◆'}},
      ),
    );
    expect(one(book, 'Lantern').top).toBeCloseTo(one(plain, 'Lantern').top, 1);
    expect(one(book, '◆').top).toBeCloseTo(one(plain, 'Lantern').top, 1);
  });

  it('AC-6: a kept callout moves whole, with its glyph', async () => {
    const source = `# H\n\n${filler(17)}\n\n> [!note] Tide watch\n${filler(5, 'Tide').replace(/^/gm, '> ')}`;
    const exported = await exportBook(
      source,
      icons({facingPages: false}, {note: {marginIcon: '◆', keep: true}}),
    );
    const glyph = one(exported, '◆');
    expect(glyph.page).toBe(1);
    expect(find(exported, 'Tide 4')[0]?.page).toBe(1);
    expect(glyph.top).toBeCloseTo(one(exported, 'Tide watch').top, 1);
    expectInMargin(exported, glyph, 'right');
  });
});

describe('RPG Publisher US-021 AC-6 in creature entries (#81)', () => {
  // ❖, as the statblock's own band holds ◆.
  const callouts = {note: {marginIcon: '❖'}};
  const BOXES = [
    '> [!note] Tide watch',
    '> Keep the lantern lit.',
    '',
    filler(3, 'Reed'),
    '',
    '> [!note] Night watch',
    '> Bar the gate.',
  ];
  /** Each icon with the title on its line: in the margin or before it. */
  const placed = (book: CompiledEntries) =>
    find(book, '❖').map((glyph) => {
      const title = ['Tide watch', 'Night watch']
        .flatMap((text) => find(book, text))
        .find((t) => t.page === glyph.page && Math.abs(t.top - glyph.top) < 1);
      expect(title, `icon on page ${glyph.page}`).toBeDefined();
      const {width} = book.pages[glyph.page]!;
      const right = glyph.x > width - OUTSIDE;
      if (right || glyph.x + EM < OUTSIDE) {
        expectInMargin(book, glyph, right ? 'right' : 'left');
        return right ? 'right margin' : 'left margin';
      }
      expect(Math.abs(glyph.x - title!.x)).toBeLessThan(20);
      return 'inline';
    });

  it.each([
    // [pages, filler before it, beside the statblock, below it]
    ['a right page', true, 0, 'inline', 'right margin'],
    ['a left page', true, 16, 'left margin', 'left margin'],
    ['a single page', false, 16, 'inline', 'right margin'],
  ] as const)(
    'AC-6: beside and below a statblock on %s',
    async (_, facingPages, lead, beside, below) => {
      const yaml = FEN_HARE_YAML.filter((l) => !/^(illus|layout)/.test(l));
      const book = await compileEntries(
        `# Beasts\n\n${filler(lead)}\n\n${entry('### Fen Hare', yaml, BOXES)}`,
        {book: {facingPages}, over: {callouts}},
      );
      expect(book.wraps[0]?.beside).toBeGreaterThan(0);
      expect(placed(book)).toEqual([beside, below]);
    },
  );

  // A slim picture leaves the text more than half of the page's width. The
  // first box of each entry is beside its statblock, the second beside the
  // picture.
  it.each([
    [
      'facing pages, picture outside',
      true,
      ['left margin', 'inline', 'inline', 'inline'],
    ],
    [
      'single pages, picture left, then right',
      false,
      ['inline', 'right margin', 'inline', 'inline'],
    ],
  ] as const)(
    'AC-6: beside a slim picture on %s',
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
          images: {'Sample/assets/slim.png': png(50, 200)},
        },
      );
      expect(book.places.map(({form}) => form)).toEqual(['columns', 'columns']);
      for (const {colW} of book.places) expect(colW).toBeLessThan(40);
      expect(placed(book)).toEqual(sides);
    },
  );
});

describe('RPG Publisher US-021 AC-6 the written Typst', () => {
  it('AC-6, AC-7 (SCAR-046): the exported Typst compiled again gives the same pages', async () => {
    const exported = await exportBook(
      `# H\n\n${NOTE}\n\n## Pier %% columns %%\n\n${NOTE}\n\n${filler(4)}`,
      icons(),
    );
    const again = readPdfPages(
      await compileSource(exported.typ, exported.files),
    );
    expect(find({pages: again}, '◆')).toEqual(find(exported, '◆'));
    expect(find(exported, '◆')).toHaveLength(2);
  });
});
