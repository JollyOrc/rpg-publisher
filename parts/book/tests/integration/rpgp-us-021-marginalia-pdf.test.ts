// RPG Publisher US-021 (#49, #76) AC-2, AC-3 — chapter marginalia in the PDF:
// where it stands beside the folio, that the folio does not move, the pages
// that stay without it, and a chapter start near a page edge.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  isBlank,
  pageOf,
  type BookOptions,
  type CompiledBook,
} from '../support/book';
import {ENTRIES, entry} from '../support/entries';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';
import {png} from '../support/images';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

/** One compile takes about 0.3 s alone; the sweep is 32 of them. */
const HEAVY = {timeout: 120_000};
const mark = (value: string): string => `%% chapter-marginalia: ${value} %%`;
const withoutMarks = (source: string): string =>
  source.replace(/%% chapter-marginalia:.*?%%\n\n/g, '');
const footers = (book: CompiledBook): string[] =>
  book.pages.map((page) => page.footer);
const folioOf = (page: CompiledBook['pages'][number], text: string) => {
  const run = page.footerRuns.find((r) => r.text.trim() === text);
  if (run === undefined) throw new Error(`no folio "${text}"`);
  return run;
};

describe('RPG Publisher US-021 marginalia in the PDF', HEAVY, () => {
  it.each([true, false])(
    'AC-3: the folio keeps its place and size, the marginalia stands beside it (facing=%s)',
    async (facingPages) => {
      // ◆ comes from another font than the folio: it must not move the row.
      const source = `# Harbour\n\n${mark('Watch ◆')}\n\n${filler(45)}`;
      const plain = await compileBook(withoutMarks(source), {facingPages});
      const book = await compileBook(source, {facingPages});
      expect(book.pages.length).toBeGreaterThan(2);
      expect(book.pages).toHaveLength(plain.pages.length);
      for (const [index, page] of book.pages.entries()) {
        const folio = folioOf(page, String(index + 1));
        expect(folio).toEqual(folioOf(plain.pages[index]!, String(index + 1)));
        expect(page.text).toBe(plain.pages[index]?.text);
        const watch = page.footerRuns.find((r) => r.text.includes('Watch'));
        expect(watch!.top).toBeCloseTo(folio.top, 1);
        expect(watch!.size).toBeCloseTo(folio.size, 1);
        const left = !facingPages || (index + 1) % 2 === 0;
        const gap = watch!.x - folio.x;
        if (left) {
          expect(gap).toBeGreaterThan(8);
          expect(gap).toBeLessThan(25);
        } else {
          expect(gap).toBeLessThan(-30);
          expect(gap).toBeGreaterThan(-70);
          expect(page.footer).toMatch(/Watch.*◆.*\d/u);
        }
      }
    },
  );

  it('AC-3: no marginalia on the page of a placed picture', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('Watch')}\n\nBefore.\n\n![[wide.png|page]]\n\nAfter.\n\n${filler(16)}`,
    );
    const picture = pages.findIndex((page) => page.hasImage);
    expect(picture).toBeGreaterThan(-1);
    expect(pages[picture]?.footer).toBe('');
    for (const [index, page] of pages.entries())
      if (index !== picture) expect(page.footer).toContain('Watch');
  });

  const IMPRINT = `# Imprint\n\n${mark('ImprintMark')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('Watch')}\n\nText.`;
  it.each([
    [false, ['', 'Watch']],
    [true, ['ImprintMark', 'Watch']],
  ])(
    'AC-3: front matter has marginalia only with page numbers (roman=%s)',
    async (romanFrontMatter, expected) => {
      const {pages} = await compileBook(IMPRINT, {
        extra: {
          headingRules: {Imprint: 'colophon'},
          book: {romanFrontMatter},
        },
      });
      const front = pages[pageOf(pages, 'Printed by') - 1]!;
      const first = pages[pageOf(pages, 'Text.') - 1]!;
      if (expected[0] === '') expect(front.footer).toBe('');
      else expect(front.footer).toContain(expected[0]);
      expect(first.footer).toContain(expected[1]);
    },
  );

  it('AC-3: a blank page before a chapter keeps only its folio', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('Watch')}\n\nText.\n\n# Pier\n\n${mark('PierMark')}\n\nText.`,
      {extra: {breakBefore: {h1: 'right', 1: 'right'}}},
    );
    const blank = pages.findIndex((page, i) => i > 0 && isBlank(page));
    expect(blank).toBe(1);
    expect(pages.map((page) => page.footer.trim())[blank]).toBe('2');
    expect(pages[0]?.footer).toContain('Watch');
    expect(pages[2]?.footer).toContain('PierMark');
  });

  it('AC-3: padding pages and contents inside the book carry no chapter mark', async () => {
    const padded = await compileBook(`# Harbour\n\n${mark('Watch')}\n\nText.`, {
      extra: {book: {signature: 4}},
    });
    expect(padded.pages).toHaveLength(4);
    expect(footers(padded).map((f) => f.includes('Watch'))).toEqual([
      true,
      false,
      false,
      false,
    ]);
    const listed = await compileBook(
      `# Harbour\n\n${mark('Watch')}\n\nText.\n\n# Pier\n\n${mark('PierMark')}\n\nText.`,
      {
        extra: {
          toc: {
            depth: 1,
            title: 'Contents',
            heading: 'Pier',
            position: 'before',
          },
        },
      },
    );
    const at = pageOf(listed.pages, 'Contents') - 1;
    expect(listed.pages[at]?.footer).not.toMatch(/Watch|PierMark/);
    expect(listed.pages[at + 1]?.footer).toContain('PierMark');
  });

  it('AC-3: a creature chapter has it on its pages, not on blank and picture pages', async () => {
    const creature = (name: string, yaml: string[]): string =>
      entry(
        `### ${name}`,
        ['might: 4', ...yaml],
        [
          'Fen hares are quick and shy. They live in reed beds and flee at once.',
        ],
      );
    const {pages, places} = await compileEntries(
      `# Menagerie\n\n${mark('Beasts')}\n\nIntro.\n\n${creature('Bog Wight', [
        'layout: full-image',
        'illustration: "![](assets/e-wide.png)"',
      ])}\n\n${creature('Fen Hare', ['layout: page-text'])}`,
      {
        over: {
          headingRules: {Menagerie: 'entries'},
          entries: {...ENTRIES, fullImageHeader: true},
        },
        images: {'Sample/assets/e-wide.png': png(300, 200)},
        book: {facingPages: true},
      },
    );
    const pageOfEntry = (name: string): number =>
      places.find((x) => x.heading === name)!.page;
    const picture = pages[pageOfEntry('Bog Wight')]!;
    expect(picture.hasImage).toBe(true);
    expect(picture.footer.trim()).toMatch(/^\d+$/);
    expect(pages[0]?.footer).toContain('Beasts');
    for (const name of ['Bog Wight', 'Fen Hare'])
      expect(pages[pageOfEntry(name) - 1]?.footer).toContain('Beasts');
    for (const page of pages.filter(isBlank))
      expect(page.footer).not.toContain('Beasts');
  });

  it('AC-2: back notes with a hidden heading end the last chapter', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('Watch')}\n\nText.\n\n# Notes\n\nThanks to all.`,
      {extra: {headingRules: {Notes: 'back-notes'}}},
    );
    expect(pages[0]?.footer).toContain('Watch');
    expect(pages[pageOf(pages, 'Thanks') - 1]?.footer).not.toContain('Watch');
  });

  it('AC-2: the declaration is literal text, in a section with columns too', async () => {
    const value = '*Watch* #3 [pier] $5 "tide" a_b';
    const {pages} = await compileBook(
      `# Harbour %% columns %%\n\n${mark(value)}\n\n${filler(30)}`,
    );
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(page.footer.replace(/[“”]/g, '"')).toContain(value);
      expect(page.text).not.toContain('pier');
    }
  });

  it.each([false, true])(
    'AC-2: the footer names the right chapter at every position of its start (broken rule=%s)',
    async (rule) => {
      const options: BookOptions = rule
        ? {extra: {decoration: {headings: {1: {ornament: '◆', rule: true}}}}}
        : {};
      const starts = new Set<number>();
      for (let n = 8; n < 24; n++) {
        const source = `# Harbour\n\n${mark('WatchMark')}\n\n${filler(n)}\n\n# Pier\n\n${mark('PierMark')}\n\nOpeningLine of the pier.\n\n${filler(12, 'Tail')}`;
        const {pages} = await compileBook(source, options);
        const at = pageOf(pages, 'OpeningLine');
        expect(pages[at - 1]?.text).toContain('Pier');
        starts.add(at);
        for (const [index, page] of pages.entries()) {
          const own = index + 1 < at ? 'WatchMark' : 'PierMark';
          const other = index + 1 < at ? 'PierMark' : 'WatchMark';
          expect(page.footer, `n=${n} page ${index + 1}`).toContain(own);
          expect(page.footer).not.toContain(other);
        }
      }
      // The start did cross a page edge (SCAR-023).
      expect(starts.size).toBeGreaterThan(1);
    },
  );

  it('AC-2: the marks do not move the body at a page edge', async () => {
    for (let n = 12; n < 20; n++) {
      const source = `# Harbour\n\n${mark('WatchMark')}\n\n${filler(n)}\n\n# Pier\n\n${mark('PierMark')}\n\nOpeningLine.\n\n${filler(3, 'Tail')}`;
      const plain = await compileBook(withoutMarks(source));
      const book = await compileBook(source);
      expect(book.pages.map((p) => p.runs)).toEqual(
        plain.pages.map((p) => p.runs),
      );
    }
  });
});
