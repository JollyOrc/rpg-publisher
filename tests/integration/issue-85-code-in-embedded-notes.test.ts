// Compile US-1.4 AC-2, AC-8 (#85): Compile and Book together. The ticket's
// example, compiled and run through Book, prints the code as written, and
// equals the direct export of the text it should have produced. The pictures
// and notes that are real embeds still arrive.
import {describe, expect, it} from 'vitest';
import {run} from '../../parts/book/tests/support/convert';

/** Loaded at run time: the part type-checks under its own tsconfig. */
const VC_COMPILER = '../../parts/compile/plugin/src/compiler';
async function compile(
  files: Record<string, string>,
  normaliseHeadings: boolean,
): Promise<{content: string; warnings: string[]}> {
  const module = (await import(/* @vite-ignore */ VC_COMPILER)) as {
    InMemoryVaultCompiler: new (
      files: Record<string, string>,
      options: Record<string, unknown>,
    ) => {
      compile(start: string): {
        content: string;
        warningDetails: {message: string}[];
      };
    };
  };
  const r = new module.InMemoryVaultCompiler(files, {
    normaliseHeadings,
  }).compile('Book.md');
  return {content: r.content, warnings: r.warningDetails.map((w) => w.message)};
}

/** The ticket's own notes (SCAR-023: the named example first, exactly). */
const TICKET = {
  'Book.md': '# B\n\n![[A]]\n',
  'A.md': '# A\n\n```\n![x](Note.md)\n```\n',
  'Note.md': '# Note\n\nSECRET.\n',
};

const outcome = async (source: string) => {
  const {typ, warnings} = await run(source);
  return {typ, codes: warnings.map((w) => w.code)};
};

describe('Compile #85 compiled, then Book', () => {
  for (const normalise of [true, false]) {
    it(`the ticket example prints the code as written, normalise ${normalise}`, async () => {
      const compiled = await compile(TICKET, normalise);
      expect(compiled.warnings).toEqual([]);
      const {typ, warnings} = await run(compiled.content);
      expect(warnings).toEqual([]);
      // The text of the code block, as written, and nothing of the other note.
      expect(typ).toContain('![x](Note.md)');
      expect(typ).not.toContain('SECRET');
      // The same Typst and warnings as the book written by hand.
      expect(await outcome(compiled.content)).toEqual(
        await outcome('# B\n\n## A\n```\n![x](Note.md)\n```\n'),
      );
    });

    it(`two deep, a tilde fence and inline code, normalise ${normalise}`, async () => {
      const compiled = await compile(
        {
          'Book.md': '# B\n\n![[M]]\n',
          'M.md': '# M\n\n![[A]]\n',
          'A.md':
            '# A\n\n~~~\n![x](Note.md#Note)\n~~~\n\nWrite `![x](pic.png)` so.\n',
          'Note.md': '# Note\n\nSECRET.\n',
          'pic.png': 'x',
        },
        normalise,
      );
      expect(compiled.warnings).toEqual([]);
      const {typ, warnings} = await run(compiled.content);
      expect(warnings).toEqual([]);
      expect(typ).toContain('![x](Note.md#Note)');
      expect(typ).toContain('![x](pic.png)');
      expect(typ).not.toContain('SECRET');
    });

    it(`control: a real markdown embed beside the code still arrives, normalise ${normalise}`, async () => {
      const compiled = await compile(
        {
          ...TICKET,
          'A.md': '# A\n\n```\n![x](Note.md)\n```\n\n![y](Note.md)\n',
        },
        normalise,
      );
      const {typ} = await run(compiled.content);
      expect(typ).toContain('![x](Note.md)');
      expect(typ).toContain('SECRET');
    });
  }
});
