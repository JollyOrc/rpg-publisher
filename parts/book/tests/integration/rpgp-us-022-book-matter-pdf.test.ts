// RPG Publisher US-022 (#47) AC-4 and AC-8, AC-9 (the exported Typst) with the
// real compiler (Typst 0.14.2, SCAR-040): book matter is unnumbered and stays
// in the table of contents, the next heading is numbered as if the matter were
// not there, and a glossary term of a block-marked note prints as a
// hand-written one does. The PDF is read for content (SCAR-015): the contents
// line, the bookmark, the heading's text and its number. The roles are given
// both as headings (the heading rules of US-017 and US-026) and as the
// `o2t-book-part` block of AC-1.
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
// root). Red until US-022 is implemented (G2, 2026-12-17); cases named
// "control" describe behaviour that exists today and are green now.
// SCAR-030: every test of this file compiles Typst; each takes well under a
// second alone, the limit is 120 s for a loaded machine.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {readPdfPages} from '../support/pdf';

afterAll(disposeBookCompiler);

const blk = (role: string): string => `\`\`\`o2t-book-part\n${role}\n\`\`\``;
const squash = (text: string): string => text.replace(/\s+/g, ' ');
// The contents page: a printed colophon stands before it (US-026 AC-3).
const contents = (pages: {text: string}[]): string =>
  squash(pages.find((p) => p.text.startsWith('Contents'))?.text ?? '');
const toc = {toc: {depth: 1}};

const BY_HEADING = [
  '# Rules',
  'Rules text.',
  '# Glossary',
  'Terms of the coast.',
  '## Gambit',
  'A move you may make twice per round.',
  '## Tidal Basin',
  'The pool of dice.',
  '# Tides',
  'Tides text.',
].join('\n\n');
const BY_BLOCK = BY_HEADING.replace(
  '# Glossary',
  `${blk('glossary')}\n# Lexicon`,
);

const LIMIT = {timeout: 120_000};

describe('RPG Publisher US-022 AC-4 unnumbered book matter', LIMIT, () => {
  for (const [label, source, title] of [
    ['a # Glossary heading (rule)', BY_HEADING, 'Glossary'],
    ['a glossary block on # Lexicon', BY_BLOCK, 'Lexicon'],
  ] as Array<[string, string, string]>) {
    it(`AC-4: ${label}: contents read "1 Rules", "${title}", "2 Tides"; bookmarks likewise`, async () => {
      const {pages, bookmarks} = await compileBook(source, {extra: toc});
      expect(contents(pages)).toMatch(
        new RegExp(`1 Rules[ .]+\\d+ ${title}[ .]+\\d+ 2 Tides[ .]+\\d+$`),
      );
      expect(bookmarks.map((b) => b.title)).toEqual([
        '1 Rules',
        title,
        '2 Tides',
      ]);
    });

    it(`AC-4: ${label}: the heading prints without a number, the next chapter is numbered 2, terms are no entries`, async () => {
      const {pages, bookmarks} = await compileBook(source, {extra: toc});
      const body = squash(
        pages
          .slice(1)
          .map((p) => p.text)
          .join(' '),
      );
      expect(body).toContain(
        `1 Rules Rules text. ${title} Terms of the coast.`,
      );
      expect(body).not.toMatch(new RegExp(`\\d ${title}`));
      expect(body).toContain('2 Tides Tides text.');
      expect(contents(pages)).not.toMatch(/Gambit|Tidal Basin/);
      expect(bookmarks.map((b) => b.title).join('|')).not.toMatch(
        /Gambit|Tidal Basin/,
      );
    });
  }

  it('AC-4 (SCAR-019): with another numbering pattern (I.1) the chapters count I and II, the glossary none', async () => {
    const {pages, bookmarks} = await compileBook(BY_HEADING, {
      extra: toc,
      over: {headingNumbering: 'I.1'},
    });
    expect(bookmarks.map((b) => b.title)).toEqual([
      'I Rules',
      'Glossary',
      'II Tides',
    ]);
    expect(contents(pages)).toMatch(
      /I Rules[ .]+\d+ Glossary[ .]+\d+ II Tides/,
    );
  });

  it('AC-4: the numbering of the glossary heading in a sub-section (## Glossary under # Back) is none as well', async () => {
    const {bookmarks} = await compileBook(
      '# Rules\n\nR.\n\n# Back\n\nB.\n\n## Glossary\n\nTerms.\n\n### Gambit\n\nA move.\n\n# Tides\n\nT.\n',
      {extra: {toc: {depth: 2}}},
    );
    expect(bookmarks.map((b) => b.title)).toEqual([
      '1 Rules',
      '2 Back',
      'Glossary',
      '3 Tides',
    ]);
  });

  for (const heading of ['Colophon', 'Back notes']) {
    it(`AC-4: a printed ${heading} heading (…Heading: printed) has no number and is listed in the contents`, async () => {
      const part = heading === 'Colophon' ? 'colophon' : 'back-notes';
      const book = {
        colophonHeading: 'printed',
        backNotesHeading: 'printed',
      };
      const heading2 = `${blk(part)}\n# Imprint\n\nPrinted in 2026.`;
      for (const source of [
        `# Rules\n\nRules text.\n\n# ${heading}\n\nPrinted in 2026.\n\n# Tides\n\nTides text.`,
        `# Rules\n\nRules text.\n\n${heading2}\n\n# Tides\n\nTides text.`,
      ]) {
        const {pages, bookmarks} = await compileBook(source, {
          extra: {...toc, book},
        });
        const titles = bookmarks.map((b) => b.title);
        const name = source.includes('# Imprint') ? 'Imprint' : heading;
        expect(titles).toContain(name);
        expect(titles).toContain('1 Rules');
        expect(titles).toContain('2 Tides');
        expect(contents(pages)).toMatch(new RegExp(`${name}[ .]+\\d+`));
        // A numbered entry reads "<page> <number> <name>"; the page number of
        // the line before must not be taken for the heading's number.
        expect(contents(pages)).not.toMatch(
          new RegExp(`\\d+ \\d+ ${name}|Contents \\d+ ${name}`),
        );
      }
    });
  }

  it('AC-4 (G3 case): a glossary between two chapters with facing pages and romanFrontMatter: contents, bookmarks and printed headings agree', async () => {
    const {pages, bookmarks} = await compileBook(BY_HEADING, {
      facingPages: true,
      extra: {...toc, book: {romanFrontMatter: true}},
    });
    expect(bookmarks.map((b) => b.title)).toEqual([
      '1 Rules',
      'Glossary',
      '2 Tides',
    ]);
    expect(contents(pages)).toMatch(
      /1 Rules[ .]+\d+ Glossary[ .]+\d+ 2 Tides[ .]+\d+$/,
    );
    const body = squash(pages.map((p) => p.text).join(' '));
    expect(body).toContain('1 Rules Rules text. Glossary Terms of the coast.');
    expect(body).toContain('2 Tides Tides text.');
  });

  it('AC-4 (SCAR-021): a page reference to the unnumbered glossary heading prints the page the heading is on', async () => {
    const source = [
      '# Rules',
      'See [[#Glossary]] now.',
      filler(14),
      '# Glossary',
      'Terms.',
      '## Gambit',
      'A move.',
      '# Tides',
      'Tides text.',
      filler(3),
    ].join('\n\n');
    const {pages} = await compileBook(source, {
      extra: {...toc, book: {romanFrontMatter: true}},
      over: {linkPageNumbers: true, linkPageLevel: 1, linkPageWord: 'p.'},
    });
    const at = pages.findIndex((p) => p.text.startsWith('Glossary Terms.'));
    expect(at).toBeGreaterThan(0);
    const printed = squash(pages.map((p) => p.text).join(' ')).match(
      /See Glossary \(p\. (\d+)\) now/,
    );
    expect(printed).not.toBeNull();
    // The folio at the foot of the glossary page is the number the link shows.
    expect(pages[at]!.footer.trim()).toBe(printed![1]);
  });

  it('AC-4: a glossary heading at level 2 inside a numbered chapter is unnumbered and the next sibling keeps its count', async () => {
    const {bookmarks} = await compileBook(
      '# Rules\n\nR.\n\n## Core\n\nC.\n\n## Glossary\n\nTerms.\n\n### Gambit\n\nA move.\n\n## Moves\n\nM.\n\n# Tides\n\nT.\n',
      {extra: {toc: {depth: 2}}},
    );
    expect(bookmarks.map((b) => b.title)).toEqual([
      '1 Rules',
      '1.1 Core',
      'Glossary',
      '1.2 Moves',
      '2 Tides',
    ]);
  });

  it('AC-4 control: hidden colophon and back-notes headings stay out of the contents and bookmarks (as today)', async () => {
    const {pages, bookmarks} = await compileBook(
      '# Colophon\n\nPrinted.\n\n# Rules\n\nRules text.\n\n# Back notes\n\nNotes.\n',
      {extra: toc},
    );
    expect(bookmarks.map((b) => b.title)).toEqual(['1 Rules']);
    expect(contents(pages)).not.toMatch(/Colophon|Back notes/);
  });

  it('AC-4: a block-marked hidden colophon (heading hidden) stays out of the contents, the chapters are numbered from 1', async () => {
    const {pages, bookmarks} = await compileBook(
      `${blk('colophon')}\n# Imprint\n\nPrinted.\n\n# Rules\n\nRules text.\n`,
      {extra: toc},
    );
    expect(bookmarks.map((b) => b.title)).toEqual(['1 Rules']);
    expect(contents(pages)).not.toMatch(/Imprint/);
  });

  it('AC-4: with headingNumbering none nothing changes: no numbers, the glossary listed', async () => {
    const {pages, bookmarks} = await compileBook(BY_HEADING, {
      extra: toc,
      over: {headingNumbering: 'none'},
    });
    expect(bookmarks.map((b) => b.title)).toEqual([
      'Rules',
      'Glossary',
      'Tides',
    ]);
    expect(contents(pages)).toMatch(/Rules[ .]+\d+ Glossary[ .]+\d+ Tides/);
  });
});

// RPG Publisher US-022 (#92) AC-4 (amended 2026-12-17): a sub-heading inside
// a colophon or back-notes section prints without a number, is not listed in
// the contents, stays in the bookmarks, and the next body heading is numbered
// as if it were not there. The matter heading stands at level 1 (Normalise
// headings on: the note's heading is a chapter heading) or at level 2 (off:
// one level below the book title); the sub-heading is one level lower.
describe(
  'RPG Publisher US-022 AC-4 (amended) sub-headings of book matter',
  LIMIT,
  () => {
    const variants: Array<{normalise: string; at: number}> = [
      {normalise: 'on', at: 1},
      {normalise: 'off', at: 2},
    ];
    for (const part of ['colophon', 'back-notes'] as const) {
      const name = part === 'colophon' ? 'Imprint' : 'Afterword';
      const sub = part === 'colophon' ? 'Credits' : 'Next season';
      for (const printed of [false, true]) {
        for (const {normalise, at} of variants) {
          const tag = `${part}, heading ${printed ? 'printed' : 'hidden'}, Normalise ${normalise}`;
          const hashes = (n: number): string => '#'.repeat(n);
          const matter = [
            blk(part),
            `${hashes(at)} ${name}`,
            'Matter text.',
            `${hashes(at + 1)} ${sub}`,
            'Sub text.',
          ].join('\n\n');
          const source = [
            part === 'colophon' ? matter : '',
            '# Harbour',
            'Harbour text.',
            '## Quay',
            'Quay text.',
            '# Tides',
            'Tides text.',
            part === 'back-notes' ? matter : '',
          ]
            .filter((x) => x !== '')
            .join('\n\n');
          const book = {
            colophonHeading: printed ? 'printed' : 'hidden',
            backNotesHeading: printed ? 'printed' : 'hidden',
          };

          it(`AC-4: ${tag}: no number, not in the contents, in the bookmarks; chapters count from 1`, async () => {
            const {pages, bookmarks} = await compileBook(source, {
              extra: {toc: {depth: 3}, book},
            });
            const titles = bookmarks.map((b) => b.title);
            expect(titles).toContain(sub);
            expect(titles.join('|')).not.toMatch(
              new RegExp(`\\d[\\d.]* ${sub}`),
            );
            expect(titles).toEqual(
              expect.arrayContaining(['1 Harbour', '1.1 Quay', '2 Tides']),
            );
            expect(titles.join('|')).not.toMatch(/\b0\.|\b3 /);
            expect(contents(pages)).not.toContain(sub);
            // The text prints: the heading's words, no digits before them.
            const all = squash(pages.map((p) => p.text).join(' '));
            expect(all).toContain(`${sub} Sub text.`);
            expect(all).not.toMatch(new RegExp(`\\d ${sub}`));
            if (printed) expect(titles).toContain(name);
            else expect(titles).not.toContain(name);
            expect(all).toContain('2 Tides Tides text.');
          });
        }
      }
    }

    it('AC-4: a sub-heading two levels below the matter heading is unnumbered and unlisted too', async () => {
      const source = [
        blk('colophon'),
        '# Imprint',
        'Matter text.',
        '## Credits',
        'Credit text.',
        '### Typesetting',
        'Typeset text.',
        '# Harbour',
        'Harbour text.',
      ].join('\n\n');
      const {pages, bookmarks} = await compileBook(source, {
        extra: {toc: {depth: 3}, book: {colophonHeading: 'printed'}},
      });
      expect(bookmarks.map((b) => b.title)).toEqual([
        'Imprint',
        'Credits',
        'Typesetting',
        '1 Harbour',
      ]);
      expect(contents(pages)).not.toMatch(/Credits|Typesetting/);
      expect(squash(pages.map((p) => p.text).join(' '))).not.toMatch(
        /\d Typesetting|\d Credits/,
      );
    });

    it('AC-4 control: sub-headings of the body keep their numbers and their contents entries', async () => {
      const source = [
        blk('colophon'),
        '# Imprint',
        'Matter text.',
        '# Harbour',
        'Harbour text.',
        '## Quay',
        'Quay text.',
        '### Pier',
        'Pier text.',
      ].join('\n\n');
      const {pages, bookmarks} = await compileBook(source, {
        extra: {toc: {depth: 3}, book: {colophonHeading: 'printed'}},
      });
      expect(bookmarks.map((b) => b.title)).toEqual([
        'Imprint',
        '1 Harbour',
        '1.1 Quay',
        '1.1.1 Pier',
      ]);
      expect(contents(pages)).toMatch(/1 Harbour.*1\.1 Quay.*1\.1\.1 Pier/);
    });
  },
);

describe(
  'RPG Publisher US-022 AC-8 a term as a hand-written one',
  LIMIT,
  () => {
    it('AC-8: a block-marked glossary prints "Gambit — explanation" with no number; the running header never shows a term', async () => {
      const {pages} = await compileBook(BY_BLOCK, {extra: toc});
      const body = squash(
        pages
          .slice(1)
          .map((p) => p.text)
          .join(' '),
      );
      expect(body).toMatch(
        /Gambit\s+—\s+A move you may make twice per round\. Tidal Basin\s+—\s+The pool of dice\./,
      );
      expect(body).not.toMatch(/\d Gambit|\d Tidal Basin/);
      for (const page of pages) expect(page.header).not.toMatch(/Gambit|Tidal/);
    });

    it('AC-8 (SCAR-015): the PDF is not blank: the glossary page has its heading, text and both terms', async () => {
      const {pages} = await compileBook(BY_BLOCK, {extra: toc});
      const at = pages.findIndex((p) => p.text.includes('Terms of the coast.'));
      expect(at).toBeGreaterThan(0);
      for (const needle of [
        'Lexicon',
        'Gambit',
        'Tidal Basin',
        'The pool of dice.',
      ])
        expect(pages[at]!.text).toContain(needle);
    });
  },
);

describe(
  'RPG Publisher US-022 AC-9 the exported Typst (SCAR-046)',
  LIMIT,
  () => {
    it('AC-9: the Typst of a book with matter, compiled again, gives the same pages as the first compile', async () => {
      const options: BookOptions = {
        extra: {...toc, book: {colophonHeading: 'printed'}},
      };
      const first = await compileBook(
        `${blk('colophon')}\n# Imprint\n\nPrinted in 2026.\n\n${BY_BLOCK}`,
        options,
      );
      const again = readPdfPages(await compileSource(first.typ));
      const seen = (pages: typeof first.pages) =>
        pages.map(({text, header, footer}) => ({text, header, footer}));
      expect(seen(again)).toEqual(seen(first.pages));
      // The content the second compile must show (not only equality of two blanks).
      const all = squash(again.map((p) => p.text).join(' '));
      expect(all).toContain('Printed in 2026.');
      expect(all).toMatch(/Gambit\s+—\s+A move you may make twice per round\./);
      expect(contents(again)).toMatch(/Imprint[ .]+\d+/);
    });
  },
);
