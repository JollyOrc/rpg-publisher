/**
 * RPG Publisher US-021 (#78) AC-4: the pictures named only in a chapter
 * declaration are written by the plugin's own asset path (`compileVault`,
 * `ObsidianAssetManager`, `OutputWriter`) into the output folder in the
 * vault, at the paths the compiled note gives (SCAR-045: the publish rig
 * copies them itself). A disk-backed synthetic vault; only Obsidian is
 * stood in for.
 */
import * as fs from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, extname, join} from 'node:path';
import {afterEach, expect, it, vi} from 'vitest';
import type {App, PluginManifest} from 'obsidian';
import Compile from '../../plugin/src/main.ts';
import {DEFAULT_SETTINGS} from '../../plugin/src/settings-layout.ts';

const {DiskFile} = vi.hoisted(() => ({
  DiskFile: class {
    constructor(
      readonly path: string,
      readonly name: string,
      readonly extension: string,
      readonly stat: {mtime: number},
    ) {}
  },
}));

vi.mock('obsidian', () => ({
  App: class {},
  Plugin: class {
    constructor(readonly app: App) {}
  },
  TFile: DiskFile,
  FileSystemAdapter: class {},
  Modal: class {},
  Notice: class {},
  Setting: class {},
  PluginSettingTab: class {},
  normalizePath: (path: string) => path,
}));

const roots: string[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const root of roots.splice(0)) fs.rmSync(root, {recursive: true});
});

/** Compiles the vault `files` into its folder `Compiled`; returns its root. */
async function compileVault(files: Record<string, string>): Promise<string> {
  const root = fs.mkdtempSync(join(tmpdir(), 'rpgp-us-021-assets-'));
  roots.push(root);
  const write = (path: string, data: string | Uint8Array) => {
    fs.mkdirSync(dirname(join(root, path)), {recursive: true});
    fs.writeFileSync(join(root, path), data);
  };
  for (const [path, data] of Object.entries(files)) write(path, data);
  const entry = (path: string) => {
    const stat = fs.statSync(join(root, path), {throwIfNoEntry: false});
    if (stat === undefined) return null;
    return stat.isFile()
      ? new DiskFile(path, basename(path), extname(path).slice(1), {
          mtime: stat.mtimeMs,
        })
      : {path};
  };
  const all = () =>
    fs
      .readdirSync(root, {recursive: true, encoding: 'utf8'})
      .map((path) => entry(path.replaceAll('\\', '/')))
      .filter((file) => file instanceof DiskFile);
  const app = {
    vault: {
      adapter: {},
      configDir: '.obsidian',
      getAbstractFileByPath: entry,
      getFiles: all,
      read: async (file: {path: string}) =>
        fs.readFileSync(join(root, file.path), 'utf8'),
      readBinary: async (file: {path: string}) =>
        new Uint8Array(fs.readFileSync(join(root, file.path))).buffer,
      create: async (path: string, data: string) => write(path, data),
      createBinary: async (path: string, data: ArrayBuffer) =>
        write(path, new Uint8Array(data)),
      createFolder: async (path: string) => fs.mkdirSync(join(root, path)),
    },
    // As Obsidian's link database: by the file name.
    metadataCache: {
      getFirstLinkpathDest: (link: string) =>
        all().find((file) => file.name === link || file.path === link) ?? null,
    },
  };
  vi.stubGlobal('window', {require: () => fs, setTimeout, clearTimeout});
  vi.stubGlobal('activeDocument', {styleSheets: []});
  const plugin = new Compile(app as unknown as App, {} as PluginManifest);
  plugin.settings = {
    ...DEFAULT_SETTINGS,
    enableTextMapper: false,
    mapFont: 'serif',
  };
  expect(
    await plugin.compileVault({
      startingFile: 'Book.md',
      outputFolder: 'Compiled',
      outputFile: 'Book.md',
    }),
  ).toEqual({ok: true, notePath: 'Compiled/Book.md', kind: 'vault'});
  return root;
}

it('AC-4: writes the pictures of a property and of a comment where the note links them', async () => {
  const root = await compileVault({
    'Book.md': '![[1 Harbour]]\n\n![[2 Watch]]\n',
    '1 Harbour.md':
      '---\nchapter-marginalia: "Pier ◆ ![[Pier Light.svg]]"\n---\n# Harbour\n\nProse.\n',
    '2 Watch.md':
      '# Watch\n\n%% chapter-marginalia: Bell ![[bell.png|20]] %%\n\nProse.\n',
    'Art/Pier Light.svg': '<svg>light</svg>',
    'Art/bell.png': 'bell bytes',
  });
  const note = fs.readFileSync(join(root, 'Compiled/Book.md'), 'utf8');
  const linked = [...note.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  expect(linked).toEqual(['assets/pier_light.svg', 'assets/bell.png']);
  expect(
    linked.map((path) =>
      fs.readFileSync(join(root, 'Compiled', path), 'utf8'),
    ),
  ).toEqual(['<svg>light</svg>', 'bell bytes']);
});
