// US-022 (#47): Compile and Book together, on the invented Lantern Coast
// book matter (tests/support/book-matter.ts). The in-memory Compile compiler
// writes the book, Book's `convert` reads it (the harness of #84), and Typst
// 0.14.2 prints it (SCAR-040). Every case runs with Normalise headings off
// (the default) and on (SCAR-019). AC-3 (glossary terms with either setting),
// AC-6 (links to assembled entries), AC-7 (sorted, one section), AC-8
// (anchors unique against every heading) and the SCAR-017 search of AC-3.
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md. Red
// until US-022 is implemented (G2, 2026-12-17); cases named "control" describe
// behaviour that exists today and are green now.
// SCAR-030: no case here compiles Typst; the limit is raised for the vaults
// compiled twice per case on a loaded machine. The pages (AC-9) are in
// us-022-book-matter-routes.test.ts.
import {describe, expect, it} from 'vitest';
import {A5_PRINT, run} from '../../parts/book/tests/support/convert';
import {REF} from '../../parts/book/tests/support/page-refs';
import {
  ANCHOR_TEXT,
  BASIN_TEXT,
  BACK_TEXT,
  COLOPHON_TEXT,
  ECLAT_TEXT,
  GAMBIT_TEXT,
  TERMS,
  compileVault,
  oneNote,
  vaultFiles,
} from '../support/book-matter';

const LIMIT = {timeout: 120_000};
const MODES = [false, true] as const;
const at = (typ: string, needle: string): number => {
  const i = typ.indexOf(needle);
  expect(i, `"${needle}" in\n${typ}`).toBeGreaterThanOrEqual(0);
  return i;
};
/** The Typst line of a run-in term: the helper, its anchor and its text. */
const escapeRe = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const term = (name: string, text: string): RegExp =>
  new RegExp(
    `#glossary-term\\[${escapeRe(name)}\\] <h-[a-z0-9-]+> ${escapeRe(text)}`,
  );
/** The anchor Book gave a term. */
const labelOf = (typ: string, name: string): string => {
  const found = new RegExp(
    `#glossary-term\\[${escapeRe(name)}\\] <(h-[a-z0-9-]+)>`,
  ).exec(typ);
  expect(found, `term ${name} in\n${typ}`).not.toBeNull();
  return found![1]!;
};
const termsIn = (typ: string): string[] =>
  [...typ.matchAll(/#glossary-term\[([^\]]+)\] <h-/g)].map((m) => m[1]!);
const codes = (r: {warnings: readonly {code: string}[]}, prefix: string) =>
  r.warnings.filter((w) => w.code.startsWith(prefix)).map((w) => w.code);

describe('US-022 control: the fixture is a valid book (green now)', () => {
  it('AC-9 control: the hand-written one-note equivalent converts with no link problem, the colophon first', async () => {
    const r = await run(oneNote(), {
      settings: {page: A5_PRINT} as never,
    });
    expect(codes(r, 'LINK_')).toEqual([]);
    expect(codes(r, 'HEADING_RULE')).toEqual([]);
    expect(at(r.typ, COLOPHON_TEXT)).toBeLessThan(at(r.typ, 'Harbour prose.'));
    expect(at(r.typ, BACK_TEXT)).toBeGreaterThan(at(r.typ, 'Tides prose.'));
    const order = TERMS.map((t) => r.typ.indexOf(`#glossary-term[${t}]`));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

for (const normalise of MODES) {
  const tag = `Normalise headings ${normalise ? 'on' : 'off'}`;

  describe(
    `US-022 AC-3, AC-6, AC-7, AC-8 the book through Compile and Book (${tag})`,
    LIMIT,
    () => {
      const compiled = () => compileVault(vaultFiles(), normalise);

      it('AC-3: the glossary note keeps its terms: run-in terms, no HEADING_RULE_NO_TERMS, no numbered term headings', async () => {
        const {content, warnings} = await compiled();
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
        expect(r.typ).toMatch(term('Tidal Basin', BASIN_TEXT));
        expect(r.typ).toMatch(term('Anchor', ANCHOR_TEXT));
        expect(r.typ).not.toMatch(/^=+ (Tidal Basin|Anchor)/m);
        expect(warnings).toEqual([]);
      });

      it('AC-7: assembled and hand-written terms are one glossary: Anchor, Éclat, Gambit, Tidal Basin, as run-in terms (AC-8)', async () => {
        const {content} = await compiled();
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(r.typ).toMatch(term('Gambit', GAMBIT_TEXT));
        expect(r.typ).toMatch(term('Éclat', ECLAT_TEXT));
        const order = TERMS.map((t) => r.typ.indexOf(`#glossary-term[${t}]`));
        expect(
          order.every((i) => i > 0),
          r.typ,
        ).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        // Explained once, and the notes themselves are not in the body.
        expect(r.typ.split(GAMBIT_TEXT)).toHaveLength(2);
        expect(r.typ).not.toContain('An essay on gambits.');
        expect(r.typ).not.toContain('A second paragraph of Éclat.');
      });

      it('AC-6: a link to an assembled entry resolves to it and gets a page number as a link to a hand-written term does', async () => {
        const {content} = await compiled();
        const r = await run(content, {
          settings: {
            page: A5_PRINT,
            linkPageNumbers: true,
            // The terms of the book stand at level 3 (`## Glossary`), and a
            // link to a term counts with the level of its heading (US-018,
            // decided 2026-10-21), as the hand-written one-note book does.
            linkPageLevel: 3,
            linkPageWord: 'p.',
            pageFurniture: {
              folios: true,
              runningHeader: false,
              runningHeaderLevel: 2,
            },
          } as never,
        });
        expect(codes(r, 'LINK_')).toEqual([]);
        for (const name of ['Gambit', 'Éclat']) {
          const label = labelOf(r.typ, name);
          expect(r.typ).toContain(`#link(<${label}>)[${name}]${REF(label)}`);
        }
      });

      it('AC-6, AC-8: [[Gambit]] and [[Glossary#Gambit]] both resolve to the entry', async () => {
        const files = vaultFiles();
        files['Harbour.md'] =
          '# Harbour\n\nSee [[Gambit]], [[Glossary#Gambit]] and [[Glossary#Tidal Basin]].\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(codes(r, 'LINK_')).toEqual([]);
        expect((r.typ.match(/#link\(<h-gambit>\)/g) ?? []).length).toBe(2);
        expect(r.typ).toContain('#link(<h-tidal-basin>)');
      });

      it('AC-8 (SCAR-011): an entry whose anchor equals that of a heading of the book is made unique against every heading', async () => {
        const files = vaultFiles();
        files['Tides.md'] =
          '# Tides\n\n## Gambit\n\nThe gambit of the tide.\n\n## Gambit 2\n\nMore.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        // The labels that are defined (after a blank), not the links to them.
        const labels = [...r.typ.matchAll(/\s<(h-[a-z0-9-]+)>/g)].map(
          (m) => m[1],
        );
        expect(new Set(labels).size).toBe(labels.length);
        // The entry, the heading Gambit and the heading Gambit 2: three anchors.
        expect(labels.filter((l) => l?.startsWith('h-gambit')).length).toBe(3);
        expect(r.typ).toMatch(term('Gambit', GAMBIT_TEXT));
      });

      it('AC-7: a heading rule is a glossary section as well: the built-in # Glossary heading (no book-part) takes the entries', async () => {
        const files = vaultFiles();
        // A note named by its heading only keeps today's behaviour (AC-3,
        // property only): with Normalise headings off its terms must stand one
        // level below its heading as written, with it on they nest.
        files['Glossary.md'] = files['Glossary.md']!.replace(
          /^---\nbook-part: glossary\n---\n/,
          '',
        ).replace(/^## /gm, normalise ? '## ' : '### ');
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        const order = TERMS.map((t) => r.typ.indexOf(`#glossary-term[${t}]`));
        expect(
          order.every((i) => i > 0),
          r.typ,
        ).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
      });

      it('AC-7: a glossary note with only an intro takes both entries, sorted, with no HEADING_RULE_NO_TERMS and no GLOSSARY_NO_SECTION; its heading is unnumbered', async () => {
        const files = vaultFiles();
        files['Glossary.md'] =
          '---\nbook-part: glossary\n---\n# Glossary\n\nOnly an introduction.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(termsIn(r.typ)).toEqual(['Éclat', 'Gambit']);
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
        expect(codes(r, 'GLOSSARY_')).toEqual([]);
        expect(r.typ).toMatch(
          /#heading\(level: 2, numbering: none\)\[Glossary\]/,
        );
      });

      it('AC-7: the same with the built-in # Glossary heading and no property', async () => {
        if (!normalise) return;
        const files = vaultFiles();
        files['Glossary.md'] = '# Glossary\n\nOnly an introduction.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(termsIn(r.typ)).toEqual(['Éclat', 'Gambit']);
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
        expect(codes(r, 'GLOSSARY_')).toEqual([]);
      });

      it('AC-7: the same with the preset rule Glossar: glossary', async () => {
        if (!normalise) return;
        const files = vaultFiles();
        delete files['Glossary.md'];
        files['Glossar.md'] = '# Glossar\n\nOnly an introduction.\n';
        files['Book.md'] = files['Book.md']!.replace(
          '![[Glossary]]',
          '![[Glossar]]',
        );
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {
          settings: {
            page: A5_PRINT,
            headingRules: {Glossar: 'glossary'},
          } as never,
        });
        expect(termsIn(r.typ)).toEqual(['Éclat', 'Gambit']);
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
        expect(codes(r, 'GLOSSARY_')).toEqual([]);
      });

      it('AC-7 (D7): the first in book order wins: a note only linked in chapter 1 beats a same-term note embedded in a later chapter', async () => {
        const files = vaultFiles();
        files['Book.md'] =
          '# Lantern Coast\n\n![[Harbour]]\n\n![[Glossary]]\n\n![[Tides]]\n\n![[2 Gambit]]\n';
        files['2 Gambit.md'] =
          '---\nglossary: The other gambit.\n---\n# Gambit\n\nEssay.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(r.typ).toContain(GAMBIT_TEXT);
        expect(r.typ).not.toContain('The other gambit.');
        expect(
          r.warnings
            .filter((w) => w.code === 'GLOSSARY_TERM_DUPLICATE')
            .map((w) => w.message),
        ).toEqual([
          'The glossary already has the term "Gambit"; "2 Gambit.md" not added',
        ]);
      });

      it('AC-3: a glossary note one level deeper in the book keeps its terms', async () => {
        const files = vaultFiles();
        files['Book.md'] =
          '# Lantern Coast\n\n![[Harbour]]\n\n## Matter\n\n![[Glossary]]\n\n![[Tides]]\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
        expect(r.typ).toMatch(term('Tidal Basin', BASIN_TEXT));
      });

      it('AC-3: a glossary note with no headings below its first heading gives HEADING_RULE_NO_TERMS, as today', async () => {
        const files = vaultFiles();
        // Not called Glossary: the note name is the heading Compile writes.
        delete files['Glossary.md'];
        files['Lexicon.md'] =
          '---\nbook-part: glossary\n---\n# Lexicon\n\nOnly an introduction.\n';
        files['Book.md'] = '# Lantern Coast\n\n![[Harbour]]\n\n![[Lexicon]]\n';
        // No marked note is linked: nothing is assembled into the section.
        files['Harbour.md'] = '# Harbour\n\nHarbour prose.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(codes(r, 'HEADING_RULE')).toEqual(['HEADING_RULE_NO_TERMS']);
      });

      it('AC-3 control: a hand-written # Glossary note (no property) keeps its terms with normalise on', async () => {
        if (!normalise) return;
        const files = vaultFiles();
        files['Glossary.md'] = files['Glossary.md']!.replace(
          /^---\nbook-part: glossary\n---\n/,
          '',
        );
        files['Harbour.md'] = '# Harbour\n\nProse.\n';
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(codes(r, 'HEADING_RULE')).toEqual([]);
      });
    },
  );

  describe(
    `US-022 AC-3 colophon and back-notes notes keep their sub-headings (${tag})`,
    LIMIT,
    () => {
      // AC-3 holds for notes with the book-part property only (owner,
      // 2026-12-17). A note that gets its role from its name alone (a
      // heading rule) keeps today's behaviour: with Normalise headings on its
      // sub-headings nest; with it off they stand at the level of the note's
      // heading and end the section. The back-notes note is listed FIRST, so
      // "after Tides" proves it moved (SCAR-023). The entries chapter is #86.
      const backFirst = (files: Record<string, string>, name: string) => {
        files['Book.md'] = (files['Book.md'] ?? '')
          .replace(`![[${name}]]\n`, '')
          .replace('![[Harbour]]', `![[${name}]]\n\n![[Harbour]]`);
      };

      it(`AC-3 (property only): a note named Colophon without the property ${normalise ? 'keeps' : 'does not keep'} its sub-heading in the colophon`, async () => {
        const files = vaultFiles();
        delete files['Imprint.md'];
        files['Book.md'] = (files['Book.md'] ?? '').replace(
          '![[Imprint]]',
          '![[Colophon]]',
        );
        files['Colophon.md'] =
          `# Colophon\n\n${COLOPHON_TEXT}\n\n## Credits\n\nAll of us.\n`;
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(at(r.typ, COLOPHON_TEXT)).toBeLessThan(
          at(r.typ, 'Harbour prose.'),
        );
        if (normalise) {
          expect(at(r.typ, 'All of us.')).toBeLessThan(
            at(r.typ, 'Harbour prose.'),
          );
        } else {
          expect(at(r.typ, 'All of us.')).toBeGreaterThan(
            at(r.typ, 'Harbour prose.'),
          );
        }
      });

      it(`AC-3 (property only): a note named Back notes without the property ${normalise ? 'keeps' : 'does not keep'} its sub-heading in the back notes`, async () => {
        const files = vaultFiles();
        delete files['Afterword.md'];
        files['Book.md'] = (files['Book.md'] ?? '').replace(
          '![[Afterword]]',
          '![[Back notes]]',
        );
        files['Back notes.md'] =
          `# Back notes\n\n${BACK_TEXT}\n\n## Extra\n\nExtra text.\n`;
        backFirst(files, 'Back notes');
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(at(r.typ, BACK_TEXT)).toBeGreaterThan(at(r.typ, 'Tides prose.'));
        if (normalise) {
          expect(at(r.typ, 'Extra text.')).toBeGreaterThan(
            at(r.typ, 'Tides prose.'),
          );
        } else {
          expect(at(r.typ, 'Extra text.')).toBeLessThan(
            at(r.typ, 'Harbour prose.'),
          );
        }
      });

      it('AC-3: colophon and back-notes notes with the book-part property keep their sub-headings (back notes listed first)', async () => {
        const files = vaultFiles();
        files['Imprint.md'] =
          `---\nbook-part: colophon\n---\n# Imprint\n\n${COLOPHON_TEXT}\n\n## Credits\n\nAll of us.\n`;
        files['Afterword.md'] =
          `---\nbook-part: back-notes\n---\n# Afterword\n\n${BACK_TEXT}\n\n## Extra\n\nExtra text.\n`;
        backFirst(files, 'Afterword');
        const {content} = await compileVault(files, normalise);
        const r = await run(content, {settings: {page: A5_PRINT} as never});
        expect(at(r.typ, 'All of us.')).toBeLessThan(
          at(r.typ, 'Harbour prose.'),
        );
        expect(at(r.typ, 'Extra text.')).toBeGreaterThan(
          at(r.typ, 'Tides prose.'),
        );
      });
    },
  );
}

describe('US-022 AC-6, AC-7 what is not assembled', () => {
  for (const normalise of MODES) {
    it(`AC-6: a marked note that is neither embedded nor linked is not in the printed glossary (normalise ${normalise})`, async () => {
      const files = vaultFiles();
      files['Harbour.md'] = '# Harbour\n\nNothing linked.\n';
      const {content, warnings} = await compileVault(files, normalise);
      const r = await run(content, {settings: {page: A5_PRINT} as never});
      expect(r.typ).not.toContain('#glossary-term[Gambit]');
      expect(r.typ).not.toContain(GAMBIT_TEXT);
      expect(warnings).toEqual([]);
    });

    it(`AC-7: with no glossary section Book prints no entries and warns once, GLOSSARY_NO_SECTION (normalise ${normalise})`, async () => {
      const files = vaultFiles();
      files['Book.md'] = '# Lantern Coast\n\n![[Harbour]]\n\n![[Tides]]\n';
      const {content, warnings} = await compileVault(files, normalise);
      const r = await run(content, {settings: {page: A5_PRINT} as never});
      expect(r.typ).not.toContain('glossary-term');
      expect(warnings).toEqual([]);
      expect(
        r.warnings
          .filter((w) => w.code === 'GLOSSARY_NO_SECTION')
          .map((w) => w.message),
      ).toEqual([
        '2 glossary entries found but the book has no glossary section; add a note with book-part: glossary',
      ]);
    });
  }
});

/** Compile, then Book: the Typst, Book's warnings and Compile's. */
async function printed(
  files: Record<string, string>,
  normalise: boolean,
  settings: Record<string, unknown> = {},
) {
  const {content, warnings} = await compileVault(files, normalise);
  const r = await run(content, {
    settings: {page: A5_PRINT, ...settings} as never,
  });
  const messages = (code: string) =>
    r.warnings.filter((w) => w.code === code).map((w) => w.message);
  return {typ: r.typ, compile: warnings, book: r.warnings, messages};
}
const termsOf = (typ: string): string[] =>
  [...typ.matchAll(/#glossary-term\[([^\]]+)\] <h-/g)].map((m) => m[1]!);

for (const normalise of MODES) {
  describe(
    `US-022 AC-5, AC-7 entries placed by Book, end to end (Normalise headings ${normalise ? 'on' : 'off'})`,
    LIMIT,
    () => {
      const withGlossary = (extra: Record<string, string> = {}) => ({
        ...vaultFiles(),
        ...extra,
      });

      it('AC-5: the text form carries bold; the term is the note name with the number removed and a capital', async () => {
        const {typ} = await printed(
          withGlossary({
            'Harbour.md': '# Harbour\n\nSee [[12 tidal gambit]].\n',
            '12 tidal gambit.md':
              '---\nglossary: A **move** you may make _twice_ per round.\n---\nEssay.\n',
          }),
          normalise,
        );
        expect(termsOf(typ)).toContain('Tidal gambit');
        expect(typ).toMatch(
          /#glossary-term\[Tidal gambit\] <h-[a-z0-9-]+> A \*move\* you may make _twice_ per round\./,
        );
      });

      it('AC-5: glossary: true on a note without a heading takes its first paragraph from the top', async () => {
        const {typ} = await printed(
          withGlossary({
            'Éclat.md':
              '---\nglossary: true\n---\nFlair without a heading.\n\nMore.\n',
          }),
          normalise,
        );
        expect(typ).toMatch(
          /#glossary-term\[Éclat\] <h-[a-z0-9-]+> Flair without a heading\./,
        );
        expect(typ).not.toContain('More.');
      });

      it('AC-7: sorted together, case ignored, Ä beside A', async () => {
        const {typ} = await printed(
          withGlossary({
            'Glossary.md': `---\nbook-part: glossary\n---\n# Glossary\n\n## Tidal Basin\n\nThe pool.\n\n## zephyr\n\nA wind.\n\n## Ärger\n\nTrouble.\n\n## Anchor\n\nHeld fast.\n`,
          }),
          normalise,
        );
        expect(termsOf(typ)).toEqual([
          'Anchor',
          'Ärger',
          'Éclat',
          'Gambit',
          'Tidal Basin',
          'zephyr',
        ]);
      });

      it('AC-7 control: without linked entries the glossary keeps its hand-written order', async () => {
        const {typ} = await printed(
          withGlossary({'Harbour.md': '# Harbour\n\nNothing linked.\n'}),
          normalise,
        );
        expect(termsOf(typ)).toEqual(['Tidal Basin', 'Anchor']);
      });

      it('AC-7: a marked note with a hand-written term is not added; Book warns with the spelling already in the glossary', async () => {
        const r = await printed(
          withGlossary({
            'Glossary.md': `---\nbook-part: glossary\n---\n# Glossary\n\n## gambit\n\nBy hand.\n`,
          }),
          normalise,
        );
        expect(termsOf(r.typ).filter((t) => /gambit/i.test(t))).toEqual([
          'gambit',
        ]);
        expect(r.typ).not.toContain(GAMBIT_TEXT);
        expect(r.book.map((w) => w.message)).toContain(
          'The glossary already has the term "gambit"; "Gambit.md" not added',
        );
      });

      it('AC-7: two marked notes with the same term: the first in book order wins, the other is not added', async () => {
        const r = await printed(
          withGlossary({
            'Harbour.md': '# Harbour\n\nSee [[Gambit]] and [[2 Gambit]].\n',
            '2 Gambit.md': '---\nglossary: The other gambit.\n---\nEssay.\n',
          }),
          normalise,
        );
        expect(r.typ).toContain(GAMBIT_TEXT);
        expect(r.typ).not.toContain('The other gambit.');
        expect(r.book.map((w) => w.message)).toContain(
          'The glossary already has the term "Gambit"; "2 Gambit.md" not added',
        );
      });

      it('AC-7: several glossary sections: the entries go into the first, the others keep their own terms only', async () => {
        const r = await printed(
          withGlossary({
            'Book.md':
              '# Lantern Coast\n\n![[Harbour]]\n\n![[Glossary]]\n\n![[Places]]\n',
            'Places.md':
              '---\nbook-part: glossary\n---\n# Places\n\n## Harbour Quay\n\nThe quay.\n',
          }),
          normalise,
        );
        expect(termsOf(r.typ)).toEqual([
          'Anchor',
          'Éclat',
          'Gambit',
          'Tidal Basin',
          'Harbour Quay',
        ]);
      });

      it('AC-7: a custom preset heading rule (Glossar: glossary) receives the entries', async () => {
        // A note named by its heading only (AC-3, property only): its terms
        // stand one level below its heading as written with Normalise
        // headings off, and nest with it on.
        const sub = normalise ? '##' : '###';
        const files = withGlossary({
          'Glossar.md': `# Glossar\n\n${sub} Tidal Basin\n\nThe pool.\n\n${sub} Anchor\n\nHeld fast.\n`,
          'Book.md':
            '# Lantern Coast\n\n![[Harbour]]\n\n![[Glossar]]\n\n![[Tides]]\n',
        });
        delete files['Glossary.md'];
        const r = await printed(files, normalise, {
          headingRules: {Glossar: 'glossary'},
        });
        expect(termsOf(r.typ)).toEqual([
          'Anchor',
          'Éclat',
          'Gambit',
          'Tidal Basin',
        ]);
        expect(r.messages('GLOSSARY_NO_SECTION')).toEqual([]);
      });
    },
  );
}
