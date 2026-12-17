/**
 * Tests for RPG Publisher #95 (Compile US-3.1, US-2.3, US-9.3, US-9.4;
 * RPG Publisher US-022 AC-6/AC-7): names compare in Unicode NFC, so a link
 * typed precomposed (`É`, c3 89) finds a file stored decomposed (`E` + U+0301,
 * 45 cc 81) and the reverse. The output keeps the author's spelling: text
 * taken from a file name is printed as the file is named, text taken from a
 * link as the link is written. Case is still ignored where it was ignored
 * (links, headings, glossary terms), never for folders. Synthetic notes only
 * (SCAR-035). The bytes of every name are asserted, not only its look: a
 * tool that normalises a literal would turn a test of two forms into a test
 * of one.
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {
  CompileResult,
  CompilerOptions,
} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

const compile = (
  files: Files,
  options: Partial<CompilerOptions> = {},
): CompileResult => new InMemoryVaultCompiler(files, options).compile('Book.md');

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

/** [label, written form of the link, stored form of the file]. */
const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['link NFC, file NFD', NFC, NFD],
  ['link NFD, file NFC', NFD, NFC],
];

/** The note under test: a title, a section with an accent, a sub-section. */
const note = (heading: string, props = ''): string =>
  `${props}# Éclat\n\nA flash of light.\n\n## ${heading}\n\nBlade text.\n\n### Under\n\nUnder text.\n`;

describe('RPG Publisher #95: the test names really are in two forms', () => {
  it('NFC and NFD of the same word differ in bytes, not in meaning', () => {
    assert.equal(hex(NFC('Éclat')), 'c389636c6174');
    assert.equal(hex(NFD('Éclat')), '45cc81636c6174');
    assert.equal(NFC('Éclat'), NFC(NFD('Éclat')));
  });
});

for (const [label, link, file] of PAIRS) {
  describe(`RPG Publisher #95 AC-1: ${label}`, () => {
    const name = file('Éclat');
    const written = link('Éclat');
    const vault = (index: string, extra: Files = {}): Files => ({
      'Book.md': `# Book\n\n${index}\n`,
      [`${name}.md`]: note(link('Épée')),
      ...extra,
    });

    it('the names are in the two forms', () => {
      assert.notEqual(hex(written), hex(name));
    });

    it('a wiki embed finds the note', () => {
      const r = compile(vault(`![[${written}]]`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('A flash of light.'), r.content);
    });

    it('a wiki embed with `.md` finds the note', () => {
      const r = compile(vault(`![[${written}.md]]`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('A flash of light.'), r.content);
    });

    it('a markdown embed, percent-encoded, finds the note', () => {
      const r = compile(vault(`![x](${encodeURI(written)}.md)`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('A flash of light.'), r.content);
    });

    it('a markdown embed in `<…>` finds the note', () => {
      const r = compile(vault(`![x](<${written}.md>)`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('A flash of light.'), r.content);
    });

    it('a path through a folder in the other form finds the note', () => {
      const folder = file('Église');
      const r = compile({
        'Book.md': `# Book\n\n![[${link('Église')}/${written}]]\n`,
        [`${folder}/${name}.md`]: note(link('Épée')),
      });
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('A flash of light.'), r.content);
    });

    it('a wiki link is converted and its target is embedded', () => {
      const r = compile(
        vault(`![[${written}]]\n\nSee [[${written}]] and [[${written}|the flash]].`),
      );
      assert.deepEqual(messages(r), []);
      assert.ok(!r.content.includes('Missing wiki link'), r.content);
      assert.ok(r.content.includes('[the flash]('), r.content);
    });

    it('a link to a note that is not embedded is a missing link only when it is', () => {
      const r = compile(vault(`See [[${written}]].`));
      assert.ok(
        !r.warnings.some((w) => /Missing wiki link/.test(w)),
        JSON.stringify(r.warnings),
      );
      assert.ok(
        messages(r).every((m) => /not embedded in compiled output/.test(m)),
        JSON.stringify(messages(r)),
      );
    });

    it('a section embed finds the heading written in the other form', () => {
      const r = compile(vault(`![[${written}#${file('Épée')}]]`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Blade text.'), r.content);
      assert.ok(r.content.includes('Under text.'), r.content);
      assert.ok(!r.content.includes('A flash of light.'), r.content);
    });

    it('a markdown section embed finds the heading written in the other form', () => {
      const r = compile(
        vault(`![x](${encodeURI(written)}.md#${encodeURI(file('Épée'))})`),
      );
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Blade text.'), r.content);
    });

    it('a section embed keeps the case-insensitive match in the other form', () => {
      const r = compile(vault(`![[${written}#${file('épée')}]]`));
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('Blade text.'), r.content);
    });

    it('a link to a heading of the same note finds a heading in the other form', () => {
      const r = compile({
        'Book.md': `# Book\n\n## ${file('Zèbre')}\n\nSee [[#${link('Zèbre')}]].\n`,
      });
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('](#'), r.content);
    });

    it('a link to a heading of an embedded note finds it in the other form', () => {
      const r = compile(
        vault(`![[${written}]]\n\nSee [[${written}#${file('Épée')}]].`),
      );
      assert.deepEqual(messages(r), []);
      assert.ok(!r.content.includes('Missing'), r.content);
    });

    it('a heading path in the other form is found', () => {
      const r = compile({
        'Book.md': `# Book\n\n# ${file('Zèbre')}\n\n## Dos\n\nSee [[#${link('Zèbre')}#Dos]].\n`,
      });
      assert.deepEqual(messages(r), []);
    });

    it('an image embed finds a file in the other form', () => {
      const r = compile({
        'Book.md': `# Book\n\n![[${written}.png]]\n`,
        [`${name}.png`]: 'png',
      });
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes('!['), r.content);
    });

    it('output keeps the spelling of the file name for its title', () => {
      const r = compile({
        'Book.md': `# Book\n\n![[${written}]]\n`,
        [`${name}.md`]: 'No heading here.\n',
      });
      assert.ok(r.content.includes(`## ${name}\n`), hex(r.content));
    });

    it('a glossary link finds the note in the other form and collects its entry', () => {
      const r = compile({
        'Book.md': '# Book\n\n![[Rules]]\n\n![[Glossary]]\n',
        'Rules.md': `# Rules\n\nSee [[${written}]].\n`,
        'Glossary.md': '# Glossary\n',
        [`${name}.md`]: `---\nglossary: true\n---\n# Éclat\n\nFlair in the face of danger.\n`,
      });
      assert.ok(
        !r.warnings.some((w) => /Missing wiki link/.test(w)),
        JSON.stringify(r.warnings),
      );
      assert.ok(r.content.includes('o2t-glossary-entries'), r.content);
      assert.ok(r.content.includes('Flair in the face of danger.'), r.content);
    });

    it('`[[Glossary#term]]` names the term in the other form', () => {
      const r = compile({
        'Book.md': '# Book\n\n![[Glossary]]\n',
        'Glossary.md': `---\nbook-part: glossary\n---\n# Glossary\n\n[[Glossary#${written}]]\n`,
        [`${name}.md`]: `---\nglossary: true\n---\n# Éclat\n\nFlair in the face of danger.\n`,
      });
      assert.ok(
        !messages(r).some((m) => /Missing heading anchor/.test(m)),
        JSON.stringify(messages(r)),
      );
      assert.ok(r.content.includes('Flair in the face of danger.'), r.content);
    });

    it('the same entry note embedded in both forms is a duplicate, once', () => {
      const r = compile(
        {
          'Book.md': `# Book\n\n![[${link('Éclat')}]]\n\n![[${file('Éclat')}]]\n`,
          [`${name}.md`]: note(link('Épée'), '---\nvigour: 1\n---\n'),
        },
        {entryMarkerKeys: ['vigour']},
      );
      assert.deepEqual(messages(r), ['Duplicate entry omitted']);
      assert.equal(r.content.split('A flash of light.').length - 1, 1);
    });

    it('an ignored folder written in one form ignores the other', () => {
      const r = compile(
        {
          'Book.md': `# Book\n\n![[Zed]]\n`,
          [`${file('Écrit')}/Zed.md`]: '# Z\n\nz\n',
        },
        {ignoredFolders: [link('Écrit')]},
      );
      assert.ok(messages(r).includes('Missing include'), JSON.stringify(messages(r)));
      assert.ok(!r.content.includes('\nz\n'), r.content);
    });

    it('an expected folder written in one form is found in the other', () => {
      const r = compile(
        {
          'Book.md': '# Book\n',
          [`${file('Écrit')}/Zed.md`]: '# Z\n\nz\n',
        },
        {expectCompiledFolders: [link('Écrit')]},
      );
      assert.deepEqual(messages(r), ['Not compiled']);
    });
  });
}

describe('RPG Publisher #95 AC-2: files that differ only by form', () => {
  const two: Files = {
    [`${NFC('Éclat')}.md`]: '# A\n\nnfc file\n',
    [`${NFD('Éclat')}.md`]: '# B\n\nnfd file\n',
  };

  it('the exact spelling wins, as the exact case wins', () => {
    for (const [written, text] of [
      [NFC('Éclat'), 'nfc file'],
      [NFD('Éclat'), 'nfd file'],
    ]) {
      const r = compile({'Book.md': `# Book\n\n![[${written}]]\n`, ...two});
      assert.deepEqual(messages(r), []);
      assert.ok(r.content.includes(text), r.content);
    }
  });

  it('two such files are two notes, not a duplicate', () => {
    const entry = (t: string): string => `---\nvigour: 1\n---\n# E\n\n${t}\n`;
    const r = compile(
      {
        'Book.md': `# Book\n\n![[${NFC('Éclat')}]]\n\n![[${NFD('Éclat')}]]\n`,
        [`${NFC('Éclat')}.md`]: entry('nfc file'),
        [`${NFD('Éclat')}.md`]: entry('nfd file'),
      },
      {entryMarkerKeys: ['vigour']},
    );
    assert.deepEqual(messages(r), []);
    assert.ok(r.content.includes('nfc file') && r.content.includes('nfd file'));
  });

  it('in two folders they are an ambiguous name, reported as one', () => {
    const r = compile({
      'Book.md': `# Book\n\n![[${NFC('Éclat')}]]\n`,
      [`B/${NFC('Éclat')}.md`]: '# A\n\nnfc file\n',
      [`A/${NFD('Éclat')}.md`]: '# B\n\nnfd file\n',
    });
    assert.equal(messages(r).length, 1, JSON.stringify(messages(r)));
    assert.match(messages(r)[0], /^Ambiguous filename /);
    assert.ok(r.content.includes('nfd file'), r.content);
  });
});

describe('RPG Publisher #95 AC-3: one helper, no copy', () => {
  it('Compile compares names through `nameKey` only', async () => {
    const utils: Record<string, unknown> =
      await import('../../plugin/src/utils.ts');
    assert.equal(typeof utils.nameKey, 'function');
    const key = utils.nameKey as (text: string) => string;
    assert.equal(key(NFD('Éclat')), NFC('Éclat'));
    assert.equal(key('Plain'), 'Plain');
    assert.equal(key(''), '');
  });
});

describe('RPG Publisher #95 AC-3 (SCAR-017): no name is compared on its own', () => {
  const source = (name: string): string[] =>
    readFileSync(new URL(`../../plugin/src/${name}`, import.meta.url), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));

  it('`normalize(` is called in `utils.ts` only', () => {
    for (const name of ['compiler.ts', 'anchors.ts', 'resolver.ts']) {
      assert.deepEqual(
        source(name).filter((line) => line.includes('.normalize(')),
        [],
        name,
      );
    }
  });

  it('every `toLowerCase` of the three files compares through `nameKey`, or is not a name', () => {
    // Not names: the language word of a code fence (control commands) and the
    // extension of a file's path.
    const notNames = /CONTROL_LANGUAGES|sourcePath\.toLowerCase\(\)/;
    for (const name of ['compiler.ts', 'anchors.ts', 'resolver.ts']) {
      const lines = source(name);
      lines.forEach((line, i) => {
        if (!line.includes('toLowerCase')) return;
        const around = lines.slice(Math.max(0, i - 8), i + 1).join('\n');
        assert.ok(
          /nameKey\(/.test(around) || notNames.test(line),
          `${name}: ${line.trim()}`,
        );
      });
    }
  });
});
