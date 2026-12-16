// US-018 AC-12 (#84): Compile and Book together. A section embed of a heading
// with `#`, `:`, `|` or `^` that Obsidian writes as spaces in a link is found by
// Compile, and the compiled book converts as the same text does when it is
// written direct. A compiled book with a link to a marked heading resolves in
// Book as before (the new match of Book applies only when the old rules find
// nothing).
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

const DOCK =
  '# Mole\n\nPrelude.\n\n## Night: noon\n\nText of the night.\n\n## Quay\n\nQuay text.\n';
const CH =
  '# Harbour\n\nProse.\n\n## Pier %% columns %%\n\nMore of the pier.\n\n## Quay\n\nQuay text.\n';

const outcome = async (source: string) => {
  const {typ, warnings} = await run(source);
  return {typ, codes: warnings.map((w) => w.code)};
};

describe('US-018 AC-12 compiled books', () => {
  for (const normalise of [true, false]) {
    for (const embed of [
      '![[Dock#Night noon]]',
      '![x](Dock.md#Night%20noon)',
    ]) {
      it(`${embed} gives what the same text gives direct, normalise ${normalise}`, async () => {
        const compiled = await compile(
          {'Book.md': `# Book\n\nIntro.\n\n${embed}\n`, 'Dock.md': DOCK},
          normalise,
        );
        expect(compiled.warnings).toEqual([]);
        const direct = await outcome(
          '# Book\nIntro.\n\n## Night: noon\nText of the night.\n',
        );
        expect(await outcome(compiled.content)).toEqual(direct);
      });
    }

    it(`control: the heading with its colon is the same book, normalise ${normalise}`, async () => {
      const by = async (anchor: string) =>
        (
          await compile(
            {'Book.md': `# Book\n\n![[Dock#${anchor}]]\n`, 'Dock.md': DOCK},
            normalise,
          )
        ).content;
      expect(await by('Night noon')).toEqual(await by('Night: noon'));
    });

    for (const link of [
      '[[Ch#Pier columns]]',
      '[x](Ch.md#Pier%20columns)',
      '[[Ch#Pier %% columns %%]]',
      '[[Ch#Harbour#Pier columns]]',
    ]) {
      it(`${link}: the compiled book links as before, normalise ${normalise}`, async () => {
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
  }
});
