// US-001 … US-004: checks that need the merged plugin (old code moved in).
// Written at G2 as named todos; each is filled in by the ticket that makes
// it possible (assigned at G3, SCAR-044). Invented fixtures only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {createHash} from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {COMMANDS} from '../../src/core/merge/commands';
import {importOnce, type ImportIo} from '../../src/plugin/settings-import';

const sha256 = (path: string) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

describe('US-002 AC-6: the old suites come along', () => {
  it.todo(
    'VC core + integration tests run against the merged code; count reported (last: unit 644, integration 1221)',
  );
  it.todo(
    'O2T core + integration tests run against the merged code; count reported (last: ~2838 / 692)',
  );
  it.todo(
    'GCC core + integration tests run against the merged code; count reported (last: 995 / 133)',
  );
});

describe('US-002 AC-5 / US-001 AC-6: same output as the old plugins', () => {
  it.todo(
    'O2T fixtures: same page count, text per page and fonts as O2T 0.27.2 (existing PDF readers, clock fields removed)',
  );
  it.todo(
    'GCC fixtures: same page count, text per page and fonts as GCC 0.7.0',
  );
  // #1: the Compile part's own suite (tests/integration/us-9.7-contract-sample)
  // compiles the sample notes and compares with this fixture byte for byte;
  // this pins the fixture to the one of VC 0.30.0, so that comparison is
  // still the one VC 0.30.0 made.
  it('VC fixture vc-o2t-sample.md: the compiled note of VC 0.30.0, unchanged (hash)', () => {
    const hash =
      '478b1ce539bc87cf3f7f162076727427a60a30a360afd05cc39fe682363bf1b4';
    expect(
      sha256('parts/compile/tests/fixtures/contract/vc-o2t-sample.md'),
    ).toBe(hash);
    expect(sha256('parts/book/tests/fixtures/contract/vc-o2t-sample.md')).toBe(
      hash,
    );
  });
});

describe('US-002 AC-1, AC-2: one compiler', () => {
  it.todo(
    'main.js embeds the compiler WASM once and the renderer WASM once; size ≤ 18,364,590 + 1,000,000 bytes',
  );
  it.todo(
    'a book export without card icons embeds no RPGAwesome (PDF font list); a card run with icons does',
  );
});

describe('US-001 AC-4, AC-8, AC-10', () => {
  // #2: the parts' own suites pin the old conditions (run-menu-deck,
  // us-008-adapters, us-029-menu-prefix); this pins the section everywhere.
  it('file, editor and image menus: every item of every part is in the rpg-publisher section', () => {
    const sites: [string, number][] = [
      ['parts/compile/plugin/src/main.ts', 2],
      ['parts/cards/src/plugin/ui.ts', 1],
    ];
    for (const [file, items] of sites) {
      const src = readFileSync(file, 'utf8');
      expect(src.match(/\.addItem\(/g)?.length, file).toBe(items);
      expect(src.match(/\.setSection\(MENU_SECTION\)/g)?.length, file).toBe(
        items,
      );
    }
    const book = readFileSync('parts/book/src/plugin/main.ts', 'utf8');
    expect(book).not.toMatch(/'obsidian2typst'/);
    expect(book.match(/MENU_SECTION/g)?.length).toBeGreaterThanOrEqual(5);
  });
  it('every command a part registers has an entry in COMMANDS (US-001 AC-2)', () => {
    const ids = (file: string, re: RegExp) =>
      [...readFileSync(file, 'utf8').matchAll(re)].map((m) => m[1]);
    const registered = [
      ...ids(
        'parts/compile/plugin/src/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian-vault-compiler:${id}`),
      ...ids(
        'parts/book/src/plugin/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian2typst:${id}`),
      ...ids('parts/cards/src/plugin/commands.ts', /\bid: '([^']+)'/g).map(
        (id) => `game-card-creator:${id}`,
      ),
    ];
    expect(registered).toHaveLength(9);
    const known = COMMANDS.map((c) => c.was);
    for (const was of registered) expect(known, was).toContain(was);
  });
  it.todo(
    'creature cards get the statblock from the Book part; answer equals fixture o2t-statblock-answer.json',
  );
  it.todo(
    'text check: write calls only in the one writer per target root (SCAR-017, SCAR-033)',
  );
});

// #3: a vault folder on disk (SCAR-047: a private temp folder per test) with
// the three old plugins' files; values invented (SCAR-035).
const OLD = {
  'obsidian-vault-compiler': {
    version: '0.30.0',
    data: {outputFolder: 'Out', entryMarkerKeys: 'grit, attacks'},
  },
  obsidian2typst: {
    version: '0.27.2',
    data: {
      schemaVersion: 1,
      activePreset: 'A5 Lantern',
      lastExportFolders: {'A5 Lantern': '/Users/x/Desktop/LC'},
    },
  },
  'game-card-creator': {
    version: '0.7.0',
    data: {
      kindRules: [{folder: 'Cards/Spells', kind: 'spell'}],
      outputFolder: '/Users/x/Vaults/LC/Out',
      selection: ['Cards/Spells/Glow.md'],
    },
  },
};

function vault(): {root: string; io: ImportIo; reads: string[]} {
  const root = mkdtempSync(join(tmpdir(), 'rpgp-import-'));
  for (const [id, {version, data}] of Object.entries(OLD)) {
    const dir = join(root, '.obsidian', 'plugins', id);
    mkdirSync(dir, {recursive: true});
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({id, version}));
    writeFileSync(join(dir, 'data.json'), JSON.stringify(data, null, 2));
  }
  writeFileSync(
    join(
      root,
      '.obsidian/plugins/game-card-creator/data-before-settings-screen.json',
    ),
    '{"outputFolder": "old"}',
  );
  mkdirSync(join(root, '.obsidian/plugins/rpg-publisher'));
  const reads: string[] = [];
  const io: ImportIo = {
    configDir: '.obsidian',
    ownDir: '.obsidian/plugins/rpg-publisher',
    exists: async (p) =>
      readdirSync(join(root, p, '..')).includes(p.split('/').pop()!),
    read: async (p) => {
      reads.push(p);
      return readFileSync(join(root, p), 'utf8');
    },
    save: async (d) =>
      writeFileSync(
        join(root, '.obsidian/plugins/rpg-publisher/data.json'),
        JSON.stringify(d, null, 2),
      ),
    notice: () => undefined,
    today: () => '2026-12-11',
  };
  return {root, io, reads};
}

/** Every file of the old plugins' folders with its checksum. */
function oldSums(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of Object.keys(OLD)) {
    const dir = join(root, '.obsidian', 'plugins', id);
    for (const f of readdirSync(dir)) out[`${id}/${f}`] = sha256(join(dir, f));
  }
  return out;
}

describe('US-003 AC-1, AC-2: import once, old files untouched', () => {
  it('first start with the three old data.json files: imported; old files checksum-equal afterwards (SCAR-018)', async () => {
    const {root, io} = vault();
    const before = oldSums(root);
    const notices: string[] = [];
    expect(await importOnce({...io, notice: (t) => notices.push(t)})).toBe(
      true,
    );
    expect(oldSums(root)).toEqual(before);
    expect(Object.keys(before)).toHaveLength(7);
    const data = JSON.parse(
      readFileSync(
        join(root, '.obsidian/plugins/rpg-publisher/data.json'),
        'utf8',
      ),
    );
    expect(data.compile.outputFolder).toBe('Out');
    expect(data.compile.startingFile).toBe('index2compile.md');
    expect(data.book.activePreset).toBe('A5 Lantern');
    expect(data.cards.kindRules).toEqual([
      {folder: 'Cards/Spells', kind: 'spell'},
    ]);
    expect(data.cards.selection).toEqual(['Cards/Spells/Glow.md']);
    expect(data.publish.confirmReplace).toBe(true);
    expect(data.imported).toEqual({
      compile: 'obsidian-vault-compiler 0.30.0',
      book: 'obsidian2typst 0.27.2',
      cards: 'game-card-creator 0.7.0',
      date: '2026-12-11',
    });
    expect(notices).toEqual([
      'RPG Publisher imported settings: Compile from Obsidian Vault Compiler 0.30.0, Book from Obsidian2Typst 0.27.2, Cards from Game Card Creator 0.7.0.',
    ]);
  });

  it('second start: no import, even when an old file changed', async () => {
    const {root, io, reads} = vault();
    await importOnce(io);
    const own = join(root, '.obsidian/plugins/rpg-publisher/data.json');
    const first = readFileSync(own, 'utf8');
    writeFileSync(
      join(root, '.obsidian/plugins/obsidian-vault-compiler/data.json'),
      '{"outputFolder": "Changed"}',
    );
    reads.length = 0;
    expect(await importOnce(io)).toBe(false);
    expect(reads).toEqual([]);
    expect(readFileSync(own, 'utf8')).toBe(first);
  });

  it('GCC data-before-settings-screen.json is never read', async () => {
    const {io, reads} = vault();
    await importOnce(io);
    expect(reads.length).toBe(6);
    expect(reads.filter((p) => p.includes('data-before'))).toEqual([]);
  });
});

describe('US-004 AC-2, AC-3', () => {
  // The parts' tab code is the old plugins' own, unchanged since #1 (proved
  // byte-equal to the old repositories then): how fields save, the section
  // resets with their Cancel-first question and the dialogs stay as they were.
  it('each part keeps its save behaviour (VC/O2T on Enter or blur, GCC on change)', () => {
    const pinned: [string, string][] = [
      [
        'parts/compile/plugin/src/settings-tab.ts',
        'a2c08f8881c3705e0f780b80d307aa251f8c706a6aaed8b314ed7fbd7d852854',
      ],
      [
        'parts/compile/plugin/src/settings-layout.ts',
        '5c066ff2448affc75d42786d5329d68e20e05294ce67b681ac7bb7c88d7d4b2a',
      ],
      [
        'parts/book/src/plugin/settings/settings-tab.ts',
        '07e7daab038a1fbb7b3737f9a1517ffddccbc9af7f1bfb3afb27d11297d617a5',
      ],
      [
        'parts/cards/src/plugin/settings/tab.ts',
        '6b59f214331ee992f6d4273ef3e64e326d85b5b6b91a9be830a968ab22004e8c',
      ],
      [
        'parts/cards/src/plugin/settings/commit.ts',
        'f57aebe28335943e58f0beb0d2a6a855bb6783f180d4c6b26274320a51d92d3c',
      ],
    ];
    for (const [file, hash] of pinned) expect(sha256(file), file).toBe(hash);
    // Each part's tab is drawn by its own display() inside the one tab.
    const tab = readFileSync('src/plugin/settings-tab.ts', 'utf8');
    expect(tab).toMatch(/tab\.containerEl = box;\s*tab\.display\(\);/);
    const main = readFileSync('src/plugin/main.ts', 'utf8');
    expect(main).toMatch(
      /part\.addSettingTab = \(partTab: PluginSettingTab\): void =>\s*tab\.addPart\(key, partTab\)/,
    );
  });

  it('"More options" in compile, export and card dialogs scrolls the tab to that part', () => {
    const flat = (f: string) => readFileSync(f, 'utf8').replace(/\s+/g, ' ');
    // Each dialog's More options reaches its part's openOwnSettings …
    expect(flat('parts/compile/plugin/src/compile-dialog.ts')).toMatch(
      /this\.close\(\); this\.host\.openOwnSettings\(\);/,
    );
    expect(flat('parts/book/src/plugin/main.ts')).toMatch(
      /openSettings: \(\) => this\.openOwnSettings\(\)/,
    );
    expect(flat('parts/cards/src/plugin/main.ts')).toMatch(
      /openSettings: this\.openOwnSettings,/,
    );
    expect(flat('parts/cards/src/plugin/run-dialog/deps.ts')).toMatch(
      /input\.openSettings === undefined \? openSettingsTab\(input\.app, input\.pluginId\) : input\.openSettings\(\)/,
    );
    // … which the shell replaces, for every part, with the one tab at its heading.
    expect(flat('src/plugin/main.ts')).toMatch(
      /\.openOwnSettings = \(\) => tab\.openAt\(key\);/,
    );
    expect(flat('src/plugin/settings-tab.ts')).toMatch(
      /openTabById\(this\.plugin\.manifest\.id\);[\s\S]*this\.headings\.get\(part\)\?\.scrollIntoView/,
    );
  });
});
