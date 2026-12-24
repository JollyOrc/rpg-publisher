// US-024 AC-2 to AC-5 (#121): native Typst Book service. The Book runner
// supplies the same source, assets and fonts it supplies to the WASM compiler.
import {constants} from 'node:fs';
import {
  access,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, posix, resolve, win32} from 'node:path';
import type {CompileRequest, CompileResult} from '../../core/compile';
import type {TypstCompiler} from './index';
import {STRINGS} from '../strings';
import {readLayoutFacts} from './layout-facts';
import {
  bindRejectingTypstProxy,
  executeNativeTypst,
  nativeTypstEnvironment,
  type NativeExecute,
  type OfflineProxy,
} from './native-process';

export {createBookEngineSettings, selectBookCompiler} from './book-engine';

export const NATIVE_TYPST_VERSION = '0.14.2';
const VERSION_TIMEOUT_MS = 5000;
const COMPILE_TIMEOUT_MS = 300_000;

type ExecutableCheck = {ok: true; path: string} | {ok: false; error: string};
type NativeCheck = {ok: true; version: string} | {ok: false; error: string};
type PreparedNative =
  {ok: true; version: string; executable: string} | {ok: false; error: string};
interface NativeValidationOptions {
  executable: string;
  execute?: NativeExecute;
  signal?: AbortSignal;
}

interface NativeBookOptions {
  /** Resolved executable supplied by version preflight. */
  executable: string;
  version: string;
  workRoot?: string;
  execute?: NativeExecute;
  environment?: NodeJS.ProcessEnv;
  bindOffline?: () => Promise<OfflineProxy>;
}

class NativeTypstError extends Error {
  constructor(
    message: string,
    readonly kind: 'typst' | 'worker' = 'worker',
  ) {
    super(message);
  }
}

/** US-024 AC-2/4: reject Windows aliases, reserved devices and alternate streams. */
function invalidWindowsComponent(part: string): boolean {
  return (
    /[<>:"|?*]|[ .]$/.test(part) ||
    [...part].some((character) => character.charCodeAt(0) < 32) ||
    /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i.test(
      part.split('.')[0]?.trimEnd() ?? '',
    )
  );
}

/** US-024 AC-2: classify the selected executable according to its OS, without I/O. */
export function classifyTypstExecutable(
  value: string,
  platform: NodeJS.Platform,
): ExecutableCheck {
  const windows = platform === 'win32';
  const trailing = windows ? /[/\\]$/ : /\/$/;
  const segments = windows ? /[/\\]/ : /\//;
  const absolute = windows
    ? /^[a-z]:[/\\]/i.test(value)
    : posix.isAbsolute(value);
  if (
    !absolute ||
    value.includes('\0') ||
    trailing.test(value) ||
    value.split(segments).includes('..')
  ) {
    return {
      ok: false,
      error: STRINGS.nativeTypst.absoluteExecutable,
    };
  }
  if (
    windows &&
    (!/\.exe$/i.test(value) ||
      value.slice(3).split(segments).some(invalidWindowsComponent))
  ) {
    return {ok: false, error: STRINGS.nativeTypst.windowsExecutable};
  }
  return {ok: true, path: value};
}

/** US-024 AC-2: resolve and inspect a local executable before starting it. */
async function executablePath(path: string): Promise<string> {
  const classified = classifyTypstExecutable(path, process.platform);
  if (!classified.ok) throw new Error(classified.error);
  const target = await realpath(classified.path);
  const resolved = classifyTypstExecutable(target, process.platform);
  if (!resolved.ok) throw new Error(resolved.error);
  if (!(await stat(resolved.path)).isFile())
    throw new Error(STRINGS.nativeTypst.notFile);
  await access(resolved.path, constants.X_OK);
  return resolved.path;
}

/** US-024 AC-2: validate the resolved file and return that same path for this Book run. */
export async function prepareNativeTypst(
  options: NativeValidationOptions,
): Promise<PreparedNative> {
  const signal = options.signal ?? new AbortController().signal;
  try {
    signal.throwIfAborted();
    const executable = await executablePath(options.executable);
    signal.throwIfAborted();
    const result = await (options.execute ?? executeNativeTypst)({
      executable,
      args: ['--version'],
      cwd: dirname(executable),
      env: nativeTypstEnvironment(process.env),
      signal,
      timeoutMs: VERSION_TIMEOUT_MS,
    });
    signal.throwIfAborted();
    if (result.code !== 0) {
      throw new Error(
        result.stderr.trim() || STRINGS.nativeTypst.versionExit(result.code),
      );
    }
    const version = result.stdout.trim();
    if (!/^typst 0\.14\.2(?: \([a-f0-9]+\))?$/i.test(version)) {
      throw new Error(
        STRINGS.nativeTypst.wrongVersion(NATIVE_TYPST_VERSION, version),
      );
    }
    return {ok: true, version: NATIVE_TYPST_VERSION, executable};
  } catch (error) {
    return {
      ok: false,
      error: STRINGS.nativeTypst.versionError(
        options.executable,
        message(error),
      ),
    };
  }
}

/** US-024 AC-2: expose the version check to settings without storing the resolved path. */
export async function validateNativeTypst(
  options: NativeValidationOptions,
): Promise<NativeCheck> {
  const result = await prepareNativeTypst(options);
  return result.ok ? {ok: true, version: result.version} : result;
}

/** US-024 AC-4: keep diagnostic messages from the process and filesystem. */
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** US-024 AC-4: reject paths that can address files outside this new input tree. */
function stagedPath(root: string, path: string): string {
  if (
    path === '' ||
    path.includes('\0') ||
    path.includes('\\') ||
    posix.isAbsolute(path) ||
    win32.isAbsolute(path) ||
    path
      .split('/')
      .some(
        (part) =>
          part === '' ||
          part === '.' ||
          part === '..' ||
          part.includes(':') ||
          (process.platform === 'win32' && invalidWindowsComponent(part)),
      )
  ) {
    throw new Error(STRINGS.nativeTypst.invalidInput(path));
  }
  return join(root, path);
}

/** US-024 AC-4: write only a new regular file inside the owned input directory. */
async function writeStaged(
  root: string,
  path: string,
  data: Uint8Array | string,
): Promise<string> {
  const target = stagedPath(root, path);
  let parent = root;
  for (const component of path.split('/').slice(0, -1)) {
    parent = join(parent, component);
    await mkdir(parent, {recursive: true});
    if (!(await lstat(parent)).isDirectory()) {
      throw new Error(STRINGS.nativeTypst.outsideInput(path));
    }
  }
  await writeFile(target, data, {flag: 'wx'});
  return target;
}

/** US-024 AC-4: preserve Typst diagnostics and link only the main file to Markdown. */
function cliDiagnostic(
  stderr: string,
  request: CompileRequest,
  root: string,
): string {
  if (request.markdown === undefined) return stderr;
  const first = stderr
    .split(/\r?\n/)
    .find((line) => /:\d+:\d+: error:/.test(line));
  const located =
    first === undefined ? null : /^(.+):(\d+):\d+: error:/.exec(first);
  if (
    located === null ||
    resolve(root, located[1]!) !== resolve(root, request.file)
  )
    return stderr;
  const entry = request.markdown.lines.find(
    (line) => line.typLine === Number(located[2]),
  );
  return entry === undefined
    ? stderr
    : `${stderr} (Markdown: ${request.markdown.path}:${entry.sourceLine})`;
}

/** US-024 AC-3: adapt one CLI metadata query to the bundled worker's shared normalisation. */
async function cliLayoutFacts(stdout: string, stderr: string) {
  const parsed: unknown = JSON.parse(stdout);
  if (!Array.isArray(parsed))
    throw new Error(STRINGS.nativeTypst.metadataArray);
  const groups = new Map<string, unknown[]>();
  for (const raw of parsed as unknown[]) {
    if (
      raw === null ||
      typeof raw !== 'object' ||
      !('value' in raw) ||
      ('label' in raw && typeof raw.label !== 'string' && raw.label !== null)
    ) {
      throw new Error(STRINGS.nativeTypst.metadataRecord);
    }
    if (!('label' in raw) || typeof raw.label !== 'string') continue;
    const values = groups.get(raw.label) ?? [];
    values.push(raw.value);
    groups.set(raw.label, values);
  }
  const diagnostics = stderr
    .split(/\r?\n/)
    .map((line) => (line.startsWith('warning: ') ? `: ${line}` : line));
  return readLayoutFacts(
    {
      runWithWorld: async (_options, read) =>
        read({
          compile: () => Promise.resolve({diagnostics}),
          query: ({selector}) => Promise.resolve(groups.get(selector) ?? []),
        }),
    },
    '',
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
  );
}

/** US-024 AC-4: compile and query immutable staged inputs, then tear down the owned job. */
async function compileNativeBook(
  options: NativeBookOptions,
  request: CompileRequest,
  signal: AbortSignal,
): Promise<CompileResult> {
  let stage = 'staging';
  const failure = (error: unknown): CompileResult => ({
    ok: false,
    kind: error instanceof NativeTypstError ? error.kind : 'worker',
    error: STRINGS.nativeTypst.failure(options.version, stage, message(error)),
  });
  const cleanups: (() => Promise<void>)[] = [];
  let result: CompileResult;
  try {
    signal.throwIfAborted();
    const ownedJob = await mkdtemp(
      join(options.workRoot ?? tmpdir(), 'rpgp-native-'),
    );
    cleanups.push(() => rm(ownedJob, {recursive: true, force: true}));
    const job = await realpath(ownedJob);
    const input = join(job, 'input');
    const fonts = join(job, 'fonts');
    const packages = join(job, 'packages');
    const cache = join(job, 'package-cache');
    await Promise.all([input, fonts, packages, cache].map((dir) => mkdir(dir)));
    const root = await realpath(input);
    const main = await writeStaged(root, request.file, request.source);
    for (const [path, data] of Object.entries(request.files)) {
      signal.throwIfAborted();
      await writeStaged(root, path, data);
    }
    for (const [index, bytes] of request.fonts.entries()) {
      signal.throwIfAborted();
      const extension =
        Buffer.from(bytes.subarray(0, 4)).toString() === 'OTTO' ? 'otf' : 'ttf';
      await writeFile(
        join(fonts, `${String(index).padStart(6, '0')}.${extension}`),
        bytes,
        {flag: 'wx'},
      );
    }

    stage = STRINGS.nativeTypst.stage.offline;
    signal.throwIfAborted();
    const proxy = await (options.bindOffline ?? bindRejectingTypstProxy)();
    cleanups.push(() => proxy.close());
    const env = nativeTypstEnvironment(
      options.environment ?? process.env,
      proxy.url,
    );
    const output = join(job, 'book.pdf');
    const args = [
      '--root',
      root,
      '--font-path',
      fonts,
      '--ignore-system-fonts',
      '--ignore-embedded-fonts',
      '--package-path',
      packages,
      '--package-cache-path',
      cache,
      '--diagnostic-format',
      'short',
    ];
    const run = async (verb: string, trailing: string) => {
      signal.throwIfAborted();
      const outcome = await (options.execute ?? executeNativeTypst)({
        executable: options.executable,
        args: [verb, ...args, main, trailing],
        cwd: root,
        env,
        signal,
        timeoutMs: COMPILE_TIMEOUT_MS,
      });
      signal.throwIfAborted();
      if (outcome.code !== 0) {
        throw new NativeTypstError(
          cliDiagnostic(
            outcome.stderr.trim() || STRINGS.nativeTypst.exit(outcome.code),
            request,
            root,
          ),
          'typst',
        );
      }
      return outcome;
    };

    stage = 'compile';
    const compiled = await run('compile', output);
    stage = STRINGS.nativeTypst.stage.pdf;
    const pdf = await lstat(output)
      .then((info) => {
        if (!info.isFile()) throw new Error(STRINGS.nativeTypst.regularPdf);
        return readFile(output);
      })
      .catch((error: unknown) => {
        throw new Error(STRINGS.nativeTypst.missingPdf(message(error)));
      });
    if (
      pdf.subarray(0, 5).toString('ascii') !== '%PDF-' ||
      !pdf.subarray(-128).toString('ascii').trimEnd().endsWith('%%EOF')
    ) {
      throw new Error(STRINGS.nativeTypst.malformedPdf);
    }

    stage = STRINGS.nativeTypst.stage.query;
    const query = await run('query', 'metadata');
    const facts = await cliLayoutFacts(
      query.stdout,
      `${compiled.stderr}\n${query.stderr}`,
    );
    signal.throwIfAborted();
    result = {
      ok: true,
      pdf: new Uint8Array(pdf.buffer, pdf.byteOffset, pdf.byteLength),
      ...facts,
    };
  } catch (error) {
    result = failure(error);
  }
  for (const cleanup of cleanups.reverse()) {
    try {
      await cleanup();
    } catch (error) {
      if (result.ok) {
        stage = 'cleanup';
        result = failure(error);
      }
    }
  }
  if (result.ok && signal.aborted) {
    stage = 'cleanup';
    return failure(new Error(STRINGS.nativeTypst.cancelled));
  }
  return result;
}

/** US-024 AC-3/4: expose native compilation with an abort lifetime per Book session. */
export function createNativeBookCompiler(
  options: NativeBookOptions,
): TypstCompiler {
  const service = new AbortController();
  return {
    identity: {engine: 'native', version: options.version},
    compile: (request) => compileNativeBook(options, request, service.signal),
    session() {
      const session = new AbortController();
      const signal = AbortSignal.any([service.signal, session.signal]);
      return {
        compile: (request) => compileNativeBook(options, request, signal),
        end: () => session.abort(),
      };
    },
    fontInfo: () => Promise.reject(new Error(STRINGS.nativeTypst.bundledFonts)),
    dispose: () => service.abort(),
  };
}
