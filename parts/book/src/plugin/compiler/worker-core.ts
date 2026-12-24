// US-007 AC-3, AC-3b: the logic of the compiler worker as a plain function
// over `post`, so that the tests run it in Node with the real typst.ts and the
// worker entry only connects it to `self`. One core serves one export.
import {SPREAD_OVERFLOW_LABEL} from '../../core/emit/table';
import {
  CompileFormatEnum,
  TypstFontBuilderDriver,
} from '@myriaddreamin/typst.ts/dist/esm/compiler.mjs';
import {TypstSnippet} from '@myriaddreamin/typst.ts/dist/esm/contrib/snippet.mjs';
import {loadFonts} from '@myriaddreamin/typst.ts/dist/esm/options.init.mjs';
import type {WebAssemblyModuleRef} from '@myriaddreamin/typst.ts/dist/esm/wasm.mjs';
import {scanWordGaps, type EntryPages} from '../../core/checks/word-gaps';
import {readLayoutFacts} from './layout-facts';
import {
  FIT_DECISION_LABEL,
  IMAGE_FACT_LABEL,
  MARGINALIA_SMALL_LABEL,
  MARGINALIA_PICTURE_LABEL,
  KEEP_START_LABEL,
} from '../../core/emit/fit-label';
import {COLUMNS_BALANCE_LABEL} from '../../core/emit/columns';
import {FOOTNOTE_EARLY_LABEL} from '../../core/emit/footnote';
import type {FaceInfo} from '../../core/fonts';

export {readLayoutFacts, type LayoutFacts} from './layout-facts';

/** Sends a message to the plugin; `transfer` lists buffers that move. */
export type Post = (message: unknown, transfer?: Transferable[]) => void;

/** The messages the plugin sends; every one carries the request id. */
interface InitMessage {
  type: 'init';
  id: string;
  compilerWasm: ArrayBuffer;
  fonts: ArrayBuffer[];
}
interface CompileMessage {
  /** `compile-vector` (US-012): the format for the page renderer. */
  type: 'compile' | 'compile-vector';
  id: string;
  file: string;
  source: string;
  files: {path: string; buf: ArrayBuffer}[];
  /**
   * US-024 AC-4 (#122): ask the compiler for its own version after this
   * compile (a Book export asks; the preview and Cards do not).
   */
  engineVersion?: boolean;
}

/** US-034 AC-7, AC-11: scans an exported PDF for wide word gaps (no init needed). */
interface ScanMessage {
  type: 'scan';
  id: string;
  pdf: ArrayBuffer;
  maxWordGap: number;
  entries: EntryPages[];
}

/** US-010 AC-3: asks for the faces of font files. */
interface FontInfoMessage {
  type: 'font-info';
  id: string;
  fonts: ArrayBuffer[];
}

/** The part of the typst.ts compiler `askVersion` uses. */
interface VersionCompiler {
  runWithWorld<T>(
    options: {mainFilePath: string},
    cb: (world: {
      compile(options?: {diagnostics: 'unix'}): Promise<unknown>;
      query(options: {selector: string; field?: string}): Promise<unknown>;
    }) => Promise<T>,
  ): Promise<T>;
}

/** One diagnostic of the compiler (`range` is `line:column-line:column`, from 0). */
interface Diagnostic {
  path: string;
  range: string;
  severity: string;
  message: string;
}

/**
 * A diagnostic as `<path>:<line>:<column>: <severity>: <text>`, lines and
 * columns from 1, the text cut at its first line (a package error carries a
 * stack trace). `formatCompileError` reads this form (US-007 AC-4).
 */
function diagnosticLine(d: Diagnostic): string {
  const start = /^(\d+):(\d+)/.exec(d.range);
  const where = start
    ? `${Number(start[1]) + 1}:${Number(start[2]) + 1}`
    : '1:1';
  const text = d.message.split('\n')[0] ?? '';
  return `${d.path}:${where}: ${d.severity}: ${text}`;
}

const text = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** US-031 AC-14: a document with an entries chapter writes these facts. */
const ENTRY_FACTS = 'o2t-entry-mark';
/** US-036 AC-3: a document with an encounter sheet writes `<o2t-sheet>`. */
const SHEET_FACTS = '<o2t-sheet>';
/**
 * RPG Publisher US-008 AC-3, AC-9: only the extended statblock helper records
 * a statblock's `room`; its documents are queried for the facts.
 */
export const STATBLOCK_FACTS = 'room: d.room';

/**
 * RPG Publisher US-007: typst.ts 0.7 hands `getModule()`'s result straight to
 * the wasm-bindgen loader, which reads `{module_or_path}` first and logs a
 * "deprecated parameters" warning for bare bytes.
 */
const wasmRef = (bytes: Uint8Array): WebAssemblyModuleRef => ({
  module_or_path: bytes,
});

/**
 * US-024 AC-4 (#122): the compiler's own small source for its version. The
 * path lies in a folder a vault file cannot take (`staged` names are checked
 * against it, too), and the book's source is never read or changed.
 */
export const ENGINE_VERSION_FILE = '/.o2t-engine/version.typ';
export const ENGINE_VERSION_LABEL = 'o2t-engine-version';
const ENGINE_VERSION_SOURCE = `#metadata(str(sys.version)) <${ENGINE_VERSION_LABEL}>`;

/** The worker logic: `handle` takes the messages of the plugin, one at a time. */
export function createWorkerCore(post: Post): {
  handle(message: unknown): Promise<void>;
} {
  let typst: TypstSnippet | null = null;
  let wasmBytes: Uint8Array | null = null;

  const init = async (message: InitMessage): Promise<void> => {
    const snippet = new TypstSnippet();
    const wasm = new Uint8Array(message.compilerWasm);
    wasmBytes = wasm;
    snippet.setCompilerInitOptions({
      getModule: () => wasmRef(wasm),
      // assets: false = never fetch the default fonts (offline, US-007 AC-2).
      beforeBuild: [
        loadFonts(
          message.fonts.map((buffer) => new Uint8Array(buffer)),
          {assets: false},
        ),
      ],
    });
    snippet.setRendererInitOptions({getModule: () => new Uint8Array(0)});
    typst = snippet;
    post({type: 'ready', id: message.id});
  };

  /**
   * US-024 AC-4 (#122): `sys.version` of this compiler, asked through its own
   * source on the same compiler; undefined when not asked, when a book file
   * uses the path, or when anything fails (never an error, never a warning).
   */
  const askVersion = async (
    message: CompileMessage,
    compiler: Awaited<ReturnType<TypstSnippet['getCompiler']>>,
  ): Promise<{engineVersion?: string}> => {
    if (message.engineVersion !== true || typst === null) return {};
    const taken =
      `/${message.file}` === ENGINE_VERSION_FILE ||
      message.files.some(({path}) => `/${path}` === ENGINE_VERSION_FILE);
    if (taken) return {};
    try {
      await typst.addSource(ENGINE_VERSION_FILE, ENGINE_VERSION_SOURCE);
      const value = await (compiler as unknown as VersionCompiler).runWithWorld(
        {mainFilePath: ENGINE_VERSION_FILE},
        async (world) => {
          await world.compile({diagnostics: 'unix'});
          return world.query({
            selector: `<${ENGINE_VERSION_LABEL}>`,
            field: 'value',
          });
        },
      );
      const list: unknown =
        typeof value === 'string' ? JSON.parse(value) : value;
      const version: unknown = Array.isArray(list) ? list[0] : undefined;
      return typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version)
        ? {engineVersion: version}
        : {};
    } catch {
      return {};
    }
  };

  const compile = async (message: CompileMessage): Promise<void> => {
    if (typst === null) throw new Error('compile before init');
    for (const {path, buf} of message.files) {
      await typst.mapShadow(`/${path}`, new Uint8Array(buf));
    }
    const main = `/${message.file}`;
    await typst.addSource(main, message.source);
    const compiler = await typst.getCompiler();
    // The typings demand an incremental-server field that the call does not use.
    const vector = message.type === 'compile-vector';
    const request = {
      mainFilePath: main,
      format: vector ? CompileFormatEnum.vector : CompileFormatEnum.pdf,
      diagnostics: 'full',
    } as unknown as Parameters<typeof compiler.compile>[0];
    const outcome = (await compiler.compile(request)) as {
      result?: Uint8Array;
      diagnostics?: Diagnostic[];
    };
    const pdf = outcome.result;
    if (pdf === undefined) {
      const diagnostics = outcome.diagnostics ?? [];
      const lines = diagnostics.map(diagnosticLine);
      if (lines.length === 0) {
        throw new Error(
          `the compiler returned no ${vector ? 'vector document' : 'PDF'}`,
        );
      }
      // #46: match the first error displayed by formatCompileError. An
      // imported file or a missing range cannot identify a Markdown line.
      const firstError = diagnostics.find((d) => d.severity === 'error');
      const range =
        firstError?.path === main || firstError?.path === message.file
          ? /^(\d+):\d+/.exec(firstError.range)
          : null;
      post({
        type: 'compile-error',
        id: message.id,
        message: lines.join('\n'),
        ...(range === null ? {} : {mainErrorLine: Number(range[1]) + 1}),
        ...(await askVersion(message, compiler)),
      });
      return;
    }
    const buffer = pdf.buffer.slice(
      pdf.byteOffset,
      pdf.byteOffset + pdf.byteLength,
    ) as ArrayBuffer;
    // US-028 AC-14: every compile reads Typst's warnings; AC-5: only a
    // document with image fit decisions is queried for them.
    const fit = await readLayoutFacts(
      compiler,
      main,
      message.source.includes(FIT_DECISION_LABEL),
      // US-036 AC-3, AC-5: the A4 sheet has its facts without entries.
      message.source.includes(ENTRY_FACTS) ||
        message.source.includes(SHEET_FACTS),
      message.source.includes(`<${IMAGE_FACT_LABEL}>`),
      // US-052 AC-5 (#227): a document with keep regions writes their records.
      message.source.includes(`<${KEEP_START_LABEL}>`),
      // RPG Publisher US-008 AC-3, AC-9: the extended statblock's facts.
      message.source.includes(STATBLOCK_FACTS),
      // RPG Publisher US-018 AC-5 (#62): a document with column stretches.
      message.source.includes(`<${COLUMNS_BALANCE_LABEL}>`),
      message.source.includes(`<${SPREAD_OVERFLOW_LABEL}>`),
      message.source.includes(`<${MARGINALIA_SMALL_LABEL}>`),
      message.source.includes(`<${FOOTNOTE_EARLY_LABEL}>`),
      message.source.includes(`<${MARGINALIA_PICTURE_LABEL}>`),
    );
    const version = await askVersion(message, compiler);
    if (vector) {
      post(
        {
          type: 'vector-compiled',
          id: message.id,
          vector: buffer,
          ...fit,
          ...version,
        },
        [buffer],
      );
    } else {
      post(
        {type: 'compiled', id: message.id, pdf: buffer, ...fit, ...version},
        [buffer],
      );
    }
  };

  /** US-010 AC-3: the faces of each file; null for bytes that are no font. */
  const fontInfo = async (message: FontInfoMessage): Promise<void> => {
    if (wasmBytes === null) throw new Error('font-info before init');
    const wasm = wasmBytes;
    const driver = new TypstFontBuilderDriver();
    await driver.init({getModule: () => wasmRef(wasm)});
    const faces: (FaceInfo[] | null)[] = [];
    for (const buffer of message.fonts) {
      try {
        const result = (await driver.getFontInfo(new Uint8Array(buffer))) as {
          info?: {family: string; coverage: number[]}[];
        };
        const list = (result.info ?? []).map((face) => ({
          family: face.family,
          coverage: Array.from(face.coverage),
        }));
        faces.push(list.length === 0 ? null : list);
      } catch {
        faces.push(null);
      }
    }
    post({type: 'font-info-result', id: message.id, faces});
  };

  return {
    async handle(raw: unknown): Promise<void> {
      const message = raw as {type?: string; id?: string};
      try {
        if (message.type === 'init') await init(raw as InitMessage);
        else if (
          message.type === 'compile' ||
          message.type === 'compile-vector'
        )
          await compile(raw as CompileMessage);
        else if (message.type === 'font-info')
          await fontInfo(raw as FontInfoMessage);
        else if (message.type === 'scan') {
          // US-034 AC-7, AC-11: in the worker, never on the main thread.
          const scan = raw as ScanMessage;
          const {warnings} = scanWordGaps(new Uint8Array(scan.pdf), {
            maxWordGap: scan.maxWordGap,
            entries: scan.entries,
          });
          post({type: 'scan-result', id: scan.id, warnings});
        }
      } catch (error) {
        post({type: 'failed', id: message.id, message: text(error)});
      }
    },
  };
}
