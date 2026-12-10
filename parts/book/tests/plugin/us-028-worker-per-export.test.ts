// US-028 AC-19, AC-21 (amendment of 2026-12-03); US-007 AC-3b (amended) — one
// worker per export: every compile of an export (the image fit loop, the
// fallback, the A4 encounter sheet) runs in one worker of a compile session,
// started at the first compile and terminated once when the export ends; a
// worker panic or crash starts a new worker that runs the same compile once
// more; a Typst error is not retried; the preview and the compiler check keep
// one worker per compile. Scripted fake workers count starts, messages and
// terminations (the real compiler: tests/integration/us-007-compile-service
// and us-028-settle-pdf). `session` is read by its expected name (red until
// the code). Source of truth: docs/user-stories/US-028-image-fit.md.
import {describe, expect, it} from 'vitest';
import type {CompileRequest, CompileResult} from '../../src/core/compile';
import {stepHeading, type ExportProgress} from '../../src/core/export-progress';
import type {Warning} from '../../src/core/emit';
import {createTypstCompiler, type WorkerLike} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {ScriptedWorker} from '../support/fake-worker';

const WASM = new Uint8Array([0, 97, 115, 109, 1]);
const FONT = new Uint8Array([9, 8, 7]);
const HINTS = '#let o2t-fit-hints = (:)\n#let o2t-fit-pinned = false';
const TYP = `#set page()\n${HINTS}\n#let fit-flow() = none\nBody.\n`;
const FALLBACK_TYP = '#set page()\nBody at 100.\n';
const SHEET_TYP = '= Sheet\n';
const PANIC = 'RuntimeError: unreachable';
const FAILED = 'Typst compiler failed: ';

/** The PDF of a source: the same text gives the same bytes (rule 7). */
const pdfOf = (source: string) =>
  new Uint8Array([37, 80, 68, 70, source.length % 256]);

/** A decision as the helper writes it (US-028 AC-17). */
const dec = (n: number, d: string, want = d) => ({
  d,
  line: 10 * n,
  name: `img${n}.png`,
  key: `o2t-fit-${n}`,
  r: 1,
  want,
  wr: 1,
});

/**
 * How one compile attempt is answered: facts of a PDF, a panic (`failed`
 * with Typst's `unreachable`), a crash (the worker's error event), a Typst
 * error in the document, or no answer until the worker is terminated.
 */
type Answer =
  | {settled?: boolean; fitDecisions?: unknown[]}
  | 'panic'
  | 'crash'
  | 'typst'
  | 'hold';

/**
 * Workers that answer `init` with `ready` and the compile attempts, across
 * all workers in order, with `answers` (beyond them: a settled PDF). Records
 * the workers, the WASM reads and every compile message.
 */
function pool(answers: Answer[] = [], afterAnswer?: (n: number) => void) {
  const workers: ScriptedWorker[] = [];
  const compiles: {worker: number; source: string; file: string}[] = [];
  /** At each word-gap scan: how often each other worker was terminated. */
  const scans: number[][] = [];
  let wasmReads = 0;
  const make = (): ScriptedWorker => {
    const index = workers.length;
    const worker = new ScriptedWorker((message, w) => {
      if (message['type'] === 'init') {
        w.emit({type: 'ready', id: message['id']});
        return;
      }
      if (message['type'] === 'scan') {
        scans.push(
          workers.filter((other) => other !== w).map((o) => o.terminated),
        );
        w.emit({type: 'scan-result', id: message['id'], warnings: []});
        return;
      }
      if (message['type'] !== 'compile') return;
      const source = message['source'] as string;
      compiles.push({worker: index, source, file: message['file'] as string});
      const answer = answers[compiles.length - 1] ?? {settled: true};
      if (answer === 'hold') return;
      if (answer === 'panic') {
        w.emit({type: 'failed', id: message['id'], message: PANIC});
      } else if (answer === 'crash') {
        w.fail('worker crashed');
      } else if (answer === 'typst') {
        w.emit({
          type: 'compile-error',
          id: message['id'],
          message: '/Rules.typ:3:2: error: unknown variable: foo',
        });
      } else {
        const pdf = pdfOf(source);
        w.emit({
          type: 'compiled',
          id: message['id'],
          pdf: pdf.buffer.slice(0),
          ...answer,
        });
      }
      afterAnswer?.(compiles.length);
    });
    workers.push(worker);
    return worker;
  };
  const compiler = createTypstCompiler({
    createWorker: (): WorkerLike => make(),
    compilerWasm: async () => {
      wasmReads++;
      return WASM;
    },
  });
  const inits = () =>
    workers.map((w) => w.received.filter((m) => m['type'] === 'init').length);
  return {
    compiler,
    workers,
    compiles,
    scans,
    inits,
    wasmReads: () => wasmReads,
  };
}

/** A compile session of the compiler under test (red until the code). */
interface SessionLike {
  compile(request: CompileRequest): Promise<CompileResult>;
  end(): void;
}
const sessionOf = (compiler: unknown): SessionLike => {
  const open = (compiler as {session?: unknown}).session;
  if (typeof open !== 'function') throw new Error('session is not defined');
  return (open as () => SessionLike).call(compiler);
};

const request = (source: string, file = 'Rules.typ'): CompileRequest => ({
  file,
  source,
  files: {'assets/x.png': new Uint8Array([137, 80, 78, 71])},
  fonts: [FONT],
});

const terminated = (workers: ScriptedWorker[]) =>
  workers.map((w) => w.terminated);

describe('US-028 AC-19 the compile session: one worker for the compiles of an export', () => {
  it('US-028 AC-19: three compiles run in one worker, started at the first compile (one init, one WASM read) and terminated once at end()', async () => {
    const p = pool();
    const session = sessionOf(p.compiler);
    expect(p.workers).toHaveLength(0);
    expect(p.wasmReads()).toBe(0);
    for (const source of ['a', 'bb', 'ccc']) {
      const result = await session.compile(request(source));
      expect(result.ok).toBe(true);
    }
    expect(p.workers).toHaveLength(1);
    expect(p.inits()).toEqual([1]);
    expect(p.wasmReads()).toBe(1);
    expect(p.compiles.map((c) => c.source)).toEqual(['a', 'bb', 'ccc']);
    expect(terminated(p.workers)).toEqual([0]);
    session.end();
    expect(terminated(p.workers)).toEqual([1]);
    session.end();
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19: the sheet compiles in the same worker under its own file name', async () => {
    const p = pool();
    const session = sessionOf(p.compiler);
    await session.compile(request('book'));
    await session.compile(request(SHEET_TYP, 'Rules - Sheet.typ'));
    session.end();
    expect(p.workers).toHaveLength(1);
    expect(p.compiles.map((c) => c.file)).toEqual([
      'Rules.typ',
      'Rules - Sheet.typ',
    ]);
  });

  it('US-028 AC-19: end() before any compile starts no worker and reads no WASM', () => {
    const p = pool();
    sessionOf(p.compiler).end();
    expect(p.workers).toHaveLength(0);
    expect(p.wasmReads()).toBe(0);
  });

  it('US-028 AC-19: two sessions (two exports) use two workers; the second starts with its own init', async () => {
    const p = pool();
    const first = sessionOf(p.compiler);
    await first.compile(request('a'));
    first.end();
    const second = sessionOf(p.compiler);
    await second.compile(request('b'));
    second.end();
    expect(p.workers).toHaveLength(2);
    expect(p.inits()).toEqual([1, 1]);
    expect(p.compiles.map((c) => c.worker)).toEqual([0, 1]);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });

  it('US-028 AC-19, US-007 AC-3b: a single compile (preview, compiler check) keeps a worker of its own, also while a session is open', async () => {
    const p = pool();
    const session = sessionOf(p.compiler);
    await session.compile(request('a'));
    await p.compiler.compile(request('b'));
    await p.compiler.compile(request('c'));
    expect(p.workers).toHaveLength(3);
    expect(terminated(p.workers)).toEqual([0, 1, 1]);
    session.end();
    expect(terminated(p.workers)).toEqual([1, 1, 1]);
  });
});

describe('US-028 AC-19 a panic or crash: one retry in a new worker', () => {
  for (const failure of ['panic', 'crash'] as const) {
    it(`US-028 AC-19: a ${failure} at compile 2 terminates that worker; a new worker runs the same compile with the same text once more; compile 3 runs in the new worker`, async () => {
      const p = pool([{settled: true}, failure, {settled: true}]);
      const session = sessionOf(p.compiler);
      const results = [];
      for (const source of ['one', 'two', 'three']) {
        results.push(await session.compile(request(source)));
      }
      expect(results.map((r) => r.ok)).toEqual([true, true, true]);
      expect(results[1]).toEqual({ok: true, pdf: pdfOf('two'), settled: true});
      expect(p.workers).toHaveLength(2);
      expect(p.compiles).toEqual([
        {worker: 0, source: 'one', file: 'Rules.typ'},
        {worker: 0, source: 'two', file: 'Rules.typ'},
        {worker: 1, source: 'two', file: 'Rules.typ'},
        {worker: 1, source: 'three', file: 'Rules.typ'},
      ]);
      expect(p.inits()).toEqual([1, 1]);
      expect(terminated(p.workers)).toEqual([1, 0]);
      session.end();
      expect(terminated(p.workers)).toEqual([1, 1]);
    });
  }

  it('US-028 AC-19: a panic at compile 1 (the cold start) is retried the same way', async () => {
    const p = pool(['panic']);
    const session = sessionOf(p.compiler);
    const result = await session.compile(request('one'));
    session.end();
    expect(result.ok).toBe(true);
    expect(p.compiles.map((c) => c.worker)).toEqual([0, 1]);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });

  it('US-028 AC-19, US-007 AC-3b: a second failure of the same compile fails it with "Typst compiler failed: <text>"; no third worker', async () => {
    const p = pool(['panic', 'crash']);
    const session = sessionOf(p.compiler);
    const result = await session.compile(request('one'));
    session.end();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.kind).toBe('worker');
    expect(result.error.startsWith(FAILED)).toBe(true);
    expect(result.error).toContain('worker crashed');
    expect(p.workers).toHaveLength(2);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });

  it('US-028 AC-19: failures at two different compiles get one retry each', async () => {
    const p = pool(['panic', {settled: true}, {settled: true}, 'crash']);
    const session = sessionOf(p.compiler);
    const results = [];
    for (const source of ['one', 'two', 'three']) {
      results.push(await session.compile(request(source)));
    }
    session.end();
    expect(results.map((r) => r.ok)).toEqual([true, true, true]);
    expect(p.compiles.map((c) => [c.worker, c.source])).toEqual([
      [0, 'one'],
      [1, 'one'],
      [1, 'two'],
      [1, 'three'],
      [2, 'three'],
    ]);
    expect(terminated(p.workers)).toEqual([1, 1, 1]);
  });

  it('US-028 AC-19, US-007 AC-4: a Typst error in the document is not retried; the worker stays in use', async () => {
    const p = pool(['typst']);
    const session = sessionOf(p.compiler);
    const bad = await session.compile(request('one'));
    const next = await session.compile(request('two'));
    session.end();
    expect(bad.ok === false && bad.kind).toBe('typst');
    expect(next.ok).toBe(true);
    expect(p.workers).toHaveLength(1);
    expect(p.compiles.map((c) => c.source)).toEqual(['one', 'two']);
  });

  it('US-028 AC-19, US-007 AC-3b: dispose (cancel or unload) during a session compile ends it with a failure, terminates the worker and starts no new one', async () => {
    const p = pool([{settled: true}, 'hold']);
    const session = sessionOf(p.compiler);
    await session.compile(request('one'));
    const running = session.compile(request('two'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    p.compiler.dispose();
    const result = await running;
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.startsWith(FAILED)).toBe(true);
    expect(p.workers).toHaveLength(1);
    expect(terminated(p.workers)).toEqual([1]);
    session.end();
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19, US-007 AC-3b: end() during a session compile ends it with "the compile was cancelled", terminates the worker once and starts no new one (added at G4 of #206)', async () => {
    const p = pool([{settled: true}, 'hold']);
    const session = sessionOf(p.compiler);
    await session.compile(request('one'));
    const running = session.compile(request('two'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    session.end();
    const result = await running;
    expect(result).toEqual({
      ok: false,
      kind: 'worker',
      error: `${FAILED}the compile was cancelled`,
    });
    expect(p.workers).toHaveLength(1);
    expect(terminated(p.workers)).toEqual([1]);
    const after = await session.compile(request('three'));
    expect(after.ok).toBe(false);
    expect(p.workers).toHaveLength(1);
  });
});

class Host implements RunExportHost {
  readonly notices: string[] = [];
  readonly text = new Map<string, string>();
  readonly bytes = new Map<string, Uint8Array>();
  failWrite: string | null = null;
  notice(text: string): void {
    this.notices.push(text);
  }
  async writeExportFile(path: string, text: string): Promise<void> {
    this.text.set(path, text);
  }
  async writeExportBytes(path: string, data: Uint8Array): Promise<void> {
    if (path === this.failWrite) throw new Error('disk full');
    this.bytes.set(path, data);
  }
  async writeVaultFile(): Promise<void> {}
}

/** A progress that can be cancelled by the test; records compile steps. */
function progressOf() {
  const listeners = new Set<() => void>();
  const steps: string[] = [];
  let onStep: (heading: string) => void = () => undefined;
  const progress: ExportProgress = {
    step: (step) => {
      const heading = stepHeading(step);
      steps.push(heading);
      onStep(heading);
    },
    warnings: () => undefined,
    end: () => undefined,
    cancel: () => {
      if (progress.cancelled) return;
      (progress as {cancelled: boolean}).cancelled = true;
      for (const listener of [...listeners]) listener();
    },
    cancelled: false,
    onCancel: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    progress,
    steps,
    whenStep: (f: (heading: string) => void) => (onStep = f),
  };
}

function exportOptions(
  host: Host,
  compiler: ReturnType<typeof createTypstCompiler>,
  more: Record<string, unknown> = {},
): RunExportOptions {
  return {
    noteName: 'Rules',
    source: {path: 'Sample/Rules.md', inVault: true},
    typ: TYP,
    warnings: [] as Warning[],
    uses: [],
    readAsset: async () => new Uint8Array(0),
    template: null,
    exportDir: '/out',
    settings: {...DEFAULT_WARNING_SETTINGS},
    host,
    compiler,
    fonts: [FONT],
    lock: createExportLock(),
    fallback: async () => ({typ: FALLBACK_TYP}),
    sheetTyp: SHEET_TYP,
    // US-034: the word-gap scan has a worker of its own; off here, so that
    // only compile workers are counted.
    maxWordGap: 0,
    ...more,
  } as RunExportOptions;
}

/** Compiles 1 and 2 seeded and unchanged, compile 3 pinned and settled. */
const SETTLES_PINNED: Answer[] = [
  {settled: false, fitDecisions: [dec(1, 'move')]},
  {settled: false, fitDecisions: [dec(1, 'move')]},
  {settled: true, fitDecisions: [dec(1, 'move')]},
  {settled: true}, // the sheet
];
/** Two compiles that do not settle (limit 2), the fallback, the sheet. */
const FALLS_BACK: Answer[] = [
  {settled: false, fitDecisions: [dec(1, 'move')]},
  {settled: false, fitDecisions: [dec(1, 'float')]},
  {settled: true}, // the note at 100
  {settled: true}, // the sheet
];

/** What an export left: files, report, status, workers. */
async function exported(answers: Answer[], more: Record<string, unknown> = {}) {
  const p = pool(answers);
  const host = new Host();
  const {progress} = progressOf();
  const result = await runExport(
    exportOptions(host, p.compiler, {progress, ...more}),
  );
  return {
    result,
    p,
    files: Object.fromEntries([
      ...[...host.text].map(([k, v]) => [k, v]),
      ...[...host.bytes].map(([k, v]) => [k, Array.from(v).join(',')]),
    ]),
  };
}

describe('US-028 AC-19 an export runs all its compiles in one worker', () => {
  it('US-028 AC-19: the loop (3 compiles, the third pinned) and the sheet: one worker, one init, terminated once when the export ends', async () => {
    const {result, p} = await exported(SETTLES_PINNED);
    expect(result).toEqual({status: 'exported'});
    expect(p.compiles).toHaveLength(4);
    expect(p.compiles.at(-1)?.source).toBe(SHEET_TYP);
    expect(p.workers).toHaveLength(1);
    expect(p.inits()).toEqual([1]);
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19: the loop, the fallback and the sheet: one worker, terminated once', async () => {
    const {result, p} = await exported(FALLS_BACK, {fitCompileLimit: 2});
    expect(result).toEqual({status: 'exported'});
    expect(p.compiles.map((c) => c.source)[2]).toBe(FALLBACK_TYP);
    expect(p.compiles).toHaveLength(4);
    expect(p.workers).toHaveLength(1);
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19, US-007 AC-3b: two exports one after the other use two workers', async () => {
    const p = pool();
    const lock = createExportLock();
    for (const dir of ['/out/a', '/out/b']) {
      await runExport(
        exportOptions(new Host(), p.compiler, {
          lock,
          exportDir: dir,
          sheetTyp: null,
          typ: '= Rules\n',
        }),
      );
    }
    expect(p.workers).toHaveLength(2);
    expect(p.compiles.map((c) => c.worker)).toEqual([0, 1]);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });
});

describe('US-028 AC-19 the worker is terminated once however the export ends', () => {
  it('US-028 AC-19, US-034 AC-7: the compile worker is terminated once before the word-gap scan starts its own worker (added at G4 of #207)', async () => {
    const {result, p} = await exported(SETTLES_PINNED, {maxWordGap: 3});
    expect(result.status).toBe('exported');
    expect(p.scans).toEqual([[1]]);
    expect(p.inits()).toEqual([1, 0]);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });

  it('US-028 AC-19: a Typst error: compile-error, one worker, terminated once, no retry', async () => {
    const {result, p} = await exported(['typst']);
    expect(result).toEqual({status: 'compile-error'});
    expect(p.compiles).toHaveLength(1);
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19: two panics of the same compile: compiler-failed with "Typst compiler failed", both workers terminated once', async () => {
    const host = new Host();
    const p = pool([
      {settled: false, fitDecisions: [dec(1, 'move')]},
      'panic',
      'panic',
    ]);
    const {progress} = progressOf();
    const result = await runExport(exportOptions(host, p.compiler, {progress}));
    expect(result).toEqual({status: 'compiler-failed'});
    expect(host.notices.some((n) => n.includes(FAILED))).toBe(true);
    expect(host.bytes.has('/out/Rules.pdf')).toBe(false);
    expect(p.workers).toHaveLength(2);
    expect(terminated(p.workers)).toEqual([1, 1]);
  });

  it('US-028 AC-19, US-042 AC-9: a cancel during a reused compile: cancelled, nothing more written, the worker terminated once, no retry', async () => {
    const host = new Host();
    const p = pool([{settled: false, fitDecisions: [dec(1, 'move')]}, 'hold']);
    const {progress, whenStep} = progressOf();
    whenStep((heading) => {
      if (heading.startsWith('Compiling (2'))
        setTimeout(() => progress.cancel(), 0);
    });
    const result = await runExport(exportOptions(host, p.compiler, {progress}));
    expect(result).toEqual({status: 'cancelled'});
    expect(host.bytes.has('/out/Rules.pdf')).toBe(false);
    expect(p.workers).toHaveLength(1);
    expect(p.compiles).toHaveLength(2);
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19, US-042 AC-9: a cancel between two compiles (after compile 1 answered): cancelled, no further compile, the worker terminated once', async () => {
    const host = new Host();
    const {progress} = progressOf();
    const p = pool([{settled: false, fitDecisions: [dec(1, 'move')]}], (n) => {
      if (n === 1) progress.cancel();
    });
    const result = await runExport(exportOptions(host, p.compiler, {progress}));
    expect(result).toEqual({status: 'cancelled'});
    expect(p.compiles).toHaveLength(1);
    expect(terminated(p.workers)).toEqual([1]);
  });

  it('US-028 AC-19, US-007 AC-3: a thrown error of the host reaches the caller; the worker is terminated once and the lock released', async () => {
    const host = new Host();
    host.failWrite = '/out/Rules.pdf';
    const p = pool();
    const lock = createExportLock();
    await expect(
      runExport(exportOptions(host, p.compiler, {lock, sheetTyp: null})),
    ).rejects.toThrow('disk full');
    expect(terminated(p.workers)).toEqual([1]);
    expect(lock.tryAcquire()).not.toBeNull();
  });
});

describe('US-028 AC-19, AC-21 a panic in an export is retried and leaves no trace', () => {
  const cases: [string, Answer[], number, Record<string, unknown>][] = [
    ['compile 1', SETTLES_PINNED, 0, {}],
    ['the pinned compile', SETTLES_PINNED, 2, {}],
    ['the fallback', FALLS_BACK, 2, {fitCompileLimit: 2}],
    ['the sheet', SETTLES_PINNED, 3, {}],
  ];
  for (const [where, answers, at, more] of cases) {
    it(`US-028 AC-19: a panic at ${where}: one new worker, the same compile once more; files and report as without the panic`, async () => {
      const calm = await exported(answers, more);
      const withPanic = [...answers];
      withPanic.splice(at, 0, 'panic');
      const hit = await exported(withPanic, more);
      expect(hit.result).toEqual(calm.result);
      expect(hit.files).toEqual(calm.files);
      expect(hit.p.workers).toHaveLength(2);
      expect(hit.p.compiles[at]?.source).toBe(hit.p.compiles[at + 1]?.source);
      expect(hit.p.compiles.map((c) => c.worker)).toEqual(
        hit.p.compiles.map((_, i) => (i <= at ? 0 : 1)),
      );
      expect(terminated(hit.p.workers)).toEqual([1, 1]);
    });
  }
});
