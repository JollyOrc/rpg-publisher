/**
 * Tests for RPG Publisher US-021 (#49, #100) AC-9, Compile side — the G3
 * follow-up (findings F1, F2, F9, F10 of the G3 review): the starting note's
 * own property goes to its first own heading of level 1 to 3, past headings of
 * level 4 to 6, past code and past embedded notes (D2, owner 2026-12-21); a
 * note with no such heading warns with the new text; a section embed carries
 * the property only where the section lands at level 1; the pictures of a
 * carried property are copied. Red where the code still reads "level 1"
 * only; the controls pass today. The reader of the block is Book
 * (parts/book/tests/unit/rpgp-issue-100-marginalia-levels*.test.ts, SCAR-040).
 * Synthetic notes only (SCAR-035).
 *
 * Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
 */

import {describe, expect, it} from 'vitest';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const KEY = 'chapter-marginalia';
const block = (text: string): string => `\`\`\`o2t-marginalia\n${text}\n\`\`\``;
const ART: Files = {'pier.png': '', 'art/Watch Lantern.svg': ''};
/** The warning for a note with no heading of level 1 to 3 (AC-9, F10). */
const NO_HEADING = (note: string): string =>
  `The property chapter-marginalia of "${note}" has no heading of level 1 to 3 to belong to; not carried`;

/** Compiles `index.md` with the plugin's `normaliseHeadings` on. */
function compile(files: Files) {
  const compiler = new InMemoryVaultCompiler(
    {...ART, ...files},
    {normaliseHeadings: true},
  );
  const {content, warningDetails} = compiler.compile('index.md');
  return {
    content,
    blocks: [...content.matchAll(/^(`{3,})o2t-marginalia\n(.*)\n\1$/gm)].map(
      (m) => m[2],
    ),
    warnings: warningDetails.map((w) => [w.message, w.file, w.line]),
    assets: Object.fromEntries(compiler.sourceToAssetMap),
  };
}

describe('RPG Publisher US-021 AC-9 the starting note’s own property goes to its first own heading of level 1 to 3 (F1)', () => {
  it.each([
    ['an H1', '# Own'],
    ['an H2', '## Own'],
    ['an H3', '### Own'],
  ])(
    'right before %s, past other text and a heading in a code block',
    (_, heading) => {
      const r = compile({
        'index.md': `${FM(`${KEY}: S`)}Intro.\n\n\`\`\`\n## Code\n\`\`\`\n\n${heading}\n\nText.`,
      });
      expect(r.blocks).toEqual(['S']);
      expect(r.content).toContain(`${block('S')}\n\n${heading}\n`);
      expect(r.warnings).toEqual([]);
    },
  );

  it.each([
    ['H4', '#### Deep'],
    ['H5', '##### Deeper'],
    ['H6', '###### Deepest'],
  ])(
    'past %s headings that come first: the block is right before the first heading of level 1 to 3',
    (_, deep) => {
      const r = compile({
        'index.md': `${FM(`${KEY}: S`)}${deep}\n\nText.\n\n## Own\n\nText.\n\n### Sub\n\nText.`,
      });
      expect(r.blocks).toEqual(['S']);
      expect(r.content).toContain(`${block('S')}\n\n## Own\n`);
      expect(r.content.indexOf(block('S'))).toBeGreaterThan(
        r.content.indexOf(deep),
      );
      expect(r.warnings).toEqual([]);
    },
  );

  it('the first own heading counts, whatever its level: an H2 before an H1', () => {
    const r = compile({
      'index.md': `${FM(`${KEY}: S`)}## Two\n\nText.\n\n# One\n\nText.`,
    });
    expect(r.blocks).toEqual(['S']);
    expect(r.content).toContain(`${block('S')}\n\n## Two\n`);
    expect(r.content).not.toContain(`${block('S')}\n\n# One\n`);
  });

  it('an H2 of an embedded note is not its own: the block goes to the starting note’s own heading after the embed', () => {
    const r = compile({
      'index.md': `${FM(`${KEY}: S`)}![[1 Harbour]]\n\n## Own\n\nText.`,
      '1 Harbour.md': '# Harbour\n\n## Inner\n\nProse.\n\n### Slip\n\nProse.',
    });
    expect(r.blocks).toEqual(['S']);
    expect(r.content).toContain(`${block('S')}\n\n## Own\n`);
    expect(r.content.indexOf(block('S'))).toBeGreaterThan(
      r.content.indexOf('Inner'),
    );
    expect(r.warnings).toEqual([]);
  });

  it.each([
    ['only embeds, whose headings are not its own', '![[1 Harbour]]'],
    ['only an H4', '#### Deep\n\nText.'],
    [
      'only an H5 and an H6',
      '##### Deeper\n\nText.\n\n###### Deepest\n\nText.',
    ],
    ['a level-2 heading only in a code block', '```\n## Code\n```\n\nText.'],
    ['no heading', 'Text.'],
  ])(
    'with %s: warns at the property with the new text, carries nothing and copies nothing',
    (_, body) => {
      const r = compile({
        'index.md': `${FM(`${KEY}: "S ![[pier.png]]"`)}${body}`,
        '1 Harbour.md': '# Harbour\n\n## Inner\n\nProse.',
      });
      expect(r.blocks).toEqual([]);
      expect(r.assets).toEqual({});
      expect(r.warnings).toEqual([[NO_HEADING('index.md'), 'index.md', 2]]);
    },
  );

  it.each([
    ['an H2', '## Own'],
    ['an H3', '### Own'],
  ])('its picture is copied once when the block goes to %s', (_, heading) => {
    const r = compile({
      'index.md': `${FM(`${KEY}: "S ![[pier.png]]"`)}${heading}\n\nText.`,
    });
    expect(r.blocks).toEqual(['S ![](assets/pier.png)']);
    expect(Object.keys(r.assets)).toEqual(['pier.png']);
    expect(r.warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-9 the property of a note embedded whole, at levels 1 to 3 (F9)', () => {
  const notes = (name: string): Files => ({
    'index.md': '![[1 Book]]\n\n![[1.1 Harbour]]\n\n![[1.1.1 Slip]]',
    '1 Book.md': `# Book\n\nProse.`,
    '1.1 Harbour.md': `# Harbour\n\nProse.`,
    '1.1.1 Slip.md': `# Slip\n\nProse.`,
    [`${name}.md`]: `${FM(`${KEY}: "Mark ![[pier.png]]"`)}# ${name.replace(/^[\d.]+ /, '')}\n\nProse.`,
  });

  it.each([
    [1, '1 Book', '#'],
    [2, '1.1 Harbour', '##'],
    [3, '1.1.1 Slip', '###'],
  ])(
    'a note at level %i carries its property with its picture, which is copied once',
    (_, name, hashes) => {
      const r = compile(notes(name));
      expect(r.blocks).toEqual(['Mark ![](assets/pier.png)']);
      expect(r.content).toContain(
        `\n\n${hashes} ${name.replace(/^[\d.]+ /, '')}\n`,
      );
      expect(Object.keys(r.assets)).toEqual(['pier.png']);
      expect(r.warnings).toEqual([]);
    },
  );
});

describe('RPG Publisher US-021 AC-9 a section embed carries the property only where the section lands at level 1 (F2, owner 2026-12-21; controls, pass today)', () => {
  const watch = `${FM(`${KEY}: "![[pier.png]] ![[gone.png]]"`)}# Watch\n\n## Stores\n\nProse.\n\n### Detail\n\nMore.`;

  it.each([
    ['at level 2, under an H1', '# Book\n\n![[Watch#Stores]]'],
    ['at level 3, under an H2', '# Book\n\n## Part\n\n![[Watch#Stores]]'],
    [
      'at level 3, a deeper section under an H2',
      '# Book\n\n## Part\n\n![[Watch#Detail]]',
    ],
    ['at level 2, a deeper section under an H1', '# Book\n\n![[Watch#Detail]]'],
  ])(
    'lands %s: it carries nothing, copies nothing and warns of nothing',
    (_, index) => {
      const r = compile({'index.md': index, 'Watch.md': watch});
      expect(r.blocks).toEqual([]);
      expect(r.assets).toEqual({});
      expect(r.warnings).toEqual([]);
    },
  );

  it('lands at level 1: it carries the property, as before', () => {
    const r = compile({
      'index.md': '![[Watch#Stores]]',
      'Watch.md': `${FM(`${KEY}: W`)}# Watch\n\n## Stores\n\nProse.`,
    });
    expect(r.blocks).toEqual(['W']);
    expect(r.content).toContain(`${block('W')}\n\n# Stores\n`);
  });
});
