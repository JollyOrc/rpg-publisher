// US-007 (#8, #12): ready for the community directory — the debug switch,
// the minimum Obsidian version, and the source rules the review checks
// that the lint alone does not pin down; AC-12, the preset folder's name.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {readAdvanced} from '../../src/core/merge/advanced';
import {
  importSettings,
  type OldFiles,
} from '../../src/core/merge/import-settings';
import {partStore} from '../../src/plugin/part-store';
import {importOnce, partDefaults} from '../../src/plugin/settings-import';
import {DEFAULT_PRESETS_FOLDER} from '../../parts/book/src/plugin/settings/data';
import {
  debugLog,
  debugLogging,
  setDebugLogging,
} from '../../parts/book/src/plugin/debug-log';

describe('US-007 AC-2: the debug switch', () => {
  afterEach(() => {
    setDebugLogging(false);
    vi.restoreAllMocks();
  });

  it('is off unless the file says true', () => {
    expect(readAdvanced(null)).toEqual({debugLogging: false});
    expect(readAdvanced({})).toEqual({debugLogging: false});
    expect(readAdvanced({debugLogging: 'true'})).toEqual({debugLogging: false});
    expect(readAdvanced({debugLogging: 1})).toEqual({debugLogging: false});
    expect(readAdvanced({debugLogging: true})).toEqual({debugLogging: true});
  });

  it('an import from the old plugins leaves it off', () => {
    const old = {
      compile: {version: '0.30.0', text: JSON.stringify({debugLogging: true})},
      book: null,
      cards: null,
    } as unknown as OldFiles;
    const {data} = importSettings(
      old,
      {
        compile: {outputFolder: 'Export'},
        book: {schemaVersion: 1},
        cards: {outputFolder: ''},
        publish: {publishFolder: ''},
      },
      '2026-12-11',
    );
    expect(
      readAdvanced((data as Record<string, unknown>).advanced).debugLogging,
    ).toBe(false);
  });

  it('is saved under its own key; the parts keep theirs', async () => {
    let file: Record<string, unknown> = {book: {activePreset: 'A5 Lantern'}};
    const store = partStore(
      () => Promise.resolve(file),
      (d) => {
        file = d;
        return Promise.resolve();
      },
    );
    await store.save('advanced', {debugLogging: true});
    expect(file).toEqual({
      book: {activePreset: 'A5 Lantern'},
      advanced: {debugLogging: true},
    });
    expect(readAdvanced(await store.load('advanced')).debugLogging).toBe(true);
  });

  it('writes [rpg-publisher] lines only while it is on', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    debugLog('drawn page 1');
    expect(debug).not.toHaveBeenCalled();
    expect(debugLogging()).toBe(false);
    setDebugLogging(true);
    debugLog('drawn page 1');
    expect(debug).toHaveBeenCalledWith('[rpg-publisher] drawn page 1');
    setDebugLogging(false);
    debugLog('drawn page 2');
    expect(debug).toHaveBeenCalledTimes(1);
  });
});

describe('US-012 AC-1 supersedes US-007 AC-9', () => {
  it('keeps the previous release installable', () => {
    expect(JSON.parse(readFileSync('versions.json', 'utf8'))['1.1.1']).toBe(
      '1.7.2',
    );
  });
  it('is 1.13.0 in the manifest', () => {
    const manifest = JSON.parse(readFileSync('manifest.json', 'utf8')) as {
      minAppVersion: string;
    };
    expect(manifest.minAppVersion).toBe('1.13.0');
  });
});

const SOURCES = [
  'src',
  'parts/compile/plugin/src',
  'parts/book/src',
  'parts/cards/src',
];
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(path);
    return /\.ts$/.test(e.name) && !/\.d\.ts$/.test(e.name) ? [path] : [];
  });
const ALL = SOURCES.flatMap(sourceFiles);
const hits = (re: RegExp): string[] =>
  ALL.filter((f) => re.test(readFileSync(f, 'utf8'))).sort();

describe('US-007 AC-2, AC-5: what the console and the network see', () => {
  it('no console.log, console.info or console.debug outside the debug logger', () => {
    expect(hits(/console\.(log|info|debug)\(/)).toEqual([
      'parts/book/src/plugin/debug-log.ts',
    ]);
  });
  it('no fetch(): the map font is read with requestUrl', () => {
    expect(hits(/(^|[^.\w])fetch\(/m)).toEqual([]);
  });
});

describe('US-007 AC-12: the preset folder is named after RPG Publisher', () => {
  const book = (presetsFolder?: string) => ({
    version: '0.27.2',
    text: JSON.stringify(
      presetsFolder === undefined
        ? {activePreset: 'A5 print'}
        : {activePreset: 'A5 print', presetsFolder},
    ),
  });
  const run = (bookFile: OldFiles['book'], legacy: boolean) =>
    importSettings(
      {compile: null, book: bookFile, cards: null},
      partDefaults(),
      '2026-12-11',
      {},
      legacy,
    );
  const folder = (r: ReturnType<typeof run>) =>
    (r.data.book as {presetsFolder: string}).presetsFolder;

  it('a new vault gets RPG Publisher/presets, and the notice says nothing about it', () => {
    expect(DEFAULT_PRESETS_FOLDER).toBe('RPG Publisher/presets');
    const r = run(null, false);
    expect(folder(r)).toBe('RPG Publisher/presets');
    expect(r.notice).not.toContain('presets');
  });

  it('Obsidian2Typst/presets in the vault, no data.json of Obsidian2Typst: the old folder is kept and named', () => {
    const r = run(null, true);
    expect(folder(r)).toBe('Obsidian2Typst/presets');
    expect(r.notice).toMatch(
      / Book presets stay in Obsidian2Typst\/presets\.$/,
    );
  });

  it('an old data.json without the key, or one that cannot be read: the old folder is kept', () => {
    expect(folder(run(book(), true))).toBe('Obsidian2Typst/presets');
    expect(
      folder(run({version: '0.27.2', text: '', error: 'EACCES'}, true)),
    ).toBe('Obsidian2Typst/presets');
  });

  it('a folder the old data.json names wins; no extra sentence', () => {
    const r = run(book('Layout/My presets'), true);
    expect(folder(r)).toBe('Layout/My presets');
    expect(r.notice).not.toContain('stay in');
  });

  it('the first start asks the vault for Obsidian2Typst/presets', async () => {
    const asked: string[] = [];
    let saved: unknown = null;
    await importOnce({
      configDir: '.obsidian',
      ownDir: '.obsidian/plugins/rpg-publisher',
      exists: async (p) => {
        asked.push(p);
        return p === 'Obsidian2Typst/presets';
      },
      read: async () => '',
      save: async (d) => void (saved = d),
      notice: () => {},
      today: () => '2026-12-11',
    });
    expect(asked).toContain('Obsidian2Typst/presets');
    expect((saved as {book: {presetsFolder: string}}).book.presetsFolder).toBe(
      'Obsidian2Typst/presets',
    );
  });
});
