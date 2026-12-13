import {createHash} from 'node:crypto';
import * as fs from 'node:fs';
import {tmpdir} from 'node:os';
import {extname, join} from 'node:path';
import {afterEach, expect, it, vi} from 'vitest';
import type {App, Command, PluginManifest} from 'obsidian';
import Compile from '../../plugin/src/main.ts';
import {DEFAULT_SETTINGS} from '../../plugin/src/settings-layout.ts';

const {DiskFile, DiskAdapter} = vi.hoisted(() => ({
  DiskFile: class {
    constructor(
      readonly path: string,
      readonly name: string,
      readonly extension: string,
      readonly stat: {mtime: number},
    ) {}
  },
  DiskAdapter: class {
    constructor(private readonly root: string) {}
    getBasePath() {
      return this.root;
    }
  },
}));

vi.mock('obsidian', () => ({
  App: class {},
  Plugin: class {
    constructor(readonly app: App) {}
    commands = new Map<string, Command>();
    addCommand(command: Command) {
      this.commands.set(command.id, command);
    }
    addRibbonIcon() {}
    registerEvent() {}
    addSettingTab() {}
  },
  TFile: DiskFile,
  FileSystemAdapter: DiskAdapter,
  Modal: class {},
  Notice: class {},
  Setting: class {},
  PluginSettingTab: class {},
  normalizePath: (path: string) => path,
}));

const roots: string[] = [];
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXZkAAAAASUVORK5CYII=',
  'base64',
);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  for (const root of roots.splice(0)) fs.rmSync(root, {recursive: true});
});

/** US-8.1 | AC-8.1-W: include directories and file bytes in the comparison. */
function snapshot(root: string) {
  return Object.fromEntries(
    fs.readdirSync(root, {recursive: true, encoding: 'utf8'}).map((path) => {
      const file = join(root, path);
      const value = fs.statSync(file).isDirectory()
        ? 'directory'
        : createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      return [path, value];
    }),
  );
}

/** US-8.1 | AC-8.1-W: run the plugin with a disk-backed synthetic vault and exports folder. */
function fixture() {
  const root = fs.mkdtempSync(join(tmpdir(), 'rpg-compile-safety-'));
  roots.push(root);
  const vaultRoot = join(root, 'vault');
  const outputFolder = join(root, 'exports');
  fs.mkdirSync(vaultRoot);
  fs.mkdirSync(outputFolder);
  fs.writeFileSync(
    join(vaultRoot, 'Start.md'),
    '# Lantern Coast\n\n```text-mapper\n0101 forest "Pines"\n```\n\nBeyond the pines.\n',
  );
  fs.writeFileSync(join(outputFolder, 'Guide.md'), 'previous export');
  fs.writeFileSync(join(outputFolder, 'Keep.txt'), 'unrelated file');

  const getFile = (path: string) => {
    const stat = fs.statSync(join(vaultRoot, path), {throwIfNoEntry: false});
    return stat?.isFile()
      ? new DiskFile(path, path, extname(path).slice(1), {mtime: stat.mtimeMs})
      : null;
  };
  const processMarkdown = vi.fn();
  const read = vi.fn((file: InstanceType<typeof DiskFile>) =>
    fs.promises.readFile(join(vaultRoot, file.path), 'utf8'),
  );
  const app = {
    vault: {
      adapter: new DiskAdapter(vaultRoot),
      configDir: '.obsidian',
      getAbstractFileByPath: getFile,
      getFiles: () => fs.readdirSync(vaultRoot).map(getFile).filter(Boolean),
      read,
    },
    workspace: {on: () => undefined},
    metadataCache: {getFirstLinkpathDest: () => null},
    plugins: {plugins: {'text-mapper': {processMarkdown}}},
  };

  vi.stubGlobal('window', {
    require: () => fs,
    setTimeout,
    clearTimeout,
  });
  vi.stubGlobal('activeDocument', {styleSheets: []});
  vi.stubGlobal('createDiv', () => ({querySelector: () => ({})}));
  vi.stubGlobal(
    'XMLSerializer',
    class {
      serializeToString() {
        return '<svg viewBox="0 0 1 1"></svg>';
      }
    },
  );
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void;
      set src(url: string) {
        expect(url).toMatch(/^data:image\/svg\+xml;base64,/);
        queueMicrotask(() => this.onload?.());
      }
    },
  );
  vi.stubGlobal('createEl', () => ({
    getContext: () => ({drawImage: () => undefined}),
    toBlob: (callback: (blob: Blob) => void) =>
      callback(new Blob([new Uint8Array(png)], {type: 'image/png'})),
  }));

  const plugin = new Compile(app as unknown as App, {} as PluginManifest);
  plugin.settings = {
    ...DEFAULT_SETTINGS,
    enableTextMapper: true,
    mapFont: 'serif',
    tidyMapLabels: false,
  };
  const run = {
    startingFile: 'Start.md',
    outputFolder,
    outputFile: 'Guide.md',
  };
  vi.spyOn(plugin, 'loadSettings').mockResolvedValue(undefined);
  const commands = (plugin as unknown as {commands: Map<string, Command>})
    .commands;
  return {root, outputFolder, plugin, run, processMarkdown, read, commands};
}

it('US-8.1: refusing a missing starting note leaves the whole fixture untouched', async () => {
  const {root, plugin, run, processMarkdown} = fixture();
  const before = snapshot(root);

  const outcome = await plugin.compileVault({
    ...run,
    startingFile: 'Missing.md',
  });

  expect(outcome).toMatchObject({ok: false});
  expect(processMarkdown).not.toHaveBeenCalled();
  expect(snapshot(root)).toEqual(before);
});

it('US-8.1 | AC-8.1-W: compiling replaces only the master and adds its referenced map', async () => {
  const {root, outputFolder, plugin, run, processMarkdown} = fixture();
  const before = snapshot(root);

  const outcome = await plugin.compileVault(run);

  expect(outcome).toEqual({
    ok: true,
    notePath: join(outputFolder, 'Guide.md'),
    kind: 'outside',
  });
  expect(processMarkdown).toHaveBeenCalledOnce();
  const markdown = fs.readFileSync(join(outputFolder, 'Guide.md'), 'utf8');
  expect(markdown).toContain('Beyond the pines.');
  const ref = markdown.match(/\]\((assets\/textmapper\/[^)]+\.png)\)/)?.[1];
  expect(ref).toBeDefined();
  const mapPath = ref!;
  expect(fs.readFileSync(join(outputFolder, mapPath))).toEqual(png);
  expect(snapshot(root)).toEqual({
    ...before,
    'exports/Guide.md': createHash('sha256').update(markdown).digest('hex'),
    'exports/assets': 'directory',
    'exports/assets/textmapper': 'directory',
    [`exports/${mapPath}`]: createHash('sha256').update(png).digest('hex'),
  });
});

it('US-8.1: failing to read a source note leaves the whole fixture untouched', async () => {
  const {root, plugin, run, processMarkdown, read} = fixture();
  const before = snapshot(root);
  read.mockRejectedValueOnce(new Error('Cannot read Start.md'));

  const outcome = await plugin.compileVault(run);

  expect(outcome).toEqual({ok: false, reason: 'Cannot read Start.md'});
  expect(processMarkdown).not.toHaveBeenCalled();
  expect(snapshot(root)).toEqual(before);
});

it.each([
  ['deadline', 'TextMapper rendering timed out'],
  ['command', 'TextMapper rendering cancelled'],
  ['unload', 'TextMapper rendering cancelled'],
] as const)(
  'US-4.2 | AC-7: %s releases the render and discards a late TextMapper result',
  async (interruption, message) => {
    vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const {root, outputFolder, plugin, run, processMarkdown, commands} =
      fixture();
    await plugin.onload();
    const cancel = commands.get('cancel-map-rendering')?.checkCallback;
    expect(cancel?.(true)).toBe(false);
    if (interruption === 'command') {
      fs.appendFileSync(
        join(root, 'vault', 'Start.md'),
        '\n```text-mapper\n0202 desert "Dunes"\n```\n',
      );
    }
    const before = snapshot(root);

    let markStarted = () => {};
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    let finishRender = () => {};
    const pending = new Promise<void>((resolve) => {
      finishRender = resolve;
    });
    const serialize = vi.spyOn(XMLSerializer.prototype, 'serializeToString');
    processMarkdown.mockImplementationOnce(() => {
      markStarted();
      return pending;
    });
    const compiling = plugin.compileVault(run);
    await started;
    expect(cancel?.(true)).toBe(true);
    if (interruption === 'deadline') {
      await vi.advanceTimersByTimeAsync(29_999);
      expect(cancel?.(true)).toBe(true);
      expect(snapshot(root)['exports/Guide.md']).toBe(
        before['exports/Guide.md'],
      );
      await vi.advanceTimersByTimeAsync(1);
    } else if (interruption === 'unload') {
      plugin.onunload();
    } else {
      expect(cancel?.(false)).toBe(true);
    }

    expect(await compiling).toMatchObject({ok: true});
    expect(cancel?.(true)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    const markdown = fs.readFileSync(join(outputFolder, 'Guide.md'), 'utf8');
    expect(markdown).toContain(
      `<!-- TextMapper Render Failure: ${message} -->`,
    );
    expect(markdown).toContain('Beyond the pines.');
    const after = {
      ...before,
      'exports/Guide.md': createHash('sha256').update(markdown).digest('hex'),
      'exports/assets': 'directory',
    };
    expect(snapshot(root)).toEqual(after);

    finishRender();
    await vi.advanceTimersByTimeAsync(0);
    expect(serialize).not.toHaveBeenCalled();
    expect(snapshot(root)).toEqual(after);
    if (interruption === 'command') {
      expect(processMarkdown).toHaveBeenCalledOnce();
      expect(markdown.match(/TextMapper rendering cancelled/g)).toHaveLength(2);
      expect(await plugin.compileVault(run)).toMatchObject({ok: true});
      expect(processMarkdown).toHaveBeenCalledTimes(3);
      expect(
        fs.readdirSync(join(outputFolder, 'assets', 'textmapper')),
      ).toHaveLength(2);
      expect(vi.getTimerCount()).toBe(0);
    }
  },
);

it('US-4.2 | AC-7: cancelling during PNG encoding releases the image and drops late bytes', async () => {
  vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
  const {root, outputFolder, plugin, run, commands} = fixture();
  await plugin.onload();
  const cancel = commands.get('cancel-map-rendering')?.checkCallback;
  const removeAttribute = vi.fn();
  const image = {
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    removeAttribute,
    set src(url: string) {
      expect(url).toMatch(/^data:image\/svg\+xml;base64,/);
      queueMicrotask(() => this.onload?.());
    },
  };
  vi.stubGlobal(
    'Image',
    class {
      constructor() {
        return image;
      }
    },
  );
  let markEncoding = () => {};
  const encoding = new Promise<void>((resolve) => {
    markEncoding = resolve;
  });
  let deliverBlob: (blob: Blob) => void = () => {};
  vi.stubGlobal('createEl', () => ({
    getContext: () => ({drawImage: () => undefined}),
    toBlob: (callback: (blob: Blob) => void) => {
      deliverBlob = callback;
      markEncoding();
    },
  }));

  const compiling = plugin.compileVault(run);
  await encoding;
  expect(cancel?.(false)).toBe(true);
  expect(await compiling).toMatchObject({ok: true});
  expect(cancel?.(true)).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
  expect(image.onload).toBeNull();
  expect(image.onerror).toBeNull();
  expect(removeAttribute).toHaveBeenCalledWith('src');
  expect(fs.readFileSync(join(outputFolder, 'Guide.md'), 'utf8')).toContain(
    'TextMapper rendering cancelled',
  );
  expect(fs.readdirSync(join(outputFolder, 'assets'))).toEqual([]);

  const after = snapshot(root);
  deliverBlob(new Blob([new Uint8Array(png)], {type: 'image/png'}));
  await vi.advanceTimersByTimeAsync(0);
  expect(snapshot(root)).toEqual(after);
});
