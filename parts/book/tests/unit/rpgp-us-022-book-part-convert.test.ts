// RPG Publisher US-022 (#47) AC-1 (Book side), AC-2, AC-3 (Book side), AC-8
// (anchors) — the `o2t-book-part` block as `convert` reads it. The block is
// what Compile writes for a note's `book-part` property (Compile side:
// parts/compile/tests/integration/rpgp-us-022-book-part-block.test.ts);
// the reader of the block is Book (SCAR-039, SCAR-040). Normalise headings
// belongs to Compile and is not seen here; the same notes through Compile
// with it on and off are in tests/integration/us-022-book-matter.test.ts.
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
// root). Red until US-022 is implemented (G2, 2026-12-17); cases named
// "control" or "guard" describe behaviour that exists today and are green now.
// Not the Book part's own US-022 (the Obsidian2Typst story of that number
// is in the part's history), SCAR-011.
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import type {Warning} from '../../src/core/emit';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import {SETTINGS, run} from '../support/convert';

interface Book {
  colophonHeading?: 'hidden' | 'printed';
  backNotesHeading?: 'hidden' | 'printed';
}

const convertWith = (
  source: string,
  opts: {book?: Book; rules?: Record<string, string>} = {},
) =>
  run(source, {
    settings: {
      ...SETTINGS,
      book: opts.book ?? {},
      ...(opts.rules === undefined ? {} : {headingRules: opts.rules}),
    } as unknown as ConvertSettings,
  });

const blk = (role: string): string => `\`\`\`o2t-book-part\n${role}\n\`\`\``;
const at = (typ: string, needle: string): number => {
  const i = typ.indexOf(needle);
  expect(i, `"${needle}" in\n${typ}`).toBeGreaterThanOrEqual(0);
  return i;
};
const codes = (warnings: readonly Warning[], prefix = ''): string[] =>
  warnings.filter((w) => w.code.startsWith(prefix)).map((w) => w.code);
const lineOf = (source: string, text: string): number =>
  source.split('\n').indexOf(text) + 1;
/** Any printed heading line of `title` (a hidden one is a metadata label). */
const printedHeading = (typ: string, title: string): boolean =>
  new RegExp(`^(=+|#heading\\([^\\n]*\\)\\[)\\s*${title}`, 'm').test(typ);

const BODY = '# Book\n\n## Rules\n\nBody text.\n\n';
const COLOPHON = `${blk('colophon')}\n## Imprint\n\nPrinted in 2026.\n\n`;

describe('RPG Publisher US-022 AC-1 the role from the block (Book side)', () => {
  it('AC-1: a colophon block gives the heading after it the colophon role: moved before the body, heading hidden', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${COLOPHON}## Tides\n\nTides text.`,
    );
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(
      at(typ, 'Rules <h-rules>'),
    );
    expect(at(typ, 'Tides text.')).toBeGreaterThan(at(typ, 'Body text.'));
    expect(typ).toContain('#metadata(none) <h-imprint>');
    expect(printedHeading(typ, 'Imprint')).toBe(false);
    expect(typ).not.toContain('o2t-book-part');
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
  });

  it('AC-1 control: without the block a note called Imprint stays in the body with its heading', async () => {
    const {typ} = await convertWith(
      `${BODY}## Imprint\n\nPrinted in 2026.\n\n## Tides\n\nTides text.`,
    );
    expect(at(typ, 'Printed in 2026.')).toBeGreaterThan(at(typ, 'Body text.'));
    expect(printedHeading(typ, 'Imprint')).toBe(true);
  });

  it('AC-1: with colophonHeading printed the heading is printed, at the front', async () => {
    const {typ} = await convertWith(`${BODY}${COLOPHON}`, {
      book: {colophonHeading: 'printed'},
    });
    expect(printedHeading(typ, 'Imprint')).toBe(true);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(at(typ, 'Imprint')).toBeLessThan(at(typ, 'Rules <h-rules>'));
  });

  it('AC-1: a back-notes block moves the section after the last body block', async () => {
    const {typ} = await convertWith(
      `${BODY}${blk('back-notes')}\n## Afterword\n\nNote text.\n\n## Tides\n\nTides text.`,
    );
    expect(at(typ, 'Note text.')).toBeGreaterThan(at(typ, 'Tides text.'));
    expect(printedHeading(typ, 'Afterword')).toBe(false);
  });

  it('AC-1: a glossary block makes the headings one level below the heading terms, whatever its text', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('glossary')}\n## Lexicon\n\nTerms.\n\n### Gambit\n\nA move.\n\n### Tidal Basin\n\nThe pool.\n`,
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(typ).toContain(
      '#glossary-term[Tidal Basin] <h-tidal-basin> The pool.',
    );
    // AC-4: a glossary heading with terms is written without a number.
    expect(typ).toMatch(
      /^#heading\(level: 2, numbering: none\)\[Lexicon\] <h-lexicon>$/m,
    );
    expect(codes(warnings, 'HEADING_RULE')).toEqual([]);
    expect(typ).not.toContain('o2t-book-part');
  });

  it('AC-1: a glossary block with no headings below its heading changes nothing and gives HEADING_RULE_NO_TERMS', async () => {
    const source = `${BODY}${blk('glossary')}\n## Lexicon\n\nOnly an introduction.\n`;
    const {typ, warnings} = await convertWith(source);
    expect(codes(warnings, 'HEADING_RULE')).toEqual(['HEADING_RULE_NO_TERMS']);
    expect(warnings.find((w) => w.code === 'HEADING_RULE_NO_TERMS')?.line).toBe(
      lineOf(source, '## Lexicon'),
    );
    expect(typ).toMatch(/^== Lexicon <h-lexicon>$/m);
    expect(typ).not.toContain('glossary-term');
  });

  for (const [label, text] of [
    ['other text in the block', 'colophon extra'],
    ['a word that is no role', 'chapter'],
    ['two roles', 'colophon glossary'],
  ] as Array<[string, string]>) {
    it(`AC-1 (SCAR-039): ${label} is not the marker: printed as a code block, no role`, async () => {
      const {typ, warnings} = await convertWith(
        `${BODY}\`\`\`o2t-book-part\n${text}\n\`\`\`\n## Imprint\n\nPrinted in 2026.`,
      );
      expect(typ).toContain(text);
      expect(printedHeading(typ, 'Imprint')).toBe(true);
      expect(at(typ, 'Printed in 2026.')).toBeGreaterThan(
        at(typ, 'Body text.'),
      );
      expect(codes(warnings, 'BOOK_PART')).toEqual([]);
    });
  }

  it('AC-1 (SCAR-039): an empty o2t-book-part block holds no role: printed as a code block', async () => {
    const {typ} = await convertWith(
      `${BODY}\`\`\`o2t-book-part\n\`\`\`\n## Imprint\n\nPrinted in 2026.`,
    );
    expect(typ).toContain('o2t-book-part');
    expect(printedHeading(typ, 'Imprint')).toBe(true);
  });

  it('AC-1 (SCAR-039 guard): a code block with the marker inside a longer fence stays code', async () => {
    const {typ} = await convertWith(
      `${BODY}\`\`\`\`markdown\n${blk('colophon')}\n\`\`\`\`\n\n## Imprint\n\nPrinted in 2026.`,
    );
    expect(typ).toContain('o2t-book-part');
    expect(printedHeading(typ, 'Imprint')).toBe(true);
  });

  it('AC-1: two colophon blocks are joined in note order with BOOK_PART_JOINED at the second heading', async () => {
    const source = `${BODY}${blk('colophon')}\n## Imprint\n\nFirst.\n\n${blk('colophon')}\n## Credits\n\nSecond.\n`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings.filter((w) => w.code === 'BOOK_PART_JOINED').map((w) => w.line),
    ).toEqual([lineOf(source, '## Credits')]);
    expect(at(typ, 'First.')).toBeLessThan(at(typ, 'Second.'));
    expect(at(typ, 'Second.')).toBeLessThan(at(typ, 'Body text.'));
  });

  it('AC-1: a block colophon with no text and a hidden heading is left out with BOOK_PART_EMPTY', async () => {
    const source = `${BODY}${blk('colophon')}\n## Imprint\n`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings.filter((w) => w.code === 'BOOK_PART_EMPTY').map((w) => w.line),
    ).toEqual([lineOf(source, '## Imprint')]);
    expect(typ).not.toContain('<h-imprint>');
  });
});

describe('RPG Publisher US-022 AC-2 heading rules still work, and the conflict', () => {
  for (const [label, heading, body, check] of [
    [
      '# Colophon heading',
      '# Colophon',
      'Printed in 2026.',
      (typ: string) =>
        expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.')),
    ],
    [
      '# Back notes heading',
      '# Back notes',
      'Note text.',
      (typ: string) =>
        expect(at(typ, 'Note text.')).toBeGreaterThan(at(typ, 'Body text.')),
    ],
  ] as Array<[string, string, string, (typ: string) => void]>) {
    it(`AC-2 control: a ${label} keeps its role without a block`, async () => {
      const {typ, warnings} = await convertWith(
        `# Rules\n\nBody text.\n\n${heading}\n\n${body}\n`,
      );
      check(typ);
      expect(codes(warnings, 'BOOK_PART')).toEqual([]);
    });
  }

  it('AC-2 control: a # Glossary heading keeps its terms without a block', async () => {
    const {typ, warnings} = await convertWith(
      '# Rules\n\nBody.\n\n# Glossary\n\n## Gambit\n\nA move.\n',
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(codes(warnings)).toEqual([]);
  });

  it('AC-2 control: a heading mapped by headingRules keeps its role without a block', async () => {
    const {typ} = await convertWith(
      `${BODY}## Imprint\n\nPrinted in 2026.\n\n## Tides\n\nTides text.`,
      {rules: {Imprint: 'colophon'}},
    );
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
  });

  it('AC-2: a block and the built-in rule on the same heading, same role: they agree, no warning', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('colophon')}\n## Colophon\n\nPrinted in 2026.\n`,
    );
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(typ).not.toContain('o2t-book-part');
  });

  it('AC-2: a block and a headingRules mapping on the same heading, same role: they agree', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('colophon')}\n## Imprint\n\nPrinted in 2026.\n`,
      {rules: {Imprint: 'colophon'}},
    );
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(typ).not.toContain('o2t-book-part');
  });

  it('AC-2: when they differ the block wins and Book warns BOOK_PART_CONFLICT at the heading (block glossary, heading rule colophon)', async () => {
    const source = `${BODY}${blk('glossary')}\n## Colophon\n\nTerms.\n\n### Gambit\n\nA move.\n`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings
        .filter((w) => w.code === 'BOOK_PART_CONFLICT')
        .map((w) => w.line),
    ).toEqual([lineOf(source, '## Colophon')]);
    // The block wins: a glossary, not a colophon: it stays where it is.
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(at(typ, 'Terms.')).toBeGreaterThan(at(typ, 'Body text.'));
  });

  it('AC-2: block colophon on the built-in glossary heading: conflict, the block wins (moved to the front)', async () => {
    const source = `${BODY}${blk('colophon')}\n## Glossary\n\nPrinted in 2026.\n`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings
        .filter((w) => w.code === 'BOOK_PART_CONFLICT')
        .map((w) => w.line),
    ).toEqual([lineOf(source, '## Glossary')]);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(codes(warnings, 'HEADING_RULE_NO_TERMS')).toEqual([]);
  });

  it('AC-2: block back-notes on a heading mapped to colophon: conflict, the block wins (moved to the end)', async () => {
    const source = `${BODY}${blk('back-notes')}\n## Imprint\n\nNote text.\n\n## Tides\n\nTides text.\n`;
    const {typ, warnings} = await convertWith(source, {
      rules: {Imprint: 'colophon'},
    });
    expect(
      warnings
        .filter((w) => w.code === 'BOOK_PART_CONFLICT')
        .map((w) => w.message),
    ).toEqual([
      'The heading "Imprint" has the rule colophon but its note says book-part: back-notes; the note wins',
    ]);
    expect(at(typ, 'Note text.')).toBeGreaterThan(at(typ, 'Tides text.'));
  });

  it('AC-2: a heading rule mapped to none plus a block: the block applies with no warning', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('colophon')}\n## Colophon\n\nPrinted in 2026.\n`,
      {rules: {Colophon: 'none'}},
    );
    expect(warnings.map((w) => w.code)).toEqual([]);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(typ).not.toContain('o2t-book-part');
  });
});

describe('RPG Publisher US-022 AC-1 direct export, containers, no heading', () => {
  it("AC-1: exported directly, the note's own book-part: colophon gives its first heading the role (hidden)", async () => {
    const {typ, warnings} = await convertWith(
      '---\nbook-part: colophon\n---\n# Imprint\n\nPrinted in 2026.\n',
    );
    expect(typ).toContain('#metadata(none) <h-imprint>');
    expect(printedHeading(typ, 'Imprint')).toBe(false);
    expect(typ).toContain('Printed in 2026.');
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
  });

  it("AC-1: exported directly, the note's own book-part: glossary makes its terms run-in", async () => {
    const {typ} = await convertWith(
      '---\nbook-part: glossary\n---\n# Lexicon\n\n## Gambit\n\nA move.\n',
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
  });

  for (const [label, wrap] of [
    ['a quote', (l: string) => `> ${l}`],
    [
      'a callout',
      (l: string) => (l.startsWith('```o2t') ? `> ${l}` : `> ${l}`),
    ],
    ['a list item', (l: string) => `- ${l}`],
  ] as Array<[string, (l: string) => string]>) {
    it(`AC-1 (SCAR-041): a block inside ${label} is not read: BOOK_PART_IN_CONTAINER at the block, no role`, async () => {
      const lines = ['```o2t-book-part', 'colophon', '```'];
      const inner = (label === 'a callout' ? ['[!note] Box'] : []).concat(
        lines,
      );
      const block = inner.map((l, i) =>
        label === 'a list item' ? (i === 0 ? `- ${l}` : `  ${l}`) : wrap(l),
      );
      const source = `${BODY}${block.join('\n')}\n\n## Imprint\n\nPrinted in 2026.\n`;
      const {typ, warnings} = await convertWith(source);
      const open = block.findIndex((l) => l.includes('```o2t-book-part'));
      expect(
        warnings
          .filter((w) => w.code === 'BOOK_PART_IN_CONTAINER')
          .map((w) => w.line),
      ).toEqual([lineOf(source, block[open]!)]);
      expect(printedHeading(typ, 'Imprint')).toBe(true);
      expect(at(typ, 'Printed in 2026.')).toBeGreaterThan(
        at(typ, 'Body text.'),
      );
    });
  }

  it('AC-1: a block with no heading after it is dropped with BOOK_PART_NO_HEADING at the block', async () => {
    const source = `${BODY}${blk('colophon')}\nText but no heading after the block.\n`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings
        .filter((w) => w.code === 'BOOK_PART_NO_HEADING')
        .map((w) => w.line),
    ).toEqual([lineOf(source, '```o2t-book-part')]);
    expect(typ).not.toContain('o2t-book-part');
  });
});

describe('RPG Publisher US-022 AC-3 terms one level below the note heading (Book side)', () => {
  it('AC-3: the terms of a block glossary one level deeper in the book (### Lexicon, #### terms) are run-in', async () => {
    const {typ, warnings} = await convertWith(
      `# Book\n\n## Part\n\nPart text.\n\n${blk('glossary')}\n### Lexicon\n\nTerms.\n\n#### Gambit\n\nA move.\n\n#### Tidal Basin\n\nThe pool.\n`,
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(typ).toContain(
      '#glossary-term[Tidal Basin] <h-tidal-basin> The pool.',
    );
    expect(codes(warnings, 'HEADING_RULE')).toEqual([]);
  });

  it('AC-3: the glossary section ends at the next heading of its level or higher', async () => {
    const {typ} = await convertWith(
      `${BODY}${blk('glossary')}\n## Lexicon\n\n### Gambit\n\nA move.\n\n## Tides\n\nTides text.\n\n### Surf\n\nSurf text.\n`,
    );
    expect(typ).toContain('#glossary-term[Gambit]');
    expect(typ).not.toContain('#glossary-term[Surf]');
    expect(typ).toMatch(/^=== Surf <h-surf>$/m);
  });

  it('AC-3 control: a hand-written # Glossary with no headings below it gives HEADING_RULE_NO_TERMS as today', async () => {
    const {warnings, typ} = await convertWith(
      '# Rules\n\nBody.\n\n# Glossary\n\nOnly an introduction.\n',
    );
    expect(codes(warnings, 'HEADING_RULE')).toEqual(['HEADING_RULE_NO_TERMS']);
    expect(typ).not.toContain('glossary-term');
  });
});

describe('RPG Publisher US-022 AC-8 anchors of terms (Book side)', () => {
  it('AC-8 (SCAR-011) control: a term and a heading with the same text have different anchors', async () => {
    const {typ} = await convertWith(
      '# Book\n\n## Gambit\n\nA chapter.\n\n## Glossary\n\n### Gambit\n\nA move.\n',
    );
    const labels = [...typ.matchAll(/<(h-[a-z0-9-]+)>/g)].map((m) => m[1]);
    expect(labels).toContain('h-gambit');
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('AC-8 (SCAR-011) control: a heading whose text looks like the suffixed anchor of a term does not clash', async () => {
    const {typ} = await convertWith(
      '# Book\n\n## Gambit\n\nA.\n\n## Gambit 2\n\nB.\n\n## Glossary\n\n### Gambit\n\nC.\n\n### Gambit\n\nD.\n',
    );
    const labels = [...typ.matchAll(/<(h-[a-z0-9-]+)>/g)].map((m) => m[1]);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('AC-8: terms of a block glossary are unique against every heading of the book, the headings after them too', async () => {
    const {typ} = await convertWith(
      `# Book\n\n${blk('glossary')}\n## Lexicon\n\n### Gambit\n\nA move.\n\n### Gambit\n\nAgain.\n\n## Gambit\n\nA chapter.\n\n## Gambit 2\n\nAnother.\n`,
    );
    const labels = [...typ.matchAll(/<(h-[a-z0-9-]+)>/g)].map((m) => m[1]);
    expect(labels.filter((l) => l?.startsWith('h-gambit')).length).toBe(4);
    expect(new Set(labels).size).toBe(labels.length);
    expect(typ).toContain('#glossary-term[Gambit]');
  });
});

// Cases added before the code of #87 (G3 review): the heading-rule level
// limit, several glossary blocks, a printed colophon on single pages.
// The rules (findGlossary) accept a heading of level 1 to 6 and a block gives
// its role at the same levels; a level-6 glossary has no sub-level and always
// gives HEADING_RULE_NO_TERMS, as a level-6 rule heading does today.
describe('RPG Publisher US-022 AC-1 levels, several glossaries, single pages (added at #87)', () => {
  for (const level of [4, 5]) {
    const hashes = '#'.repeat(level);
    const term = '#'.repeat(level + 1);
    it(`AC-1: a block before a level-${level} heading gives the colophon role, hidden, at the front`, async () => {
      const {typ, warnings} = await convertWith(
        `${BODY}${blk('colophon')}\n${hashes} Imprint\n\nPrinted in 2026.\n`,
      );
      expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
      expect(printedHeading(typ, 'Imprint')).toBe(false);
      expect(codes(warnings, 'BOOK_PART')).toEqual([]);
    });

    it(`AC-1: a glossary block before a level-${level} heading makes the level-${level + 1} headings terms`, async () => {
      const {typ, warnings} = await convertWith(
        `${BODY}${blk('glossary')}\n${hashes} Lexicon\n\n${term} Gambit\n\nA move.\n`,
      );
      expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
      expect(codes(warnings, 'HEADING_RULE')).toEqual([]);
    });
  }

  it('AC-1: a block before a level-6 heading gives the role (colophon moves); a glossary has no sub-level there and gives HEADING_RULE_NO_TERMS', async () => {
    const colophon = await convertWith(
      `${BODY}${blk('colophon')}\n###### Imprint\n\nPrinted in 2026.\n`,
    );
    expect(at(colophon.typ, 'Printed in 2026.')).toBeLessThan(
      at(colophon.typ, 'Body text.'),
    );
    const glossary = await convertWith(
      `${BODY}${blk('glossary')}\n###### Lexicon\n\nText.\n`,
    );
    expect(codes(glossary.warnings, 'HEADING_RULE')).toEqual([
      'HEADING_RULE_NO_TERMS',
    ]);
  });

  it('AC-1: two glossary blocks in one book are both glossary sections, each with its own terms', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('glossary')}\n## Lexicon\n\n### Gambit\n\nA move.\n\n## Tides\n\nTides text.\n\n${blk('glossary')}\n## Names\n\n### Tidal Basin\n\nThe pool.\n`,
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(typ).toContain(
      '#glossary-term[Tidal Basin] <h-tidal-basin> The pool.',
    );
    expect(codes(warnings, 'HEADING_RULE')).toEqual([]);
    expect(typ).not.toContain('o2t-book-part');
  });

  it('AC-1: a block colophon with colophonHeading printed and facing pages off is printed at the front', async () => {
    const page = resolvePageSetup(BUILTIN_PAGE_PRESETS['A4 digital']);
    if (!page.ok) throw new Error('A4 digital must be valid');
    const {typ, warnings} = await run(`${BODY}${COLOPHON}`, {
      settings: {
        ...SETTINGS,
        page: page.value,
        book: {colophonHeading: 'printed'},
      } as unknown as ConvertSettings,
    });
    expect(printedHeading(typ, 'Imprint')).toBe(true);
    expect(at(typ, 'Imprint')).toBeLessThan(at(typ, 'Rules <h-rules>'));
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
  });

  it('AC-1 (SCAR-039): a block at the end of a kept section (typst-keep before the next note) is not printed in it', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}\`\`\`o2t-keep\n\`\`\`\n## Kept\n\nKept text.\n\n${COLOPHON}## Tides\n\nTides text.`,
    );
    expect(typ).not.toContain('o2t-book-part');
    expect(printedHeading(typ, 'Imprint')).toBe(false);
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
  });

  it('AC-1: a block before a heading that also carries a %% columns %% marker keeps both', async () => {
    const {typ, warnings} = await convertWith(
      `${BODY}${blk('colophon')}\n## Imprint %% columns %%\n\nPrinted in 2026.\n`,
    );
    expect(at(typ, 'Printed in 2026.')).toBeLessThan(at(typ, 'Body text.'));
    expect(printedHeading(typ, 'Imprint')).toBe(false);
    expect(codes(warnings, 'BOOK_PART')).toEqual([]);
  });
});
