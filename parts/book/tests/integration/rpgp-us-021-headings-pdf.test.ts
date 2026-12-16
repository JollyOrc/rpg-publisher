// RPG Publisher US-021 (#49, #75) AC-1 — heading ornaments and rules in the
// PDF: position against the undecorated book, rule width in a column, what
// stays free of ornaments, and headings near a page and column end.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  pageOf,
  type BookOptions,
} from '../support/book';
import {readPdfPaint} from '../support/pdf';

afterAll(disposeBookCompiler);

/** One compile takes about 0.3 s alone; a sweep is up to 16 of them. */
const HEAVY = {timeout: 120_000};
type PdfPaint = ReturnType<typeof readPdfPaint>[number][number];
const decor = (
  headings: Record<number, {ornament?: string; rule?: boolean}>,
  extra: Record<string, unknown> = {},
): BookOptions => ({extra: {decoration: {headings}, ...extra}});
const isRule = (p: PdfPaint): boolean =>
  p.bottom - p.top < 1 && p.right - p.left > 60;
const rules = (pdf: Uint8Array): PdfPaint[][] =>
  readPdfPaint(pdf).map((page) => page.filter(isRule));
const runOf = (book: Awaited<ReturnType<typeof compileBook>>, text: string) => {
  const run = book.pages
    .flatMap((page) => page.runs)
    .find((r) => r.text.includes(text));
  if (run === undefined) throw new Error(`no run "${text}"`);
  return run;
};

describe('RPG Publisher US-021 AC-1 headings in the PDF', HEAVY, () => {
  it('AC-1: levels 1 and 3 are decorated differently, level 2 is ordinary', async () => {
    const source =
      '# Harbour\n\nText.\n\n## Pier\n\nText.\n\n### Steps\n\nText.';
    const plain = await compileBook(source);
    const book = await compileBook(
      source,
      decor({1: {ornament: '◆'}, 3: {rule: true}}),
    );
    const text = book.pages[0]?.text ?? '';
    expect(text.match(/◆/gu)).toHaveLength(1);
    expect(text).toMatch(/Harbour\s*◆/u);
    const [rule, ...more] = rules(book.pdf)[0] ?? [];
    expect(more).toEqual([]);
    const steps = runOf(book, 'Steps');
    expect(rule!.top).toBeGreaterThan(steps.top);
    expect(rule!.top - steps.top).toBeLessThan(12);
    for (const name of ['Harbour', 'Pier', 'Steps']) {
      expect(runOf(book, name).x).toBeCloseTo(runOf(plain, name).x, 1);
      expect(runOf(book, name).top).toBeCloseTo(runOf(plain, name).top, 1);
    }
    expect(book.bookmarks).toEqual(plain.bookmarks);
  });

  it.each(['1.1', 'none', 'I.a'])(
    'AC-1: a long heading keeps its line breaks and indent (numbering %s)',
    async (headingNumbering) => {
      const source =
        '# The watch that came down from the harbour wall at night\n\nText.';
      const over = {headingNumbering};
      const plain = await compileBook(source, {over});
      const book = await compileBook(source, {
        over,
        ...decor({1: {ornament: '◆'}}),
      });
      expect(book.pages[0]?.text.match(/◆/gu)).toHaveLength(1);
      const at = (b: typeof plain) =>
        b.pages[0]!.runs.filter((r) => r.text.trim() !== '◆').map((r) => [
          Math.round(r.x),
          Math.round(r.top),
        ]);
      expect(new Set(at(book).map(String))).toEqual(
        new Set(at(plain).map(String)),
      );
    },
  );

  it('AC-1: contents, running header and links show the plain heading', async () => {
    const source =
      '# Harbour\n\nSee [[#Pier]].\n\n## Pier\n\n' + filler(24) + '\n';
    const toc = {toc: {depth: 2, title: 'Contents'}};
    const plain = await compileBook(source, {extra: toc});
    const book = await compileBook(
      source,
      decor({1: {ornament: '◆', rule: true}, 2: {ornament: '◆'}}, toc),
    );
    const all = book.pages.map((p) => `${p.text}\n${p.header}`).join('\n');
    expect(all.match(/◆/gu)).toHaveLength(2);
    expect(book.pages[pageOf(book.pages, 'Contents') - 1]?.text).not.toContain(
      '◆',
    );
    expect(book.bookmarks).toEqual(plain.bookmarks);
    expect(book.links.length).toBe(plain.links.length);
  });

  it('AC-1: in a column the rule is as wide as the column', async () => {
    const source = `# Harbour\n\n## Pier %% columns %%\n\n${filler(4)}\n\n### Steps\n\n${filler(4)}`;
    const book = await compileBook(source, {
      ...decor({2: {rule: true}, 3: {rule: true}}),
    });
    const [pier, steps] = rules(book.pdf).flat();
    const wide = pier!.right - pier!.left;
    const narrow = steps!.right - steps!.left;
    // A5 print: 113 mm of text, a gap of 5 mm, two columns of 54 mm.
    expect(wide).toBeCloseTo((113 / 25.4) * 72, 0);
    expect(narrow).toBeCloseTo((54 / 25.4) * 72, 0);
    expect(steps!.left).toBeGreaterThan(pier!.left - 1);
    expect(steps!.right).toBeLessThan(pier!.right + 1);
  });

  it.each([false, true])(
    'AC-1: heading, rule and first line stay together at every page position (columns=%s)',
    async (columns) => {
      let crossed = 0;
      let before: number | null = null;
      for (let n = 10; n < 26; n++) {
        const source = `# Harbour\n\n## Pier${columns ? ' %% columns %%' : ''}\n\n${filler(n)}\n\n### Steps\n\nOpeningLine of the steps.\n\n${filler(3, 'Tail')}`;
        const book = await compileBook(
          source,
          decor({3: {ornament: '◆', rule: true}}),
        );
        const at = pageOf(book.pages, 'Steps');
        expect(pageOf(book.pages, 'OpeningLine')).toBe(at);
        const painted = rules(book.pdf);
        expect(painted.flat()).toHaveLength(1);
        const rule = painted[at - 1]?.[0];
        const heading = runOf(book, 'Steps');
        const opening = runOf(book, 'OpeningLine');
        expect(rule).toBeDefined();
        expect(rule!.top).toBeGreaterThan(heading.top);
        expect(opening.top).toBeGreaterThan(rule!.top);
        if (before !== null && before !== at) crossed++;
        before = at;
      }
      // The sweep did cross a page edge (SCAR-023).
      expect(crossed).toBeGreaterThan(0);
    },
  );

  it('AC-1: a template keeps its own heading look when only a rule is added', async () => {
    const template =
      '#let template(doc) = { show heading.where(level: 1): it => block([TemplateHead #it.body]); doc }\n';
    const book = await compileBook('# Harbour\n\nText.', {
      over: {template: true, templateHook: true},
      files: {'template.typ': new TextEncoder().encode(template)},
      ...decor({1: {rule: true}}),
    });
    expect(book.pages[0]?.text).toContain('TemplateHead');
    expect(rules(book.pdf).flat()).toHaveLength(1);
  });
});
