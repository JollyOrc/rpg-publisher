// US-007 AC-3, AC-3b, AC-4; US-028 AC-19: the compile service. A single
// compile (preview, compiler check, font info, word-gap scan) has a worker of
// its own, terminated when it ends. An export opens a compile session: all its
// compiles run in one worker, terminated when the session ends; a worker panic
// or crash starts a new worker for the same compile once. Every worker is
// terminated when the plugin is unloaded.
import type {EntryPages} from '../../core/checks/word-gaps';
import type {Warning} from '../../core/emit/context';
import type {FaceInfo} from '../../core/fonts';
import {
  formatCompileError,
  type CompileRequest,
  type CompileResult,
} from '../../core/compile';
import {STRINGS} from '../strings';

/** The part of a Web Worker the service uses. */
export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: {data: unknown}) => void) | null;
  onerror: ((event: {message?: string}) => void) | null;
}

/** US-012: the outcome of a vector compile (what the page renderer reads). */
export type VectorResult =
  | {
      ok: true;
      vector: Uint8Array;
      fitDecisions?: unknown[];
      settled?: boolean;
      entryPlaces?: unknown[];
      entryEnds?: unknown[];
      entrySections?: unknown[];
      images?: unknown[];
      sheets?: unknown[];
      /** RPG Publisher US-008 AC-3, AC-9: the statblocks' facts. */
      statblocks?: unknown[];
      spreadOverflow?: unknown[];
      marginaliaSmall?: unknown[];
      /** US-021 AC-10: the picture height available at each declaration. */
      marginaliaPicture?: unknown[];
      footnoteEarly?: unknown[];
    }
  | Extract<CompileResult, {ok: false}>;

/** US-012 AC-8: a running vector compile that can be ended. */
export interface CompileJob {
  result: Promise<VectorResult>;
  /** Ends the worker at once; `result` then gives a failure. */
  cancel(): void;
}

/** US-028 AC-19: the compiles of one export, in one worker. */
export interface CompileSession {
  /** Compiles in the session's worker; one retry after a panic or crash. */
  compile(request: CompileRequest): Promise<CompileResult>;
  /** Terminates the worker (once; later calls do nothing). */
  end(): void;
}

/** Compiles a request to a PDF. */
export interface TypstCompiler {
  /** US-024 AC-4: informational label for an explicitly selected engine. */
  identity?: {engine: 'bundled' | 'native'; version?: string};
  compile(request: CompileRequest): Promise<CompileResult>;
  /**
   * US-028 AC-19: a compile session for one export. Optional: a compiler
   * without it compiles each request on its own.
   */
  session?(): CompileSession;

  /**
   * US-010 AC-3: the faces of font files, one entry per file; null for a file
   * that is no font. Rejects with `Typst compiler failed: …`.
   */
  fontInfo(fonts: readonly Uint8Array[]): Promise<(FaceInfo[] | null)[]>;
  /** Ends a running compile (the plugin is unloaded). */
  dispose(): void;
  /**
   * US-034 AC-7, AC-8, AC-11: the word-gap scan of an exported PDF, in a
   * worker of its own; a failed worker gives one `TEXT_GAP_SCAN_FAILED`.
   * Optional: a compiler without it scans nothing.
   */
  scanWordGaps?(
    pdf: Uint8Array,
    options: {maxWordGap: number; entries: readonly EntryPages[]},
  ): Promise<Warning[]>;
}

/** US-012: the vector compile the preview uses (the export never does). */
export interface VectorCompiler {
  /** The same compile to the vector format of the page renderer. */
  compileVector(request: CompileRequest): Promise<VectorResult>;
  /** US-012 AC-8: `compileVector` that can be cancelled. */
  startVector(request: CompileRequest): CompileJob;
}

export interface TypstCompilerOptions {
  createWorker: () => WorkerLike;
  /** The compiler WASM; read on every compile (the caller caches it). */
  compilerWasm: () => Promise<Uint8Array>;
}

const failureText = (text: string): string =>
  `${STRINGS.compiler.failedPrefix}${text}`;

const failure = (text: string): CompileResult => ({
  ok: false,
  kind: 'worker',
  error: failureText(text),
});

/** An independent copy of `bytes` as an ArrayBuffer. */
const copy = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;

let counter = 0;

/** What a worker answers to `init` and to a compile. */
interface WorkerAnswer {
  type?: string;
  id?: string;
  message?: string;
  mainErrorLine?: number;
  pdf?: ArrayBuffer;
  vector?: ArrayBuffer;
  fitDecisions?: unknown;
  settled?: unknown;
  fontWarnings?: unknown;
  entryPlaces?: unknown;
  entryEnds?: unknown;
  entrySections?: unknown;
  images?: unknown;
  sheets?: unknown;
  keepSpans?: unknown;
  statblocks?: unknown;
  spreadOverflow?: unknown;
  marginaliaSmall?: unknown;
  /** US-021 AC-10: the picture height available at each declaration. */
  marginaliaPicture?: unknown;
  footnoteEarly?: unknown;
  columnBalance?: unknown;
  engineVersion?: unknown;
}

/** #46: append the Markdown location for a marked line in the main file. */
function compileError(answer: WorkerAnswer, request: CompileRequest): string {
  const error = formatCompileError(answer.message ?? '');
  const markdown = request.markdown;
  const entry = markdown?.lines.find(
    (line) => line.typLine === answer.mainErrorLine,
  );
  return markdown === undefined || entry === undefined
    ? error
    : `${error} (Markdown: ${markdown.path}:${entry.sourceLine})`;
}

/**
 * US-028 AC-5, AC-14; US-032 AC-10; US-034 AC-2; US-036 AC-3: the layout
 * facts of a compiled answer, each only when the worker sent it in the
 * expected shape.
 */
function layoutFacts(message: WorkerAnswer) {
  return {
    // US-028 AC-5: the decisions only when the worker sent a list;
    // AC-14: `settled` only when it sent a boolean.
    ...(Array.isArray(message.fitDecisions)
      ? {fitDecisions: message.fitDecisions as unknown[]}
      : {}),
    ...(typeof message.settled === 'boolean' ? {settled: message.settled} : {}),
    ...(Array.isArray(message.fontWarnings)
      ? {
          fontWarnings: message.fontWarnings.filter(
            (warning: unknown) => typeof warning === 'string',
          ),
        }
      : {}),
    // US-032 AC-10: the entries' facts, when the worker sent both.
    ...(Array.isArray(message.entryPlaces) && Array.isArray(message.entryEnds)
      ? {
          entryPlaces: message.entryPlaces as unknown[],
          entryEnds: message.entryEnds as unknown[],
          entrySections: Array.isArray(message.entrySections)
            ? (message.entrySections as unknown[])
            : [],
        }
      : {}),
    // US-034 AC-2: the drawn widths, when the worker sent a list.
    ...(Array.isArray(message.images)
      ? {images: message.images as unknown[]}
      : {}),
    // US-036 AC-3: the sheet facts, when the worker sent a list.
    ...(Array.isArray(message.sheets)
      ? {sheets: message.sheets as unknown[]}
      : {}),
    // US-052 AC-5 (#227): the keep spans, when the worker sent a list.
    ...(Array.isArray(message.keepSpans)
      ? {keepSpans: message.keepSpans as unknown[]}
      : {}),
    // RPG Publisher US-008 AC-3, AC-9: the statblocks' facts, when sent.
    ...(Array.isArray(message.statblocks)
      ? {statblocks: message.statblocks as unknown[]}
      : {}),
    ...(Array.isArray(message.marginaliaSmall)
      ? {marginaliaSmall: message.marginaliaSmall as unknown[]}
      : {}),
    ...(Array.isArray(message.marginaliaPicture)
      ? {marginaliaPicture: message.marginaliaPicture as unknown[]}
      : {}),
    // RPG Publisher #103: the early-footnote records, when sent.
    ...(Array.isArray(message.footnoteEarly)
      ? {footnoteEarly: message.footnoteEarly as unknown[]}
      : {}),
    ...(Array.isArray(message.spreadOverflow)
      ? {spreadOverflow: message.spreadOverflow as unknown[]}
      : {}),
    // RPG Publisher US-018 AC-5 (#62): the column balance records, when sent.
    ...(Array.isArray(message.columnBalance)
      ? {columnBalance: message.columnBalance as unknown[]}
      : {}),
    // US-024 AC-4 (#122): the compiler's own version, when it answered.
    ...engineVersionOf(message),
  };
}

/** US-024 AC-4 (#122): the version a worker answered with, if any. */
function engineVersionOf(answer: WorkerAnswer): {engineVersion?: string} {
  const {engineVersion} = answer;
  return typeof engineVersion === 'string' &&
    /^\d+\.\d+\.\d+$/.test(engineVersion)
    ? {engineVersion}
    : {};
}

/**
 * US-007 AC-3b, AC-4: the compile message of a request, under `id`; the
 * files are copied, so the request keeps its own bytes.
 */
const compileMessage = (
  request: CompileRequest,
  id: string,
  type: 'compile' | 'compile-vector',
  engineVersion = false,
) => ({
  type,
  id,
  ...(engineVersion ? {engineVersion: true} : {}),
  file: request.file,
  source: request.source,
  files: Object.entries(request.files).map(([path, bytes]) => ({
    path,
    buf: copy(bytes),
  })),
});

/** US-007 AC-3b: the compile service over `createWorker`. */
export function createTypstCompiler(
  options: TypstCompilerOptions,
): TypstCompiler &
  VectorCompiler &
  Required<Pick<TypstCompiler, 'scanWordGaps' | 'session'>> {
  const aborts = new Set<() => void>();

  /** One worker, one compile; `cancel` ends the worker at once. */
  function run<K extends 'pdf' | 'vector'>(
    request: CompileRequest,
    kind: K,
  ): {
    result: Promise<K extends 'pdf' ? CompileResult : VectorResult>;
    cancel(): void;
  } {
    type Result = CompileResult | VectorResult;
    const id = `compile-${++counter}`;
    let worker: WorkerLike | null = null;
    let settle: (result: Result) => void = () => undefined;
    const done = new Promise<Result>((resolve) => {
      settle = resolve;
    });
    let answered = false;
    const finish = (result: Result): void => {
      if (answered) return;
      answered = true;
      settle(result);
    };
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      worker?.terminate();
    };
    const cancel = (reason: string) => (): void => {
      finish(failure(reason));
      end();
    };
    const abort = cancel(STRINGS.compiler.unloaded);
    aborts.add(abort);

    const work = async (): Promise<Result> => {
      try {
        const wasm = await options.compilerWasm();
        if (answered) return await done;
        worker = options.createWorker();
        worker.onerror = (event) =>
          finish(failure(event.message ?? STRINGS.compiler.unknownError));
        const current = worker;
        worker.onmessage = ({data}) => {
          const message = data as WorkerAnswer;
          const fit = layoutFacts(message);
          if (message.id !== id) return;
          if (message.type === 'ready') {
            current.postMessage(
              compileMessage(
                request,
                id,
                kind === 'pdf' ? 'compile' : 'compile-vector',
              ),
            );
          } else if (message.type === 'compiled') {
            finish({
              ok: true,
              pdf: new Uint8Array(message.pdf as ArrayBuffer),
              ...fit,
            });
          } else if (message.type === 'vector-compiled') {
            finish({
              ok: true,
              vector: new Uint8Array(message.vector as ArrayBuffer),
              ...fit,
            });
          } else if (message.type === 'compile-error') {
            finish({
              ok: false,
              kind: 'typst',
              error: compileError(message, request),
              ...engineVersionOf(message),
            });
          } else if (message.type === 'failed') {
            finish(failure(message.message ?? STRINGS.compiler.unknownError));
          }
        };
        worker.postMessage({
          type: 'init',
          id,
          compilerWasm: copy(wasm),
          fonts: request.fonts.map(copy),
        });
        return await done;
      } catch (error) {
        return failure(error instanceof Error ? error.message : String(error));
      } finally {
        aborts.delete(abort);
        end();
      }
    };
    return {
      result: work() as Promise<K extends 'pdf' ? CompileResult : VectorResult>,
      cancel: cancel(STRINGS.compiler.cancelled),
    };
  }

  /**
   * US-028 AC-19, US-007 AC-3b: a compile session. The worker starts at the
   * first compile (one WASM read, one `init` with that compile's fonts) and
   * serves every later compile under a new id. A `failed` answer (a panic,
   * #107) or an error event terminates the worker; a new worker runs the same
   * request once more, and a second failure is the result. A Typst error is
   * the result at once. `dispose` ends a running session compile with
   * `unloaded`, `end` with `cancelled`; neither retries. Assumes one compile at a time (the export awaits
   * each); a later compile after a failure starts a new worker.
   */
  function session(): CompileSession {
    let worker: WorkerLike | null = null;
    let ended = false;
    /** Takes the current worker's next answer; null between exchanges. */
    let waiting: ((answer: WorkerAnswer) => void) | null = null;

    const drop = (): void => {
      waiting = null;
      worker?.terminate();
      worker = null;
    };

    /** Posts by `send`, then waits for the answer with `id` or a crash. */
    const exchange = (id: string, send: () => void): Promise<WorkerAnswer> =>
      new Promise((resolve) => {
        waiting = (answer) => {
          if (answer.type !== 'crash' && answer.type !== 'abort') {
            if (answer.id !== id) return;
          }
          waiting = null;
          resolve(answer);
        };
        send();
      });

    /** One try of `request`; `retry` when the worker panicked or crashed. */
    const attempt = async (
      request: CompileRequest,
      stopped: () => string | null,
    ): Promise<{result: CompileResult; retry: boolean}> => {
      const outcome = (answer: WorkerAnswer) => {
        if (answer.type === 'compiled') {
          return {
            result: {
              ok: true as const,
              pdf: new Uint8Array(answer.pdf as ArrayBuffer),
              ...layoutFacts(answer),
            },
            retry: false,
          };
        }
        if (answer.type === 'compile-error') {
          return {
            result: {
              ok: false as const,
              kind: 'typst' as const,
              error: compileError(answer, request),
              ...engineVersionOf(answer),
            },
            retry: false,
          };
        }
        const text = answer.message ?? STRINGS.compiler.unknownError;
        return {result: failure(text), retry: answer.type !== 'abort'};
      };
      if (worker === null) {
        const wasm = await options.compilerWasm();
        const stop = stopped();
        if (stop !== null) return {result: failure(stop), retry: false};
        const current = options.createWorker();
        worker = current;
        current.onmessage = ({data}) => {
          if (current === worker) waiting?.(data as WorkerAnswer);
        };
        current.onerror = (event) => {
          if (current === worker) {
            waiting?.({type: 'crash', message: event.message});
          }
        };
        const id = `session-${++counter}`;
        const ready = await exchange(id, () =>
          current.postMessage({
            type: 'init',
            id,
            compilerWasm: copy(wasm),
            fonts: request.fonts.map(copy),
          }),
        );
        if (ready.type !== 'ready') return outcome(ready);
      }
      const stop = stopped();
      if (stop !== null) return {result: failure(stop), retry: false};
      const current = worker;
      const id = `session-${++counter}`;
      return outcome(
        await exchange(id, () =>
          current.postMessage(compileMessage(request, id, 'compile', true)),
        ),
      );
    };

    return {
      async compile(request: CompileRequest): Promise<CompileResult> {
        if (ended) return failure(STRINGS.compiler.cancelled);
        let reason: string | null = null;
        const abort = (): void => {
          reason = STRINGS.compiler.unloaded;
          const take = waiting;
          drop();
          take?.({type: 'abort', message: reason});
        };
        aborts.add(abort);
        try {
          for (let tries = 1; ; tries++) {
            const {result, retry} = await attempt(request, () => reason);
            if (!retry) return result;
            drop();
            if (tries === 2) return result;
          }
        } catch (error) {
          drop();
          return failure(
            error instanceof Error ? error.message : String(error),
          );
        } finally {
          aborts.delete(abort);
        }
      },
      end(): void {
        if (ended) return;
        ended = true;
        // A compile still waiting ends with `cancelled`, not a retry.
        const take = waiting;
        drop();
        take?.({type: 'abort', message: STRINGS.compiler.cancelled});
      },
    };
  }

  return {
    session,

    dispose(): void {
      for (const abort of [...aborts]) abort();
    },

    async fontInfo(
      fonts: readonly Uint8Array[],
    ): Promise<(FaceInfo[] | null)[]> {
      if (fonts.length === 0) return [];
      const id = `font-info-${++counter}`;
      let worker: WorkerLike | null = null;
      try {
        const wasm = await options.compilerWasm();
        return await new Promise<(FaceInfo[] | null)[]>((resolve, reject) => {
          worker = options.createWorker();
          const current = worker;
          current.onerror = (event) =>
            reject(
              new Error(
                failureText(event.message ?? STRINGS.compiler.unknownError),
              ),
            );
          current.onmessage = ({data}) => {
            const message = data as {
              type?: string;
              id?: string;
              message?: string;
              faces?: (FaceInfo[] | null)[];
            };
            if (message.id !== id) return;
            if (message.type === 'ready') {
              current.postMessage({
                type: 'font-info',
                id,
                fonts: fonts.map(copy),
              });
            } else if (message.type === 'font-info-result') {
              resolve(message.faces ?? []);
            } else if (message.type === 'failed') {
              reject(
                new Error(
                  failureText(message.message ?? STRINGS.compiler.unknownError),
                ),
              );
            }
          };
          current.postMessage({
            type: 'init',
            id,
            compilerWasm: copy(wasm),
            fonts: [],
          });
        });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith(STRINGS.compiler.failedPrefix)
        ) {
          throw error;
        }
        const text = error instanceof Error ? error.message : String(error);
        throw new Error(failureText(text), {cause: error});
      } finally {
        (worker as WorkerLike | null)?.terminate();
      }
    },

    compile(request: CompileRequest): Promise<CompileResult> {
      return run(request, 'pdf').result;
    },

    async scanWordGaps(
      pdf: Uint8Array,
      scan: {maxWordGap: number; entries: readonly EntryPages[]},
    ): Promise<Warning[]> {
      const id = `scan-${++counter}`;
      let worker: WorkerLike | null = null;
      const failed = (text: string): Warning[] => [
        {
          code: 'TEXT_GAP_SCAN_FAILED',
          message: STRINGS.compiler.gapScanFailed(text),
          line: 0,
        },
      ];
      try {
        return await new Promise<Warning[]>((resolve) => {
          worker = options.createWorker();
          const current = worker;
          current.onerror = (event) =>
            resolve(failed(event.message ?? STRINGS.compiler.unknownError));
          current.onmessage = ({data}) => {
            const message = data as {
              type?: string;
              id?: string;
              message?: string;
              warnings?: Warning[];
            };
            if (message.id !== id) return;
            if (message.type === 'scan-result') resolve(message.warnings ?? []);
            else if (message.type === 'failed')
              resolve(failed(message.message ?? STRINGS.compiler.unknownError));
          };
          current.postMessage({
            type: 'scan',
            id,
            pdf: copy(pdf),
            maxWordGap: scan.maxWordGap,
            entries: scan.entries.map((e) => ({...e})),
          });
        });
      } catch (error) {
        return failed(error instanceof Error ? error.message : String(error));
      } finally {
        (worker as WorkerLike | null)?.terminate();
      }
    },

    compileVector(request: CompileRequest): Promise<VectorResult> {
      return run(request, 'vector').result;
    },

    startVector(request: CompileRequest): CompileJob {
      return run(request, 'vector');
    },
  };
}
