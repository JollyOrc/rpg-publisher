// US-022 (#93) AC-5 (amended 2026-12-17 after G5): footnotes in a glossary
// entry are kept and pictures are dropped, Compile and Book together, on the
// invented Lantern Coast book (tests/support/book-matter.ts). The pages and
// the PDF read-back are in us-022-glossary-notes-routes.test.ts. Every case
// runs with Normalise headings off and on (SCAR-019). Source of truth:
// docs/user-stories/US-022-book-matter-from-notes.md, AC-5.
import {describe, expect, it} from 'vitest';
import {A5_PRINT, run} from '../../parts/book/tests/support/convert';
import {compileVault, vaultFiles} from '../support/book-matter';

const LIMIT = {timeout: 120_000};
const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const PICTURE_WARNING = (note: string): string =>
  `The glossary entry of "${note}" holds a picture; it is left out`;

/** Compile, then Book: the Typst, the assets Book copies, both warning lists. */
async function printed(files: Record<string, string>, normalise: boolean) {
  const {content, warnings} = await compileVault(files, normalise);
  const r = await run(content, {settings: {page: A5_PRINT} as never});
  return {
    content,
    typ: r.typ,
    assets: r.assets,
    compile: warnings,
    book: r.warnings,
    footnoteWarnings: r.warnings.filter((w) => w.code.startsWith('FOOTNOTE')),
  };
}
/** The Typst line of the glossary term `name`. */
const termLine = (typ: string, name: string): string => {
  const line = typ
    .split('\n')
    .find((l) => l.startsWith(`#glossary-term[${name}] <h-`));
  expect(line, `term ${name} in\n${typ}`).toBeDefined();
  return line!;
};
const count = (text: string, needle: string): number =>
  text.split(needle).length - 1;

for (const normalise of [false, true]) {
  describe(
    `US-022 AC-5 (#93) footnotes and pictures in an entry (Normalise headings ${normalise ? 'on' : 'off'})`,
    LIMIT,
    () => {
      const withEntry = (name: string, text: string) => ({
        ...vaultFiles(),
        [`${name}.md`]: text,
      });

      it('AC-5: the story example: the footnote is written after "move", from the note\'s own definition, with no FOOTNOTE_UNDEFINED', async () => {
        const r = await printed(
          withEntry(
            'Gambit',
            `${FM('glossary: true')}# Gambit\n\nA move[^1] you may make.\n\n[^1]: Twice per round.\n`,
          ),
          normalise,
        );
        expect(termLine(r.typ, 'Gambit')).toMatch(
          /> A move#footnote\[Twice per round\.\] you may make\.$/,
        );
        expect(r.footnoteWarnings).toEqual([]);
        expect(r.compile).toEqual([]);
        expect(count(r.typ, 'Twice per round.')).toBe(1);
      });

      it('AC-5: the text form `glossary: <text>` takes its definition from the note body', async () => {
        const r = await printed(
          withEntry(
            'Gambit',
            `${FM('glossary: A move[^n] you may make.')}# Gambit\n\nEssay.\n\n[^n]: Twice per round, **bold** kept.\n`,
          ),
          normalise,
        );
        expect(termLine(r.typ, 'Gambit')).toContain(
          'A move#footnote[Twice per round, *bold* kept.] you may make.',
        );
        expect(r.footnoteWarnings).toEqual([]);
      });

      it('AC-5 (SCAR-011): the same label [^1] in an entry and in a chapter, the chapter after the glossary, is two footnotes with their own texts', async () => {
        const files = withEntry(
          'Gambit',
          `${FM('glossary: A move[^1] you may make.')}# Gambit\n\nEssay.\n\n[^1]: Twice per round.\n`,
        );
        files['Harbour.md'] =
          '# Harbour\n\nHarbour prose.[^1] See [[Gambit]].\n\n[^1]: Quay height.\n';
        const r = await printed(files, normalise);
        expect(r.footnoteWarnings).toEqual([]);
        expect(termLine(r.typ, 'Gambit')).toContain(
          '#footnote[Twice per round.]',
        );
        expect(r.typ).toContain('Harbour prose.#footnote[Quay height.]');
        for (const text of ['Twice per round.', 'Quay height.']) {
          expect(count(r.typ, text), text).toBe(1);
        }
      });

      it('AC-5 (SCAR-011): two entries with the same label each keep their own text', async () => {
        const files = withEntry(
          'Gambit',
          `${FM('glossary: A move[^1].')}# Gambit\n\nE.\n\n[^1]: Gambit note.\n`,
        );
        files['Éclat.md'] =
          `${FM('glossary: Flair[^1].')}# Éclat\n\nE.\n\n[^1]: Eclat note.\n`;
        const r = await printed(files, normalise);
        expect(r.footnoteWarnings).toEqual([]);
        expect(termLine(r.typ, 'Gambit')).toContain('#footnote[Gambit note.]');
        expect(termLine(r.typ, 'Éclat')).toContain('#footnote[Eclat note.]');
      });

      it('AC-5: an inline footnote ^[note] in an entry is kept as written', async () => {
        const r = await printed(
          withEntry(
            'Gambit',
            `${FM('glossary: A move^[Twice per round.] you may make.')}# Gambit\n\nEssay.\n`,
          ),
          normalise,
        );
        expect(termLine(r.typ, 'Gambit')).toContain(
          'A move#footnote[Twice per round.] you may make.',
        );
        expect(r.footnoteWarnings).toEqual([]);
      });

      it('AC-5: a reference whose note holds no definition warns as in the body, once, also when a chapter defines that label', async () => {
        const files = withEntry(
          'Gambit',
          `${FM('glossary: A move[^1] you may make.')}# Gambit\n\nEssay.\n`,
        );
        files['Tides.md'] =
          '# Tides\n\nTides prose.[^1]\n\n[^1]: Spring tide.\n';
        const r = await printed(files, normalise);
        expect(r.footnoteWarnings.map((w) => w.code)).toEqual([
          'FOOTNOTE_UNDEFINED',
        ]);
        // The chapter's footnote is not borrowed by the entry.
        expect(termLine(r.typ, 'Gambit')).not.toContain('Spring tide.');
        expect(termLine(r.typ, 'Gambit')).not.toContain('#footnote');
        expect(r.typ).toContain('Tides prose.#footnote[Spring tide.]');
      });

      it('AC-5: a definition of the note that the entry does not reference is not carried and warns nothing', async () => {
        const r = await printed(
          withEntry(
            'Gambit',
            `${FM('glossary: A move.')}# Gambit\n\nEssay.[^2]\n\n[^2]: Body only.\n`,
          ),
          normalise,
        );
        expect(r.footnoteWarnings).toEqual([]);
        expect(termLine(r.typ, 'Gambit')).not.toContain('#footnote');
      });

      for (const [form, picture] of [
        ['embedded', '![[pic.png]]'],
        ['Markdown', '![a lamp](pic.png)'],
      ] as const) {
        it(`AC-5: a ${form} picture in the text form is left out; one paragraph; one warning; nothing copied`, async () => {
          const files = withEntry(
            'Gambit',
            `${FM(`glossary: A move ${picture} you may make.`)}# Gambit\n\nEssay.\n`,
          );
          files['pic.png'] = 'png';
          const r = await printed(files, normalise);
          const line = termLine(r.typ, 'Gambit');
          expect(line).toMatch(/> A move you may make\.$/);
          expect(r.typ).not.toMatch(/#image|#figure|pic\.png/);
          expect(r.compile.filter((m) => m.includes('picture'))).toEqual([
            PICTURE_WARNING('Gambit.md'),
          ]);
          expect(r.assets).toEqual([]);
          expect(r.content).not.toContain('assets/pic.png');
        });
      }

      it('AC-5: pictures in the first paragraph and in a footnote text are left out and warn once for the note', async () => {
        const files = withEntry(
          'Gambit',
          `${FM('glossary: true')}# Gambit\n\nA move[^1] ![[pic.png]] you may ![x](pic.png) make.\n\n[^1]: Twice ![[pic.png]] per round.\n`,
        );
        files['pic.png'] = 'png';
        const r = await printed(files, normalise);
        expect(r.compile.filter((m) => m.includes('picture'))).toEqual([
          PICTURE_WARNING('Gambit.md'),
        ]);
        expect(termLine(r.typ, 'Gambit')).toMatch(
          /> A move#footnote\[Twice per round\.\] you may make\.$/,
        );
        expect(r.assets).toEqual([]);
      });

      it('AC-5 control: an entry without footnotes or pictures is handed over as before, with no notes key', async () => {
        const {content} = await compileVault(vaultFiles(), normalise);
        const lines = /```o2t-glossary-entries\n([\s\S]*?)\n```\n$/
          .exec(content)![1]!
          .split('\n')
          .map((l) => Object.keys(JSON.parse(l) as object));
        expect(lines.length).toBe(2);
        for (const keys of lines)
          expect(keys).toEqual(['term', 'file', 'text']);
      });
    },
  );
}
