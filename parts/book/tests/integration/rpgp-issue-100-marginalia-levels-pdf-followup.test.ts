// RPG Publisher US-021 (#49, #100) AC-9 — the G3 follow-up of the PDF tests
// (findings F4 to F9, F11, F13, F14 of the G3 review): the reader checked on
// known pages, the page-edge sweep at levels 2 and 3, blank and picture pages,
// the part starts, the glossary, one report per declaration, pictures, the
// running header, composed books, and the repair of a stranded heading. Red
// until #100 is implemented; the controls pass today. Invented text only
// (SCAR-035); generous timeouts (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  FURNITURE_ON,
  isBlank,
  pageOf,
  type BookOptions,
  type CompiledBook,
} from '../support/book';
import {ENTRIES} from '../support/entries';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';
import {mark} from '../support/rpgp-issue-100';
import {
  body,
  book,
  expectFooters,
  footerOf,
  footerText,
  HEAVY,
  ignoredOf,
  PAGES,
  SIDES,
  type Section,
} from '../support/rpgp-issue-100-pdf';
import {
  FACING,
  lineOf,
  lines,
  pageOf as pageOf104,
  plain,
  SENTENCE,
  signature,
  SINGLE,
} from '../support/rpgp-issue-104';
import {exportBook} from '../support/rpgp-us-018';
import {disposeWorld, worldFacts} from '../support/settle';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);
afterAll(disposeWorld);

const withoutMarks = (source: string): string =>
  source.replace(/%% chapter-marginalia:.*?%%\n\n/g, '');
const NUMBERLESS = {headingNumbering: 'none'} as const;
const picture = (page: CompiledBook['pages'][number]): number =>
  page.footerImages.length;

describe(
  'RPG Publisher US-021 AC-9 the footer reader, on known pages (F4, SCAR-028; controls, pass today)',
  HEAVY,
  () => {
    it('reads the text beside the folio, and nothing where there is none, and both pages have their folio', async () => {
      const {pages} = await compileBook(
        `# A\n\n${mark('Watch ◆')}\n\n${body('A')}\n\n# B\n\n${mark('')}\n\n${body('B')}\n\n# C\n\n${body('C')}`,
        {extra: {breakBefore: PAGES}},
      );
      expect(footerOf(pages, 'A')).toBe('Watch ◆');
      expect(footerOf(pages, 'B')).toBe('');
      expect(footerOf(pages, 'C')).toBe('');
      for (const page of pages) expect(page.footer).toMatch(/\d/);
    });

    it('refuses a page without a folio, so that a footer that failed to print never reads as nothing', async () => {
      const {pages} = await compileBook(
        `# A\n\n${mark('Watch')}\n\n${body('A')}`,
        {furniture: null},
      );
      expect(pages[0]!.footer).toBe('');
      expect(() => footerOf(pages, 'A')).toThrow(/folio/);
      expect(() => footerText(pages[0]!)).toThrow(/folio/);
    });

    it('refuses a name that is on no page', async () => {
      const {pages} = await compileBook(`# A\n\n${body('A')}`);
      expect(() => footerOf(pages, 'Nowhere')).toThrow(/exists/);
    });

    it('reads a roman folio beside the text, and refuses a footer with none', async () => {
      const {pages} = await compileBook(
        `# Imprint\n\n${mark('Printer')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('Watch')}\n\n${body('Harbour')}`,
        {
          extra: {
            headingRules: {Imprint: 'colophon'},
            book: {romanFrontMatter: true},
          },
        },
      );
      const front = pages[pageOf(pages, 'Printed by') - 1]!;
      expect(footerText(front, 'front', true)).toBe('Printer');
      expect(() =>
        footerText(pages[pageOf(pages, body('Harbour')) - 1]!, 'main', true),
      ).toThrow(/roman folio/);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 the page edge at levels 2 and 3 (%s pages, F5)',
  HEAVY,
  (_, options) => {
    // `Harbour` runs for `n` lines (the page edge is between 23 and 24), then `Quay` starts with a declaration
    // and `OpeningLine.`; n moves the start of `Quay` over the foot of the page.
    const sweep =
      (hashes: string, source: (n: number) => string, steps: number) =>
      async (rule: boolean) => {
        const starts = new Set<number>();
        const extra = {
          ...options.extra,
          breakBefore: rule
            ? {h1: 'page', [hashes === '##' ? 'h2' : 'h3']: 'page'}
            : {},
        };
        const opts: BookOptions = {
          ...options,
          over: NUMBERLESS,
          extra,
        };
        for (let n = 19; n < 29; n += steps) {
          const marked = await compileBook(source(n), opts);
          const bare = await compileBook(withoutMarks(source(n)), opts);
          // The marks do not move a line of the body (AC-3).
          expect(
            marked.pages.map((p) => p.runs),
            `n=${n}: the body`,
          ).toEqual(bare.pages.map((p) => p.runs));
          const at = pageOf(marked.pages, 'OpeningLine.');
          expect(
            marked.pages[at - 1]?.text,
            `n=${n}: Quay starts here`,
          ).toContain('Quay');
          starts.add(at);
          // The page's footer follows the section that starts on it.
          for (const [index, page] of marked.pages.entries())
            expect(
              footerText(page, `n=${n} page ${index + 1}`),
              `n=${n} page ${index + 1}`,
            ).toBe(index + 1 < at ? 'WatchMark' : 'QuayMark');
          const facts = await worldFacts(
            marked.typ,
            Object.fromEntries(
              marked.result.assets.map((u) => [u.to, BOOK_IMAGES[u.from]!]),
            ),
          );
          expect(facts.settled, `n=${n}: the layout settles`).toBe(true);
        }
        return starts;
      };

    it.each([
      ['level 2', '##'],
      ['level 3', '###'],
    ])(
      '%s: the marks do not move the body, and the footer follows the section that starts on the page',
      async (_name, hashes) => {
        const run = sweep(
          hashes,
          (n) =>
            `# Harbour\n\n${mark('WatchMark')}\n\n${lines(n)}\n\n${hashes} Quay\n\n${mark('QuayMark')}\n\nOpeningLine.\n\n${filler(3, 'Tail')}`,
          1,
        );
        const starts = await run(false);
        // The start did cross a page edge (SCAR-021, SCAR-023).
        expect(starts.size).toBeGreaterThan(1);
      },
    );

    it.each([
      ['level 2', '##'],
      ['level 3', '###'],
    ])(
      '%s with a page break before it: the same, the heading always on a fresh page',
      async (_name, hashes) => {
        const run = sweep(
          hashes,
          (n) =>
            `# Harbour\n\n${mark('WatchMark')}\n\n${lines(n)}\n\n${hashes} Quay\n\n${mark('QuayMark')}\n\nOpeningLine.\n\n${filler(3, 'Tail')}`,
          3,
        );
        await run(true);
      },
    );
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 blank pages, picture pages, part starts (%s pages, F6)',
  HEAVY,
  (_, options) => {
    it('a blank page that a break before an H2 adds keeps only its folio, and the sections around it read their own text', async () => {
      const facing = options.facingPages === true;
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
          [2, 'Magic', 'Rune'],
          [3, 'Ranged'],
        ]),
        {
          ...options,
          extra: {breakBefore: {h1: 'page', h2: 'right', h3: 'page'}},
        },
      );
      const blanks = pages.flatMap((p, i) => (i > 0 && isBlank(p) ? [i] : []));
      // The case occurs on facing pages (SCAR-021); a single page has none.
      expect(blanks.length > 0, 'a blank page is added').toBe(facing);
      for (const i of blanks)
        expect(footerText(pages[i]!, `blank page ${i + 1}`)).toBe('');
      expectFooters(pages, {
        Rules: 'Watch',
        Combat: 'Bow',
        Magic: 'Rune',
        Ranged: 'Rune',
      });
    });

    it('the pages of a creature chapter at level 2: its entries read the chapter’s or their own text, the picture page none', async () => {
      const creature = (name: string, yaml: string[], text?: string): string =>
        `### ${name}\n\n${text === undefined ? '' : `${mark(text)}\n\n`}\`\`\`o2t-entry\nmight: 4\n${yaml.join('\n')}\n\`\`\`\nFen hares are quick and shy. They live in reed beds and flee at once.`;
      const {pages, places} = await compileEntries(
        `# Book\n\n${mark('Watch')}\n\nIntro.\n\n## Menagerie\n\n${mark('Beasts')}\n\nIntro.\n\n${creature(
          'Bog Wight',
          ['layout: full-image', 'illustration: "![](assets/e-wide.png)"'],
        )}\n\n${creature('Fen Hare', ['layout: page-text'], 'HareMark')}\n\n${creature('Dune Cat', ['layout: page-text'])}`,
        {
          over: {
            headingRules: {Menagerie: 'entries'},
            entries: {...ENTRIES, fullImageHeader: true},
          },
          images: {'Sample/assets/e-wide.png': png(300, 200)},
          book: {facingPages: options.facingPages === true},
        },
      );
      const at = (name: string): number =>
        places.find((x) => x.heading === name)!.page;
      const wight = at('Bog Wight');
      expect(pages[wight]!.hasImage, 'the picture page').toBe(true);
      expect(footerText(pages[wight]!, 'the picture page')).toBe('');
      expect(footerText(pages[wight - 1]!, 'the first page of Bog Wight')).toBe(
        'Beasts',
      );
      expect(footerText(pages[at('Fen Hare') - 1]!)).toBe('HareMark');
      // The unmarked sibling after Fen Hare returns to the chapter's text.
      expect(footerText(pages[at('Dune Cat') - 1]!)).toBe('Beasts');
      for (const [i, page] of pages.entries())
        if (isBlank(page))
          expect(footerText(page, `blank ${i + 1}`), 'blank page').toBe('');
    });

    it('back notes that start at an H2 end the sections before them, and what comes after resolves afresh', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
          [2, 'Notes'],
          [3, 'Thanks'],
        ]),
        {
          ...options,
          extra: {...options.extra, headingRules: {Notes: 'back-notes'}},
        },
      );
      expectFooters(pages, {Rules: 'Watch', Combat: 'Bow', Notes: ''});
      // A sub-heading inside the part reads nothing of the sections before.
      expect(footerOf(pages, 'Thanks')).toBe('');
    });

    it.each([
      [2, 'Combat'],
      [3, 'Ranged'],
    ])(
      'the padding after a last section of level %i shows nothing of it',
      async (level, name) => {
        const {pages} = await compileBook(
          book([
            [1, 'Rules', 'Watch'],
            ...(level === 3 ? ([[2, 'Combat', 'Bow']] as Section[]) : []),
            [level, name, 'Rune'],
          ]),
          {...options, extra: {...options.extra, book: {signature: 8}}},
        );
        expectFooters(pages, {Rules: 'Watch', [name]: 'Rune'});
        const last = pageOf(pages, body(name));
        expect(pages.length, 'there is padding').toBeGreaterThan(last);
        for (const [i, page] of pages.slice(last).entries())
          expect(footerText(page, `padding ${last + i + 1}`)).toBe('');
      },
    );

    it('the contents inside the book end the section before it, and the next section starts afresh', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
          [1, 'Pier'],
          [2, 'Quay', 'QuayMark'],
          [2, 'Mole'],
        ]),
        {
          ...options,
          extra: {
            ...options.extra,
            toc: {
              depth: 1,
              title: 'Contents',
              heading: 'Pier',
              position: 'before',
            },
          },
        },
      );
      const at = pageOf(pages, 'Contents');
      expect(at, 'the contents page exists').toBeGreaterThan(0);
      expect(footerText(pages[at - 1]!, 'the contents page')).toBe('');
      // Pier declares nothing: not the stale Bow of the section before.
      expectFooters(pages, {
        Combat: 'Bow',
        Pier: '',
        Quay: 'QuayMark',
        Mole: '',
      });
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 the glossary at levels 2 and 3, run-in terms (%s pages, F7)',
  HEAVY,
  (_, options) => {
    const glossary: BookOptions = {
      ...options,
      extra: {breakBefore: {h1: 'page', h2: 'page', h3: 'page'}},
    };
    const long = (name: string, paragraphs = 36): string =>
      `Body${name}. ${filler(paragraphs, name).replace(/\n\n/g, ' ')}`;
    const entries = (...terms: [string, string][]): string =>
      `\`\`\`o2t-glossary-entries\n${terms
        .map(([term, text]) => JSON.stringify({term, file: `${term}.md`, text}))
        .join('\n')}\n\`\`\`\n`;
    const at = (
      pages: CompiledBook['pages'],
      name: string,
      offset = 0,
    ): string => {
      const page = pageOf(pages, `Body${name}.`);
      expect(page, `the page of ${name}`).toBeGreaterThan(0);
      return footerText(pages[page - 1 + offset]!, `the page of ${name}`);
    };

    it.each([
      [1, '#', '##'],
      [2, '##', '###'],
    ])(
      'a glossary at level %i: a run-in term that declares shows its text where the term starts and on the page its paragraph runs over to; the next term returns',
      async (_, top, sub) => {
        const source = [
          `# Lore\n\n${mark('Lore')}\n\n${body('Lore')}`,
          `${top} Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
          `${sub} Anchor\n\n${mark('Own')}\n\n${long('Anchor')}`,
          `${sub} Tidal\n\n${long('Tidal')}`,
          `${sub} Zephyr\n\n${mark('Last')}\n\n${long('Zephyr')}`,
          `${sub} Quiet\n\n${mark('')}\n\n${long('Quiet')}`,
        ].join('\n\n');
        const {pages, result} = await compileBook(source, glossary);
        expect(result.warnings.map((w) => w.code)).not.toContain(
          'GLOSSARY_NO_SECTION',
        );
        const starts = ['Glossary', 'Anchor', 'Tidal', 'Zephyr', 'Quiet'].map(
          (n) => pageOf(pages, `Body${n}.`),
        );
        expect(starts.every((n) => n > 0)).toBe(true);
        expect(starts, 'in this order, one page apart at least').toEqual(
          [...starts].sort((a, b) => a - b),
        );
        expect(new Set(starts).size).toBe(5);
        expect({
          Glossary: at(pages, 'Glossary'),
          Anchor: at(pages, 'Anchor'),
          Tidal: at(pages, 'Tidal'),
          Zephyr: at(pages, 'Zephyr'),
          Quiet: at(pages, 'Quiet'),
        }).toEqual({
          Glossary: 'Words',
          Anchor: 'Own',
          Tidal: 'Words',
          Zephyr: 'Last',
          Quiet: '',
        });
        // A paragraph of a page and a half: the page it runs over to too.
        expect(
          starts[2]! - starts[1]!,
          'Anchor runs over a page',
        ).toBeGreaterThan(1);
        expect(
          footerText(pages[starts[1]!]!, 'the second page of Anchor'),
        ).toBe('Own');
      },
    );

    it('assembled entries at level 3 inherit the glossary’s text, between hand-written terms that declare', async () => {
      const source = [
        `# Lore\n\n${mark('Lore')}\n\n${body('Lore')}`,
        `## Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
        `### Anchor\n\n${mark('Own')}\n\n${long('Anchor')}`,
        `### Zephyr\n\n${mark('Last')}\n\n${long('Zephyr')}`,
        entries(['Gambit', long('Gambit')], ['Eclat', long('Eclat')]),
      ].join('\n\n');
      const {pages, result} = await compileBook(source, glossary);
      expect(result.warnings.map((w) => w.code)).not.toContain(
        'GLOSSARY_NO_SECTION',
      );
      expect({
        Anchor: at(pages, 'Anchor'),
        Eclat: at(pages, 'Eclat'),
        Gambit: at(pages, 'Gambit'),
        Zephyr: at(pages, 'Zephyr'),
      }).toEqual({
        Anchor: 'Own',
        Eclat: 'Words',
        Gambit: 'Words',
        Zephyr: 'Last',
      });
      expect(ignoredOf(result.warnings)).toEqual([]);
    });

    it('a lone term (no paragraph) and a heading inside a term declare too, on the page where they start', async () => {
      const source = [
        `# Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
        // Glossary terms take no page break: each text is long enough that
        // the next term starts on a later page.
        `## Lone\n\n${mark('Own')}\n\n- ${long('Lone')}`,
        `## Anchor\n\n${long('Anchor')}`,
        `### Detail\n\n${mark('Det')}\n\n${long('Detail')}`,
        `## Tidal\n\n${body('Tidal')} Another.`,
      ].join('\n\n');
      const {pages, result} = await compileBook(source, glossary);
      expect(ignoredOf(result.warnings)).toEqual([]);
      expect({
        Glossary: at(pages, 'Glossary'),
        Lone: at(pages, 'Lone'),
        Detail: at(pages, 'Detail'),
        Tidal: at(pages, 'Tidal'),
      }).toEqual({
        Glossary: 'Words',
        Lone: 'Own',
        Detail: 'Det',
        Tidal: 'Words',
      });
    });

    it.each([
      ['(', '(Paren) '],
      ['[', '[Bracket] '],
      ['=', '= equals '],
      ['#', '#tag '],
      ['@', '@at '],
      ['/', '/ slash '],
    ])(
      'a run-in paragraph that starts with %s keeps its text and the term its mark',
      async (_, start) => {
        const source = [
          `# Glossary\n\n${mark('Words')}\n\n${body('Glossary')}`,
          `## Term\n\n${mark('Own')}\n\n${start}${body('Term')} More words follow.`,
        ].join('\n\n');
        const {pages, result} = await compileBook(source, glossary);
        expect(ignoredOf(result.warnings)).toEqual([]);
        const page = pageOf(pages, body('Term'));
        expect(page, 'the term is printed').toBeGreaterThan(0);
        const text = pages[page - 1]!.text.replace(/\s+/g, ' ');
        expect(text).toContain(start.trim().replace(/\s+/g, ' '));
        expect(footerText(pages[page - 1]!)).toBe('Own');
      },
    );
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 one report per declaration, in the export (%s pages, F8)',
  HEAVY,
  (_, options) => {
    it('a row that is shrunk over several sections and pages is reported once per declaration, and a missing picture once', async () => {
      const long = 'harbour '.repeat(30);
      const other = 'pier '.repeat(30);
      const source = [
        `# Harbour\n\n${mark(`${long}![[gone.png]]`)}\n\n${filler(30)}`,
        `## Pier\n\n${mark(other)}\n\n${filler(30)}`,
        `## Quay\n\n${filler(30)}`,
        `### Slip\n\n${filler(10)}`,
        `# Fog\n\nText.`,
      ].join('\n\n');
      const out = await exportBook(source, options);
      expect(out.pages.length, 'several pages').toBeGreaterThan(5);
      const missing = [
        ...out.report.matchAll(/ASSET_MISSING \|[^\n]*\| (\d+) \|/g),
      ].map((m) => Number(m[1]));
      expect(missing).toEqual([lineOf(source, long)]);
      const rows = [
        ...out.report.matchAll(/MARGINALIA_SMALL \| The[^\n]*\| (\d+) \|/g),
      ].map((m) => Number(m[1]));
      expect(rows, 'one row for each of the two declarations').toEqual([
        lineOf(source, long),
        lineOf(source, other),
      ]);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 pictures at levels 2 and 3 (%s pages, F9)',
  HEAVY,
  (_, options) => {
    const PICTURES = [
      '# Rules',
      mark('Watch'),
      body('Rules'),
      '## Combat',
      mark('Bow ![](assets/map.png)'),
      body('Combat'),
      '### Slip',
      mark('Rune ![[wide.png]]'),
      body('Slip'),
      '## Quay',
      body('Quay'),
      '# Fog',
      body('Fog'),
    ].join('\n\n');
    const COUNTS = {Rules: 0, Combat: 1, Slip: 1, Quay: 0, Fog: 0};
    const counts = (pages: CompiledBook['pages']) =>
      Object.fromEntries(
        Object.keys(COUNTS).map((n) => [
          n,
          picture(pages[pageOf(pages, body(n)) - 1]!),
        ]),
      );

    it('control: the picture of a level-1 declaration is drawn in its footer, and not on a page without one (reader check)', async () => {
      const {pages} = await compileBook(
        `# Rules\n\n${mark('Bow ![](assets/map.png)')}\n\n${body('Rules')}\n\n# Fog\n\n${mark('')}\n\n${body('Fog')}`,
        options,
      );
      expect(picture(pages[pageOf(pages, body('Rules')) - 1]!)).toBe(1);
      expect(picture(pages[pageOf(pages, body('Fog')) - 1]!)).toBe(0);
    });

    it('is drawn on the pages of its section and copied once, in the book', async () => {
      const {pages, result} = await compileBook(PICTURES, options);
      expect(counts(pages)).toEqual(COUNTS);
      expect(result.assets.map((a) => a.from).sort()).toEqual([
        'Sample/assets/map.png',
        'Sample/assets/wide.png',
      ]);
      expect(ignoredOf(result.warnings)).toEqual([]);
    });

    it('is in the export, and the exported folder compiled again draws it the same', async () => {
      const out = await exportBook(PICTURES, options);
      expect(counts(out.pages)).toEqual(COUNTS);
      expect(Object.keys(out.files)).toHaveLength(2);
      for (const file of Object.keys(out.files))
        expect(out.typ).toContain(`#o2t-marginalia-image("${file}")`);
      const again = readPdfPages(await compileSource(out.typ, out.files));
      expect(counts(again)).toEqual(COUNTS);
      expect(out.report).not.toContain('MARGINALIA_IGNORED');
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 the running header and the contents are not touched by declarations at levels 2 and 3 (%s pages, F11; controls, pass today)',
  HEAVY,
  (_, options) => {
    const SOURCE = book([
      [1, 'Rules', 'Watch'],
      [2, 'Combat', 'Bow'],
      [3, 'Ranged', 'Rune'],
      [3, 'Melee'],
      [2, 'Magic'],
      [1, 'Bestiary'],
    ]);

    it.each([1, 2, 3])(
      'with runningHeaderLevel %i the header text and the page text of each page are those of the book without declarations',
      async (headerLevel) => {
        const furniture = {
          ...FURNITURE_ON,
          runningHeader: true,
          runningHeaderLevel: headerLevel,
        };
        const marked = await compileBook(SOURCE, {...options, furniture});
        const bare = await compileBook(withoutMarks(SOURCE), {
          ...options,
          furniture,
        });
        expect(marked.pages).toHaveLength(bare.pages.length);
        expect(marked.pages.map((p) => p.header)).toEqual(
          bare.pages.map((p) => p.header),
        );
        expect(marked.pages.map((p) => p.text)).toEqual(
          bare.pages.map((p) => p.text),
        );
        // The reader reads a header (SCAR-023): not all pages are without one.
        expect(marked.pages.some((p) => p.header.trim() !== '')).toBe(true);
      },
    );

    it('with the contents at depth 3: the contents page, the page text and the bookmarks are those of the book without declarations', async () => {
      const toc = {
        depth: 3,
        title: 'Contents',
        heading: 'Rules',
        position: 'before',
      };
      const marked = await compileBook(SOURCE, {
        ...options,
        extra: {...options.extra, toc},
      });
      const bare = await compileBook(withoutMarks(SOURCE), {
        ...options,
        extra: {...options.extra, toc},
      });
      const page = pageOf(marked.pages, 'Contents');
      expect(page, 'the contents page exists').toBeGreaterThan(0);
      expect(marked.pages[page - 1]!.text).toContain('Melee');
      expect(marked.pages.map((p) => p.text)).toEqual(
        bare.pages.map((p) => p.text),
      );
      expect(marked.bookmarks).toEqual(bare.bookmarks);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 composed books (%s pages, F13)',
  HEAVY,
  (_, options) => {
    it('a skipped level: an H3 under an H1 inherits and declares, the next H2 returns to the H1', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Harbour', 'Watch'],
          [3, 'Slip'],
          [3, 'Steps', 'Bow'],
          [2, 'Quay'],
          [1, 'Fog'],
        ]),
        options,
      );
      expectFooters(pages, {
        Harbour: 'Watch',
        Slip: 'Watch',
        Steps: 'Bow',
        Quay: 'Watch',
        Fog: '',
      });
    });

    it.each([
      [2, 2, 3],
      [3, 3, 4],
    ])(
      'a book that starts at level %i, with no H1 above: the declaration works, a sibling is clear',
      async (top, _a, sub) => {
        const {pages, result} = await compileBook(
          book([
            [top, 'Harbour', 'Watch'],
            [sub, 'Slip'],
            [top, 'Quay'],
          ]),
          options,
        );
        expectFooters(pages, {Harbour: 'Watch', Slip: 'Watch', Quay: ''});
        expect(ignoredOf(result.warnings)).toEqual([]);
      },
    );

    it('a book that starts at level 2 or 3 with no declaration anywhere prints no marginalia and no page differs from its twin', async () => {
      for (const top of [2, 3]) {
        const source = book([
          [top, 'Harbour'],
          [top, 'Quay'],
        ]);
        const {pages, typ} = await compileBook(source, options);
        expect(typ).not.toContain('<o2t-marginalia>)');
        expectFooters(pages, {Harbour: '', Quay: ''});
      }
    });

    it('front matter with roman folios: a colophon at level 2 has its own text, the property of the note goes to the first heading after it', async () => {
      const source = `---\nchapter-marginalia: Prop\n---\n## Imprint\n\n${mark('Printer')}\n\nPrinted by nobody.\n\n## Harbour\n\n${body('Harbour')}\n\n## Quay\n\n${mark('Quay')}\n\n${body('Quay')}`;
      const {pages, result} = await compileBook(source, {
        ...options,
        extra: {
          ...options.extra,
          headingRules: {Imprint: 'colophon'},
          book: {romanFrontMatter: true},
        },
      });
      const front = pages[pageOf(pages, 'Printed by') - 1]!;
      expect(footerText(front, 'the front matter', true)).toBe('Printer');
      expectFooters(pages, {Harbour: 'Prop', Quay: 'Quay'});
      expect(ignoredOf(result.warnings)).toEqual([]);
    });

    it('folios off: declarations at levels 2 and 3 print nothing, copy nothing, and the pages are those of the book without them', async () => {
      const source = [
        '# Rules',
        body('Rules'),
        '## Combat',
        mark('Bow ![](assets/map.png)'),
        body('Combat'),
        '### Slip',
        mark('Rune'),
        body('Slip'),
      ].join('\n\n');
      const opts = {...options, furniture: null};
      const marked = await compileBook(source, opts);
      const bare = await compileBook(withoutMarks(source), opts);
      expect(marked.pages.map((p) => p.text)).toEqual(
        bare.pages.map((p) => p.text),
      );
      expect(
        marked.pages.every((p) => p.footer === '' && !p.text.includes('Bow')),
      ).toBe(true);
      expect(marked.result.assets).toHaveLength(0);
      expect(marked.typ).not.toContain('marginalia');
    });
  },
);

describe(
  'RPG Publisher US-021 AC-9 text at the edge of a declaration, printed as written (F13 iii, SCAR-001)',
  HEAVY,
  () => {
    const EDGE: [string, string][] = [
      ['Dash', '- x'],
      ['Equals', '= y'],
      ['Hash', '#z'],
      ['Star', '*b*'],
      ['At', '@c'],
      ['Plus', '+ d'],
      ['Slash', '/ e'],
      ['Slosh', 'end \\'],
    ];
    const make = (level: number): string =>
      EDGE.map(
        ([name, value]) =>
          `${'#'.repeat(level)} ${name}\n\n${mark(value)}\n\n${body(name)}`,
      ).join('\n\n');
    const expected = Object.fromEntries(EDGE);

    it('control, level 1: the reader gives each text as written', async () => {
      const {pages} = await compileBook(make(1), {extra: {breakBefore: PAGES}});
      expectFooters(pages, expected);
    });

    it.each([2, 3])('at level %i it is printed the same', async (level) => {
      const {pages} = await compileBook(
        `# Top\n\n${body('Top')}\n\n${make(level)}`,
        {
          extra: {breakBefore: PAGES},
        },
      );
      expectFooters(pages, expected);
    });

    it('a text with a number: control at level 1, then level 2 and 3 print it', async () => {
      for (const level of [1, 2, 3]) {
        const {pages} = await compileBook(
          `${level > 1 ? `# Top\n\n${body('Top')}\n\n` : ''}${'#'.repeat(level)} Num\n\n${mark('1. a')}\n\n${body('Num')}`,
          {extra: {breakBefore: PAGES}},
        );
        const page = pages[pageOf(pages, body('Num')) - 1]!;
        expect(page.footer, `level ${level}`).toContain('1. a');
      }
    });
  },
);

describe.each([
  ['single', SINGLE],
  ['facing', FACING],
] as const)(
  'RPG Publisher US-021 AC-9 the repair of a stranded heading with a declaration under it (%s pages, F14)',
  HEAVY,
  (_, base) => {
    // The layout of #105: a heading, then a paragraph with a footnote mark in
    // its first line; with folios, as a book with marginalia has them.
    const options: BookOptions = {
      ...base,
      furniture: FURNITURE_ON,
      extra: {breakBefore: {h1: 'page'}},
    };
    const START = 'Sentence one';
    const cove = (lead: number, hashes: string, declare: boolean): string =>
      [
        '# Rules',
        declare ? mark('RulesMark') : '',
        lines(lead),
        `${hashes} Cove`,
        declare ? mark('CoveMark') : '',
        `${START} lorem ipsum.^[Note one.] ${SENTENCE}`,
        'Tail text.',
      ]
        .filter((l) => l !== '')
        .join('\n\n');

    it.each(['##', '###'])(
      'an %s with a declaration, directly followed by a footnoted paragraph, is still repaired and its page shows its text',
      async (hashes) => {
        const cases = [];
        for (let lead = 18; lead <= 28; lead++) {
          const bare = await plain(cove(lead, hashes, false), options);
          const title = pageOf104(bare.pages, 'Cove');
          const prose = pageOf104(bare.pages, START);
          cases.push({lead, title, prose});
        }
        const stranded = cases.filter(({title, prose}) => title < prose);
        expect(
          stranded.length,
          'the real compiler strands the heading at some position',
        ).toBeGreaterThan(0);
        for (const {lead, title, prose} of cases) {
          const source = cove(lead, hashes, true);
          const out = await exportBook(source, options);
          const heading = pageOf104(out.pages, 'Cove');
          const first = pageOf104(out.pages, START);
          expect(
            heading,
            `lead ${lead}: the heading joins the first line`,
          ).toBe(first);
          // The footer of that page follows the section that starts on it.
          expect(
            footerText(out.pages[first - 1]!, `lead ${lead}`),
            `lead ${lead}`,
          ).toBe('CoveMark');
          // What stranded before is repaired the same way as without the mark.
          const twin = await exportBook(cove(lead, hashes, false), options);
          expect(
            signature(out.pages),
            `lead ${lead}: the lines as without declarations`,
          ).toEqual(signature(twin.pages));
          if (title < prose)
            expect(out.compiles, `lead ${lead}`).toBe(twin.compiles);
        }
      },
    );
  },
);
