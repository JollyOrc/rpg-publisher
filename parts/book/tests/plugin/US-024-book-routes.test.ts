// US-024 (#122) AC-1, AC-3, AC-4: the machine-local engine choice and the two
// Book routes (Export current note and the Book artefact of Publish Game),
// driven through the functions the plugin itself calls (`bookEnginePorts`,
// `directBookRoute`, `publishBookRoute`, `runExport`). The native child is
// scripted through the process seam; the real pinned Typst runs in
// `US-024-composed-routes.test.ts`. All names are invented (SCAR-035).
import {existsSync, readdirSync} from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import type {App} from 'obsidian';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  directBookRoute,
  publishBookRoute,
  type BookRouteDeps,
} from '../../src/plugin/book-routes';
import {nativeBookAvailable} from '../../src/plugin/compiler/book-native-capability';
import type {NativeCommand} from '../../src/plugin/compiler/native-process';
import {createDiskWriter} from '../../src/plugin/disk-writer';
import type {ExportRequest} from '../../src/plugin/export-command';
import {bookEnginePorts} from '../../src/plugin/obsidian/book-engine';
import {
  createExportLock,
  type ExportLock,
  type RunExportHost,
} from '../../src/plugin/run-export';
import {DEFAULT_PLUGIN_DATA} from '../../src/plugin/settings/data';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import type {ExportProgress} from '../../src/core/export-progress';
import type {Warning} from '../../src/core/emit/context';

type Route = 'direct' | 'publish';
const ROUTES: Route[] = ['direct', 'publish'];
const executable = process.execPath;
const fakePdf = new TextEncoder().encode('%PDF-1.7\n%%EOF\n');
const map = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const GAP = {
  code: 'TEXT_WIDE_GAP',
  message: 'A wide word gap near “lantern”',
  line: 0,
};

const roots: string[] = [];
async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'rpgp-122 Élan & coast-'));
  roots.push(root);
  return root;
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((path) => rm(path, {recursive: true, force: true})),
  );
});

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

/** Obsidian's machine-local storage of one computer and one vault. */
function fakeApp(store = new Map<string, unknown>()) {
  const app = {
    loadLocalStorage: (key: string) => store.get(key) ?? null,
    saveLocalStorage: (key: string, value: unknown) =>
      void store.set(key, value),
  } as unknown as App;
  return {app, store};
}

function bundledStub() {
  const compiler = {
    compile: vi.fn(async () => ({ok: true, pdf: fakePdf}) as const),
    dispose: vi.fn(),
    fontInfo: vi.fn(async () => []),
    scanWordGaps: vi.fn<NonNullable<TypstCompiler['scanWordGaps']>>(
      async () => [GAP] as Warning[],
    ),
  } satisfies TypstCompiler;
  return compiler;
}

interface Rig {
  events: string[];
  calls: string[];
  /** Makes the child of `verb` block until it is signalled, then close. */
  block(verb: string): {started: Promise<void>; release(): void};
  app: ReturnType<typeof fakeApp>;
  bundled: ReturnType<typeof bundledStub>;
  ports: ReturnType<typeof bookEnginePorts>;
  deps: BookRouteDeps;
  lifetime: AbortController;
  workRoot: string;
  exportDir: string;
  workAtRelease: string[][];
  previewEvents: string[];
  version: {text: string};
  failCompile: {text: string | null};
  run(
    route: Route,
    request?: Partial<ExportRequest>,
  ): Promise<{status: string}>;
  notices: string[];
}

async function rig(options: {available?: boolean} = {}): Promise<Rig> {
  const root = await tempRoot();
  const workRoot = join(root, 'work');
  const exportDir = join(root, 'Export');
  await mkdir(workRoot);
  await mkdir(exportDir);
  const events: string[] = [];
  const calls: string[] = [];
  const previewEvents: string[] = [];
  const workAtRelease: string[][] = [];
  const blocked = new Map<string, {started: () => void; wait: Promise<void>}>();
  const version = {text: 'typst 0.14.2 (b33de9de)\n'};
  const failCompile = {text: null as string | null};
  const execute = async (command: NativeCommand) => {
    const verb = command.args[0]!;
    calls.push(verb);
    events.push(`child started:${verb}`);
    const gate = blocked.get(verb);
    if (gate !== undefined) {
      gate.started();
      // A real child ends after its signal; the close follows a moment later.
      await new Promise<void>((done) => {
        command.signal.addEventListener('abort', () => done(), {once: true});
        void gate.wait.then(done);
      });
      await new Promise((done) => setTimeout(done, 20));
      events.push(`child closed:${verb}`);
      if (command.signal.aborted)
        return {code: 143, stdout: '', stderr: 'terminated'};
    }
    if (verb === '--version')
      return {code: 0, stdout: version.text, stderr: ''};
    if (verb === 'compile' && failCompile.text !== null)
      return {code: 1, stdout: '', stderr: failCompile.text};
    if (verb === 'compile') {
      await writeFile(resolve(command.cwd, command.args.at(-1)!), fakePdf);
      return {code: 0, stdout: '', stderr: ''};
    }
    events.push(`child closed:${verb}`);
    return {code: 0, stdout: '[]', stderr: ''};
  };
  const app = fakeApp();
  const bundled = bundledStub();
  const lifetime = new AbortController();
  const ports = bookEnginePorts(app.app, bundled, lifetime.signal, {
    available: options.available ?? true,
    execute,
    workRoot,
    bindOffline: async () => ({
      url: 'http://127.0.0.1:9',
      close: async () => {},
    }),
  });
  const base = createExportLock();
  const lock: ExportLock = {
    tryAcquire() {
      const release = base.tryAcquire();
      if (release === null) return null;
      events.push('lock acquired');
      return () => {
        workAtRelease.push(readdirSync(workRoot));
        events.push('lock released');
        release();
      };
    },
  };
  const deps: BookRouteDeps = {
    compiler: bundled,
    lock,
    prepareEngine: ports.prepare,
    lifetime: lifetime.signal,
    preview: {
      exportStarted: () => void previewEvents.push('started'),
      exportFinished: () => void previewEvents.push('finished'),
    },
    bundledFonts: async () => [],
  };
  const notices: string[] = [];
  const disk = createDiskWriter(exportDir);
  const host: RunExportHost = {
    notice: (text) => void notices.push(text),
    writeExportFile: async (path, text) => {
      events.push(`write ${path.slice(exportDir.length + 1)}`);
      await disk.writeText(path, text);
    },
    writeExportBytes: async (path, data) => {
      events.push(`write ${path.slice(exportDir.length + 1)}`);
      await disk.writeBytes(path, data);
    },
    writeVaultFile: async (path, text) => {
      events.push(`write vault:${path}`);
      await disk.writeText(`${exportDir}/${path.replace(/\//g, '_')}`, text);
    },
  };
  const direct = directBookRoute(deps, () => host);
  const publish = publishBookRoute(deps);
  const request = (extra: Partial<ExportRequest>): ExportRequest => ({
    noteName: 'Élan & coast',
    source: {path: 'Export/Élan & coast.md', inVault: true},
    typ: '= Coast Watch\nThe lantern stays lit.',
    lineMap: [],
    warnings: [],
    uses: [],
    readAsset: async () => map,
    fonts: [],
    template: null,
    exportDir,
    settings: DEFAULT_WARNING_SETTINGS,
    maxWordGap: 0,
    ...extra,
  });
  return {
    events,
    calls,
    block(verb) {
      const started = deferred();
      const wait = deferred();
      blocked.set(verb, {started: started.resolve, wait: wait.promise});
      return {started: started.promise, release: wait.resolve};
    },
    app,
    bundled,
    ports,
    deps,
    lifetime,
    workRoot,
    exportDir,
    workAtRelease,
    previewEvents,
    version,
    failCompile,
    notices,
    run: (route, extra = {}) =>
      route === 'direct'
        ? direct(request(extra))
        : publish(request(extra), (text) => void notices.push(text)),
  };
}

/** Selects the executable, tests it and turns Native on. */
async function chooseNative(r: Rig): Promise<void> {
  r.ports.settings.select(executable);
  expect(await r.ports.settings.test()).toEqual({ok: true, version: '0.14.2'});
  r.ports.settings.setMode('native');
  r.calls.length = 0;
  r.events.length = 0;
}

describe('US-024 AC-1 · the machine-local choice', () => {
  it('starts Bundled, keeps Native and the path only in this computer’s storage', async () => {
    const r = await rig();
    expect(r.ports.settings.current()).toEqual({
      mode: 'bundled',
      executable: '',
    });
    await chooseNative(r);
    expect(r.app.store.get('rpg-publisher:book-typst-engine')).toEqual({
      mode: 'native',
      executable,
    });
    expect([...r.app.store.keys()]).toEqual([
      'rpg-publisher:book-typst-engine',
    ]);
    // Another computer opening the synced vault has its own empty storage.
    const second = bookEnginePorts(
      fakeApp().app,
      bundledStub(),
      new AbortController().signal,
    );
    expect(second.settings.current()).toEqual({
      mode: 'bundled',
      executable: '',
    });
    // The synced plugin data has no field for either value.
    expect(JSON.stringify(DEFAULT_PLUGIN_DATA)).not.toMatch(
      /executable|native|engine/i,
    );
  });

  it.each([
    [{mode: 'native'}],
    [{mode: 'native', executable: ''}],
    [{mode: 7, executable: executable}],
    ['native'],
    [42],
  ])('reads a stale or damaged record %j as Bundled', async (stored) => {
    const r = await rig();
    r.app.store.set('rpg-publisher:book-typst-engine', stored);
    expect(r.ports.settings.current().mode).toBe('bundled');
    const choice = await r.ports.prepare(new AbortController().signal);
    expect(choice).toMatchObject({ok: true, engine: 'bundled'});
    expect(r.calls).toEqual([]);
  });

  it('keeps Native unavailable where the build has no evidence, without a process', async () => {
    expect(nativeBookAvailable('darwin', 'arm64')).toBe(false);
    expect(nativeBookAvailable('win32', 'x64')).toBe(false);
    const r = await rig({available: false});
    r.ports.settings.select(executable);
    expect(await r.ports.settings.test()).toMatchObject({ok: false});
    r.app.store.set('rpg-publisher:book-typst-engine', {
      mode: 'native',
      executable,
    });
    const choice = await r.ports.prepare(new AbortController().signal);
    expect(choice).toMatchObject({
      ok: false,
      error: expect.stringMatching(/unavailable/i),
    });
    expect(r.calls).toEqual([]);
    expect(r.bundled.compile).not.toHaveBeenCalled();
  });

  it('validates again at each artefact and reports a changed environment without falling back', async () => {
    const r = await rig();
    await chooseNative(r);
    r.version.text = 'typst 0.15.1 (new)\n';
    for (const route of ROUTES) {
      const result = await r.run(route);
      expect(result.status).toBe('compiler-failed');
    }
    expect(r.calls).toEqual(['--version', '--version']);
    expect(r.bundled.compile).not.toHaveBeenCalled();
    expect(r.notices.join('\n')).toContain(executable);
    expect(r.notices.join('\n')).toMatch(/0\.14\.2/);
    expect(await readdir(r.exportDir)).toEqual([]);
    expect(r.workAtRelease).toEqual([[], []]);
  });
});

describe.each(ROUTES)('US-024 AC-3 · the %s route with Native', (route) => {
  it('compiles, queries and reports Native 0.14.2; the bundled word-gap scan still runs', async () => {
    const r = await rig();
    await chooseNative(r);
    const result = await r.run(route, {maxWordGap: 40});
    expect(result.status).toBe('exported');
    expect(r.calls).toEqual(['--version', 'compile', 'query']);
    expect(r.bundled.compile).not.toHaveBeenCalled();
    expect(r.bundled.scanWordGaps).toHaveBeenCalledTimes(1);
    expect(r.bundled.scanWordGaps.mock.calls[0]?.[1]).toMatchObject({
      maxWordGap: 40,
    });
    expect(
      new Uint8Array(await readFile(join(r.exportDir, 'Élan & coast.pdf'))),
    ).toEqual(fakePdf);
    const report = await readFile(
      join(r.exportDir, 'export-warnings.md'),
      'utf8',
    );
    expect(report).toMatch(/Native Typst 0\.14\.2/);
    // The engine line is information: one warning, as the scan reported it.
    expect(report).toMatch(/\| TEXT_WIDE_GAP \| 1 \|/);
    expect(report.match(/\| TEXT_/g)).toHaveLength(2);
    expect(r.previewEvents).toEqual(['started', 'finished']);
    expect(r.workAtRelease).toEqual([[]]);
  });

  it('keeps the existing outcome of a failed word-gap scan', async () => {
    const r = await rig();
    r.bundled.scanWordGaps.mockResolvedValueOnce([
      {code: 'TEXT_GAP_SCAN_FAILED', message: 'The scan failed', line: 0},
    ]);
    await chooseNative(r);
    expect((await r.run(route, {maxWordGap: 40})).status).toBe('exported');
    const report = await readFile(
      join(r.exportDir, 'export-warnings.md'),
      'utf8',
    );
    expect(report).toContain('TEXT_GAP_SCAN_FAILED');
    expect(existsSync(join(r.exportDir, 'Élan & coast.pdf'))).toBe(true);
  });

  const reportOf = (r: Rig): Promise<string> =>
    readFile(join(r.exportDir, 'export-warnings.md'), 'utf8');

  it('names the version the bundled compiler answered in the report (not a constant)', async () => {
    const r = await rig();
    r.bundled.compile.mockResolvedValue({
      ok: true,
      pdf: fakePdf,
      engineVersion: '9.8.7',
    } as never);
    expect((await r.run(route)).status).toBe('exported');
    expect(r.bundled.compile).toHaveBeenCalled();
    expect(r.calls).toEqual([]);
    const report = await reportOf(r);
    expect(report).toMatch(/Bundled Typst 9\.8\.7/);
    expect(report).not.toMatch(/0\.14\.2/);
  });

  it('names the version of a bundled run whose book fails with a Typst error', async () => {
    const r = await rig();
    r.bundled.compile.mockResolvedValue({
      ok: false,
      kind: 'typst',
      error: 'error: expected expression',
      engineVersion: '9.8.7',
    } as never);
    expect((await r.run(route)).status).toBe('compile-error');
    expect(await reportOf(r)).toMatch(/Bundled Typst 9\.8\.7/);
  });

  it('says Bundled Typst without a number when the compiler gave none', async () => {
    const r = await rig();
    expect((await r.run(route)).status).toBe('exported');
    const report = await reportOf(r);
    expect(report).toMatch(/Bundled Typst(?! \d)/);
    expect(report).not.toMatch(/Bundled Typst \d/);
  });

  it('serves the font inventory from the bundled service', async () => {
    const r = await rig();
    await chooseNative(r);
    const choice = await r.ports.prepare(new AbortController().signal);
    if (!choice.ok) throw new Error(choice.error);
    await choice.compiler.fontInfo([new Uint8Array([1])]);
    expect(r.bundled.fontInfo).toHaveBeenCalledTimes(1);
    choice.compiler.dispose();
  });

  it('a failed Native preflight gives a notice only: no report, no file, no fallback, previous PDF kept (decision 2026-12-24)', async () => {
    const r = await rig();
    await chooseNative(r);
    await writeFile(join(r.exportDir, 'Élan & coast.pdf'), 'previous');
    r.version.text = 'typst 0.15.1 (new)\n';
    const result = await r.run(route);
    expect(result.status).toBe('compiler-failed');
    expect(r.calls).toEqual(['--version']);
    expect(r.bundled.compile).not.toHaveBeenCalled();
    expect(await readdir(r.exportDir)).toEqual(['Élan & coast.pdf']);
    expect(await readFile(join(r.exportDir, 'Élan & coast.pdf'), 'utf8')).toBe(
      'previous',
    );
    expect(r.notices.join('\n')).toMatch(/0\.15\.1/);
    expect(r.previewEvents).toEqual(['started', 'finished']);
    expect(r.events.filter((e) => e.startsWith('write'))).toEqual([]);
  });

  it('keeps the previous PDF when the native compile fails', async () => {
    const r = await rig();
    await chooseNative(r);
    await writeFile(join(r.exportDir, 'Élan & coast.pdf'), 'previous');
    r.failCompile.text = 'error: expected expression';
    const result = await r.run(route);
    expect(result.status).toBe('compile-error');
    expect(await readFile(join(r.exportDir, 'Élan & coast.pdf'), 'utf8')).toBe(
      'previous',
    );
    expect(
      await readFile(join(r.exportDir, 'export-warnings.md'), 'utf8'),
    ).toMatch(/Native Typst 0\.14\.2/);
  });

  it('rejects a competing Book request without starting another child', async () => {
    const r = await rig();
    await chooseNative(r);
    const gate = r.block('--version');
    const first = r.run(route);
    await gate.started;
    const second = await r.run(route === 'direct' ? 'publish' : 'direct');
    expect(second.status).toBe('busy');
    expect(r.calls).toEqual(['--version']);
    gate.release();
    expect((await first).status).toBe('exported');
    expect(r.calls).toEqual(['--version', 'compile', 'query']);
  });

  it('holds one selection for every pass when the mode changes during a run', async () => {
    const r = await rig();
    await chooseNative(r);
    const gate = r.block('compile');
    const running = r.run(route, {sheetTyp: '#set page(width: 210mm)\nSheet'});
    await gate.started;
    r.ports.settings.setMode('bundled');
    gate.release();
    expect((await running).status).toBe('exported');
    // compile and query of the book, then compile and query of the sheet.
    expect(r.calls).toEqual([
      '--version',
      'compile',
      'query',
      'compile',
      'query',
    ]);
    expect(r.bundled.compile).not.toHaveBeenCalled();
    // The next artefact takes the new choice.
    r.calls.length = 0;
    expect((await r.run(route)).status).toBe('exported');
    expect(r.calls).toEqual([]);
    expect(r.bundled.compile).toHaveBeenCalled();
  });

  it.each(['--version', 'compile', 'query'])(
    'plugin unload during the %s child: close, then cleanup, then the lock; nothing later',
    async (verb) => {
      const r = await rig();
      await chooseNative(r);
      await writeFile(join(r.exportDir, 'Élan & coast.pdf'), 'previous');
      const gate = r.block(verb);
      const running = r.run(route, {
        sheetTyp: '#set page(width: 210mm)\nSheet',
      });
      await gate.started;
      r.lifetime.abort();
      const result = await running;
      expect(result.status).toBe('cancelled');
      const closed = r.events.indexOf(`child closed:${verb}`);
      const released = r.events.indexOf('lock released');
      expect(closed).toBeGreaterThan(-1);
      expect(released).toBeGreaterThan(closed);
      // The owned directory is gone before the lock opens.
      expect(r.workAtRelease).toEqual([[]]);
      // No pass after the one that was running, no output after the unload.
      const verbs = r.calls.slice(r.calls.indexOf(verb) + 1);
      expect(verbs).toEqual([]);
      expect(
        r.events.slice(closed).filter((e) => e.startsWith('write')),
      ).toEqual([]);
      expect(
        await readFile(join(r.exportDir, 'Élan & coast.pdf'), 'utf8'),
      ).toBe('previous');
      expect(r.previewEvents).toEqual(['started', 'finished']);
    },
    15_000,
  );
});

/** A progress whose Cancel the test presses. */
function cancellable(): ExportProgress & {press(): void} {
  const listeners = new Set<() => void>();
  let cancelled = false;
  return {
    step: () => undefined,
    warnings: () => undefined,
    end: () => undefined,
    cancel() {
      this.press();
    },
    get cancelled() {
      return cancelled;
    },
    onCancel(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    press() {
      if (cancelled) return;
      cancelled = true;
      for (const listener of [...listeners]) listener();
    },
  };
}

describe('US-024 AC-4 · Cancel of the direct export', () => {
  it.each(['--version', 'compile', 'query'])(
    'Cancel during the %s child is observed after the close, before cleanup and the lock',
    async (verb) => {
      const r = await rig();
      await chooseNative(r);
      await writeFile(join(r.exportDir, 'Élan & coast.pdf'), 'previous');
      const progress = cancellable();
      const gate = r.block(verb);
      const running = r.run('direct', {
        progress,
        sheetTyp: '#set page(width: 210mm)\nSheet',
      });
      await gate.started;
      // The lock is held, so a second request is turned away at once.
      expect((await r.run('publish')).status).toBe('busy');
      progress.press();
      expect((await running).status).toBe('cancelled');
      const closed = r.events.indexOf(`child closed:${verb}`);
      expect(r.events.indexOf('lock released')).toBeGreaterThan(closed);
      expect(r.workAtRelease.at(-1)).toEqual([]);
      expect(r.calls.slice(r.calls.indexOf(verb) + 1)).toEqual([]);
      expect(
        await readFile(join(r.exportDir, 'Élan & coast.pdf'), 'utf8'),
      ).toBe('previous');
      expect(r.notices.join('\n')).toMatch(/cancel/i);
      // A new export after the cancellation runs normally.
      gate.release();
      r.calls.length = 0;
      expect((await r.run('direct')).status).toBe('exported');
      expect(r.calls).toEqual(['--version', 'compile', 'query']);
    },
    15_000,
  );

  it('subscribes Cancel before the first process starts', async () => {
    const r = await rig();
    await chooseNative(r);
    const subscribed = vi.fn();
    const progress = cancellable();
    const original = progress.onCancel.bind(progress);
    progress.onCancel = (listener) => {
      r.events.push('cancel subscribed');
      subscribed();
      return original(listener);
    };
    await r.run('direct', {progress});
    expect(r.events.indexOf('lock acquired')).toBeLessThan(
      r.events.indexOf('cancel subscribed'),
    );
    expect(r.events.indexOf('cancel subscribed')).toBeLessThan(
      r.events.indexOf('child started:--version'),
    );
  });
});
