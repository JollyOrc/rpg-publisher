/// <reference types="vite/client" />
// US-024 (#120): the contracts for the native Book service and its machine-local
// engine selection. Keep the tests collectible before the G3/G4 implementation.
import {readdirSync, symlinkSync} from 'node:fs';
import {
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve} from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {CompileRequest} from '../../src/core/compile';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  createNativeBookCompiler,
  prepareNativeTypst,
} from '../../src/plugin/compiler/native-book';
import {executeNativeTypst} from '../../src/plugin/compiler/native-process';
import {createExportLock, runExport} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';

type Mode = 'bundled' | 'native';
type Configuration = {mode: Mode; executable: string};
type Command = {
  executable: string;
  args: readonly string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  timeoutMs: number;
};
type Outcome = {code: number; stdout: string; stderr: string};
type Execute = (command: Command) => Promise<Outcome>;
type Check = {ok: true; version: string} | {ok: false; error: string};
type Selection =
  | {ok: true; engine: Mode; version?: string; compiler: TypstCompiler}
  | {ok: false; error: string};

interface NativeBookContract {
  classifyTypstExecutable(
    value: string,
    platform: NodeJS.Platform,
  ): {ok: boolean};
  createBookEngineSettings(port: {
    read(): unknown;
    write(config: Configuration): void;
    check(executable: string): Promise<Check>;
  }): {
    current(): Configuration;
    select(executable: string): void;
    setMode(mode: Mode): void;
    test(): Promise<Check>;
    checked(): Check | null;
  };
  selectBookCompiler(options: {
    config: Configuration;
    bundled: TypstCompiler;
    prepareNative(
      executable: string,
    ): Promise<
      | {ok: true; version: string; compiler: TypstCompiler}
      | {ok: false; error: string}
    >;
  }): Promise<Selection>;
  validateNativeTypst(options: {
    executable: string;
    execute: Execute;
  }): Promise<Check>;
  createNativeBookCompiler(options: {
    executable: string;
    version: string;
    workRoot: string;
    execute: Execute;
    environment?: NodeJS.ProcessEnv;
  }): TypstCompiler;
}

const implementations = import.meta.glob<NativeBookContract>(
  '../../src/plugin/compiler/native-book.ts',
);
async function nativeBook(): Promise<NativeBookContract> {
  const load = Object.values(implementations)[0];
  expect(load, 'US-024 native Book entry point').toBeTypeOf('function');
  if (load === undefined) throw new Error('Native Book entry point is absent');
  return load();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

const roots: string[] = [];
async function workRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'rpgp-120 Élan & coast-'));
  roots.push(root);
  return root;
}
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((path) => rm(path, {recursive: true, force: true})),
  );
});
const executable = process.execPath;
const fakePdf = new TextEncoder().encode('%PDF-1.7\n%%EOF\n');
const template = new TextEncoder().encode('#let shade = blue');
const map = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const keepLabel = JSON.stringify([
  {
    func: 'metadata',
    label: '<o2t-keep-start>',
    value: {line: 12, spread: true, page: 2, y: 30},
  },
  {
    func: 'metadata',
    label: '<o2t-keep-end>',
    value: {line: 12, page: 3, y: 60},
  },
  {
    func: 'metadata',
    label: '<o2t-image>',
    value: {file: 'assets/Tower & tide.png', widthMm: 35},
  },
]);
const request: CompileRequest = {
  file: 'Élan & coast.typ',
  source: '#import "template.typ": *\n= Coast Watch\nThe lantern stays lit.',
  files: {'template.typ': template, 'assets/Tower & tide.png': map},
  fonts: [new Uint8Array([1, 2, 3])],
  markdown: {
    path: 'Export/Élan & coast.md',
    lines: [{typLine: 3, sourceLine: 12}],
  },
};
const success: Outcome = {code: 0, stdout: '', stderr: ''};
function option(args: readonly string[], name: string): string {
  const at = args.indexOf(name);
  if (at < 0 || args[at + 1] === undefined) throw new Error(`Missing ${name}`);
  return args[at + 1]!;
}
function compilerStub(): TypstCompiler {
  return {
    compile: vi.fn(async () => ({ok: true, pdf: fakePdf}) as const),
    dispose: vi.fn(),
    fontInfo: vi.fn(async () => []),
  };
}
async function stagePdf(command: Command) {
  const output = command.args.at(-1);
  if (output === undefined) throw new Error('Missing PDF output argument');
  await writeFile(resolve(command.cwd, output), fakePdf);
}

describe('US-024 AC-1 and AC-3 · select the Book backend', () => {
  it('starts bundled on each unset machine and stores a separate local selection', async () => {
    const {createBookEngineSettings} = await nativeBook();
    expect(createBookEngineSettings, '#122 settings entry point').toBeTypeOf(
      'function',
    );
    let first: unknown = null;
    const check = vi.fn(async () => ({ok: true, version: '0.14.2'}) as const);
    const a = createBookEngineSettings({
      read: () => first,
      write: (config) => (first = config),
      check,
    });
    const b = createBookEngineSettings({
      read: () => null,
      write: vi.fn(),
      check,
    });
    expect(a.current()).toEqual({mode: 'bundled', executable: ''});
    a.select(executable);
    expect(await a.test()).toEqual({ok: true, version: '0.14.2'});
    a.setMode('native');
    expect(first).toEqual({mode: 'native', executable});
    expect(b.current()).toEqual({mode: 'bundled', executable: ''});
  });

  it('ignores a late test result for an executable the author replaced', async () => {
    const {createBookEngineSettings} = await nativeBook();
    expect(createBookEngineSettings, '#122 settings entry point').toBeTypeOf(
      'function',
    );
    const old = deferred<Check>();
    const check = vi
      .fn<() => Promise<Check>>()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce({ok: false, error: 'Typst 0.15.1 is unsupported'});
    let settingsValue: unknown = null;
    const settings = createBookEngineSettings({
      read: () => settingsValue,
      write: (config) => (settingsValue = config),
      check,
    });
    settings.select(executable);
    const testing = settings.test();
    settings.select(join(dirname(executable), 'other-typst'));
    expect(settings.checked()).toBeNull();
    await settings.test();
    old.resolve({ok: true, version: '0.14.2'});
    await testing;
    expect(settings.checked()).toEqual({
      ok: false,
      error: 'Typst 0.15.1 is unsupported',
    });
  });

  it('captures one backend per book and refuses a failed Native selection without fallback', async () => {
    const {selectBookCompiler} = await nativeBook();
    expect(selectBookCompiler, '#122 Book route selector').toBeTypeOf(
      'function',
    );
    const bundled = compilerStub();
    const native = compilerStub();
    const pending = deferred<{
      ok: true;
      version: string;
      compiler: TypstCompiler;
    }>();
    const prepareNative = vi.fn(() => pending.promise);
    const config: Configuration = {mode: 'native', executable};
    const selected = selectBookCompiler({config, bundled, prepareNative});
    config.mode = 'bundled';
    config.executable = '';
    pending.resolve({ok: true, version: '0.14.2', compiler: native});
    expect(await selected).toMatchObject({
      ok: true,
      engine: 'native',
      version: '0.14.2',
      compiler: native,
    });
    expect(prepareNative.mock.calls).toEqual([[executable]]);
    const failure = await selectBookCompiler({
      config: {mode: 'native', executable},
      bundled,
      prepareNative: async () => ({ok: false, error: 'Typst is missing'}),
    });
    expect(failure).toEqual({ok: false, error: 'Typst is missing'});
    expect(bundled.compile).not.toHaveBeenCalled();
    expect(
      await selectBookCompiler({config, bundled, prepareNative}),
    ).toMatchObject({ok: true, engine: 'bundled', compiler: bundled});
    expect(prepareNative).toHaveBeenCalledTimes(1);
  });
});

describe('US-024 AC-2 · executable classification and version', () => {
  it.each([
    ['darwin', '', false],
    ['linux', '   ', false],
    ['linux', 'typst', false],
    ['darwin', '~/bin/typst', false],
    ['darwin', '/usr/local/bin/', false],
    ['linux', '/opt/proof/../typst', false],
    ['darwin', '/Users/ana/Proof tools/Élan/typst', true],
    ['linux', '/usr/local/bin/typst', true],
    ['win32', 'C:\\Proof tools\\Élan\\typst.exe', true],
    ['win32', 'C:/Proof tools/Élan/typst.exe', true],
    ['win32', 'C:typst.exe', false],
    ['win32', '\\bin\\typst.exe', false],
    ['win32', '\\\\proof-server\\Tools\\typst.exe', false],
    ['win32', 'C:\\Tools\\typst.cmd', false],
    ['win32', 'C:\\Tools\\typst.bat', false],
    ['win32', 'C:\\Tools\\.. \\typst.exe', false],
    ['win32', 'C:\\Tools\\alias:typst.exe', false],
    ['win32', 'C:\\Tools\\CON.exe', false],
  ] as const)('classifies %s %j as %s', async (platform, value, ok) => {
    expect(
      (await nativeBook()).classifyTypstExecutable(value, platform),
    ).toMatchObject({ok});
  });

  it.each(['typst 0.14.2 (b33de9de)', 'typst 0.14.2'])(
    'accepts %s',
    async (stdout) => {
      const {validateNativeTypst} = await nativeBook();
      const execute = vi.fn<Execute>(async () => ({
        ...success,
        stdout: stdout + '\n',
      }));
      expect(await validateNativeTypst({executable, execute})).toEqual({
        ok: true,
        version: '0.14.2',
      });
      expect(execute.mock.calls[0]?.[0]).toMatchObject({
        executable,
        args: ['--version'],
      });
    },
  );

  it.each([
    'typst 0.15.1 (new)',
    'other 0.14.2',
    'typst 0.14.20',
    'typst 0.14.2-rc.1',
  ])('reports unsupported or unrecognised version %s', async (stdout) => {
    const {validateNativeTypst} = await nativeBook();
    const execute = vi.fn<Execute>(async () => ({...success, stdout}));
    const result = await validateNativeTypst({executable, execute});
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringMatching(/version|0\.14\.2/i),
    });
  });

  it('does not spawn for a missing file or directory', async () => {
    const {validateNativeTypst} = await nativeBook();
    const root = await workRoot();
    const execute = vi.fn<Execute>();
    for (const candidate of [root, join(root, 'missing-typst.exe')]) {
      const result = await validateNativeTypst({
        executable: candidate,
        execute,
      });
      expect(result).toMatchObject({
        ok: false,
        error: expect.stringContaining(candidate),
      });
    }
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(['EACCES', 'ETIMEDOUT'])(
    'reports %s during the version check',
    async (code) => {
      const {validateNativeTypst} = await nativeBook();
      const error = Object.assign(new Error(code), {code});
      const execute = vi.fn<Execute>().mockRejectedValue(error);
      expect(await validateNativeTypst({executable, execute})).toMatchObject({
        ok: false,
        error: expect.stringMatching(
          code === 'EACCES'
            ? /permission|eacces/i
            : /timed out|timeout|etimedout/i,
        ),
      });
    },
  );
});

describe('US-024 AC-3 to AC-5 · native compile service', () => {
  it('stages source, template, assets and fonts, then merges native layout facts', async () => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const execute = vi.fn<Execute>(async (command) => {
      const {args, cwd} = command;
      expect(command.executable).toBe(executable);
      expect(args).toContain('--ignore-system-fonts');
      expect(args).toContain('--ignore-embedded-fonts');
      expect(
        relative(await realpath(root), option(args, '--root')),
      ).not.toMatch(/^\.\./);
      const assetRoot = option(args, '--root');
      expect(await readFile(join(assetRoot, request.file), 'utf8')).toBe(
        request.source,
      );
      expect(
        new Uint8Array(await readFile(join(assetRoot, 'template.typ'))),
      ).toEqual(template);
      expect(
        new Uint8Array(
          await readFile(join(assetRoot, 'assets/Tower & tide.png')),
        ),
      ).toEqual(map);
      const fontRoot = option(args, '--font-path');
      const stagedFonts = await readdir(fontRoot);
      expect(stagedFonts).toHaveLength(1);
      expect(
        new Uint8Array(await readFile(join(fontRoot, stagedFonts[0]!))),
      ).toEqual(request.fonts[0]);
      expect(
        args.some(
          (arg) =>
            arg === request.file ||
            arg === join(cwd, request.file) ||
            arg === join(assetRoot, request.file),
        ),
      ).toBe(true);
      if (args[0] === 'query') {
        expect(args.at(-1)).toBe('metadata');
        return {...success, stdout: keepLabel};
      }
      await stagePdf(command);
      return {
        ...success,
        stderr: 'warning: layout did not converge within 5 attempts\n',
      };
    });
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    const result = await compiler.compile(request);
    expect(result).toMatchObject({
      ok: true,
      pdf: fakePdf,
      settled: false,
      keepSpans: [
        {line: 12, spread: true, start: 2, end: 3, startY: 30, endY: 60},
      ],
      images: [{file: 'assets/Tower & tide.png', widthMm: 35}],
    });
    expect(execute.mock.calls.map(([command]) => command.args[0])).toEqual([
      'compile',
      'query',
    ]);
    expect(await readdir(root)).toEqual([]);
  });

  it.each([
    '../outside.txt',
    '/outside.txt',
    'C:\\outside.txt',
    'assets/../escape.txt',
  ])('rejects asset target %j before spawning', async (asset) => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const execute = vi.fn<Execute>();
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    expect(
      await compiler.compile({...request, files: {[asset]: map}}),
    ).toMatchObject({
      ok: false,
      error: expect.stringMatching(/path|asset|outside/i),
    });
    expect(execute).not.toHaveBeenCalled();
    expect(await readdir(root)).toEqual([]);
  });

  it.each([
    ['compile', 'error exit', /compile/i],
    ['compile', 'missing PDF', /PDF/i],
    ['query', 'error exit', /query|layout/i],
    ['query', 'bad JSON', /JSON|metadata/i],
  ] as const)(
    'reports a %s %s and cleans the job',
    async (step, failure, error) => {
      const {createNativeBookCompiler} = await nativeBook();
      const root = await workRoot();
      const execute: Execute = async (command) => {
        const isCompile = command.args[0] === 'compile';
        if (command.args[0] === step) {
          if (failure === 'error exit')
            return {code: 1, stdout: '', stderr: 'compiler refused input'};
          if (failure === 'bad JSON') return {...success, stdout: '{broken'};
          return success;
        }
        if (isCompile) await stagePdf(command);
        return {...success, stdout: keepLabel};
      };
      const compiler = createNativeBookCompiler({
        executable,
        version: '0.14.2',
        workRoot: root,
        execute,
      });
      expect(await compiler.compile(request)).toMatchObject({
        ok: false,
        error: expect.stringMatching(error),
      });
      expect(await readdir(root)).toEqual([]);
    },
  );

  it('retains the compiler line and column and the corresponding Markdown location', async () => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const execute: Execute = async () => ({
      code: 1,
      stdout: '',
      stderr: 'Élan & coast.typ:3:13: error: expected expression',
    });
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    const result = await compiler.compile(request);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining('Élan & coast.typ:3:13'),
    });
    expect(result).toMatchObject({
      error: expect.stringContaining('Export/Élan & coast.md:12'),
    });
  });

  it('uses the same isolated offline policy for compile and query', async () => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const execute = vi.fn<Execute>(async (command) => {
      if (command.args[0] === 'compile') await stagePdf(command);
      return {...success, stdout: '[]'};
    });
    const environment = {
      PATH: process.env.PATH,
      TYPST_ROOT: '/untrusted/root',
      TYPST_FONT_PATHS: '/untrusted/fonts',
      TYPST_PACKAGE_PATH: '/untrusted/packages',
      TYPST_PACKAGE_CACHE_PATH: '/untrusted/cache',
      HTTPS_PROXY: 'http://example.invalid:8080',
      https_proxy: 'http://example.invalid:8080',
      NO_PROXY: '*',
      no_proxy: '*',
    };
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
      environment,
    });
    expect(await compiler.compile(request)).toMatchObject({ok: true});
    expect(execute).toHaveBeenCalledTimes(2);
    for (const [command] of execute.mock.calls) {
      expect(command.env.NO_PROXY ?? '').toBe('');
      expect(command.env.no_proxy ?? '').toBe('');
      for (const name of [
        'HTTP_PROXY',
        'HTTPS_PROXY',
        'http_proxy',
        'https_proxy',
      ]) {
        expect(command.env[name]).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      }
      expect(command.env.TYPST_ROOT).not.toBe('/untrusted/root');
      expect(command.env.TYPST_FONT_PATHS).not.toBe('/untrusted/fonts');
      for (const optionName of ['--package-path', '--package-cache-path']) {
        expect(
          relative(await realpath(root), option(command.args, optionName)),
        ).not.toMatch(/^\.\./);
      }
    }
  });

  it('cancels the child, waits for its exit and starts no query or output', async () => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const started = deferred<AbortSignal>();
    const childExited = deferred<Outcome>();
    const execute = vi.fn<Execute>((command) => {
      started.resolve(command.signal);
      return childExited.promise;
    });
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    const running = compiler.compile(request);
    const signal = await started.promise;
    compiler.dispose();
    expect(signal.aborted).toBe(true);
    expect(await readdir(root)).not.toEqual([]);
    childExited.resolve({code: 143, stdout: '', stderr: 'terminated'});
    expect(await running).toMatchObject({ok: false});
    expect(execute).toHaveBeenCalledTimes(1);
    expect(await readdir(root)).toEqual([]);
  }, 15_000);

  it('retains a successful PDF and reports the native version through the existing Book runner', async () => {
    const {createNativeBookCompiler} = await nativeBook();
    const root = await workRoot();
    const execute: Execute = async (command) => {
      if (command.args[0] === 'compile') await stagePdf(command);
      return {...success, stdout: '[]'};
    };
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    const files = new Map<string, Uint8Array>();
    const reports = new Map<string, string>();
    const result = await runExport({
      noteName: 'Élan & coast',
      source: {path: 'Export/Élan & coast.md', inVault: true},
      typ: '= Coast Watch\nThe lantern stays lit.',
      warnings: [],
      uses: [],
      readAsset: async () => map,
      template: null,
      host: {
        notice: () => undefined,
        writeExportFile: async (path, text) => {
          reports.set(path, text);
        },
        writeVaultFile: async (path, text) => {
          reports.set(path, text);
        },
        writeExportBytes: async (path, bytes) => {
          files.set(path, bytes);
        },
      },
      compiler,
      lock: createExportLock(),
      fonts: [],
      exportDir: join(root, 'Export'),
      settings: DEFAULT_WARNING_SETTINGS,
      maxWordGap: 0,
    });
    expect(result.status).toBe('exported');
    expect(files.get(join(root, 'Export/Élan & coast.pdf'))).toEqual(fakePdf);
    expect(reports.get(join(root, 'Export/export-warnings.md'))).toMatch(
      /native.*0\.14\.2/i,
    );
  });
});

describe('#121 executable, process and staging safeguards', () => {
  it.skipIf(process.platform === 'win32')(
    'validates a local symlink and retains the resolved executable for the Book run',
    async () => {
      const root = await workRoot();
      const selected = join(root, 'Typst link');
      await symlink(executable, selected);
      const execute = vi.fn<Execute>(async () => ({
        ...success,
        stdout: 'typst 0.14.2',
      }));
      const target = await realpath(executable);
      expect(await prepareNativeTypst({executable: selected, execute})).toEqual(
        {
          ok: true,
          version: '0.14.2',
          executable: target,
        },
      );
      expect(execute.mock.calls[0]?.[0].executable).toBe(target);
    },
  );

  it.skipIf(process.platform === 'win32')(
    'refuses a real non-executable file before spawning',
    async () => {
      const root = await workRoot();
      const selected = join(root, 'typst');
      await writeFile(selected, 'not executable', {mode: 0o600});
      const execute = vi.fn<Execute>();
      expect(
        await prepareNativeTypst({executable: selected, execute}),
      ).toMatchObject({
        ok: false,
        error: expect.stringMatching(/EACCES|permission/i),
      });
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it('passes Book cancellation to the version child and waits for its exit', async () => {
    const started = deferred<Command>();
    const childExited = deferred<Outcome>();
    const abort = new AbortController();
    const execute = vi.fn<Execute>((command) => {
      started.resolve(command);
      return childExited.promise;
    });
    const check = prepareNativeTypst({
      executable,
      execute,
      signal: abort.signal,
    });
    const command = await started.promise;
    expect(command.args).toEqual(['--version']);
    expect(command.signal).toBe(abort.signal);
    abort.abort();
    childExited.resolve({...success, stdout: 'typst 0.14.2'});
    expect(await check).toMatchObject({
      ok: false,
      error: expect.stringMatching(/abort|cancel/i),
    });
  });

  it('times out a real child and settles only after its close', async () => {
    const cwd = await workRoot();
    await expect(
      executeNativeTypst({
        executable,
        args: ['-e', 'setInterval(() => {}, 1_000)'],
        cwd,
        env: process.env,
        signal: new AbortController().signal,
        timeoutMs: 200,
      }),
    ).rejects.toThrow('timed out after 200 ms');
  }, 10_000);

  it('fails closed when the offline endpoint cannot bind', async () => {
    const root = await workRoot();
    const execute = vi.fn<Execute>();
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
      bindOffline: async () => {
        throw new Error('address already in use');
      },
    });
    expect(await compiler.compile(request)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/offline setup.*address already in use/i),
    });
    expect(execute).not.toHaveBeenCalled();
    expect(await readdir(root)).toEqual([]);
  });

  it('rejects a malformed PDF before running the layout query', async () => {
    const root = await workRoot();
    const execute = vi.fn<Execute>(async ({args}) => {
      await writeFile(args.at(-1)!, '%PDF-1.7\ntruncated');
      return success;
    });
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    expect(await compiler.compile(request)).toMatchObject({
      ok: false,
      error: expect.stringContaining('Malformed PDF'),
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(await readdir(root)).toEqual([]);
  });

  it.skipIf(process.platform === 'win32')(
    'rejects a staged symlink before creating an outside asset directory',
    async () => {
      const root = await workRoot();
      const outside = await workRoot();
      const execute = vi.fn<Execute>();
      const files = {
        get ['escape/subdir/a.png']() {
          const job = readdirSync(root)[0]!;
          symlinkSync(outside, join(root, job, 'input', 'escape'));
          return map;
        },
      };
      const compiler = createNativeBookCompiler({
        executable,
        version: '0.14.2',
        workRoot: root,
        execute,
      });
      expect(await compiler.compile({...request, files})).toMatchObject({
        ok: false,
        error: expect.stringMatching(/symlink|outside/i),
      });
      expect(await readdir(outside)).toEqual([]);
      expect(await readdir(root)).toEqual([]);
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it('ending one session leaves the compiler reusable in another', async () => {
    const root = await workRoot();
    const execute = vi.fn<Execute>(async (command) => {
      if (command.args[0] === 'compile') await stagePdf(command);
      return {...success, stdout: '[]'};
    });
    const compiler = createNativeBookCompiler({
      executable,
      version: '0.14.2',
      workRoot: root,
      execute,
    });
    const cancelled = compiler.session!();
    cancelled.end();
    cancelled.end();
    expect(await cancelled.compile(request)).toMatchObject({ok: false});
    expect(execute).not.toHaveBeenCalled();
    const next = compiler.session!();
    expect(await next.compile(request)).toMatchObject({ok: true});
    next.end();
    expect(await readdir(root)).toEqual([]);
  });
});
