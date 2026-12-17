/**
 * Tests for RPG Publisher #98 (Compile US-3.1 "Unicode forms", US-9.1, US-9.5,
 * US-9.6): the keys of the entry settings, the detail keys and the callout
 * type of an encounter list compare in Unicode NFC, so `é` typed
 * precomposed (c3 a9) and `e` + U+0301 (65 cc 81) are one key. Case is still
 * ignored as before. The block keeps the note's own spelling of a key.
 * Synthetic notes only (SCAR-035). The bytes of both forms are asserted: a
 * tool that normalises a literal would turn a test of two forms into a test
 * of one.
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';
import {detailPlan, entryData} from '../../plugin/src/entries.ts';
import * as compileUtils from '../../plugin/src/utils.ts';
import * as shared from '../../../../src/core/merge/name-key.ts';

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

/** [label, the form of the setting, the form of the note's key]. */
const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['setting NFC, note NFD', NFC, NFD],
  ['setting NFD, note NFC', NFD, NFC],
];

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

const VAULT = {
  'index.md': '# Book\n\n![[Fen Hare]]\n',
  'images/hare.png': 'bin',
};

function compile(
  frontmatter: string,
  options: Record<string, unknown>,
  extra: Record<string, string> = {},
): CompileResult {
  return new InMemoryVaultCompiler(
    {
      ...VAULT,
      'Fen Hare.md': `---\n${frontmatter}\n---\nShy.\n`,
      ...extra,
    },
    options,
  ).compile('index.md');
}

const blocks = (content: string, language: string): string[] =>
  [...content.matchAll(new RegExp(`^\`\`\`${language}\\n([\\s\\S]*?)^\`\`\`$`, 'gm'))].map(
    (m) => m[1],
  );

describe('RPG Publisher #98: the test keys are in two forms', () => {
  it('NFC and NFD of the same key differ in bytes', () => {
    assert.equal(hex(NFC('é')), 'c3a9');
    assert.equal(hex(NFD('é')), '65cc81');
    assert.equal(NFC('énergie'), NFC(NFD('énergie')));
  });
});

for (const [label, setting, note] of PAIRS) {
  describe(`RPG Publisher #98 (US-9.1): entry keys, ${label}`, () => {
    it('the forms differ in bytes', () => {
      assert.notEqual(hex(setting('énergie')), hex(note('énergie')));
    });

    it('a marker key in the other form makes the entry block', () => {
      const r = compile(`${note('énergie')}: 3\nmight: 4`, {
        entryMarkerKeys: [setting('énergie')],
      });
      const found = blocks(r.content, 'o2t-entry');
      assert.equal(found.length, 1, r.content);
      // The block keeps the note's own spelling of the key.
      assert.ok(found[0].includes(`${note('énergie')}: 3`), found[0]);
      assert.deepEqual(messages(r), []);
    });

    it('a marker key in upper case in the other form still matches', () => {
      const r = compile(`${note('Énergie')}: 3`, {
        entryMarkerKeys: [setting('énergie')],
      });
      assert.equal(blocks(r.content, 'o2t-entry').length, 1, r.content);
    });

    it('an excluded key in the other form is left out', () => {
      const r = compile(`might: 4\n${note('précis')}: x`, {
        entryMarkerKeys: ['might'],
        entryExcludeKeys: [setting('précis')],
      });
      const found = blocks(r.content, 'o2t-entry');
      assert.equal(found.length, 1, r.content);
      assert.ok(!found[0].includes('x'), found[0]);
      assert.ok(found[0].includes('might: 4'), found[0]);
    });

    it('an image key in the other form is resolved as an image', () => {
      const r = compile(`might: 4\n${note('écusson')}: hare.png`, {
        entryMarkerKeys: ['might'],
        entryAssetKeys: [setting('écusson')],
      });
      const found = blocks(r.content, 'o2t-entry');
      assert.equal(found.length, 1, r.content);
      assert.ok(found[0].includes(`${note('écusson')}: assets/hare.png`), found[0]);
    });

    it('the marker key also finds the entry data of an encounter row', () => {
      const r = new InMemoryVaultCompiler(
        {
          'index.md': '# Book\n\n![[Mire Hollow]]\n',
          'Mire Hollow.md': '# Mire Hollow\n\n> [!encounter]\n> - 2 × [[Fen Hare]]\n',
          'Fen Hare.md': `---\n${note('énergie')}: 3\n---\nShy.\n`,
        },
        {
          entryMarkerKeys: [setting('énergie')],
          encounterCalloutType: 'encounter',
        },
      ).compile('index.md');
      const found = blocks(r.content, 'o2t-encounter');
      assert.equal(found.length, 1, r.content);
      assert.ok(found[0].includes(`${note('énergie')}: 3`), found[0]);
    });
  });

  describe(`RPG Publisher #98 (US-9.5): detail keys, ${label}`, () => {
    it('a detail key in the other form makes the details block', () => {
      const r = compile(`${note('allûre')}: Brisk`, {
        detailMarkerKeys: [setting('allûre')],
      });
      const found = blocks(r.content, 'o2t-details');
      assert.equal(found.length, 1, r.content);
      assert.ok(found[0].includes('Brisk'), found[0]);
    });

    it('the plan names the key and reports no problem', () => {
      const plan = detailPlan(`${note('allûre')}: Brisk\n`, {
        keys: [setting('allûre')],
        reportInvalid: true,
      });
      assert.equal(plan.hasDetailKeys, true);
      assert.deepEqual(plan.warnings, []);
      assert.equal(plan.items?.length, 1);
    });
  });

  describe(`RPG Publisher #98 (US-9.6): callout type, ${label}`, () => {
    it('an encounter callout of the other form becomes a block', () => {
      const r = new InMemoryVaultCompiler(
        {
          'index.md': '# Book\n\n![[Mire Hollow]]\n',
          'Mire Hollow.md': `# Mire Hollow\n\n> [!${note('rencontré')}]\n> - 1 × Lost Pilgrim\n`,
        },
        {encounterCalloutType: setting('rencontré')},
      ).compile('index.md');
      assert.equal(blocks(r.content, 'o2t-encounter').length, 1, r.content);
    });
  });
}

describe('RPG Publisher #98: two keys of one note that differ only in form', () => {
  it('are one key: the first is used and one warning names both', () => {
    const yaml = `${NFC('énergie')}: 3\n${NFD('énergie')}: 5\nmight: 1\n`;
    const result = entryData(yaml, {
      markerKeys: ['might'],
      excludeKeys: [],
    });
    assert.deepEqual(result.data, {[NFC('énergie')]: 3, might: 1});
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0].message, /^Entry keys differ only in /);
    assert.equal(result.warnings[0].link, NFD('énergie'));
  });

  it('a pair that differs only in case keeps its message', () => {
    const result = entryData('Might: 3\nmight: 5\n', {
      markerKeys: ['might'],
      excludeKeys: [],
    });
    assert.equal(
      result.warnings[0].message,
      'Entry keys differ only in case: Might / might',
    );
  });

  it('detail keys: one warning, the first used', () => {
    const plan = detailPlan(
      `${NFC('allûre')}: Brisk\n${NFD('allûre')}: Slow\n`,
      {keys: [NFC('allûre')], reportInvalid: true},
    );
    assert.equal(plan.warnings.length, 1);
    assert.match(plan.warnings[0].message, /^Detail keys differ only in /);
    assert.equal(plan.items?.[0].value, 'Brisk');
  });
});

describe('RPG Publisher #98 AC-3 (SCAR-017): no name is normalised outside the helper', () => {
  const dir = new URL('../../plugin/src/', import.meta.url);
  const code = (name: string): string[] =>
    readFileSync(new URL(name, dir), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));

  it('`normalize(` is not called anywhere in Compile (the helper is shared)', () => {
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      assert.deepEqual(
        code(name).filter((line) => line.includes('.normalize(')),
        [],
        name,
      );
    }
  });

  it('every `toLowerCase` of entries.ts and encounters.ts compares through `nameFold` or `nameKey`, or is not a name', () => {
    // Not names: the setting list is lower-cased once as typed (`parseListSetting`).
    for (const name of ['entries.ts', 'encounters.ts']) {
      const lines = code(name);
      lines.forEach((line, i) => {
        if (!line.includes('toLowerCase')) return;
        const around = lines.slice(Math.max(0, i - 3), i + 1).join('\n');
        assert.ok(
          /nameFold\(|nameKey\(/.test(around) || /lowerCase \?/.test(line),
          `${name}: ${line.trim()}`,
        );
      });
    }
  });

  it('Compile exports the shared helper as its `nameKey` and `nameFold`', () => {
    assert.equal(compileUtils.nameKey, shared.nameKey);
    assert.equal(compileUtils.nameFold, shared.nameFold);
  });
});
