// US-004 AC-11, AC-12 and US-018 AC-10 (#126) with the real compiler: the two
// invented books that needed a sixth layout round settle, in every setting
// AC-12 names; the PDF is the one of before; what must stay an error stays
// one. Source of truth: docs/user-stories/US-004-links-and-references.md.
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  compileBook,
  compileSource,
  convertBook,
  bookCompiler,
  BOOK_FONTS,
  disposeBookCompiler,
} from '../support/book';
import {
  FIRST_ROUND_LINES,
  beforeFirstRound,
  firstRoundBook,
  firstRoundOptions,
  type BookName,
} from '../support/first-round-links';
import {exportBook} from '../support/keep-last-check';
import {readPdfLinks, readPdfPages} from '../support/pdf';

afterAll(disposeBookCompiler);

const flat = (text: string): string => text.replace(/\s+/g, ' ');
const internal = (pdf: Uint8Array) =>
  readPdfLinks(pdf).filter((link) => link.target !== null);

const CASES: [BookName, boolean, boolean][] = (
  ['simple', 'deep'] as const
).flatMap((name) => [
  [name, true, true],
  [name, false, true],
  [name, true, false],
]);

/** The two books as the export converts them, their pictures beside them. */
async function sourceOf(name: BookName) {
  const options = firstRoundOptions();
  const result = await convertBook(firstRoundBook(name), options, {
    planFootnoteRepair: true,
  });
  const all = {...BOOK_IMAGES, ...options.images};
  return {
    typ: result.typ,
    files: Object.fromEntries(
      result.assets.map((use) => [use.to, all[use.from] as Uint8Array]),
    ),
  };
}

const settledOf = async (source: string, files: Record<string, Uint8Array>) => {
  const done = await bookCompiler().compile({
    file: 'main.typ',
    source,
    files,
    fonts: BOOK_FONTS,
  });
  if (!done.ok) throw new Error(done.error);
  return done.settled;
};

describe('US-004 AC-12 the invented books settle', () => {
  it.each(CASES)(
    'US-004 AC-12: %s, facing pages %s, page numbers in links %s: one compile, image fit kept, both warnings absent',
    async (name, facingPages, linkPageNumbers) => {
      const done = await exportBook(
        firstRoundBook(name),
        firstRoundOptions({facingPages, linkPageNumbers}),
      );
      expect(done.report).not.toContain('LAYOUT_NOT_SETTLED');
      expect(done.report).not.toContain('IMAGE_FIT_OFF');
      expect(done.typ).toContain('#let fit-flow');
      const text = done.pages.map((p) => flat(p.text)).join(' ');
      expect(text).not.toMatch(/p\.\s*00\)/);
      expect(/\(p\.\s*\d+\)/.test(text)).toBe(linkPageNumbers);
      expect(text).toContain('Orla Reed');
      expect(internal(done.pdf).length).toBeGreaterThan(0);
    },
    120_000,
  );

  it.each(['simple', 'deep'] as const)(
    'US-004 AC-12 control: %s does not settle without the rule and the placeholder, and does with them (the books still show #126)',
    async (name) => {
      const {typ, files} = await sourceOf(name);
      expect(typ).toContain(FIRST_ROUND_LINES);
      expect(await settledOf(beforeFirstRound(typ), files)).toBe(false);
      expect(await settledOf(typ, files)).toBe(true);
    },
    120_000,
  );

  it('US-004 AC-12: the same pages and the same links as before, 19 links in the deep book', async () => {
    const {typ, files} = await sourceOf('deep');
    const was = await compileSource(beforeFirstRound(typ), files);
    const now = await compileSource(typ, files);
    expect(readPdfPages(now)).toEqual(readPdfPages(was));
    expect(readPdfLinks(now)).toEqual(readPdfLinks(was));
    expect(readPdfLinks(now)).toHaveLength(19);
  }, 120_000);

  it('US-004 AC-12: the preview of the deep book settles', async () => {
    const {typ, files} = await sourceOf('deep');
    const vector = await bookCompiler().compileVector({
      file: 'main.typ',
      source: typ,
      files,
      fonts: BOOK_FONTS,
    });
    if (!vector.ok) throw new Error(vector.error);
    expect(vector.settled).toBe(true);
  }, 120_000);
});

describe('US-004 AC-11 what stays as it is', () => {
  const NOTE = [
    '# Lantern',
    'Body [One](#lantern) and [web](https://example.org).',
    '- [Two](#lantern)',
    '| A |\n| --- |\n| [Three](#lantern) |',
    '> [!note] T\n> [Four](#lantern)',
    'Text.[^1]',
    '[^1]: See [Five](#lantern).',
    '## See [Six](#lantern)',
  ].join('\n\n');

  it.each([true, false])(
    'US-004 AC-11: links in body, list, table, callout, footnote and heading print and jump as before (page numbers %s)',
    async (linkPageNumbers) => {
      const book = await compileBook(NOTE, {extra: {linkPageNumbers}});
      expect(book.typ).toContain(FIRST_ROUND_LINES);
      const was = await compileSource(beforeFirstRound(book.typ));
      expect(book.pages).toEqual(readPdfPages(was));
      expect(book.links).toEqual(readPdfLinks(was));
      const text = book.pages.map((p) => flat(p.text)).join(' ');
      for (const word of ['One', 'Two', 'Three', 'Four', 'Five', 'Six'])
        expect(text).toContain(word);
      expect(internal(book.pdf).length).toBeGreaterThanOrEqual(6);
    },
  );

  const doc = (body: string) => `${FIRST_ROUND_LINES}\n${body}`;

  it('US-004 AC-11: a link to a label that does not exist still stops the compile', async () => {
    await expect(
      compileSource(doc('= H\n#link(<nowhere>)[name]')),
    ).rejects.toThrow('label `<nowhere>` does not exist in the document');
  });

  it('US-004 AC-11: a label used twice still stops the compile', async () => {
    await expect(
      compileSource(doc('#link(<x>)[name]\n= X <x>\n= Y <x>')),
    ).rejects.toThrow('label `<x>` occurs multiple times in the document');
  });

  it.each([
    ['styles the link', '#show link: underline'],
    ['replaces the link', '#show link: it => text(red, it.body)'],
    ['sets a colour', '#show link: set text(blue)'],
  ])(
    "US-004 AC-11: a template's own link rule that %s gives the same page",
    async (_, rule) => {
      const body =
        'A #link(<x>)[name] #link("https://example.org")[web].\n= X <x>';
      const was = await compileSource(`${rule}\n${body}`);
      const now = await compileSource(`${rule}\n${doc(body)}`);
      expect(readPdfPages(now)).toEqual(readPdfPages(was));
      expect(readPdfLinks(now)).toEqual(readPdfLinks(was));
    },
  );
});
