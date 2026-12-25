// US-028 AC-14 to AC-16 (amendment #116) — the plugin side of a layout that
// settles: the export compiles until the layout settles (seeded, then
// pinned, at most 30 compiles since 2026-12-03), then falls back to the note at
// `images.minScale: 100`; the warnings `LAYOUT_NOT_SETTLED` and
// `IMAGE_FIT_OFF`; the worker reads Typst's warnings from its world; the
// preview counts the non-convergence of its one compile. Fake host and fake
// compiler as in tests/plugin/us-028-fit-warnings.test.ts. New fields and
// functions are read by their expected names (red until the code).
// Source of truth: docs/user-stories/US-028-image-fit.md.
import {describe, expect, it} from 'vitest';
import type {CompileRequest, CompileResult} from '../../src/core/compile';
import type {Warning} from '../../src/core/emit';
import {statusLine} from '../../src/core/preview/status';
import type {TypstCompiler} from '../../src/plugin/compiler';
import * as workerCore from '../../src/plugin/compiler/worker-core';
import {
  createPreviewController,
  type CompileJob,
  type PreviewCompile,
} from '../../src/plugin/preview/controller';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {stepHeading, type ExportProgress} from '../../src/core/export-progress';

const PDF = (n: number) => new Uint8Array([37, 80, 68, 70, n]);
const HINTS = '#let o2t-fit-hints = (:)\n#let o2t-fit-pinned = false';
const TYP = `#set page()\n${HINTS}\n#let fit-flow() = none\nBody.\n`;
const FALLBACK_TYP = '#set page()\nBody at 100.\n';
const NOT_SETTLED =
  'The layout did not settle; page numbers, running headers and image places may be wrong';
const FIT_OFF = (compiles: string): string =>
  `Image fit did not settle the layout in ${compiles}; exported without it (images.minScale 100)`;

/** A decision as the helper writes it (AC-17). */
const dec = (n: number, d: string, r = 1, want = d, wr = r) => ({
  d,
  line: 10 * n,
  name: `img${n}.png`,
  key: `o2t-fit-${n}`,
  r,
  want,
  wr,
});

class FakeHost implements RunExportHost {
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

const variableFontWarning = (family: string): string =>
  `variable fonts are not currently supported and may render incorrectly, hints: try installing a static version of "${family}" instead`;

type Scripted = {
  settled?: boolean;
  fitDecisions?: unknown[];
  fontWarnings?: string[];
};

/** A compiler that answers compile `i` with `script[i]` and records the sources. */
function scripted(script: Scripted[]) {
  const sources: string[] = [];
  const compiler: TypstCompiler = {
    fontInfo: () => Promise.resolve([]),
    compile: async (request: CompileRequest): Promise<CompileResult> => {
      sources.push(request.source);
      const answer = script[sources.length - 1] ?? {settled: true};
      return {ok: true, pdf: PDF(sources.length), ...answer} as CompileResult;
    },
    dispose: () => undefined,
  };
  return {compiler, sources};
}

function options(
  host: FakeHost,
  compiler: TypstCompiler,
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
    exportDir: '/out/run1',
    settings: {...DEFAULT_WARNING_SETTINGS},
    host,
    compiler,
    fonts: [],
    lock: createExportLock(),
    // US-042 AC-7 (amended): the compiles are progress steps, no notices any
    // more; their headings are recorded in `host.notices` for these tests.
    progress: compileSteps(host),
    ...more,
  } as RunExportOptions;
}

/** A progress that records the heading of each compile step. */
function compileSteps(host: FakeHost): ExportProgress {
  return {
    step: (step) => {
      if (step.kind === 'compile') host.notices.push(stepHeading(step));
    },
    warnings: () => undefined,
    end: () => undefined,
    cancel: () => undefined,
    cancelled: false,
    onCancel: () => () => undefined,
  };
}

const report = (host: FakeHost) =>
  host.text.get('/out/run1/export-warnings.md') ?? '';
const fallbackNote = () => {
  const calls: number[] = [];
  return {
    calls,
    fallback: async () => {
      calls.push(1);
      return {
        typ: FALLBACK_TYP,
        warnings: [] as Warning[],
        uses: [],
      };
    },
  };
};

describe('US-028 AC-15 the export compiles until the layout settles', () => {
  it('US-028 AC-15: a note that settles at compile 1 is compiled once; its text is written as converted; the step is "Compiling" (US-042 AC-7, amended)', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: true, fitDecisions: [dec(1, 'full')]},
    ]);
    const result = await runExport(options(host, compiler));
    expect(result).toEqual({status: 'exported'});
    expect(sources).toEqual([TYP]);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(TYP);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(1));
    expect(host.notices.filter((n) => n.startsWith('Compiling'))).toEqual([
      'Compiling',
    ]);
    expect(report(host)).not.toContain('LAYOUT_NOT_SETTLED');
  });

  it('US-028 AC-15: seeded compiles until one settles (here compile 3); each later compile carries the decisions read before it; the result is written', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [dec(1, 'float'), dec(2, 'full')]},
      {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'full')]},
      {settled: true, fitDecisions: [dec(1, 'move'), dec(2, 'shrink', 0.8)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(3);
    expect(sources[1]).toContain(
      '#let o2t-fit-hints = ("o2t-fit-1": (d: "float", r: 1.0), "o2t-fit-2": (d: "full", r: 1.0))\n#let o2t-fit-pinned = false',
    );
    expect(sources[2]).toContain(
      '#let o2t-fit-hints = ("o2t-fit-1": (d: "move", r: 1.0), "o2t-fit-2": (d: "full", r: 1.0))\n#let o2t-fit-pinned = false',
    );
    // AC-17: the .typ written is the one of the result, with its PDF
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[2]);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(3));
    expect(host.notices.filter((n) => n.startsWith('Compiling'))).toEqual([
      'Compiling',
      'Compiling (2 of up to 30)',
      'Compiling (3 of up to 30)',
    ]);
    // AC-5: the fit warnings are those of the result
    expect(report(host)).toContain('IMAGE_MOVED');
    expect(report(host)).not.toContain('IMAGE_FLOATED');
    expect(report(host)).not.toContain('LAYOUT_NOT_SETTLED');
  });

  it('US-028 AC-15: a seeded compile that changes nothing switches to pinned compiles to the wants, until one settles', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [dec(1, 'float')]},
      // the same decision again: a cycle
      {settled: false, fitDecisions: [dec(1, 'float', 1, 'full', 1)]},
      // pinned to full; does not settle, the image wants a shrink
      {settled: false, fitDecisions: [dec(1, 'full', 1, 'shrink', 0.9)]},
      // pinned to the shrink: settles, nothing wants otherwise
      {settled: true, fitDecisions: [dec(1, 'shrink', 0.9)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(4);
    expect(sources[2]).toContain(
      '#let o2t-fit-hints = ("o2t-fit-1": (d: "full", r: 1.0))\n#let o2t-fit-pinned = true',
    );
    expect(sources[3]).toContain(
      '#let o2t-fit-hints = ("o2t-fit-1": (d: "shrink", r: 0.9))\n#let o2t-fit-pinned = true',
    );
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[3]);
    expect(report(host)).not.toContain('LAYOUT_NOT_SETTLED');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });

  it('US-028 AC-15 guard: without fit-flow (no hints lines) the export compiles once, also when the layout does not settle, and reports it (AC-14)', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([{settled: false}]);
    const {fallback, calls} = fallbackNote();
    await runExport(options(host, compiler, {typ: '= Rules\n', fallback}));
    expect(sources).toEqual(['= Rules\n']);
    expect(calls).toEqual([]);
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
    expect(report(host)).toContain(NOT_SETTLED);
  });

  it('US-028 AC-15 guard (mutant found): a text without the hints lines is compiled once even when its compile returns records of the helper (a template could write them)', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [dec(1, 'float', 1, 'full', 1)]},
      {settled: true},
    ]);
    await runExport(options(host, compiler, {typ: '= Rules\n'}));
    expect(sources).toEqual(['= Rules\n']);
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
  });

  it('US-028 AC-14, AC-15: unread warnings (an old engine) end the loop after compile 1 without a warning', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([{fitDecisions: [dec(1, 'float')]}]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(1);
    expect(report(host)).not.toContain('LAYOUT_NOT_SETTLED');
  });
});

describe('US-028 AC-20 a settled pinned compile is the result (amendment of 2026-12-03)', () => {
  /** Compiles 1 and 2 seeded and unchanged, so compile 3 is pinned. */
  const toPinned = (): Scripted[] => [
    {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
    {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
  ];
  /** The report's detail rows of the code (the count table names it once more). */
  const unsettledRows = (text: string) =>
    text
      .split('\n')
      .filter((l) => l.startsWith('| IMAGE_FIT_UNSETTLED | Image '));
  const UNSETTLED_1 =
    'Image "img1.png" was kept on the next page so that the layout settles; on its own it would stand at full size after its text';

  it('US-028 AC-20: a pinned compile that settles with an image wanting otherwise is the result: written, no fallback, one IMAGE_FIT_UNSETTLED at its line besides IMAGE_MOVED', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {
        settled: true,
        fitDecisions: [dec(1, 'move', 1, 'full', 1), dec(2, 'float')],
      },
      // US-049 AC-1: the 1 unsettled image runs one single retry; it does
      // not settle → rejected (AC-9), the loop's result stays the result.
      {
        settled: false,
        fitDecisions: [dec(1, 'move', 1, 'full', 1), dec(2, 'float')],
      },
    ]);
    const {fallback, calls} = fallbackNote();
    const result = await runExport(options(host, compiler, {fallback}));
    expect(result).toEqual({status: 'exported'});
    expect(sources).toHaveLength(4);
    expect(sources[2]).toContain('#let o2t-fit-pinned = true');
    expect(calls).toEqual([]);
    // AC-17: the written .typ is the pinned compile's, with its PDF
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[2]);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(3));
    const text = report(host);
    expect(text).toContain(UNSETTLED_1);
    expect(unsettledRows(text)).toHaveLength(1);
    expect(text).toContain('| IMAGE_FIT_UNSETTLED | 1 |');
    expect(text).toContain('IMAGE_MOVED');
    expect(text).toContain('IMAGE_FLOATED');
    expect(text).not.toContain('IMAGE_FIT_OFF');
    expect(text).not.toContain('LAYOUT_NOT_SETTLED');
  });

  it('US-028 AC-20: twelve images wanting otherwise give twelve warnings', async () => {
    const host = new FakeHost();
    const twelve = Array.from({length: 12}, (_, i) =>
      dec(i + 1, 'move', 1, 'full', 1),
    );
    const {compiler, sources} = scripted([
      ...toPinned(),
      {settled: true, fitDecisions: twelve},
      // US-049 AC-1, AC-6: 12 unsettled → 8 single retries + 1 pair; all
      // scripted not to settle → rejected (AC-9), the loop's result stands.
      ...Array.from({length: 9}, () => ({
        settled: false,
        fitDecisions: twelve,
      })),
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(12);
    expect(unsettledRows(report(host))).toHaveLength(12);
    expect(report(host)).toContain('| IMAGE_FIT_UNSETTLED | 12 |');
  });

  it('US-028 AC-20: a seeded compile that settles gives no IMAGE_FIT_UNSETTLED, even with a record whose want differs', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: true, fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(1);
    expect(report(host)).toContain('IMAGE_MOVED');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });

  it('US-028 AC-20 (decision E): strict mode reports IMAGE_FIT_UNSETTLED and still writes the PDF', async () => {
    const host = new FakeHost();
    const {compiler} = scripted([
      ...toPinned(),
      {settled: true, fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
      // US-049 AC-1: the 1 unsettled image runs one single retry; it does
      // not settle → rejected (AC-9), the loop's result is written.
      {settled: false, fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
    ]);
    const result = await runExport(
      options(host, compiler, {
        settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true},
      }),
    );
    expect(result).toEqual({status: 'exported'});
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(3));
    expect(report(host)).toContain(UNSETTLED_1);
  });

  it('US-028 AC-20 guard (found at G4, #205): a pinned compile kept at the limit without a fallback did not settle: LAYOUT_NOT_SETTLED, no IMAGE_FIT_UNSETTLED', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {settled: false, fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
    ]);
    await runExport(options(host, compiler, {fitCompileLimit: 3}));
    expect(sources).toHaveLength(3);
    expect(sources[2]).toContain('#let o2t-fit-pinned = true');
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });

  it('US-028 AC-20 guard (mutant M5 at G4, #205): a pinned compile whose warnings were not read (settled unknown) ends the loop without IMAGE_FIT_UNSETTLED', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(3);
    expect(sources[2]).toContain('#let o2t-fit-pinned = true');
    expect(report(host)).toContain('IMAGE_MOVED');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });

  it('US-028 AC-20, AC-15 step 5: a pinned compile that does not settle while every image wants its decision still falls back at once', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
      {settled: true},
    ]);
    const {fallback, calls} = fallbackNote();
    await runExport(options(host, compiler, {fallback}));
    expect(sources).toHaveLength(4);
    expect(calls).toEqual([1]);
    expect(report(host)).toContain('IMAGE_FIT_OFF');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });
});

describe('US-028 AC-16 the fallback', () => {
  const never = (n: number): Scripted[] =>
    Array.from({length: n}, (_, i) => ({
      settled: false,
      fitDecisions: [dec(1, i % 2 === 0 ? 'float' : 'move')],
    }));

  it('US-028 AC-16: after 30 compiles that do not settle, the note at 100 is compiled once and written; IMAGE_FIT_OFF instead of the fit warnings', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([...never(30), {settled: true}]);
    const {fallback, calls} = fallbackNote();
    const result = await runExport(options(host, compiler, {fallback}));
    expect(result).toEqual({status: 'exported'});
    expect(sources).toHaveLength(31);
    expect(calls).toEqual([1]);
    expect(sources[30]).toBe(FALLBACK_TYP);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(FALLBACK_TYP);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(31));
    const text = report(host);
    expect(text).toContain('IMAGE_FIT_OFF');
    expect(text).toContain(FIT_OFF('30 compiles'));
    expect(text).not.toContain('IMAGE_FLOATED');
    expect(text).not.toContain('IMAGE_MOVED');
    expect(text).not.toContain('LAYOUT_NOT_SETTLED');
    const steps = host.notices.filter((n) => n.startsWith('Compiling'));
    expect(steps).toHaveLength(31);
    expect(steps[29]).toBe('Compiling (30 of up to 30)');
  });

  it('US-028 AC-15 step 5, AC-16 (decision 17): a stuck pinned compile falls back at once, not after compile 30', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [dec(1, 'float')]},
      // unchanged: the next is pinned
      {settled: false, fitDecisions: [dec(1, 'float')]},
      // pinned, every image wants its decision, still not settled: stuck
      {settled: false, fitDecisions: [dec(1, 'float')]},
      {settled: true},
    ]);
    const {fallback, calls} = fallbackNote();
    await runExport(options(host, compiler, {fallback}));
    expect(sources).toHaveLength(4);
    expect(calls).toEqual([1]);
    expect(sources[3]).toBe(FALLBACK_TYP);
    // US-028 AC-22 (#126): the compiles made with image fit, not the limit.
    expect(report(host)).toContain(FIT_OFF('3 compiles'));
  });

  it('US-028 AC-16: when the note at 100 does not settle either, LAYOUT_NOT_SETTLED as well', async () => {
    const host = new FakeHost();
    const {compiler} = scripted([...never(30), {settled: false}]);
    const {fallback} = fallbackNote();
    await runExport(options(host, compiler, {fallback}));
    expect(report(host)).toContain('IMAGE_FIT_OFF');
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
  });

  it('US-028 AC-16, AC-18: an injected limit of 2 falls back after compile 2', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([...never(2), {settled: true}]);
    const {fallback, calls} = fallbackNote();
    await runExport(options(host, compiler, {fallback, fitCompileLimit: 2}));
    expect(sources).toHaveLength(3);
    expect(calls).toEqual([1]);
    expect(report(host)).toContain(FIT_OFF('2 compiles'));
    expect(host.notices.filter((n) => n.startsWith('Compiling'))).toEqual([
      'Compiling',
      'Compiling (2 of up to 2)',
      'Compiling',
    ]);
  });

  it('US-028 AC-22: a limit of 1 reports "1 compile"', async () => {
    const host = new FakeHost();
    const {compiler} = scripted([...never(1), {settled: true}]);
    const {fallback} = fallbackNote();
    await runExport(options(host, compiler, {fallback, fitCompileLimit: 1}));
    expect(report(host)).toContain(FIT_OFF('1 compile'));
  });

  it('US-028 AC-16 (decision E): strict mode reports IMAGE_FIT_OFF and LAYOUT_NOT_SETTLED and still writes the PDF', async () => {
    const host = new FakeHost();
    const {compiler} = scripted([...never(30), {settled: false}]);
    const {fallback} = fallbackNote();
    const result = await runExport(
      options(host, compiler, {
        fallback,
        settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true},
      }),
    );
    expect(result).toEqual({status: 'exported'});
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(31));
    expect(report(host)).toContain('IMAGE_FIT_OFF');
  });

  it('US-028 AC-16 (mutant found): a fallback that cannot convert (null) keeps compile 30: LAYOUT_NOT_SETTLED, no IMAGE_FIT_OFF', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted(never(30));
    await runExport(options(host, compiler, {fallback: async () => null}));
    expect(sources).toHaveLength(30);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[29]);
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
    expect(report(host)).not.toContain('IMAGE_FIT_OFF');
  });

  it('US-028 AC-16: without a fallback (none given) the last compile is kept and LAYOUT_NOT_SETTLED is reported', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted(never(30));
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(30);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[29]);
    expect(report(host)).toContain('LAYOUT_NOT_SETTLED');
  });
});

describe("US-028 AC-14 the worker reads Typst's warnings", () => {
  type Facts = {settled?: boolean; fitDecisions?: unknown[]};
  const read = (
    compiler: unknown,
    main: string,
    decisions: boolean,
  ): Promise<Facts> => {
    const f = (workerCore as unknown as Record<string, unknown>)[
      'readLayoutFacts'
    ];
    if (typeof f !== 'function')
      throw new Error('readLayoutFacts is not defined');
    return (f as (c: unknown, m: string, d: boolean) => Promise<Facts>)(
      compiler,
      main,
      decisions,
    );
  };
  /** A typst.ts compiler whose world compile gives `diagnostics`. */
  const world = (diagnostics: () => unknown, values: unknown = []) => {
    const asked: unknown[] = [];
    return {
      asked,
      compiler: {
        runWithWorld: async <T>(
          o: {mainFilePath: string},
          cb: (w: {
            compile(x?: unknown): Promise<unknown>;
            query(x: unknown): Promise<unknown>;
          }) => Promise<T>,
        ): Promise<T> =>
          cb({
            compile: async (x) => {
              asked.push([o.mainFilePath, x]);
              return {hasError: false, diagnostics: diagnostics()};
            },
            query: async (x) => {
              asked.push(x);
              return values;
            },
          }),
      },
    };
  };

  it("US-028 AC-14: the world compiles with diagnostics; Typst's non-convergence gives settled false, none gives true", async () => {
    const off = world(() => [
      ': warning: layout did not converge within 5 attempts, hints: check if any states or queries are updating themselves',
    ]);
    await expect(read(off.compiler, '/Rules.typ', false)).resolves.toEqual({
      settled: false,
    });
    expect(off.asked).toEqual([['/Rules.typ', {diagnostics: 'unix'}]]);
    const on = world(() => ['/t.typ:1:2: warning: unknown font family: nope']);
    await expect(read(on.compiler, '/Rules.typ', false)).resolves.toEqual({
      settled: true,
    });
  });

  it('#45: forwards distinct variable-font warnings and preserves their hints', async () => {
    const warning = variableFontWarning('lantern variable');
    const otherFace = variableFontWarning('harbour variable');
    const sample = world(() => [
      `/Rules.typ:1:17: warning: ${warning}`,
      `/Rules.typ:9:17: warning: ${warning}`,
      `/Rules.typ:11:17: warning: ${otherFace}`,
      '/Rules.typ:13:17: warning: unknown font family: unused',
    ]);
    await expect(read(sample.compiler, '/Rules.typ', false)).resolves.toEqual({
      settled: true,
      fontWarnings: [warning, otherFace],
    });
    expect(sample.asked).toEqual([['/Rules.typ', {diagnostics: 'unix'}]]);
  });

  it('US-028 AC-14, AC-5: with decisions asked, the same world also reads them (one world, one compile)', async () => {
    const both = world(() => [], [dec(1, 'float')]);
    await expect(read(both.compiler, '/R.typ', true)).resolves.toEqual({
      settled: true,
      fitDecisions: [dec(1, 'float')],
    });
    expect(both.asked).toEqual([
      ['/R.typ', {diagnostics: 'unix'}],
      {selector: '<o2t-fit-decision>', field: 'value'},
    ]);
  });

  it('US-028 AC-14 (AC-5): a thrown world gives nothing and does not throw', async () => {
    const broken = {
      runWithWorld: async () => {
        throw new Error('no world');
      },
    };
    await expect(read(broken, '/R.typ', true)).resolves.toEqual({});
  });
});

class Job implements CompileJob {
  resolve!: (value: PreviewCompile) => void;
  readonly result = new Promise<PreviewCompile>((r) => (this.resolve = r));
  cancel(): void {}
}

describe('US-028 AC-14 (decision C) the preview counts the non-convergence', () => {
  const preview = async (settled: boolean | undefined) => {
    const jobs: Job[] = [];
    const ctl = createPreviewController({
      setTimer: () => 0,
      clearTimer: () => undefined,
      prepare: async () => ({
        ok: true,
        request: {file: 'Rules.typ', source: '= Rules', files: {}, fonts: []},
        warnings: 1,
      }),
      compile: () => {
        const job = new Job();
        jobs.push(job);
        return job;
      },
      onState: () => undefined,
    });
    ctl.setNote('Book/Rules.md');
    await new Promise<void>((r) => setTimeout(r, 0));
    jobs.at(-1)?.resolve({
      ok: true,
      pageCount: 3,
      pageSize: {width: 148, height: 210},
      document: 'doc',
      ...(settled === undefined ? {} : {settled}),
    } as PreviewCompile);
    await new Promise<void>((r) => setTimeout(r, 0));
    return {ctl, jobs};
  };

  it('US-028 AC-14 (decision C): a preview compile that did not settle adds one warning to the count, in one compile', async () => {
    const {ctl, jobs} = await preview(false);
    expect(statusLine(ctl.state)).toBe('Preview of: Rules · 2 warnings');
    expect(jobs).toHaveLength(1);
  });

  it('US-028 AC-14 (decision C): settled or unread adds none', async () => {
    expect(statusLine((await preview(true)).ctl.state)).toBe(
      'Preview of: Rules · 1 warning',
    );
    expect(statusLine((await preview(undefined)).ctl.state)).toBe(
      'Preview of: Rules · 1 warning',
    );
  });
});

// US-047 AC-4 — the "needs N %" sentence in an export with several compiles
// is taken from the compile that is exported, from the same record as its
// warning; a pinned picture keeps IMAGE_FIT_UNSETTLED unchanged.
// Source of truth: docs/user-stories/US-047-fit-feedback-and-lone-pictures.md.
// Red until US-047 is implemented (G2, 2026-12-03).
describe('US-047 AC-4 the needed scale in a settled export', () => {
  const withNeed = (n: number, d: string, need: number, want = d) => ({
    ...dec(n, d, 1, want, 1),
    need,
    min: 70,
  });
  const sentence = (need: number) =>
    `It needs ${need} % to fit there; minScale for this run is 70 %.`;

  it('US-047 AC-4: the sentence comes from the exported compile (need 40), not from an earlier one (need 30); once per picture', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [withNeed(1, 'move', 30)]},
      {settled: true, fitDecisions: [withNeed(1, 'move', 40)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(2);
    const text = report(host);
    expect(text.split(sentence(40)).length - 1).toBe(1);
    expect(text).not.toContain(sentence(30));
  });

  it('US-047 AC-4: a pinned picture that also moved: IMAGE_FIT_UNSETTLED unchanged, IMAGE_MOVED with the sentence', async () => {
    const host = new FakeHost();
    const pinned = [
      {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
      {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
    ];
    const {compiler} = scripted([
      ...pinned,
      {settled: true, fitDecisions: [withNeed(1, 'move', 45, 'full')]},
      // US-049 AC-1: the 1 unsettled image runs one single retry; it does
      // not settle → rejected (AC-9), the loop's result is exported.
      {settled: false, fitDecisions: [withNeed(1, 'move', 45, 'full')]},
    ]);
    await runExport(options(host, compiler));
    const text = report(host);
    const rows = text.split('\n');
    const unsettled = rows.filter((l) =>
      l.startsWith('| IMAGE_FIT_UNSETTLED | Image '),
    );
    expect(unsettled).toHaveLength(1);
    expect(unsettled[0]).not.toContain('It needs');
    const moved = rows.filter(
      (l) => l.includes('IMAGE_MOVED') && l.includes('Image "img1.png"'),
    );
    expect(moved).toHaveLength(1);
    expect(moved[0]).toContain(sentence(45));
  });
});

// US-047 AC-20 (amendment 2026-12-22, RPG Publisher #116, owner D2): the
// pinned decision of an earlier layout meets the needed scale of the exported
// one. The sentence “It needs N %” goes only with N under the min; the
// IMAGE_FIT_UNSETTLED row of the same picture is unchanged.
describe('US-047 AC-20 the needed scale in a pinned export', () => {
  const withNeed = (n: number, d: string, need: number, want = d) => ({
    ...dec(n, d, 1, want, 1),
    need,
    min: 60,
  });

  it('AC-20: a pinned move whose exported layout says need 183 (min 60) gives IMAGE_MOVED without the sentence; IMAGE_FIT_UNSETTLED is unchanged', async () => {
    const host = new FakeHost();
    const pinned = [
      {settled: false, fitDecisions: [dec(1, 'move')]},
      {settled: false, fitDecisions: [dec(1, 'move')]},
    ];
    const {compiler} = scripted([
      ...pinned,
      {settled: true, fitDecisions: [withNeed(1, 'move', 183, 'full')]},
      {settled: false, fitDecisions: [withNeed(1, 'move', 183, 'full')]},
    ]);
    await runExport(options(host, compiler));
    const rows = report(host).split('\n');
    const moved = rows.filter(
      (l) => l.includes('IMAGE_MOVED') && l.includes('Image "img1.png"'),
    );
    expect(moved).toHaveLength(1);
    expect(moved[0]).not.toContain('It needs');
    expect(moved[0]).not.toContain('minScale for this run');
    const unsettled = rows.filter((l) =>
      l.startsWith('| IMAGE_FIT_UNSETTLED | Image '),
    );
    expect(unsettled).toHaveLength(1);
    expect(unsettled[0]).not.toContain('It needs');
  });

  it('AC-20 (control): need 45 with min 60 in the same export keeps its sentence', async () => {
    const host = new FakeHost();
    const pinned = [
      {settled: false, fitDecisions: [dec(1, 'move')]},
      {settled: false, fitDecisions: [dec(1, 'move')]},
    ];
    const {compiler} = scripted([
      ...pinned,
      {settled: true, fitDecisions: [withNeed(1, 'move', 45, 'full')]},
      {settled: false, fitDecisions: [withNeed(1, 'move', 45, 'full')]},
    ]);
    await runExport(options(host, compiler));
    expect(report(host)).toContain(
      'It needs 45 % to fit there; minScale for this run is 60 %.',
    );
  });
});

describe('#46: diagnostic locations across image-fit compiles', () => {
  it('sends the separately converted line map to the fallback compile', async () => {
    const host = new FakeHost();
    const requests: CompileRequest[] = [];
    const {compiler} = scripted([]);
    compiler.compile = async (request) => {
      requests.push(request);
      return request.source === FALLBACK_TYP
        ? {ok: false, kind: 'typst', error: 'Typst error at Rules.typ:2:1'}
        : {
            ok: true,
            pdf: PDF(1),
            settled: false,
            fitDecisions: [dec(1, 'float')],
          };
    };
    const lineMap = [{typLine: 5, sourceLine: 12}];
    const fallbackMap = [{typLine: 2, sourceLine: 12}];
    const result = await runExport(
      options(host, compiler, {
        lineMap,
        fitCompileLimit: 1,
        fallback: async () => ({typ: FALLBACK_TYP, lineMap: fallbackMap}),
      }),
    );
    expect(result.status).toBe('compile-error');
    expect(requests.map(({source, markdown}) => ({source, markdown}))).toEqual([
      {source: TYP, markdown: {path: 'Sample/Rules.md', lines: lineMap}},
      {
        source: FALLBACK_TYP,
        markdown: {path: 'Sample/Rules.md', lines: fallbackMap},
      },
    ]);
  });
});

describe('#45: variable-font warnings in Book export', () => {
  it('reports the retained compile warning once and writes the PDF in strict mode', async () => {
    const host = new FakeHost();
    const warning = variableFontWarning('retained variable');
    const discarded = variableFontWarning('discarded variable');
    const {compiler, sources} = scripted([
      {
        settled: false,
        fitDecisions: [dec(1, 'full')],
        fontWarnings: [discarded, warning],
      },
      {
        settled: true,
        fitDecisions: [dec(1, 'full')],
        fontWarnings: [warning],
      },
    ]);
    const result = await runExport(
      options(host, compiler, {
        settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true},
      }),
    );
    expect(result.status).toBe('exported');
    expect(sources).toHaveLength(2);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(2));
    const text = report(host);
    expect(text).toContain(warning);
    expect(text.split(warning)).toHaveLength(2);
    expect(text).not.toContain(discarded);
    expect(host.notices).toContainEqual(
      expect.stringContaining('1 warning (see export-warnings.md)'),
    );
  });
});
