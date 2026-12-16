// RPG Publisher US-021 (#49, #79) AC-5 — drop caps in the PDF: geometry in
// the text area and in columns, formatted, accented, short and narrow
// openings, the heading near a page and column end, and every opening that
// keeps its ordinary layout.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  pageOf,
  type BookOptions,
  type CompiledBook,
} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {readPdfPages, type PdfRun} from '../support/pdf';
import {exportBook} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);

/** One compile takes about 0.3 s alone; a sweep is up to 32 of them. */
const HEAVY = {timeout: 180_000};
const caps = (
  levels: readonly number[],
  more: Partial<BookOptions> = {},
): BookOptions => ({
  ...more,
  extra: {...more.extra, decoration: {dropCaps: {levels}}},
});
const LONG =
  'he harbour bell rings as the watch comes down to the sea. Lanterns swing along the waterfront while the tide turns slowly by the stone steps. A keeper checks the boats and walks back along the wall.';
/** Without blanks and the soft hyphens of justified text. */
const squash = (text: string): string => text.replace(/[\s\u00ad]/gu, '');
const allText = (book: CompiledBook): string =>
  squash(book.pages.map((page) => page.text).join(' '));
const runsIn = (book: CompiledBook): PdfRun[] =>
  book.pages.flatMap((page) => page.runs);

interface Line {
  page: number;
  x: number;
  top: number;
  text: string;
}
/** The text lines of a book, the runs of one height on one page joined. */
function linesOf(book: CompiledBook, from = 0, to = Infinity): Line[] {
  const lines: Line[] = [];
  book.pages.forEach((page, index) => {
    for (const run of page.runs) {
      if (run.x < from || run.x >= to) continue;
      const last = lines.at(-1);
      if (last?.page === index && Math.abs(last.top - run.top) < 1) {
        last.text += run.text;
      } else {
        lines.push({page: index, x: run.x, top: run.top, text: run.text});
      }
    }
  });
  return lines;
}

/**
 * The cap `letter` and the three lines after it; null when no run is that
 * letter alone followed by a line further right (an ordinary opening).
 */
function capOf(
  book: CompiledBook,
  letter: string,
): {cap: PdfRun; lines: Line[]; page: number} | null {
  for (const [index, page] of book.pages.entries()) {
    const at = page.runs.findIndex(
      (run, i) =>
        run.text.trim().normalize('NFC') === letter &&
        (page.runs[i + 1]?.x ?? 0) > run.x + 5 &&
        (page.runs[i + 1]?.top ?? 0) < run.top - 5,
    );
    if (at < 0) continue;
    const cap = page.runs[at]!;
    const rest = {...book, pages: [{...page, runs: page.runs.slice(at + 1)}]};
    return {cap, page: index + 1, lines: linesOf(rest)};
  }
  return null;
}

/** Two lines beside the cap, level with it; the third back at its left edge. */
function expectTwoLines(found: ReturnType<typeof capOf>): void {
  expect(found).not.toBeNull();
  const {cap, lines} = found!;
  expect(lines[0]!.x).toBeGreaterThan(cap.x + 5);
  expect(lines[1]!.x).toBeCloseTo(lines[0]!.x, 0);
  // The cap stands on the second line.
  expect(Math.abs(cap.top - lines[1]!.top)).toBeLessThan(1.5);
  if (lines[2] !== undefined) expect(lines[2].x).toBeCloseTo(cap.x, 0);
}

describe('RPG Publisher US-021 AC-5 drop caps', HEAVY, () => {
  it('AC-5: several levels get a cap, the others stay ordinary', async () => {
    const source = `# Harbour\n\nT${LONG}\n\n## Pier\n\nS${LONG}\n\n### Steps\n\nW${LONG}\n\nN${LONG}`;
    const plain = await compileBook(source);
    const book = await compileBook(source, caps([1, 3]));
    expectTwoLines(capOf(book, 'T'));
    expectTwoLines(capOf(book, 'W'));
    expect(capOf(book, 'S')).toBeNull();
    // Only the opening: the second paragraph of a section has none.
    expect(capOf(book, 'N')).toBeNull();
    expect(allText(book)).toBe(allText(plain));
    expect(book.bookmarks).toEqual(plain.bookmarks);
  });

  it('AC-5: the lines stay inside the text area and keep their distance', async () => {
    const source = `# Harbour\n\nT${LONG}\n\nNext.`;
    const plain = linesOf(await compileBook(source));
    const book = await compileBook(source, caps([1]));
    const {lines} = capOf(book, 'T')!;
    const pitch = plain[2]!.top - plain[1]!.top;
    expect(lines[0]!.top).toBeCloseTo(plain[1]!.top, 0);
    expect(lines[1]!.top - lines[0]!.top).toBeCloseTo(pitch, 1);
    expect(lines[2]!.top - lines[1]!.top).toBeCloseTo(pitch, 1);
    const gap = (all: Line[]): number => all.at(-1)!.top - all.at(-2)!.top;
    expect(gap(lines)).toBeCloseTo(gap(plain), 1);
  });

  it.each([
    [
      'bold and italics',
      'he **harbour bell rings as the watch** comes _down to the sea. Lanterns swing along_ the waterfront while the tide turns slowly by the stone steps, and on.',
    ],
    [
      'quotation marks',
      'he "harbour bell rings as the watch comes down to the sea. Lanterns swing along the waterfront while the tide turns slowly." The keeper\'s \'lamp.\' He said "so."',
    ],
    [
      'a footnote in each part',
      'he harbour^[One.] bell rings as the watch comes down to the sea. Lanterns swing^[Two.] along the waterfront while the tide turns slowly by the stone steps.^[Three.]',
    ],
    [
      'links and code',
      'he [[#Pier|harbour]] bell `rings` as the [watch](https://example.org) comes down to the sea. Lanterns swing along the waterfront while the tide turns slowly by the steps.',
    ],
    [
      'literal marks',
      'he - 1. harbour = bell # rings * as the _ watch comes down to $ the sea @ night. Lanterns swing along the [waterfront] while the tide turns slowly by the steps.',
    ],
    [
      'one source line per sentence',
      'he harbour bell rings as the watch\ncomes down to the sea. Lanterns swing along\nthe waterfront while the tide turns\nslowly by the stone steps and the wall.',
    ],
    [
      'highlight and underline',
      'he harbour ==bell rings== as the <u>watch comes</u> down to the sea. Lanterns swing along ~~the~~ waterfront while the tide turns slowly by the stone steps.',
    ],
  ])(
    'AC-5: an opening with %s gets its cap and loses nothing',
    async (_, text) => {
      const source = `# Harbour\n\nT${text}\n\n## Pier\n\nText.`;
      const plain = await compileBook(source);
      const book = await compileBook(source, caps([1]));
      expectTwoLines(capOf(book, 'T'));
      expect(allText(book)).toBe(allText(plain));
      expect(
        new Set(book.links.map((l) => JSON.stringify(l.uri ?? null))),
      ).toEqual(new Set(plain.links.map((l) => JSON.stringify(l.uri ?? null))));
      expect(book.result.warnings).toEqual(plain.result.warnings);
    },
  );

  it('AC-5: a one-letter word keeps its blank; an apostrophe stays one', async () => {
    const blank = await compileBook(`# Harbour\n\nA ${LONG}`, caps([1]));
    expectTwoLines(capOf(blank, 'A'));
    // The blank is drawn with the letter, so a viewer copies "A he".
    expect(capOf(blank, 'A')!.cap.text).toBe('A\u00a0');
    // A blank and a dash are not read as a list.
    const dash = await compileBook(`# Harbour\n\nA - ${LONG}`, caps([1]));
    expectTwoLines(capOf(dash, 'A'));
    expect(dash.pages[0]?.text).toMatch(/A\s+[-–]\s*he harbour/u);
    const name = await compileBook(`# Harbour\n\nO'Brien ${LONG}`, caps([1]));
    expectTwoLines(capOf(name, 'O'));
    expect(name.pages[0]?.text).toMatch(/O\s*’Brien/u);
  });

  it('AC-5: an accented initial is one cap and its accent gets room', async () => {
    const base = capOf(
      await compileBook(`# Harbour\n\nE${LONG}`, caps([1])),
      'E',
    )!;
    for (const letter of ['É', 'É', 'Ö', 'Å']) {
      const composed = letter.normalize('NFC');
      const source = `# Harbour\n\n${letter}${LONG}`;
      const book = await compileBook(source, caps([1]));
      const found = capOf(book, composed);
      expectTwoLines(found);
      // Moved down by the height of the accent, about 4 to 5 pt at 10 pt.
      const moved = found!.lines[0]!.top - base.lines[0]!.top;
      expect(moved).toBeGreaterThan(3);
      expect(moved).toBeLessThan(7);
      expect(allText(book).normalize('NFC')).toBe(
        allText(await compileBook(source)).normalize('NFC'),
      );
    }
  });

  it('AC-5: every length from one word: ordinary, or a cap beside two lines', async () => {
    const words = `T${LONG}`.split(' ');
    const seen = {ordinary: 0, two: 0, more: 0};
    for (let n = 1; n <= words.length; n++) {
      const text = words.slice(0, n).join(' ');
      const source = `# Harbour\n\n${text}\n\nNext.`;
      const book = await compileBook(source, caps([1]));
      const found = capOf(book, 'T');
      expect(allText(book)).toBe(`1Harbour${squash(text)}Next.`);
      if (found === null) {
        seen.ordinary++;
        expect(runsIn(book)).toEqual(runsIn(await compileBook(source)));
        continue;
      }
      const own = found.lines.findIndex((line) => line.text === 'Next.');
      expect(own).toBeGreaterThanOrEqual(2);
      expectTwoLines(found);
      // "Next." stays clear of the cap.
      expect(found.lines[own]!.top - found.cap.top).toBeGreaterThan(12);
      if (own === 2) seen.two++;
      else seen.more++;
    }
    expect(seen.ordinary).toBeGreaterThan(0);
    expect(seen.two).toBeGreaterThan(0);
    expect(seen.more).toBeGreaterThan(0);
  });

  it.each([false, true])(
    'AC-5: heading and opening stay together at every page position (columns=%s)',
    async (columns) => {
      let moved = 0;
      let before = '';
      for (let n = 8; n < 40; n++) {
        const lead = Array.from({length: n}, (_, i) => `Line ${i}.`).join(
          '\n\n',
        );
        const source = `# Harbour\n\n## Pier${columns ? ' %% columns %%' : ''}\n\n${columns ? `${filler(8)}\n\n` : ''}${lead}\n\n### Steps\n\nT${LONG}\n\n${filler(2, 'Tail')}`;
        const book = await compileBook(source, caps([3]));
        const found = capOf(book, 'T');
        expectTwoLines({...found!, lines: found!.lines.slice(0, 2)});
        const at = pageOf(book.pages, 'Steps');
        expect(found!.page).toBe(at);
        const heading = book.pages[at - 1]!.runs.find((run) =>
          run.text.includes('Steps'),
        )!;
        // Same page and column, the heading right above the first line.
        const drop = found!.lines[0]!.top - heading.top;
        expect(drop).toBeGreaterThan(10);
        expect(drop).toBeLessThan(30);
        expect(Math.abs(heading.x - found!.cap.x)).toBeLessThan(30);
        const foot = book.pages[at - 1]!.height - (22 / 25.4) * 72;
        expect(found!.lines[1]!.top).toBeLessThan(foot);
        expect(allText(book)).toContain(squash(`T${LONG}`));
        const place = `${at}/${Math.round(heading.x / 50)}`;
        if (before !== '' && before !== place) moved++;
        before = place;
      }
      // The sweep did cross a page or column edge (SCAR-023).
      expect(moved).toBeGreaterThan(0);
    },
  );

  it('AC-5: a narrow column or an unbreakable word keeps the ordinary layout', async () => {
    const narrow = (text: string): string =>
      `# Harbour\n\n## Pier %% columns %%\n\n${text}`;
    const page = (inside: number) => ({
      over: {
        page: {...A5_PRINT, margins: {...A5_PRINT.margins, inside}},
      },
    });
    // Columns of 18 mm: the cap would take more than a third.
    const tight = await compileBook(narrow(`T${LONG}`), caps([2], page(93)));
    expect(tight.result.warnings).toEqual([]);
    expect(capOf(tight, 'T')).toBeNull();
    expect(runsIn(tight)).toEqual(
      runsIn(await compileBook(narrow(`T${LONG}`), page(93))),
    );
    const small = `T${'o be at sea or to be on it is as we go '.repeat(4)}`;
    expect(
      runsIn(await compileBook(narrow(small), caps([2], page(93)))),
    ).toEqual(runsIn(await compileBook(narrow(small), page(93))));
    // A word that fills a column, as the second word and on the second line.
    // One that would leave the first or second line less than 2/3 full.
    for (const text of [
      'The watch Harbourwatchlanternkeeper keeps the lights along the wall.',
      'The Harbourwatchlanternkeepersguild keeps the lights along the wall.',
      'The harbour watch and the Harbourwatchlanternkeepersguild keep the wall.',
    ]) {
      const book = await compileBook(narrow(text), caps([2]));
      expect(capOf(book, 'T')).toBeNull();
      expect(runsIn(book)).toEqual(runsIn(await compileBook(narrow(text))));
    }
  });

  it('AC-5: a tail such as that of Q stays clear of the third line', async () => {
    const t = capOf(await compileBook(`# H\n\nT${LONG}`, caps([1])), 'T')!;
    const q = capOf(await compileBook(`# H\n\nQ${LONG}`, caps([1])), 'Q')!;
    expectTwoLines(q);
    const lift = q.lines[1]!.top - q.cap.top - (t.lines[1]!.top - t.cap.top);
    expect(lift).toBeGreaterThan(0.3);
    expect(lift).toBeLessThan(1.01);
    // With tight lines the tail has no room: ordinary, T keeps its cap.
    const tight: Partial<BookOptions> = {
      over: {template: true, templateHook: true},
      files: {
        'template.typ': new TextEncoder().encode(
          '#let template(doc) = { set par(leading: 0.3em); doc }\n',
        ),
      },
    };
    const set = (letter: string) =>
      compileBook(`# H\n\n${letter}${LONG}`, caps([1], tight));
    expect(capOf(await set('Q'), 'Q')).toBeNull();
    expect(capOf(await set('T'), 'T')).not.toBeNull();
  });

  it('AC-5: in justified text the lines beside the cap reach the edge', async () => {
    const text =
      'he harbour bell rings as the watch comes down to the sea and **Lanterns** swing along the waterfront while the tide turns by the stone steps.';
    const at = async (rule: string): Promise<{x: number; top: number}> => {
      const book = await compileBook(
        `# Harbour\n\nT${text}`,
        caps([1], {
          over: {template: true, templateHook: true},
          files: {
            'template.typ': new TextEncoder().encode(
              `#let template(doc) = { ${rule}; doc }\n`,
            ),
          },
        }),
      );
      expect(capOf(book, 'T')!.lines[0]!.text).toMatch(/Lanterns\s*$/u);
      return runsIn(book).find((run) => run.text.includes('Lanterns'))!;
    };
    const ragged = await at('set par(justify: false)');
    const justified = await at('set par(justify: true)');
    expect(justified.top).toBeCloseTo(ragged.top, 1);
    expect(justified.x).toBeGreaterThan(ragged.x + 3);
  });

  it.each([
    ['justified', 'set par(justify: true)'],
    ['indented', 'set par(first-line-indent: 1.5em)'],
    [
      'indented everywhere',
      'set par(first-line-indent: (amount: 1.5em, all: true))',
    ],
    ['two-column', 'set page(columns: 2)'],
  ])(
    'AC-5: a template with %s text keeps its look around the cap',
    async (_, rule) => {
      const options: Partial<BookOptions> = {
        over: {template: true, templateHook: true},
        files: {
          'template.typ': new TextEncoder().encode(
            `#let template(doc) = { ${rule}; doc }\n`,
          ),
        },
      };
      const source = `# Harbour\n\nT${LONG}\n\n${filler(1, 'After')}`;
      const plain = await compileBook(source, options);
      const book = await compileBook(source, caps([1], options));
      expectTwoLines(capOf(book, 'T'));
      expect(allText(book)).toBe(allText(plain));
      const after = (b: CompiledBook): number =>
        runsIn(b).find((run) => run.text.startsWith('After'))!.x;
      expect(after(book)).toBeCloseTo(after(plain), 1);
    },
  );

  it('AC-5: a justified cap fills both of its lines in every column width', async () => {
    const files = {
      'template.typ': new TextEncoder().encode(
        '#let template(doc) = { set par(justify: true); doc }\n',
      ),
    };
    let drawn = 0;
    for (let inside = 20; inside < 60; inside += 2) {
      const book = await compileBook(
        `# Harbour\n\n## Pier %% columns %%\n\nT${LONG}`,
        caps([2], {
          files,
          over: {
            template: true,
            templateHook: true,
            page: {...A5_PRINT, margins: {...A5_PRINT.margins, inside}},
          },
        }),
      );
      const found = capOf(book, 'T');
      if (found !== null) {
        drawn++;
        expectTwoLines(found);
      }
      expect(allText(book)).toContain(squash(LONG));
    }
    expect(drawn).toBeGreaterThan(10);
  });

  it('AC-5: a kept passage keeps its cap; a heading in a callout has none', async () => {
    const kept = await compileBook(
      `# Harbour\n\n%% keep %%\n\n## Pier\n\nT${LONG}\n\n%% /keep %%\n\nNext.`,
      caps([2]),
    );
    expectTwoLines(capOf(kept, 'T'));
    const inColumn = await compileBook(
      `# Harbour\n\n## Pier %% columns %%\n\n%% keep %%\n\nT${LONG}\n\n%% /keep %%\n\nNext.`,
      caps([2]),
    );
    expectTwoLines(capOf(inColumn, 'T'));
    const callout = `# Harbour\n\nText.\n\n> [!note] Tide\n> ## Pier\n>\n> T${LONG}`;
    expect(runsIn(await compileBook(callout, caps([2])))).toEqual(
      runsIn(await compileBook(callout)),
    );
  });

  it('AC-5: with heading decoration and marginalia the cap follows the rule', async () => {
    const book = await compileBook(
      `# Harbour\n\n%% chapter-marginalia: Watch %%\n\nT${LONG}`,
      {
        extra: {
          decoration: {
            headings: {1: {ornament: '◆', rule: true}},
            dropCaps: {levels: [1]},
          },
        },
      },
    );
    expectTwoLines(capOf(book, 'T'));
    expect(book.pages[0]?.footer).toContain('Watch');
  });

  it('AC-5, AC-7: the export gives the cap, and its Typst recompiles alike', async () => {
    const exported = await exportBook(
      `# Harbour\n\n## Pier %% columns %%\n\nT${LONG} ${LONG}\n\n${filler(3)}`,
      caps([2]),
    );
    const again = readPdfPages(
      await compileSource(exported.typ, exported.files),
    );
    expect(again.map((page) => page.runs)).toEqual(
      exported.pages.map((page) => page.runs),
    );
    const book = {pages: exported.pages} as unknown as CompiledBook;
    expectTwoLines(capOf(book, 'T'));
    expect(exported.report).not.toMatch(/DECORATION|COLUMNS/u);
  });
});
