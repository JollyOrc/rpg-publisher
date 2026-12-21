// RPG Publisher US-021 (#49, #100) AC-9 — chapter marginalia at heading
// levels 2 and 3, read from the PDF's footers, page by page, on facing and on
// single pages (SCAR-019), through Book's own compile and its export, and the
// exported Typst compiled again. Red until #100 is implemented (G2,
// 2026-12-21); the controls pass today. Invented text only (SCAR-035). The
// warnings and the Typst marks are in
// tests/unit/rpgp-issue-100-marginalia-levels.test.ts.
//
// Each section starts a page of its own (`breakBefore` page at levels 1 to 4)
// and holds one short body paragraph `Body<Name>.`; a page is found by that
// text and must hold it before its footer is read (SCAR-015). A footer reads
// the folio and the marginalia text, so what is compared is the footer less
// its digits: exactly the text expected, or nothing (SCAR-023).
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
import {exportBook} from '../support/rpgp-us-018';
import {readPdfPages} from '../support/pdf';
import {mark} from '../support/rpgp-issue-100';
import {
  body,
  book,
  expectFooters,
  footerText,
  HEAVY,
  SIDES,
} from '../support/rpgp-issue-100-pdf';

afterAll(disposeBookCompiler);

const carried = (value: string): string =>
  `\`\`\`o2t-marginalia\n${value}\n\`\`\``;

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 inheriting and clearing (%s pages)',
  HEAVY,
  (_, options) => {
    it('the worked example: Watch, Watch, Bow, Watch, Rune, nothing', async () => {
      const {pages, result} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat'],
          [3, 'Ranged', 'Bow'],
          [3, 'Melee'],
          [2, 'Magic', 'Rune'],
          [1, 'Bestiary'],
        ]),
        options,
      );
      expectFooters(pages, {
        Rules: 'Watch',
        Combat: 'Watch',
        Ranged: 'Bow',
        Melee: 'Watch',
        Magic: 'Rune',
        Bestiary: '',
      });
      expect(
        result.warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
      ).toEqual([]);
    });

    it('the clearing example: Watch, nothing, nothing, Map, Watch', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Appendix', ''],
          [3, 'Tables'],
          [3, 'Maps', 'Map'],
          [2, 'Index'],
        ]),
        options,
      );
      expectFooters(pages, {
        Rules: 'Watch',
        Appendix: '',
        Tables: '',
        Maps: 'Map',
        Index: 'Watch',
      });
    });

    it('each level on its own page, then an unmarked sibling returns to the parent', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Harbour', 'Watch'],
          [2, 'Pier', 'Bow'],
          [3, 'Slip', 'Rune'],
          [2, 'Quay'],
          [3, 'Steps'],
          [1, 'Fog'],
        ]),
        options,
      );
      expectFooters(pages, {
        Harbour: 'Watch',
        Pier: 'Bow',
        Slip: 'Rune',
        Quay: 'Watch',
        Steps: 'Watch',
        Fog: '',
      });
    });

    it('a heading of level 4 starts and ends nothing: it keeps its section’s text, and a comment at it warns', async () => {
      const {pages, result} = await compileBook(
        book([
          [1, 'Harbour', 'Watch'],
          [2, 'Pier', 'Bow'],
          [4, 'Rope', 'Rune'],
          [3, 'Slip'],
        ]),
        options,
      );
      expectFooters(pages, {
        Harbour: 'Watch',
        Pier: 'Bow',
        Rope: 'Bow',
        Slip: 'Bow',
      });
      const ignored = result.warnings.filter(
        (w) => w.code === 'MARGINALIA_IGNORED',
      );
      expect(ignored).toHaveLength(1);
    });

    it('a section that runs over several pages shows its text on each of them', async () => {
      const {pages} = await compileBook(
        `# Harbour\n\n${mark('Watch')}\n\n${body('Harbour')}\n\n## Pier\n\n${mark('Bow')}\n\n${body('Pier')}\n\n${filler(40)}\n\n## Quay\n\n${body('Quay')}`,
        options,
      );
      const pier = pageOf(pages, body('Pier'));
      const quay = pageOf(pages, body('Quay'));
      expect(quay - pier, 'the Pier runs over several pages').toBeGreaterThan(
        2,
      );
      for (let at = pier; at < quay; at++) {
        expect(pages[at - 1]!.footer, `page ${at}`).toContain('Bow');
        expect(pages[at - 1]!.footer, `page ${at}`).not.toContain('Watch');
      }
      expect(pages[quay - 1]!.footer).toContain('Watch');
      expect(pages[quay - 1]!.footer).not.toContain('Bow');
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 where a comment or property belongs (%s pages)',
  HEAVY,
  (_, options) => {
    it('D3: an empty H2, a comment, an H1: the comment is the H2’s, so the H1 starts with none', async () => {
      const source = `# Reef\n\n${mark('Reef')}\n\n${body('Reef')}\n\n## Harbour\n\n${mark('Pier')}\n\n# Lighthouse\n\n${body('Lighthouse')}\n\n## Mole\n\n${body('Mole')}`;
      const {pages} = await compileBook(source, options);
      // The empty Harbour has no page of its own: a heading right after a
      // heading takes no break, so it and the H1 start on one page and the
      // one that starts last counts: the H1, which has no text. Before the
      // change the comment went to the H1 and this page printed Pier.
      const lighthouse = pageOf(pages, body('Lighthouse'));
      expect(pages[lighthouse - 1]!.text).toMatch(/Harbour/);
      expectFooters(pages, {Reef: 'Reef', Lighthouse: '', Mole: ''});
    });

    it.each([
      [2, '##'],
      [3, '###'],
    ])(
      'D2: a note property goes to the first body heading of level %i',
      async (_level, hashes) => {
        const {pages} = await compileBook(
          `---\nchapter-marginalia: Prop\n---\n${hashes} Harbour\n\n${body('Harbour')}\n\n${hashes} Pier\n\n${body('Pier')}`,
          options,
        );
        expectFooters(pages, {Harbour: 'Prop', Pier: ''});
      },
    );

    it.each([
      [2, '##', 'Bow'],
      [3, '###', 'Rune'],
    ])(
      'D1: a property carried to a level-%i heading is used',
      async (_level, hashes, text) => {
        const {pages, result} = await compileBook(
          `# Rules\n\n${mark('Watch')}\n\n${body('Rules')}\n\n${carried(text)}\n\n${hashes} Own\n\n${body('Own')}\n\n${hashes} Other\n\n${body('Other')}`,
          options,
        );
        expectFooters(pages, {Rules: 'Watch', Own: text, Other: 'Watch'});
        expect(
          result.warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
        ).toEqual([]);
      },
    );

    it('D1: a property carried to a level-4 heading is ignored with a warning, and the section goes on', async () => {
      const {pages, result} = await compileBook(
        `# Rules\n\n${mark('Watch')}\n\n${body('Rules')}\n\n## Combat\n\n${mark('Bow')}\n\n${body('Combat')}\n\n${carried('Rune')}\n\n#### Detail\n\n${body('Detail')}`,
        options,
      );
      expectFooters(pages, {Rules: 'Watch', Combat: 'Bow', Detail: 'Bow'});
      expect(
        result.warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
      ).toHaveLength(1);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 a page where several sections start (%s pages)',
  HEAVY,
  (_, options) => {
    // No page break before H2 and H3: one chapter per page (`h1: page`), its
    // sections follow one another on it.
    const shared: BookOptions = {
      ...options,
      extra: {breakBefore: {h1: 'page'}},
    };
    const together = (
      pages: CompiledBook['pages'],
      names: readonly string[],
    ): number => {
      const at = names.map((n) => pageOf(pages, body(n)));
      // SCAR-021: the case must occur: all of them start on one page.
      expect(new Set(at).size, `${names.join(', ')} on one page`).toBe(1);
      expect(at[0]).toBeGreaterThan(0);
      return at[0]!;
    };

    it('the section that starts last on the page counts: an H3, a sibling H2, and the parent when the sibling has no text', async () => {
      const {pages} = await compileBook(
        [
          // 1: H2 and H3 with text, then an unmarked H2: the parent's text.
          `# One\n\n${mark('Watch')}\n\n${body('One')}\n\n## OneB\n\n${mark('Bow')}\n\n${body('OneB')}\n\n### OneC\n\n${mark('Rune')}\n\n${body('OneC')}\n\n## OneD\n\n${body('OneD')}\n\n${filler(30)}`,
          // 2: an H2 and an H3 with text: the H3, which starts last.
          `# Two\n\n${mark('Gate')}\n\n${body('Two')}\n\n## TwoB\n\n${mark('Bow')}\n\n${body('TwoB')}\n\n### TwoC\n\n${mark('Rune')}\n\n${body('TwoC')}\n\n${filler(30)}`,
          // 3: an H3, then an H2 with text: the H2.
          `# Three\n\n${mark('Lamp')}\n\n${body('Three')}\n\n## ThreeB\n\n${mark('Bow')}\n\n${body('ThreeB')}\n\n### ThreeC\n\n${mark('Rune')}\n\n${body('ThreeC')}\n\n## ThreeD\n\n${mark('Map')}\n\n${body('ThreeD')}\n\n${filler(30)}`,
        ].join('\n\n'),
        shared,
      );
      const one = together(pages, ['One', 'OneB', 'OneC', 'OneD']);
      const two = together(pages, ['Two', 'TwoB', 'TwoC']);
      const three = together(pages, ['Three', 'ThreeB', 'ThreeC', 'ThreeD']);
      expect(new Set([one, two, three]).size).toBe(3);
      const text = (at: number): string =>
        footerText(pages[at - 1]!, `page ${at}`);
      expect(text(one), 'unmarked H2 last: the parent').toBe('Watch');
      expect(text(two), 'H3 last').toBe('Rune');
      expect(text(three), 'H2 with text last').toBe('Map');
      // The pages that follow carry the last section's text.
      expect(text(one + 1)).toBe('Watch');
      expect(text(two + 1)).toBe('Rune');
      expect(text(three + 1)).toBe('Map');
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 the start of a part ends every section (%s pages)',
  HEAVY,
  (_, options) => {
    it('the start of the back notes ends the sections before it', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
          [1, 'Notes'],
        ]),
        {
          ...options,
          extra: {...options.extra, headingRules: {Notes: 'back-notes'}},
        },
      );
      expectFooters(pages, {Rules: 'Watch', Combat: 'Bow', Notes: ''});
    });

    it('the padding after a last H2 section shows nothing of it', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
        ]),
        {...options, extra: {...options.extra, book: {signature: 8}}},
      );
      expectFooters(pages, {Rules: 'Watch', Combat: 'Bow'});
      const last = pageOf(pages, body('Combat'));
      expect(pages.length, 'there is padding').toBeGreaterThan(last);
      for (const [i, page] of pages.slice(last).entries())
        expect(footerText(page, `padding page ${last + i + 1}`)).toBe('');
    });

    it('the contents inside the book end the section before it', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch'],
          [2, 'Combat', 'Bow'],
          [1, 'Pier', 'PierMark'],
          [2, 'Quay'],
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
      expectFooters(pages, {
        Rules: 'Watch',
        Combat: 'Bow',
        Pier: 'PierMark',
        Quay: 'PierMark',
      });
    });
  },
);

/** The glossary: terms with a page of text each, so each starts a page. */
const entries = (...terms: [string, string][]): string =>
  `\`\`\`o2t-glossary-entries\n${terms
    .map(([term, text]) => JSON.stringify({term, file: `${term}.md`, text}))
    .join('\n')}\n\`\`\`\n`;
/** A glossary text of about a page and a half, so no page holds two starts. */
const long = (name: string, paragraphs = 36): string =>
  `Body${name}. ${filler(paragraphs, name).replace(/\n\n/g, ' ')}`;

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 the glossary (%s pages)',
  HEAVY,
  (_, options) => {
    const glossary: BookOptions = {
      ...options,
      extra: {breakBefore: {h1: 'page', h2: 'page'}},
    };
    const term = (name: string, text?: string): string =>
      `## ${name}\n\n${text === undefined ? '' : `${mark(text)}\n\n`}${long(name)}`;
    /** The text on the page where a term's body starts. */
    const at = (pages: CompiledBook['pages'], name: string): string => {
      const page = pageOf(pages, `Body${name}.`);
      expect(page, `the page of ${name}`).toBeGreaterThan(0);
      return footerText(pages[page - 1]!, `the page of ${name}`);
    };

    /** Each term starts a page of its own, in this order (SCAR-021, SCAR-023). */
    const inOrder = (
      pages: CompiledBook['pages'],
      names: readonly string[],
    ): void => {
      const starts = names.map((n) => pageOf(pages, `Body${n}.`));
      expect(
        starts.every((n) => n > 0),
        `${names} are all printed`,
      ).toBe(true);
      expect(starts, `${names} in this order`).toEqual(
        [...new Set(starts)].sort((a, b) => a - b),
      );
    };

    it('assembled entries inherit the glossary’s text; a hand-written term with its own comment keeps it, with entries', async () => {
      const source = [
        `# Lore\n\n${mark('Lore')}\n\n${body('Lore')}`,
        `# Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
        term('Anchor', 'Own'),
        term('Zephyr', 'Last'),
        term('Tidal'),
        entries(
          ['Gambit', long('Gambit')],
          ['Eclat', long('Eclat')],
          ['Mooring', long('Mooring')],
        ),
      ].join('\n\n');
      const {pages, result} = await compileBook(source, glossary);
      const codes = result.warnings.map((w) => w.code);
      expect(codes).not.toContain('GLOSSARY_NO_SECTION');
      inOrder(pages, [
        'Lore',
        'Glossary',
        'Anchor',
        'Eclat',
        'Gambit',
        'Mooring',
        'Tidal',
        'Zephyr',
      ]);
      // Sorted: Anchor, Eclat, Gambit, Mooring, Tidal, Zephyr.
      expect({
        Lore: at(pages, 'Lore'),
        Glossary: at(pages, 'Glossary'),
        Anchor: at(pages, 'Anchor'),
        Eclat: at(pages, 'Eclat'),
        Gambit: at(pages, 'Gambit'),
        Mooring: at(pages, 'Mooring'),
        Tidal: at(pages, 'Tidal'),
        Zephyr: at(pages, 'Zephyr'),
      }).toEqual({
        Lore: 'Lore',
        Glossary: 'Words',
        Anchor: 'Own',
        Eclat: 'Words',
        Gambit: 'Words',
        Mooring: 'Words',
        Tidal: 'Words',
        Zephyr: 'Last',
      });
      expect(codes).not.toContain('MARGINALIA_IGNORED');
    });

    it('a hand-written term with its own comment keeps it, without entries', async () => {
      const source = [
        `# Lore\n\n${mark('Lore')}\n\n${body('Lore')}`,
        `# Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
        term('Anchor', 'Own'),
        term('Tidal'),
        term('Zephyr', 'Last'),
      ].join('\n\n');
      const {pages, result} = await compileBook(source, glossary);
      inOrder(pages, ['Glossary', 'Anchor', 'Tidal', 'Zephyr']);
      expect({
        Glossary: at(pages, 'Glossary'),
        Anchor: at(pages, 'Anchor'),
        Tidal: at(pages, 'Tidal'),
        Zephyr: at(pages, 'Zephyr'),
      }).toEqual({
        Glossary: 'Words',
        Anchor: 'Own',
        Tidal: 'Words',
        Zephyr: 'Last',
      });
      expect(result.warnings.map((w) => w.code)).not.toContain(
        'MARGINALIA_IGNORED',
      );
    });

    it('with entries, a term that declares nothing does not take the text of the term before it, and the note property of an entry is not read', async () => {
      const source = [
        `# Glossary\n\n${mark('Words')}\n\n${long('Glossary')}`,
        term('Anchor', 'Own'),
        term('Tidal'),
        entries(['Gambit', long('Gambit')]),
      ].join('\n\n');
      const {pages} = await compileBook(source, glossary);
      inOrder(pages, ['Glossary', 'Anchor', 'Gambit', 'Tidal']);
      // Anchor, Gambit, Tidal: the unmarked sibling after Anchor reads the
      // glossary's text, not Anchor's.
      expect({
        Anchor: at(pages, 'Anchor'),
        Gambit: at(pages, 'Gambit'),
        Tidal: at(pages, 'Tidal'),
      }).toEqual({Anchor: 'Own', Gambit: 'Words', Tidal: 'Words'});
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-9 unchanged books (control, passes today; %s pages)',
  HEAVY,
  (_, options) => {
    const SOURCE = `---\nchapter-marginalia: "Watch ◆"\n---\n# Harbour\n\n${body('Harbour')}\n\n## Pier\n\n${body('Pier')}\n\n### Slip\n\n${body('Slip')}\n\n#### Rope\n\n${body('Rope')}\n\n# Lighthouse\n\n${mark('Beam')}\n\n${body('Lighthouse')}\n\n## Stair\n\n${body('Stair')}\n\n# Cellar\n\n${body('Cellar')}`;

    it('every page reads its chapter’s text, and the body is the book without declarations', async () => {
      const plain = await compileBook(
        SOURCE.replace(/%% chapter-marginalia:.*?%%\n\n/g, '').replace(
          /chapter-marginalia: "Watch ◆"\n/,
          '',
        ),
        options,
      );
      const marked = await compileBook(SOURCE, options);
      expect(marked.pages).toHaveLength(plain.pages.length);
      expect(marked.pages.map((p) => p.text)).toEqual(
        plain.pages.map((p) => p.text),
      );
      expect(plain.pages.every((p) => /^\d+$/.test(p.footer.trim()))).toBe(
        true,
      );
      expectFooters(marked.pages, {
        Harbour: 'Watch ◆',
        Pier: 'Watch ◆',
        Slip: 'Watch ◆',
        Rope: 'Watch ◆',
        Lighthouse: 'Beam',
        Stair: 'Beam',
        Cellar: '',
      });
      expect(
        marked.result.warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
      ).toEqual([]);
    });
  },
);

describe(
  'RPG Publisher US-021 AC-9 the Book export and the exported Typst folder',
  HEAVY,
  () => {
    const SOURCE = book([
      [1, 'Rules', 'Watch'],
      [2, 'Combat'],
      [3, 'Ranged', 'Bow'],
      [3, 'Melee'],
      [2, 'Magic', 'Rune'],
      [1, 'Bestiary'],
    ]);
    const EXPECTED = {
      Rules: 'Watch',
      Combat: 'Watch',
      Ranged: 'Bow',
      Melee: 'Watch',
      Magic: 'Rune',
      Bestiary: '',
    };

    it.each(SIDES)(
      'the export prints the worked example, and a fresh compile of its .typ and files prints the same pages (%s pages)',
      async (_, options) => {
        const out = await exportBook(SOURCE, options);
        expect(out.pages.length, 'the export wrote a PDF').toBeGreaterThan(5);
        expectFooters(out.pages, EXPECTED);
        const again = readPdfPages(await compileSource(out.typ, out.files));
        expectFooters(again, EXPECTED);
        expect(again.map((p) => p.footer)).toEqual(
          out.pages.map((p) => p.footer),
        );
        expect(out.report).not.toContain('MARGINALIA_IGNORED');
      },
    );
  },
);
