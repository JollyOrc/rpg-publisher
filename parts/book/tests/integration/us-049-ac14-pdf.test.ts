// US-049 AC-14 (#218) — the composed cases end-to-end on the real compiler.
// The retry pass fires only after a settled *pinned* compile with unsettled
// images; no synthetic note reaches that state (measured 2026-12-04: about
// 14,000 generated notes over every family — generatedNote up to 700 images,
// page-scale generated pictures, clusters, pairs, callouts, captions, facing
// on/off, minScale 10–99, breakBefore variants, 3000-line notes — all end
// seeded-settled with zero unsettled; only the real book pins, at compile
// 4–5 with 8–12 IMAGE_FIT_UNSETTLED, verified offline on its typ). AC-14's
// retry cases 1–5, 7, 8 are therefore covered at the plugin seam
// (tests/plugin/us-049-retry-export.test.ts, runExport with a scripted
// compiler) and the pure seam (tests/unit/us-049-retry-unsettled.test.ts),
// and the real-compiler verification of the trigger is the G5 book run
// (M41) — the US-047 AC-15 case 8 precedent ("scripted compiler + book run").
// What this file pins end-to-end on the real compiler through `runExport`:
// AC-14 case 6 (zero unsettled → no retries, byte-identical output, AC-1)
// and the AC-1/AC-8 guards (no retries on a seeded result or after the AC-16
// fallback). Invented notes and generated pictures only (SCAR-032/035).
// Source of truth: docs/user-stories/US-049-retry-unsettled-images.md.
import {afterAll, describe, expect, it} from 'vitest';
import type {Warning} from '../../src/core/emit';
import {createTypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {stepHeading, type ExportProgress} from '../../src/core/export-progress';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  convertBook,
  type BookOptions,
} from '../support/book';
import {LoopbackWorker} from '../support/fake-worker';
import {readPdfPages} from '../support/pdf';
import {disposeWorld, generatedNote, worldFacts} from '../support/settle';
import {readFileSync} from 'node:fs';

afterAll(() => disposeWorld());

const wasm = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);
/** A real worker that counts the compiles posted to it (AC-1, AC-6). */
class CountingWorker extends LoopbackWorker {
  compiles = 0;
  inits = 0;
  override postMessage(message: unknown): void {
    const type = (message as {type?: string}).type;
    if (type === 'compile') this.compiles++;
    if (type === 'init') this.inits++;
    super.postMessage(message);
  }
}

/**
 * A compiler of its own per test (a panic was seen after many big compiles
 * in one instance, #107), with the workers it started.
 */
const freshCompiler = () => {
  const workers: CountingWorker[] = [];
  const compiler = createTypstCompiler({
    createWorker: () => {
      const worker = new CountingWorker();
      workers.push(worker);
      return worker;
    },
    compilerWasm: async () => wasm,
  });
  return {compiler, workers};
};

class Host implements RunExportHost {
  readonly notices: string[] = [];
  readonly text = new Map<string, string>();
  readonly bytes = new Map<string, Uint8Array>();
  notice(text: string): void {
    this.notices.push(text);
  }
  async writeExportFile(path: string, text: string): Promise<void> {
    this.text.set(path, text);
  }
  async writeExportBytes(path: string, data: Uint8Array): Promise<void> {
    this.bytes.set(path, data);
  }
  async writeVaultFile(): Promise<void> {}
}

/** What an export of `source` with `options` wrote and reported. */
interface Exported {
  typ: string;
  pages: ReturnType<typeof readPdfPages>;
  report: string;
  /** The compiles posted to the export's workers (counted). */
  compiles: number;
  /** The compile workers the export started and their terminations. */
  workers: number[];
  notices: string[];
  files: Record<string, Uint8Array>;
}

/**
 * Converts `source` with `options` (`extra.images.minScale`), exports it
 * through `runExport` with the real compiler, and hands the run the same
 * note at 100 as its fallback, as the export command does (AC-16).
 */
async function exportBook(
  source: string,
  options: BookOptions,
  more: Record<string, unknown> = {},
): Promise<Exported> {
  const result = await convertBook(source, options);
  const extra = (options.extra ?? {}) as Record<string, unknown>;
  const at100 = await convertBook(source, {
    ...options,
    extra: {...extra, images: {minScale: 100}},
  });
  const {compiler, workers} = freshCompiler();
  const host = new Host();
  const steps: string[] = [];
  const progress: ExportProgress = {
    step: (step) => {
      if (step.kind === 'compile') steps.push(stepHeading(step));
    },
    warnings: () => undefined,
    end: () => undefined,
    cancel: () => undefined,
    cancelled: false,
    onCancel: () => () => undefined,
  };
  try {
    await runExport({
      noteName: 'Rules',
      source: {path: 'Sample/Rules.md', inVault: true},
      typ: result.typ,
      warnings: result.warnings as Warning[],
      uses: result.assets,
      readAsset: async (from: string) => BOOK_IMAGES[from] as Uint8Array,
      template: null,
      exportDir: '/out',
      settings: {...DEFAULT_WARNING_SETTINGS},
      host,
      compiler,
      fonts: [...BOOK_FONTS],
      lock: createExportLock(),
      progress,
      fallback: async () => ({
        typ: at100.typ,
        warnings: at100.warnings,
        uses: at100.assets,
      }),
      ...more,
    } as RunExportOptions);
  } finally {
    compiler.dispose();
  }
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) {
    files[use.to] = BOOK_IMAGES[use.from] as Uint8Array;
  }
  const pdf = host.bytes.get('/out/Rules.pdf');
  return {
    typ: host.text.get('/out/Rules.typ') ?? '',
    pages: pdf === undefined ? [] : readPdfPages(pdf),
    report: host.text.get('/out/export-warnings.md') ?? '',
    compiles: workers.reduce((sum, w) => sum + w.compiles, 0),
    workers: workers.filter((w) => w.inits > 0).map((w) => w.terminated),
    notices: steps,
    files,
  };
}

const fit = (minScale: number, more: Record<string, unknown> = {}) =>
  ({extra: {images: {minScale}, ...more}}) satisfies BookOptions;

/** The `Compiling…` step headings of a run. */
const compileNotices = (run: Exported): string[] =>
  run.notices.filter((n) => n.startsWith('Compiling'));

const unsettledCount = (report: string): number => {
  const m = /\| IMAGE_FIT_UNSETTLED \| (\d+) \|/.exec(report);
  return m === null ? 0 : Number(m[1]);
};

// SCAR-030: one book compile is about 0.5 to 2 s in a full run.
const SWEEP = 900_000;

describe(
  'US-049 AC-14 case 6 + AC-1/AC-8 guards — no retries where the trigger does not fire',
  {timeout: SWEEP},
  () => {
    it('case 6 (AC-1): zero unsettled → no extra compiles, the exported .typ byte-identical across runs', async () => {
      const source = generatedNote(2, 20);
      const a = await exportBook(source, fit(70));
      const b = await exportBook(source, fit(70));
      // the loop's own compiles only (the note settles seeded in a few compiles)
      expect(a.compiles).toBeGreaterThanOrEqual(1);
      expect(a.compiles).toBeLessThanOrEqual(4);
      expect(b.compiles).toBe(a.compiles);
      expect(b.typ).toBe(a.typ);
      expect(unsettledCount(a.report)).toBe(0);
      expect(a.report).not.toContain('IMAGE_FIT_UNSETTLED');
      // AC-19: one worker for the export, terminated once at its end
      expect(a.workers).toEqual([1]);
      // AC-11: the notices are the loop's own sequence, nothing beyond it
      expect(compileNotices(a).length).toBe(a.compiles);
      // AC-12: the written .typ is one that settles alone
      expect((await worldFacts(a.typ, a.files)).settled).toBe(true);
    });

    it('AC-1 guard: a settled seeded result runs no retries even though the loop compiled several times', async () => {
      // seed 1, 60 images: does not settle in one compile at 70, settles
      // seeded through the loop (US-028 AC-15 measured compile 4)
      const run = await exportBook(generatedNote(1, 60), fit(70));
      const loopCompiles = run.compiles;
      expect(loopCompiles).toBeGreaterThan(1);
      expect(loopCompiles).toBeLessThanOrEqual(30);
      expect(run.report).not.toContain('IMAGE_FIT_UNSETTLED');
      expect(run.report).not.toContain('IMAGE_FIT_OFF');
      expect(compileNotices(run).length).toBe(loopCompiles);
      expect(run.workers).toEqual([1]);
      expect((await worldFacts(run.typ, run.files)).settled).toBe(true);
    });

    it('AC-1, AC-8 guard: after the AC-16 fallback (IMAGE_FIT_OFF) no retries run — the fallback is the last compile', async () => {
      // with the limit 2, seed 3 falls back (US-028 AC-16 measured: 3 compiles)
      const run = await exportBook(generatedNote(3, 60), fit(70), {
        fitCompileLimit: 2,
      });
      expect(run.compiles).toBe(3);
      expect(run.workers).toEqual([1]);
      expect(run.typ).not.toContain('fit-flow');
      expect(run.report).toContain('IMAGE_FIT_OFF');
      expect(run.report).not.toContain('IMAGE_FIT_UNSETTLED');
      expect(compileNotices(run).length).toBe(3);
      expect((await worldFacts(run.typ, run.files)).settled).toBe(true);
    });
  },
);
