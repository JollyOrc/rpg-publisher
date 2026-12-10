// US-003: settings imported once from the three old plugins (D5): mapping
// (AC-3), each case (AC-4), the record (AC-5). US-004 AC-4: one store, a
// part's save never rewrites another part's keys. Invented values (SCAR-035).
import {describe, expect, it} from 'vitest';
import {
  importSettings,
  type OldFiles,
} from '../../src/core/merge/import-settings';
import {withPart} from '../../src/core/merge/settings-store';

const DEFAULTS = {
  compile: {outputFolder: 'Export', entryMarkerKeys: '', startingFile: ''},
  book: {
    schemaVersion: 1,
    activePreset: '',
    lastExportFolders: {},
    presetsFolder: 'Obsidian2Typst/presets',
  },
  cards: {outputFolder: '', kindRules: []},
  publish: {publishFolder: '', vaultFolder: '', confirmReplace: true},
};

const VC = {
  version: '0.30.0',
  text: JSON.stringify({outputFolder: 'Out', entryMarkerKeys: 'grit, attacks'}),
};
const O2T = {
  version: '0.27.2',
  text: JSON.stringify({
    schemaVersion: 1,
    activePreset: 'A5 Lantern',
    lastExportFolders: {'A5 Lantern': '/Users/x/Desktop/LC'},
  }),
};
const GCC = {
  version: '0.7.0',
  text: JSON.stringify({
    kindRules: [{folder: 'Cards/Spells', kind: 'spell'}],
    outputFolder: '/Users/x/Vaults/LC/Out',
  }),
};

function run(old: OldFiles) {
  return importSettings(old, DEFAULTS, '2026-12-11');
}

describe('US-003 AC-3: mapping, keys unchanged under their part', () => {
  it('the table of the story', () => {
    const {data} = run({compile: VC, book: O2T, cards: GCC});
    expect(data.compile).toEqual({
      outputFolder: 'Out',
      entryMarkerKeys: 'grit, attacks',
      startingFile: '',
    });
    expect(data.book).toEqual({
      schemaVersion: 1,
      activePreset: 'A5 Lantern',
      lastExportFolders: {'A5 Lantern': '/Users/x/Desktop/LC'},
      presetsFolder: 'Obsidian2Typst/presets',
    });
    expect(data.cards).toEqual({
      kindRules: [{folder: 'Cards/Spells', kind: 'spell'}],
      outputFolder: '/Users/x/Vaults/LC/Out',
    });
    expect(data.publish).toEqual(DEFAULTS.publish);
  });

  it('the defaults object is not changed by an import', () => {
    const before = JSON.stringify(DEFAULTS);
    run({compile: VC, book: O2T, cards: GCC});
    expect(JSON.stringify(DEFAULTS)).toBe(before);
  });
});

describe('US-003 AC-4 and AC-5: each case, the record, the notice', () => {
  it('all three found', () => {
    const r = run({compile: VC, book: O2T, cards: GCC});
    expect(r.data.imported).toEqual({
      compile: 'obsidian-vault-compiler 0.30.0',
      book: 'obsidian2typst 0.27.2',
      cards: 'game-card-creator 0.7.0',
      date: '2026-12-11',
    });
    expect(r.notice).toBe(
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book from Obsidian2Typst 0.27.2, Cards from Game Card Creator 0.7.0.',
    );
  });

  it('one missing → its defaults, "none", the notice of the story', () => {
    const r = run({compile: VC, book: O2T, cards: null});
    expect(r.data.cards).toEqual(DEFAULTS.cards);
    expect(r.data.imported.cards).toBe('none');
    expect(r.notice).toBe(
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book from Obsidian2Typst 0.27.2, Cards: none found.',
    );
  });

  it.each([
    ['{not json', 'not valid JSON'],
    ['[1,2]', 'not a settings object'],
    ['null', 'not a settings object'],
    ['', 'not valid JSON'],
  ])(
    'an unreadable file %j → defaults, failed, said in the notice',
    (text, reason) => {
      const r = run({compile: VC, book: {version: '0.27.2', text}, cards: GCC});
      expect(r.data.book).toEqual(DEFAULTS.book);
      expect(r.data.imported.book).toBe(`failed: ${reason}`);
      expect(r.notice).toBe(
        `RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book: failed (${reason}), Cards from Game Card Creator 0.7.0.`,
      );
    },
  );

  it('unknown keys are listed and not imported', () => {
    const r = run({
      compile: {
        version: '0.30.0',
        text: JSON.stringify({outputFolder: 'Out', oldKey: 1}),
      },
      book: null,
      cards: {version: '0.7.0', text: JSON.stringify({zz: true, aa: 2})},
    });
    expect(r.data.compile).toEqual({
      outputFolder: 'Out',
      entryMarkerKeys: '',
      startingFile: '',
    });
    expect(r.data.cards).toEqual(DEFAULTS.cards);
    expect(r.notice).toBe(
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book: none found, Cards from Game Card Creator 0.7.0. Not imported (unknown): compile.oldKey, cards.aa, cards.zz.',
    );
  });

  it('a version that could not be read', () => {
    const r = run({
      compile: {version: null, text: VC.text},
      book: null,
      cards: null,
    });
    expect(r.data.imported.compile).toBe(
      'obsidian-vault-compiler (version unknown)',
    );
    expect(r.notice).toBe(
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler (version unknown), Book: none found, Cards: none found.',
    );
  });

  it('nothing at all', () => {
    const r = run({compile: null, book: null, cards: null});
    expect(r.data).toEqual({
      ...DEFAULTS,
      imported: {
        compile: 'none',
        book: 'none',
        cards: 'none',
        date: '2026-12-11',
      },
    });
  });
});

describe('US-004 AC-4: one store, parts do not touch each other', () => {
  const text = JSON.stringify(
    {...run({compile: VC, book: O2T, cards: GCC}).data},
    null,
    2,
  );

  it('changing a Cards field leaves the other parts byte-equal and in place', () => {
    const after = withPart(text, 'cards', {
      kindRules: [],
      outputFolder: '/Users/x/Elsewhere',
    });
    const a = JSON.parse(text) as Record<string, unknown>;
    const b = JSON.parse(after) as Record<string, unknown>;
    expect(Object.keys(b)).toEqual(Object.keys(a));
    for (const part of ['compile', 'book', 'publish', 'imported']) {
      expect(JSON.stringify(b[part])).toBe(JSON.stringify(a[part]));
    }
    expect(b.cards).toEqual({
      kindRules: [],
      outputFolder: '/Users/x/Elsewhere',
    });
  });

  it('the text of the other parts is unchanged, line for line', () => {
    const after = withPart(text, 'publish', {
      publishFolder: '/Users/x/Releases',
      vaultFolder: '',
      confirmReplace: false,
    });
    const block = (t: string, part: string) =>
      t.slice(
        t.indexOf(`"${part}"`),
        t.indexOf('\n  "', t.indexOf(`"${part}"`) + 1),
      );
    for (const part of ['compile', 'book', 'cards'])
      expect(block(after, part)).toBe(block(text, part));
  });
});
