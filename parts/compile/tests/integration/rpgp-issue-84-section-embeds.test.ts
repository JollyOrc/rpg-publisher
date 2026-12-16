/**
 * Tests for RPG Publisher US-018 AC-12 (#84), Compile side: a section embed
 * finds the headings a link finds. Obsidian writes `#`, `:`, `|` and `^` of a
 * heading as spaces in a link, so `![[Dock#Night noon]]` finds `## Night: noon`
 * (before: `Missing heading anchor`). The heading as written is still looked
 * for first. Synthetic notes only (SCAR-035).
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const compile = (files: Files, normaliseHeadings: boolean): CompileResult =>
  new InMemoryVaultCompiler(files, {normaliseHeadings}).compile('index.md');

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

/** The note under test: one heading per character, each followed by a line. */
const dock = (heading: string): string =>
  `# Mole\n\nPrelude.\n\n## ${heading}\n\nText of it.\n\n## Quay\n\nQuay text.\n`;

/** [heading as written, the anchor Obsidian writes for it]. */
const FOUR: [string, string][] = [
  ['Night: noon', 'Night noon'],
  ['C# basics', 'C basics'],
  ['A | B', 'A B'],
  ['Up ^ down', 'Up down'],
  ['Night: noon %% columns %%', 'Night noon columns'],
  ['All #:|^ four', 'All four'],
];

const wiki = (anchor: string): string => `![[Dock#${anchor}]]`;
const markdown = (anchor: string): string =>
  `![x](Dock.md#${anchor.replace(/ /g, '%20')})`;

describe('RPG Publisher US-018 AC-12 section embeds find a heading with #, :, | or ^', () => {
  for (const normalise of [true, false]) {
    for (const [heading, anchor] of FOUR) {
      for (const [form, embed] of [
        ['wiki', wiki(anchor)],
        ['markdown', markdown(anchor)],
      ] as const) {
        it(`${form} embed of "## ${heading}" by "${anchor}", normalise ${normalise}`, () => {
          const r = compile(
            {'index.md': `# Book\n\n${embed}`, 'Dock.md': dock(heading)},
            normalise,
          );
          assert.deepEqual(messages(r), []);
          assert.ok(r.content.includes('Text of it.'), r.content);
          assert.ok(r.content.includes(`## ${heading}`), r.content);
          assert.ok(!r.content.includes('Prelude.'), r.content);
          assert.ok(!r.content.includes('Quay text.'), r.content);
        });
      }
    }

    it(`the anchor as written still finds it: Night: noon, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Dock#Night: noon]]\n\n![x](Dock.md#Night:%20noon)',
          'Dock.md': dock('Night: noon'),
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.equal(r.content.match(/Text of it\./g)?.length, 2);
    });

    it(`%3A is decoded once and not read as a space, normalise ${normalise}`, () => {
      const colon = compile(
        {
          'index.md': '# Book\n\n![x](Dock.md#Night%3A%20noon)',
          'Dock.md': dock('Night: noon'),
        },
        normalise,
      );
      assert.deepEqual(messages(colon), []);
      assert.ok(colon.content.includes('Text of it.'));
      // `%2541` is the text `%41`, not `A`: no second decoding in the link-style
      // pass (the heading has a colon, so only that pass finds it).
      const percent = compile(
        {
          'index.md': '# Book\n\n![x](Dock.md#100%2541%20x)\n\n![x](Dock.md#100A%20x)',
          'Dock.md': dock('100%41: x'),
        },
        normalise,
      );
      assert.equal(percent.content.match(/Text of it\./g)?.length, 1);
      assert.deepEqual(messages(percent), ['Missing heading anchor: Dock.md#100A x']);
    });

    it(`upper case, runs of blanks and bold text, as a link, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Dock#NIGHT   NOON]]\n\n![[Dock#Bold rule]]',
          'Dock.md': `# Mole\n\n## Night: noon\n\nText of it.\n\n## **Bold** rule\n\nBold text.\n`,
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Text of it.') && r.content.includes('Bold text.'));
    });

    it(`the section ends where it ended before, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Dock#Night noon]]',
          'Dock.md':
            '# Mole\n\n## Night: noon\n\nA.\n\n### Deck\n\nB.\n\n## Quay\n\nC.\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.match(r.content, /A\.\n\n#{3,4} Deck\nB\.$/m, r.content);
      assert.ok(!r.content.includes('C.'));
      const last = compile(
        {
          'index.md': '# Book\n\n![[Dock#Night noon]]',
          'Dock.md': '# Mole\n\n## Quay\n\nC.\n\n## Night: noon\n\nA.\n\nLast line.\n',
        },
        normalise,
      );
      assert.ok(last.content.includes('Last line.') && !last.content.includes('C.'));
    });
  }
});

describe('RPG Publisher US-018 AC-12 every extractSection site', () => {
  const sites: [string, string, string, RegExp][] = [
    // name, the text in the book, the note that holds it, what the output must hold
    ['wiki embed', '![[Dock#Night noon]]', '', /^## Night: noon\nText of it\.$/m],
    ['markdown embed', '![x](Dock.md#Night%20noon)', '', /^## Night: noon\nText of it\.$/m],
    ['quote', '> ![[Dock#Night noon]]', '', /^> ## Night: noon\n>\n> Text of it\.$/m],
    ['markdown quote', '> ![x](Dock.md#Night%20noon)', '', /^> ## Night: noon\n>\n> Text of it\.$/m],
    ['sentence', 'See ![[Dock#Night noon]] here.', '', /^See Text of it\. here\.$/m],
    ['markdown sentence', 'See ![x](Dock.md#Night%20noon) here.', '', /^See Text of it\. here\.$/m],
    ['wrapper (note that only holds the embed)', '![[W]]', '![[Dock#Night noon]]', /^## Night: noon\nText of it\.$/m],
    ['quoted wrapper', '> ![[W]]', '![[Dock#Night noon]]', /^> ## Night: noon\n>\n> Text of it\.$/m],
    ['markdown embed in a wrapper', '![[W]]', '![x](Dock.md#Night%20noon)', /^## Night: noon\nText of it\.$/m],
  ];
  const missing = (s: string): string =>
    s.replace('Night%20noon', 'Night').replace('Night noon', 'Night');
  for (const normalise of [true, false]) {
    for (const [name, text, wrapper, expected] of sites) {
      it(`${name}: ${text}, normalise ${normalise}`, () => {
        const r = compile(
          {
            'index.md': `# Book\n\n${text}`,
            'Dock.md': dock('Night: noon'),
            ...(wrapper === '' ? {} : {'W.md': wrapper}),
          },
          normalise,
        );
        assert.deepEqual(messages(r), []);
        assert.match(r.content, expected);
        assert.ok(!r.content.includes('Prelude.'), r.content);
        assert.ok(!r.content.includes('Quay text.'), r.content);
      });
      it(`${name}, guard: #Night alone is still missing, normalise ${normalise}`, () => {
        const r = compile(
          {
            'index.md': `# Book\n\n${missing(text)}`,
            'Dock.md': dock('Night: noon'),
            ...(wrapper === '' ? {} : {'W.md': missing(wrapper)}),
          },
          normalise,
        );
        assert.equal(messages(r).length, 1, r.content);
        assert.match(messages(r)[0]!, /^Missing heading anchor: Dock(\.md)?#Night$/);
        assert.ok(!r.content.includes('Text of it.'), r.content);
      });
    }
  }
});

describe('RPG Publisher US-018 AC-12 which heading wins', () => {
  for (const normalise of [true, false]) {
    const embed = (note: string, anchor: string): CompileResult =>
      compile(
        {'index.md': `# Book\n\n![[Dock#${anchor}]]`, 'Dock.md': note},
        normalise,
      );

    it(`the heading as written wins over a looser one before it, normalise ${normalise}`, () => {
      const r = embed(
        '# Mole\n\n## Night: noon\n\nColon.\n\n## Night noon\n\nPlain.\n',
        'Night noon',
      );
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Plain.') && !r.content.includes('Colon.'));
      const written = embed(
        '# Mole\n\n## Night noon\n\nPlain.\n\n## Night: noon\n\nColon.\n',
        'Night: noon',
      );
      assert.ok(written.content.includes('Colon.') && !written.content.includes('Plain.'));
    });

    it(`with none as written, the first heading in the note, normalise ${normalise}`, () => {
      const r = embed(
        '# Mole\n\n## Night: noon\n\nColon.\n\n## Night | noon\n\nBar.\n',
        'Night noon',
      );
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Colon.') && !r.content.includes('Bar.'));
    });

    it(`a marked heading as written wins over a looser one, normalise ${normalise}`, () => {
      const r = embed(
        '# Mole\n\n## Night: noon columns\n\nColon.\n\n## Night noon %% columns %%\n\nMarked.\n',
        'Night noon columns',
      );
      assert.ok(r.content.includes('Marked.') && !r.content.includes('Colon.'));
    });
  }
});

describe('RPG Publisher US-018 AC-12 guards: still not found', () => {
  for (const normalise of [true, false]) {
    for (const [heading, anchor] of [
      ['Night: noon', 'Night'],
      ['Night: noon', 'noon'],
      ['Night: noon', 'Night noon more'],
      ['Night: noon', 'Night  noo'],
      ['Pier %% columns %%', 'Pier'],
      ['Pier %% columns %%', 'columns'],
      ['Hello, world', 'Hello world'],
      ['Why? Because', 'Why Because'],
      ['Pier <!-- columns -->', 'Pier columns'],
      ['Night: noon', ''],
      ['::', ''],
      ['^', ' '],
    ] as const) {
      it(`"## ${heading}" is not found by "${anchor}", normalise ${normalise}`, () => {
        const r = compile(
          {'index.md': `# Book\n\n![[Dock#${anchor}]]`, 'Dock.md': dock(heading)},
          normalise,
        );
        assert.equal(messages(r).length, 1, r.content);
        assert.match(messages(r)[0]!, /^Missing heading anchor: Dock\.md#/);
        assert.ok(!r.content.includes('Text of it.'), r.content);
      });
    }

    it(`a heading path in a section embed is not supported, as before, normalise ${normalise}`, () => {
      const r = compile(
        {'index.md': '# Book\n\n![[Dock#Mole#Night noon]]', 'Dock.md': dock('Night: noon')},
        normalise,
      );
      assert.equal(messages(r).length, 1);
      assert.ok(!r.content.includes('Text of it.'));
    });

    it(`a heading in code is no heading, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Dock#Night noon]]',
          'Dock.md': '# Mole\n\n```\n## Night: noon\n```\n\nAfter.\n',
        },
        normalise,
      );
      assert.equal(messages(r).length, 1);
    });
  }
});
