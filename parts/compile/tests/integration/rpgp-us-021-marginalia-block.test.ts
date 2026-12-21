/**
 * Tests for RPG Publisher US-021 (#49, #78) AC-4, Compile side: a chapter
 * note's `chapter-marginalia` property carried into the compiled note as an
 * `o2t-marginalia` block before the chapter's heading, and the image links of
 * both declaration forms made portable. The block's reader is Book
 * (rpgp-us-021-marginalia.test.ts, SCAR-040). Synthetic notes only (SCAR-035).
 *
 * Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
 */

import {describe, expect, it} from 'vitest';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const KEY = 'chapter-marginalia';
const block = (text: string): string => `\`\`\`o2t-marginalia\n${text}\n\`\`\``;
const ART: Files = {'art/Watch Lantern.svg': '', 'pier.png': ''};

/** Compiles `index.md`; the plugin passes `normaliseHeadings` both ways. */
function compile(files: Files, normaliseHeadings = true) {
  const compiler = new InMemoryVaultCompiler(
    {...ART, ...files},
    {normaliseHeadings},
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

const book = (property: string, rest = ''): Files => ({
  'index.md': `![[1 Harbour]]\n${rest}`,
  '1 Harbour.md': `${FM('title: T', property)}# Harbour\n\nProse.`,
});

describe('RPG Publisher US-021 AC-4 the property of an embedded chapter', () => {
  it.each([true, false])(
    'stands right before its own heading (normalise headings: %s)',
    (normalise) => {
      const r = compile(
        {
          ...book(`${KEY}: "Watch ◆ pier"`, '\n![[2 Watch]]\n'),
          '2 Watch.md': '# Watch\n\nProse.',
        },
        normalise,
      );
      expect(r.content).toContain(`${block('Watch ◆ pier')}\n\n# Harbour\n`);
      expect(r.blocks).toEqual(['Watch ◆ pier']);
      expect(r.warnings).toEqual([]);
    },
  );

  it('a mixed value: the image links become portable and are registered', () => {
    const r = compile(
      book(`${KEY}: "A ![[Watch Lantern.svg|40]] ◆ ![p](pier.png) B"`),
    );
    expect(r.blocks).toEqual([
      'A ![40](assets/watch_lantern.svg) ◆ ![p](assets/pier.png) B',
    ]);
    expect(r.assets).toEqual({
      'art/Watch Lantern.svg': 'assets/watch_lantern.svg',
      'pier.png': 'assets/pier.png',
    });
    expect(r.warnings).toEqual([]);
  });

  it.each([
    ['1.10', '1.10'],
    ['2026-12-16', '2026-12-16'],
    ['"a  b\\n c"', 'a b c'],
    [
      '"see [[Harbour]] and ![[1 Harbour]]"',
      'see [[Harbour]] and ![[1 Harbour]]',
    ],
    ['"![](https://example.org/a.png)"', '![](https://example.org/a.png)'],
    ['"a ``` b"', 'a ``` b'],
  ])('carries %s as Book reads it in a direct export', (value, text) => {
    const r = compile(book(`${KEY}: ${value}`));
    expect(r.blocks).toEqual([text]);
    expect(r.warnings).toEqual([]);
  });

  it.each(['', '""', 'null', '"  "'])('carries nothing for "%s"', (value) => {
    const r = compile(book(`${KEY}: ${value}`));
    expect(r.blocks).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it.each(['[X]', '{a: X}'])(
    'warns once at the property for %s, also embedded twice',
    (value) => {
      const r = compile(book(`${KEY}: ${value}`, '\n![[1 Harbour]]\n'));
      expect(r.blocks).toEqual([]);
      expect(r.warnings).toEqual([
        [
          'The property chapter-marginalia of "1 Harbour.md" must be a text in quotes; not carried',
          '1 Harbour.md',
          3,
        ],
      ]);
    },
  );

  it('a missing image is left out and warns once at the property', () => {
    const r = compile(
      book(
        `${KEY}: "A ![[gone.png]] ![[pier.png]] ![](gone.png) B"`,
        '\n![[1 Harbour]]\n',
      ),
    );
    expect(r.blocks).toEqual(Array(2).fill('A ![](assets/pier.png) B'));
    expect(r.warnings).toEqual([['Missing asset', '1 Harbour.md', 3]]);
  });

  it('both forms are carried, the comment as written (Book prefers it)', () => {
    const r = compile({
      'index.md': '![[1 Harbour]]',
      '1 Harbour.md': `${FM(`${KEY}: P`)}# Harbour\n\n%% ${KEY}: C %%\n\nProse.`,
    });
    expect(r.content).toContain(
      `${block('P')}\n\n# Harbour\n%% ${KEY}: C %%\n`,
    );
  });

  it('stands with the break, keep and columns blocks before the heading', () => {
    const r = compile({
      'index.md': '![[1 Harbour]]',
      '1 Harbour.md': `${FM('typst-break: right', 'typst-keep: true', 'typst-columns: true', `${KEY}: P`)}Prose.`,
    });
    expect(r.content).toMatch(
      /^(?:```o2t-(?:marginalia\nP|break\nright|keep|columns)\n```\n\n){4}# Harbour\n/,
    );
  });

  it('is never a property row of an entry, and never output frontmatter', () => {
    const {content} = new InMemoryVaultCompiler(
      {
        'index.md': '![[1 Hare]]',
        '1 Hare.md': `${FM('might: 3', `${KEY}: P`)}Prose.`,
      },
      {normaliseHeadings: true, entryMarkerKeys: ['might']},
    ).compile('index.md');
    expect(content).toContain('```o2t-entry\nmight: 3\n```');
    expect(content.split(KEY)).toHaveLength(1);
    expect(content).toContain(block('P'));
  });
});

describe('RPG Publisher US-021 AC-4 other ways a note gets into the book', () => {
  it('a section embed that is a chapter carries it', () => {
    const r = compile({
      'index.md': '![[Watch#Stores]]',
      'Watch.md': `${FM(`${KEY}: W`)}# Watch\n\n## Stores\n\nProse.`,
    });
    expect(r.content).toContain(`${block('W')}\n\n# Stores\n`);
  });

  it('a section embed below a chapter carries nothing and copies nothing', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Watch#Stores]]',
      'Watch.md': `${FM(`${KEY}: "![[pier.png]] ![[gone.png]]"`)}# Watch\n\n## Stores\n\nProse.`,
    });
    expect(r.blocks).toEqual([]);
    expect(r.assets).toEqual({});
    expect(r.warnings).toEqual([]);
  });

  it('a wrapper note gives its own; the wrapped note’s stands nearer the heading', () => {
    const inner = 'Text.md';
    const wrapper = `${FM(`${KEY}: Outer`)}![[Text]]`;
    const own = compile({
      'index.md': '![[1 Harbour]]',
      '1 Harbour.md': wrapper,
      [inner]: '# Text\n\nProse.',
    });
    expect(own.blocks).toEqual(['Outer']);
    expect(own.content).toMatch(/Outer\n```\n\n# Text\n/);
    const both = compile({
      'index.md': '![[1 Harbour]]',
      '1 Harbour.md': wrapper,
      [inner]: `${FM(`${KEY}: Inner`)}# Text\n\nProse.`,
    });
    expect(both.blocks).toEqual(['Outer', 'Inner']);
  });

  it('a quoted note and a note inside a sentence carry nothing', () => {
    const r = compile({
      'index.md': '# Book\n\n> ![[Watch]]\n\nSee ![[Watch]] there.',
      'Watch.md': `${FM(`${KEY}: "![[pier.png]]"`)}Prose.`,
    });
    expect(r.content).not.toContain('o2t-marginalia');
    expect(r.assets).toEqual({});
    expect(r.warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-4 the starting note', () => {
  it('gives its property to its first own level-1 heading, past other text and embeds', () => {
    const r = compile({
      'index.md': `${FM(`${KEY}: S`)}Intro.\n\n\`\`\`\n# Code\n\`\`\`\n\n![[1 Harbour]]\n\n# Own\n\nText.`,
      '1 Harbour.md': '# Harbour\n\nProse.',
    });
    expect(r.blocks).toEqual(['S']);
    expect(r.content).toContain(`${block('S')}\n\n# Own\n`);
    expect(r.warnings).toEqual([]);
  });

  it.each([
    ['only embeds', '![[1 Harbour]]'],
    // AC-9 (#100): a level-2 heading takes the property now; level 4 does not.
    ['a level-4 heading', '#### Four\n\nText.'],
    ['no heading', 'Text.'],
  ])('with %s warns at the property, naming the note', (_, body) => {
    const r = compile({
      'index.md': `${FM(`${KEY}: "S ![[pier.png]]"`)}${body}`,
      '1 Harbour.md': '# Harbour\n\nProse.',
    });
    expect(r.blocks).toEqual([]);
    expect(r.assets).toEqual({});
    expect(r.warnings).toEqual([
      [
        'The property chapter-marginalia of "index.md" has no heading of level 1 to 3 to belong to; not carried',
        'index.md',
        2,
      ],
    ]);
  });

  it('AC-9 (#100): gives its property to a level-2 heading, where it warned before', () => {
    const r = compile({
      'index.md': `${FM(`${KEY}: S`)}## Two\n\nText.`,
    });
    expect(r.blocks).toEqual(['S']);
    expect(r.content).toContain(`${block('S')}\n\n## Two\n`);
    expect(r.warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-4 the comment in a compiled note', () => {
  it.each([
    ['%% ', ' %%'],
    ['<!-- ', ' -->'],
  ])('keeps its line and its text in %s…%s', (open, close) => {
    const r = compile({
      'index.md': `# Book\n\n${open}${KEY}: A ![[gone.png]] [[Watch]] ![[Watch]] ![[pier.png]] [x](Watch.md)${close}\n\nText [[Watch]].\n\n- [[Watch]]\n`,
      'Watch.md': 'Prose.',
    });
    expect(r.content).toContain(
      `# Book\n${open}${KEY}: A [[Watch]] ![[Watch]] ![](assets/pier.png) [x](Watch.md)${close}\n`,
    );
    // The list still embeds the note: the declaration does not.
    expect(r.content).toContain('## Watch\nProse.');
    expect(r.content).toContain('Text [Watch](#');
    expect(r.warnings).toEqual([['Missing asset', 'index.md', 3]]);
  });

  it('a link after inline code spans in a declaration stays as written', () => {
    const line = `%% ${KEY}: \`a\` \`b\` [[Nowhere]] %%`;
    const r = compile({'index.md': `# Book\n\n${line}\n\nText.`});
    expect(r.content).toContain(line);
    expect(r.warnings).toEqual([]);
  });

  it('a declaration shown as code stays as written', () => {
    const line = `%% ${KEY}: ![[pier.png]] %%`;
    const r = compile({'index.md': `# Book\n\n\`\`\`\n${line}\n\`\`\``});
    expect(r.content).toContain(line);
    expect(r.assets).toEqual({});
  });

  it('another comment is compiled as before', () => {
    const r = compile({'index.md': '# Book\n\n%% map: ![[pier.png]] %%'});
    expect(r.content).toContain('%% map: ![](assets/pier.png) %%');
  });
});
