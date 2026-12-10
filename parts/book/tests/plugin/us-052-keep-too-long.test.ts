// US-052 AC-5, AC-9 — the plugin side of keep-together: when a compile
// reports a kept region that crossed a page/spread boundary (`keepTooLong`
// lines, read from the compiled result like the fit decisions), the export
// warns KEEP_TOO_LONG at the opener's line and re-compiles with that region's
// keep rule dropped (`withKeepDropped`, parallel to `withFitHints` of US-049);
// the exported result is the re-compile's. Preview parity: the preview
// request's typ is the export's final typ. Fake host and scripted compiler as
// in tests/plugin/us-049-retry-export.test.ts.
// Source of truth: docs/user-stories/US-052-keep-together.md.
// Test plan: docs/drafts/US-052-test-plan.md. Red until US-052 is implemented
// (G2, 2026-12-06). One-entry lists changed to `(3,)` by US-053 AC-7 (G2,
// 2026-12-08): `(3)` is a Typst integer and the re-compile failed.
import {describe, expect, it} from 'vitest';
import type {CompileRequest, CompileResult} from '../../src/core/compile';
import type {Warning} from '../../src/core/emit';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {stepHeading, type ExportProgress} from '../../src/core/export-progress';

const PDF = (n: number) => new Uint8Array([37, 80, 68, 70, n]);
const TYP =
  '#set page()\n#let o2t-keep-dropped = ()\nBody with a kept region.\n';

type Scripted = {keepSpans?: unknown[]};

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

/** A compiler that answers compile `i` with `script[i]` and records the sources. */
function scripted(script: Scripted[]) {
  const sources: string[] = [];
  const compiler: TypstCompiler = {
    fontInfo: () => Promise.resolve([]),
    compile: async (request: CompileRequest): Promise<CompileResult> => {
      sources.push(request.source);
      const answer = script[sources.length - 1] ?? {};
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
    progress: compileSteps(host),
    ...more,
  } as RunExportOptions;
}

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

describe('US-052 AC-5 too-long keep: warn + re-compile with the keep dropped', () => {
  it('US-052 AC-5: compile 1 reports keepTooLong [3] → KEEP_TOO_LONG at line 3, re-compile drops the keep, its result is exported', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {keepSpans: [{line: 3, spread: false, start: 1, end: 2}]},
      {},
    ]);
    await runExport(options(host, compiler, {facingPages: false}));
    expect(sources).toHaveLength(2);
    expect(sources[1]).not.toBe(sources[0]);
    expect(sources[1]).toContain('#let o2t-keep-dropped = (3,)');
    expect(report(host)).toContain('KEEP_TOO_LONG');
    expect(report(host)).toContain('line 3');
  });

  it('US-052 AC-5 guard: a kept region that fits → one compile only, no KEEP_TOO_LONG', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([{}]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(1);
    expect(report(host)).not.toContain('KEEP_TOO_LONG');
  });
});

describe('US-052 AC-9 preview parity', () => {
  it('US-052 AC-9: the written .typ is the final (re-compiled) source, which the preview builds from', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {keepSpans: [{line: 3, spread: false, start: 1, end: 2}]},
      {},
    ]);
    await runExport(options(host, compiler, {facingPages: false}));
    const written = host.text.get('/out/run1/Rules.typ');
    expect(written).toBe(sources[sources.length - 1]);
    expect(written).toContain('#let o2t-keep-dropped = (3,)');
  });
});
