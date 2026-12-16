// US-018 AC-10 (#82): Compile and Book together. A marker on the opening
// heading of an embedded note does in the compiled book what it does in a
// direct export of the same text, for every marker Book reads.
import {describe, expect, it} from 'vitest';
import {run} from '../../parts/book/tests/support/convert';

/** Loaded at run time: the part type-checks under its own tsconfig. */
const VC_COMPILER = '../../parts/compile/plugin/src/compiler';
async function compile(files: Record<string, string>): Promise<string> {
  const module = (await import(/* @vite-ignore */ VC_COMPILER)) as {
    InMemoryVaultCompiler: new (
      files: Record<string, string>,
      options: Record<string, unknown>,
    ) => {compile(start: string): {content: string}};
  };
  return new module.InMemoryVaultCompiler(files, {
    normaliseHeadings: true,
  }).compile('Book.md').content;
}

const REST = [
  'Opening prose of the harbour.',
  '',
  '### Pier',
  'Prose of the pier.',
].join('\n');

/**
 * Typst and warning codes. The direct notes below are spaced as Compile spaces
 * its output (no blank line under a heading), so source lines are equal too.
 */
const outcome = async (source: string) => {
  const {typ, warnings} = await run(source);
  return {
    typ,
    codes: warnings.map((w) => w.code),
  };
};

describe('US-018 AC-10 compiled equals direct', () => {
  for (const [marker, code] of [
    ['%% columns %%', null],
    ['<!-- columns -->', null],
    ['%% keep %%', null],
    ['%% keep %% %% columns %%', null],
    ['%% images page %%', null],
    ['%% images wrong %%', 'IMAGES_PIECE_UNKNOWN'],
    ['%% /images %%', 'IMAGES_NOT_ALONE'],
    ['%% spread %%', 'TABLE_SPREAD_IGNORED'],
    ['%% chapter-marginalia: Watch %%', 'MARGINALIA_IGNORED'],
    ['%% /keep %%', null],
  ] as const) {
    it(`${marker}${code === null ? '' : ` (${code})`}`, async () => {
      const compiled = await outcome(
        await compile({
          'Book.md': '# Book\n\nIntro.\n\n![[Harbour]]\n',
          'Harbour.md': `# Harbour ${marker}\n\n${REST.replace('###', '##')}\n`,
        }),
      );
      const direct = await outcome(
        `# Book\nIntro.\n\n## Harbour ${marker}\n${REST}\n`,
      );
      expect(compiled).toEqual(direct);
      if (code !== null) expect(compiled.codes).toContain(code);
    });
  }

  it('control: the columns marker changes the Typst', async () => {
    const book = (marker: string) =>
      `# Book\n\nIntro.\n\n## Harbour ${marker}\n\n${REST}\n`;
    expect((await outcome(book('%% columns %%'))).typ).not.toBe(
      (await outcome(book(''))).typ,
    );
  });

  for (const marker of ['%% columns %%', '<!-- columns -->']) {
    it(`a link to the note finds its title with ${marker}`, async () => {
      const {warnings, typ} = await run(
        await compile({
          'Book.md': '# Book\n\nSee [[Harbour]].\n\n![[Harbour]]\n',
          'Harbour.md': `# Harbour ${marker}\n\n${REST}\n`,
        }),
      );
      expect(warnings.filter((w) => w.code.startsWith('LINK_'))).toEqual([]);
      expect(typ).toMatch(/#link\(/);
    });
  }
});
