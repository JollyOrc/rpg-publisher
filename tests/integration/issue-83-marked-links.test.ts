// US-018 AC-11 (#83): Compile and Book together. A link or section embed that
// Obsidian resolves to a heading with a marker is resolved by Compile, and the
// compiled book then converts as the same text does when it is written direct.
import {describe, expect, it} from 'vitest';
import {run} from '../../parts/book/tests/support/convert';

/** Loaded at run time: the part type-checks under its own tsconfig. */
const VC_COMPILER = '../../parts/compile/plugin/src/compiler';
async function compile(
  files: Record<string, string>,
  normaliseHeadings = true,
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

const CH =
  '# Harbour\n\nProse.\n\n## Pier %% columns %%\n\nMore of the pier.\n\n## Quay\n\nQuay text.\n';

const outcome = async (source: string) => {
  const {typ, warnings} = await run(source);
  return {typ, codes: warnings.map((w) => w.code)};
};

describe('US-018 AC-11 compiled books', () => {
  for (const normalise of [true, false]) {
    for (const link of [
      '[[Ch#Pier columns]]',
      '[[Ch#Pier columns|there]]',
      '[x](Ch.md#Pier%20columns)',
      '[[Ch#Harbour#Pier columns]]',
      '[[Ch#Pier %% columns %%]]',
    ]) {
      it(`${link} reaches the heading in Book, normalise ${normalise}`, async () => {
        const compiled = await compile(
          {'Book.md': `# Book\n\n${link}\n\n![[Ch]]`, 'Ch.md': CH},
          normalise,
        );
        expect(compiled.warnings).toEqual([]);
        const {warnings, typ} = await run(compiled.content);
        expect(warnings.filter((w) => w.code.startsWith('LINK_'))).toEqual([]);
        expect(typ).toMatch(/#link\(/);
      });
    }

    it(`control: Compile's own warning is the only one for #Pier, normalise ${normalise}`, async () => {
      const compiled = await compile(
        {'Book.md': '# Book\n\n[[Ch#Pier]]\n\n![[Ch]]', 'Ch.md': CH},
        normalise,
      );
      expect(compiled.warnings).toEqual(['Missing heading anchor: Ch#Pier']);
    });

    it(`a section embed gives what the same text gives direct, normalise ${normalise}`, async () => {
      const compiled = await compile(
        {
          'Book.md': '# Book\n\nIntro.\n\n![[Ch#Pier columns]]\n',
          'Ch.md': CH,
        },
        normalise,
      );
      expect(compiled.warnings).toEqual([]);
      const direct = await outcome(
        '# Book\nIntro.\n\n## Pier %% columns %%\nMore of the pier.\n',
      );
      expect(await outcome(compiled.content)).toEqual(direct);
    });
  }

  it('control: the marker still changes the Typst of the embedded section', async () => {
    const book = (marker: string) =>
      `# Book\n\nIntro.\n\n## Pier ${marker}\n\nMore of the pier.\n`;
    expect((await outcome(book('%% columns %%'))).typ).not.toBe(
      (await outcome(book(''))).typ,
    );
  });
});
