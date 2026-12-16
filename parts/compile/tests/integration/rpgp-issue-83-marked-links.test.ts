/**
 * Tests for RPG Publisher US-018 AC-11 (#83), Compile side: a link or a section
 * embed that Obsidian resolves to a heading with a marker is resolved by
 * Compile too. Obsidian compares `%%` as a space, so `[[Ch#Pier columns]]`
 * finds `## Pier %% columns %%` and `[[Ch#Pier]]` does not. Compile and Book
 * together: tests/integration/issue-83-marked-links.test.ts. Synthetic notes
 * only (SCAR-035).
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

const CH =
  '# Harbour\n\nProse.\n\n## Pier %% columns %%\n\nMore.\n\n## Quay\n\nQuay text.\n';
const PIER = '#Pier%20%25%25%20columns%20%25%25';

describe('RPG Publisher US-018 AC-11 links to a heading with a marker', () => {
  for (const normalise of [true, false]) {
    const found: [string, string, string][] = [
      ['wiki link', '[[Ch#Pier columns]]', `[Pier](${PIER})`],
      ['with text', '[[Ch#Pier columns|there]]', `[there](${PIER})`],
      ['upper case', '[[Ch#PIER Columns]]', `[Pier](${PIER})`],
      ['marker as written', '[[Ch#Pier %% columns %%]]', `[Pier](${PIER})`],
      ['marker without blanks', '[[Ch#Pier%%columns%%]]', `[Pier](${PIER})`],
      ['markdown link', '[x](Ch.md#Pier%20columns)', `[x](${PIER})`],
      ['markdown, marker as written', '[x](Ch.md#Pier%20%25%25%20columns%20%25%25)', `[x](${PIER})`],
      ['heading path', '[[Ch#Harbour#Pier columns]]', `[Pier](${PIER})`],
    ];
    for (const [name, link, expected] of found) {
      it(`${name}: ${link}, normalise ${normalise}`, () => {
        const r = compile(
          {'index.md': `# Book\n\n${link}\n\n![[Ch]]`, 'Ch.md': CH},
          normalise,
        );
        assert.deepEqual(messages(r), []);
        assert.ok(r.content.includes(expected), r.content);
      });
    }

    it(`same-note links, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Ch]]',
          'Ch.md': `${CH}\n[[#Pier columns]] [x](#Pier%20columns) [[#Pier columns|y]]\n`,
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.ok(
        r.content.includes(`[Pier](${PIER}) [x](${PIER}) [y](${PIER})`),
        r.content,
      );
    });

    it(`any comment of any word, at the end or inside, normalise ${normalise}`, () => {
      for (const [heading, link] of [
        ['Pier %% keep %%', 'Pier keep'],
        ['Pier %% todo later %%', 'Pier todo later'],
        ['Pier %% keep %% and quay', 'Pier keep and quay'],
        ['%% keep %% Pier', 'keep Pier'],
        ['Pier %% a %% %% b %%', 'Pier a b'],
      ]) {
        const r = compile(
          {
            'index.md': `# Book\n\n[[Ch#${link}]]\n\n![[Ch]]`,
            'Ch.md': `# Harbour\n\n## ${heading}\n\nMore.\n`,
          },
          normalise,
        );
        assert.deepEqual(messages(r), [], heading);
        assert.ok(
          r.content.includes('](#') && !r.content.includes('](#Ch)'),
          `${heading}\n${r.content}`,
        );
      }
    });

    it(`a marker in the link only finds the plain heading, as Obsidian does, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md':
            '# Book\n\n[[Ch#Pier %% columns %%|a]] [x](Ch.md#Pier%20%25%25%20columns%20%25%25)\n\n![[Ch#Pier %% columns %%]]',
          'Ch.md': '# Harbour\n\n## Pier columns\n\nMore.\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('More.'), r.content);
    });

    it(`a heading that is only a comment is found by its word, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n[[Ch#keep]]\n\n![[Ch]]',
          'Ch.md': '# Harbour\n\n## %% keep %%\n\nMore.\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.match(r.content, /\[[^\]]+\]\(#[^)]*keep[^)]*\)/);
    });

    it(`guards: the plain word, a part of the marker, another word, normalise ${normalise}`, () => {
      for (const link of [
        '[[Ch#Pier]]',
        '[[Ch#columns]]',
        '[[Ch#Pier column]]',
        '[[Ch#Pier columns more]]',
        '[[Ch#Harbour#Pier]]',
      ]) {
        const r = compile(
          {'index.md': `# Book\n\n${link}\n\n![[Ch]]`, 'Ch.md': CH},
          normalise,
        );
        assert.deepEqual(
          messages(r),
          [`Missing heading anchor: ${link.slice(2, -2)}`],
          link,
        );
      }
      const same = compile(
        {
          'index.md': '# Book\n\n![[Ch]]',
          'Ch.md': `${CH}\n[[#Pier]] [x](#Pier)\n`,
        },
        normalise,
      );
      assert.deepEqual(messages(same), [
        'Missing heading anchor: #Pier',
        'Missing heading anchor: #Pier',
      ]);
    });

    it(`HTML-form marker: the link Obsidian writes is found, the words alone are not, normalise ${normalise}`, () => {
      const html = CH.replace('%% columns %%', '<!-- columns -->');
      const ok = compile(
        {
          'index.md': '# Book\n\n[[Ch#Pier <!-- columns -->]]\n\n![[Ch]]',
          'Ch.md': html,
        },
        normalise,
      );
      assert.deepEqual(messages(ok), []);
      assert.ok(ok.content.includes('](#Pier%20<!--%20columns%20-->)'));
      const no = compile(
        {
          'index.md': '# Book\n\n[[Ch#Pier columns]]\n\n![[Ch]]',
          'Ch.md': html,
        },
        normalise,
      );
      assert.deepEqual(messages(no), ['Missing heading anchor: Ch#Pier columns']);
    });

    it(`headings that differ only in the marker: each link finds its own, normalise ${normalise}`, () => {
      const three =
        '# Harbour\n\n## Pier %% columns %%\n\nA.\n\n## Pier %% keep %%\n\nB.\n\n## Pier\n\nC.\n';
      const r = compile(
        {
          'index.md':
            '# Book\n\n[[Ch#Pier columns|one]] [[Ch#Pier keep|two]] [[Ch#Pier|three]]\n\n![[Ch]]',
          'Ch.md': three,
        },
        normalise,
      );
      assert.ok(
        r.content.includes(
          '[one](#Pier%20%25%25%20columns%20%25%25) [two](#Pier%20%25%25%20keep%20%25%25) [three](#Pier)',
        ),
        r.content,
      );
      // Book reads the three as `Pier`: the two it cannot tell apart are named.
      assert.deepEqual(
        messages(r).map((m) => m.replace(/^Heading "(.*)" occurs.*$/, '$1')),
        ['Pier %% keep %%', 'Pier'],
      );
    });

    it(`guard: a link to a heading with other punctuation finds it as before, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md':
            '# Book\n\n[[Ch#Time noon]] [[Ch#Hello, world]]\n\n![[Ch]]',
          'Ch.md': '# Harbour\n\n## Time: noon\n\nA.\n\n## Hello, world\n\nB.\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
    });
  }
});

describe('RPG Publisher US-018 AC-11 section embeds of a heading with a marker', () => {
  const sites: [string, string, string, RegExp][] = [
    // name, the text in the book, the note that holds it, what the output must hold
    ['wiki embed', '![[Ch#Pier columns]]', '', /^## Pier %% columns %%\nMore\.$/m],
    ['wiki embed, marker as written', '![[Ch#Pier %% columns %%]]', '', /^## Pier %% columns %%\nMore\.$/m],
    ['markdown embed', '![x](Ch.md#Pier%20columns)', '', /^## Pier %% columns %%\nMore\.$/m],
    ['quote', '> ![[Ch#Pier columns]]', '', /^> ## Pier %% columns %%\n>\n> More\.$/m],
    ['markdown quote', '> ![x](Ch.md#Pier%20columns)', '', /^> ## Pier %% columns %%\n>\n> More\.$/m],
    ['sentence', 'See ![[Ch#Pier columns]] here.', '', /^See More\. here\.$/m],
    ['note that only holds the embed', '![[W]]', '![[Ch#Pier columns]]', /^## Pier %% columns %%\nMore\.$/m],
    ['quoted note that only holds the embed', '> ![[W]]', '![[Ch#Pier columns]]', /^> ## Pier %% columns %%\n>\n> More\.$/m],
    ['markdown embed in a wrapper', '![[W]]', '![x](Ch.md#Pier%20columns)', /^## Pier %% columns %%\nMore\.$/m],
  ];
  for (const normalise of [true, false]) {
    for (const [name, text, wrapper, expected] of sites) {
      it(`${name}: ${text}, normalise ${normalise}`, () => {
        const r = compile(
          {
            'index.md': `# Book\n\n${text}`,
            'Ch.md': CH,
            ...(wrapper === '' ? {} : {'W.md': wrapper}),
          },
          normalise,
        );
        assert.deepEqual(messages(r), []);
        assert.match(r.content, expected);
        assert.ok(!r.content.includes('Prose.'), r.content);
        assert.ok(!r.content.includes('Quay'), r.content);
      });
      it(`${name}, guard: the plain word is still missing, normalise ${normalise}`, () => {
        const r = compile(
          {
            'index.md': `# Book\n\n${text.replace('Pier%20columns', 'Pier').replace('Pier columns', 'Pier').replace('Pier %% columns %%', 'Pier')}`,
            'Ch.md': CH,
            ...(wrapper === ''
              ? {}
              : {
                  'W.md': wrapper
                    .replace('Pier%20columns', 'Pier')
                    .replace('Pier columns', 'Pier'),
                }),
          },
          normalise,
        );
        assert.equal(messages(r).length, 1, r.content);
        assert.match(messages(r)[0]!, /^Missing heading anchor: Ch(\.md)?#Pier$/);
        assert.ok(!r.content.includes('More.'), r.content);
      });
    }

    it(`several headings that differ only in the marker, normalise ${normalise}`, () => {
      const three =
        '# Harbour\n\n## Pier %% columns %%\n\nA.\n\n## Pier %% keep %%\n\nB.\n\n## Pier\n\nC.\n';
      const embed = (anchor: string): string =>
        compile(
          {'index.md': `# Book\n\n![[Ch#${anchor}]]`, 'Ch.md': three},
          normalise,
        ).content;
      assert.match(embed('Pier columns'), /## Pier %% columns %%\nA\.$/m);
      assert.match(embed('Pier keep'), /## Pier %% keep %%\nB\.$/m);
      assert.match(embed('Pier'), /## Pier\nC\.$/m);
      assert.ok(!embed('Pier columns').includes('B.'));
    });

    it(`the section ends at the next heading of its level, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Ch#Pier columns]]',
          'Ch.md': '# Harbour\n\n## Pier %% columns %%\n\nA.\n\n### Deck\n\nB.\n\n## Quay\n\nC.\n',
        },
        normalise,
      );
      assert.match(r.content, /A\.\n\n#{3,4} Deck\nB\.$/m, r.content);
      assert.ok(!r.content.includes('C.'));
    });

    it(`guard: a heading without a marker is found as before, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Ch#Quay]]\n\n![[Ch#quay]]',
          'Ch.md': CH,
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.equal(r.content.match(/Quay text\./g)?.length, 2);
    });
  }
});
