// US-022 (#47): one invented book with colophon, glossary and back notes as
// separate notes, as chapter notes (what Compile reads) and as one note (what
// a direct export reads, written as the author would by hand with the
// heading rules of US-017 and US-026). Lantern Coast, synthetic (SCAR-035).
// The two forms must print the same book (AC-9).

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;

export const GAMBIT_TEXT = 'A move you may make twice per round.';
export const BASIN_TEXT = 'The pool of dice.';
export const ANCHOR_TEXT = 'Held fast.';
export const ECLAT_TEXT = 'Flair in the face of danger.';
export const COLOPHON_TEXT = 'Printed in 2026 by Probe Press.';
export const BACK_TEXT = 'Thanks to the lamplighters.';
/** The terms in the order the glossary prints them (D5). */
export const TERMS = ['Anchor', 'Éclat', 'Gambit', 'Tidal Basin'];

/** The starting note: chapters, the glossary between them, matter last. */
export const START =
  '# Lantern Coast\n\n![[Harbour]]\n\n![[Glossary]]\n\n![[Tides]]\n\n![[Imprint]]\n\n![[Afterword]]\n';

/** The notes of the vault by name (without `.md`). */
export function notes(): Record<string, string> {
  return {
    Harbour: '# Harbour\n\nHarbour prose. See [[Gambit]] and [[Éclat]].\n',
    Tides: '# Tides\n\nTides prose.\n',
    Glossary: `${FM('book-part: glossary')}# Glossary\n\nTerms of the coast.\n\n## Tidal Basin\n\n${BASIN_TEXT}\n\n## Anchor\n\n${ANCHOR_TEXT}\n`,
    Gambit: `${FM(`glossary: ${GAMBIT_TEXT}`)}# Gambit\n\nAn essay on gambits.\n`,
    Éclat: `${FM('glossary: true')}# Éclat\n\n${ECLAT_TEXT}\n\nA second paragraph of Éclat.\n`,
    Imprint: `${FM('book-part: colophon')}# Imprint\n\n${COLOPHON_TEXT}\n`,
    Afterword: `${FM('book-part: back-notes')}# Afterword\n\n${BACK_TEXT}\n`,
  };
}

/** The vault as files by path, for Compile's in-memory compiler. */
export const vaultFiles = (): Record<string, string> => ({
  'Book.md': START,
  ...Object.fromEntries(
    Object.entries(notes()).map(([name, text]) => [`${name}.md`, text]),
  ),
});

/**
 * The same book as one note, as the author writes it by hand: the colophon,
 * the glossary with its terms sorted, the back notes, all with the heading
 * rules of the built-in mapping.
 */
export const oneNote = (): string =>
  [
    '# Lantern Coast',
    '## Harbour',
    'Harbour prose. See [Gambit](#Gambit) and [Éclat](#Éclat).',
    '## Glossary',
    'Terms of the coast.',
    `### Anchor\n\n${ANCHOR_TEXT}`,
    `### Éclat\n\n${ECLAT_TEXT}`,
    `### Gambit\n\n${GAMBIT_TEXT}`,
    `### Tidal Basin\n\n${BASIN_TEXT}`,
    '## Tides',
    'Tides prose.',
    `## Colophon\n\n${COLOPHON_TEXT}`,
    `## Back notes\n\n${BACK_TEXT}`,
    '',
  ].join('\n\n');

/** A preset note: A5, a contents with two levels (the contents line, AC-9). */
export const presetText = (facing: boolean): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    '  trimSize: A5',
    `  facingPages: ${facing}`,
    'toc:',
    '  depth: 2',
    '---',
    '',
  ].join('\n');

const VC_COMPILER = '../../parts/compile/plugin/src/compiler';

/**
 * Compile's in-memory compiler over `files`, loaded at run time (the part
 * type-checks under its own tsconfig).
 */
export async function compileVault(
  files: Record<string, string>,
  normaliseHeadings: boolean,
  start = 'Book.md',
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
  }).compile(start);
  return {content: r.content, warnings: r.warningDetails.map((w) => w.message)};
}
