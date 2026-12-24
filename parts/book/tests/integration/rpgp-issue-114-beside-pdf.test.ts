// RPG Publisher #114, US-023 AC-6 *Beside the centre*: the pages of
// `marginalia: {beside: true}`, read from the PDF through the real preset chain.
// - Rule 3: on single pages it is the built-in, against the golden file of
//   today's output (`b758d8d`), in every single-page scenario that has page
//   numbers and the row beside them. Each preset also sets the old keys the
//   other way where the scenario leaves them free (`marginaliaAlign: left`), so
//   the pages can only be right if the slot is read (SCAR-015).
// - Rules 1, 2 and 5: the examples of the criterion, with the end of the row
//   measured against the words of the right slot.
// Invented text only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {marginaliaSmallWarnings} from '../../src/core/emit/marginalia';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  bookCompiler,
  disposeBookCompiler,
} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  edges,
  expectToday,
  HEAVY,
  mark,
  PICTURES,
  readGolden,
  roleBook,
  runOfText,
  runScenario,
  SCENARIOS,
  slotBook,
  snapshot,
  textsOf,
  textWidth,
  type SlotOptions,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const golden = readGolden();

const WORDS = 'Lantern Coast';
const SHORT = 'Watch ![[flag.png]]';
const LONG = 'Watch by the Lantern Coast Guild of Keepers and Wardens';
/** 1 em of a 9 pt footer. */
const GAP = 9;

const FOOTER = `footer:
  centre: [pageNumber, {marginalia: {beside: true}}]`;
const text = (slot: string, words = WORDS): string =>
  `\n  ${slot}: [{text: "${words}"}]`;

let longWidth = 0;
let wordsWidth = 0;
beforeAll(async () => {
  longWidth = await textWidth(LONG, GAP);
  wordsWidth = await textWidth(WORDS, GAP);
}, 120_000);

/** Page 12 (or `at`, 1-based) of the chapter book with this preset. */
async function pageOf(
  body: string,
  row: string,
  o: SlotOptions = {},
  at = 12,
): Promise<PdfPage> {
  const {pages} = await slotBook(body, {facing: false, n: 12, row, ...o});
  return pages[at - 1]!;
}

/** Where the long row starts and ends, and its size. */
function longRow(runs: PdfPage['footerRuns']): {
  x: number;
  end: number;
  size: number;
} {
  const run = runOfText(runs, LONG);
  return {
    x: run.x,
    end: run.x + (longWidth * run.size) / GAP,
    size: run.size,
  };
}

/** The `MARGINALIA_SMALL` messages of the compiled book, as the export reads them. */
async function smallOf(body: string, row: string): Promise<string[]> {
  const book = await slotBook(body, {facing: false, n: 12, row});
  const files: Record<string, Uint8Array> = {};
  for (const use of book.result.assets)
    files[use.to] = {...BOOK_IMAGES, ...PICTURES}[use.from] as Uint8Array;
  const compiled = await bookCompiler().compile({
    file: 'main.typ',
    source: book.typ,
    files,
    fonts: BOOK_FONTS,
  });
  if (!compiled.ok) throw new Error(compiled.error);
  const facts = (compiled as {marginaliaSmall?: unknown[]}).marginaliaSmall;
  return marginaliaSmallWarnings(facts ?? []).map((w) => w.message);
}

describe('#114 rule 3: on single pages it is the built-in', HEAVY, () => {
  const single = SCENARIOS.filter(
    (s) =>
      !s.facing &&
      (s.kind === 'roles' ||
        !/folios: false|marginaliaAlign: (left|right)/.test(s.preset)),
  );

  it('control: the scenarios are the 29 with page numbers and the row beside', () => {
    expect(single).toHaveLength(29);
  });

  it.each(single.map((s) => [s.id, s] as const))('%s', async (id, s) => {
    const other = 'marginaliaAlign: left';
    if (s.kind === 'roles') {
      const {pages} = await roleBook(`${FOOTER}\n${other}`, {
        facing: false,
        roman: s.roman,
        fullImageHeader: s.fullImageHeader,
      });
      expectToday(snapshot(pages), golden.scenarios[id]!, id);
      return;
    }
    const old = /marginaliaAlign: \w+/.test(s.preset)
      ? s.preset.replace(/marginaliaAlign: \w+/, other)
      : `${s.preset}\n${other}`;
    const pages = await runScenario({...s, preset: `${old}\n${FOOTER}`});
    expectToday(pages, golden.scenarios[id]!, id);
  });

  it('on a page without a number the row still prints; the built-in prints nothing there', async () => {
    const source = `# Imprint\n\n${mark('Printed')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('Watch')}\n\nBodyHarbour.`;
    const extra = {
      headingRules: {Imprint: 'colophon'},
      book: {romanFrontMatter: false},
    };
    const imprint = async (body: string): Promise<PdfPage> => {
      const {pages} = await slotBook(body, {facing: false, source, extra});
      return pages.find((p) => p.text.includes('Printed by nobody'))!;
    };
    expect(textsOf((await imprint(FOOTER)).footerRuns)).toEqual(['Printed']);
    expect((await imprint('folios: true')).footerRuns).toEqual([]);
  });
});

describe('#114 rule 1: the place', HEAVY, () => {
  it('the row starts 1 em after the number, which stands where it stands alone; the order in the list does not matter', async () => {
    const alone = await pageOf('footer:\n  centre: [pageNumber]', SHORT);
    const number = runOfText(alone.footerRuns, '12').x;
    expect(number).toBeCloseTo(221.17, 1);
    for (const body of [
      FOOTER,
      'footer:\n  centre: [{marginalia: {beside: true}}, pageNumber]',
    ]) {
      const page = await pageOf(body, SHORT);
      expect(runOfText(page.footerRuns, '12').x, body).toBeCloseTo(number, 1);
      expect(runOfText(page.footerRuns, 'Watch').x, body).toBeCloseTo(
        238.54,
        1,
      );
    }
  });

  it('`lines` sets the picture height as in any slot', async () => {
    const plain = (await pageOf(FOOTER, SHORT)).footerImages[0]!;
    const one = (
      await pageOf(
        'footer:\n  centre: [pageNumber, {marginalia: {beside: true, lines: 1}}]',
        SHORT,
      )
    ).footerImages[0]!;
    expect(one.left).toBeCloseTo(plain.left, 1);
    expect(one.right - one.left).toBeLessThan(0.6 * (plain.right - plain.left));
  });

  it.each([true, false])(
    'facing pages: on the right of the number on left-hand and right-hand pages (page.mirror %s)',
    async (mirror) => {
      const {pages} = await slotBook(`${FOOTER}\nmirror: ${mirror}`, {
        facing: true,
        n: 12,
        row: SHORT,
      });
      for (const n of [11, 12]) {
        const runs = pages[n - 1]!.footerRuns;
        const number = runOfText(runs, String(n));
        expect(runOfText(runs, 'Watch').x - number.x, `page ${n}`).toBeCloseTo(
          17.37,
          1,
        );
      }
    },
  );

  it('in a header it hangs beside the running title, which does not move', async () => {
    const plain = await pageOf('header:\n  centre: [runningHeader]', SHORT);
    const page = await pageOf(
      'header:\n  centre: [runningHeader, {marginalia: {beside: true}}]',
      SHORT,
    );
    const title = runOfText(plain.headerRuns, 'Sec12');
    expect(runOfText(page.headerRuns, 'Sec12').x).toBeCloseTo(title.x, 1);
    expect(runOfText(page.headerRuns, 'Watch').x).toBeCloseTo(244.69, 1);
  });

  it('in a part it is that part’s only', async () => {
    const {pages} = await slotBook(
      'footer:\n  right: [pageNumber]\nparts:\n  chapterOpening:\n    footer:\n      centre: [pageNumber, {marginalia: {beside: true}}]\n      right: none',
      {facing: false, n: 3, row: SHORT},
    );
    expect(textsOf(pages[0]!.footerRuns)).toEqual(['1', 'Watch']);
    expect(textsOf(pages[1]!.footerRuns)).toEqual(['2']);
  });
});

describe('#114 rule 2: the room', HEAVY, () => {
  const right = edges(A5, 11, false).right;

  it('a long row ends at the right text edge, with or without words in the left slot', async () => {
    for (const body of [FOOTER, FOOTER + text('left')]) {
      const page = await pageOf(body, LONG);
      const row = longRow(page.footerRuns);
      expect(row.x, body).toBeCloseTo(238.54, 1);
      expect(row.size, body).toBeCloseTo(6.09, 1);
      expect(Math.abs(row.end - right), body).toBeLessThan(0.3);
    }
  });

  it('a long row ends 1 em before the words of the right slot, which keep their place and size', async () => {
    const page = await pageOf(FOOTER + text('right'), LONG);
    const words = runOfText(page.footerRuns, WORDS);
    expect(words.size).toBeCloseTo(9, 1);
    expect(Math.abs(words.x + wordsWidth - right)).toBeLessThan(0.3);
    const row = longRow(page.footerRuns);
    expect(row.x).toBeCloseTo(238.54, 1);
    expect(Math.abs(row.end - (words.x - GAP))).toBeLessThan(0.3);
    expect(runOfText(page.footerRuns, '12').x).toBeCloseTo(221.17, 1);
  });

  it('a short row that fits before the words is not scaled', async () => {
    const free = await pageOf(FOOTER, SHORT);
    const page = await pageOf(FOOTER + text('right'), SHORT);
    expect(runOfText(page.footerRuns, 'Watch').size).toBeCloseTo(9, 1);
    expect(page.footerImages[0]!.right).toBeCloseTo(
      free.footerImages[0]!.right,
      1,
    );
  });

  it('a long row ends 1 em before a picture of the right slot, and before the right words of a header', async () => {
    const pictured = await pageOf(
      `${FOOTER}\n  right: [{picture: {path: "Sample/assets/lantern.png"}}]`,
      LONG,
    );
    const picture = pictured.footerImages[0]!;
    expect(
      Math.abs(longRow(pictured.footerRuns).end - (picture.left - GAP)),
    ).toBeLessThan(0.3);
    const headed = await pageOf(
      `header:\n  centre: [runningHeader, {marginalia: {beside: true}}]${text('right')}`,
      LONG,
    );
    const words = runOfText(headed.headerRuns, WORDS);
    expect(
      Math.abs(longRow(headed.headerRuns).end - (words.x - GAP)),
    ).toBeLessThan(0.3);
  });

  it('facing pages, mirrored: what stands on the right of the page limits the row, the slot’s name does not', async () => {
    const {pages} = await slotBook(FOOTER + text('left'), {
      facing: true,
      n: 12,
      row: LONG,
    });
    // Page 11 (right-hand): `left` is on the left. Page 12: it is on the right.
    expect(longRow(pages[10]!.footerRuns).size).toBeCloseTo(6.09, 1);
    const flipped = pages[11]!.footerRuns;
    expect(
      Math.abs(longRow(flipped).end - (runOfText(flipped, WORDS).x - GAP)),
    ).toBeLessThan(0.3);
  });

  it('the warning names the slot and the size; with no room at all it says 0.0 pt', async () => {
    expect(await smallOf(FOOTER, 'Watch'), 'control: a short row').toEqual([]);
    expect(await smallOf(FOOTER + text('right'), LONG)).toEqual([
      'The chapter marginalia are printed at 3.5 pt to fit in page.footer.centre (under 6 pt); shorten them',
    ]);
    const full = 'Harbour Watch by the Lantern Coast Guild of Keepers';
    expect(await smallOf(FOOTER + text('right', full), 'Watch')).toEqual([
      'The chapter marginalia are printed at 0.0 pt to fit in page.footer.centre (under 6 pt); shorten them',
    ]);
  });
});

describe('#114 rule 5: the built-in’s own hanging row', HEAVY, () => {
  const PART = `parts:\n  chapterOpening:\n    footer:\n      right: [{text: "${WORDS}"}]`;

  it('a part’s words in the right slot are not printed over; the other pages are the built-in’s', async () => {
    const {pages} = await slotBook(PART, {facing: false, n: 3, row: LONG});
    const runs = pages[0]!.footerRuns;
    const row = longRow(runs);
    expect(row.x).toBeCloseTo(236.45, 1);
    expect(Math.abs(row.end - (runOfText(runs, WORDS).x - GAP))).toBeLessThan(
      0.3,
    );
    const plain = await slotBook('folios: true', {
      facing: false,
      n: 3,
      row: LONG,
    });
    expect(snapshot(pages).slice(1)).toEqual(snapshot(plain.pages).slice(1));
  });
});
