// US-049 AC-1 to AC-3, AC-5, AC-6, AC-8, AC-9, AC-11, AC-12 — the plugin
// side of retrying unsettled images: after a settled pinned compile with
// unsettled images, the export loop (src/plugin/run-export.ts `compileSettled`)
// runs up to min(unsettled, 8) single retries in document order plus one
// neighbouring-pair retry when no single is keepable, keeping a retry only
// when it settles with fewer unsettled images (tie-break fewer pages). Fake
// host and fake compiler as in tests/plugin/us-028-settle-export.test.ts.
// The pure step list and keep rule are red in
// tests/unit/us-049-retry-unsettled.test.ts; the AC-14 composed cases land
// end-to-end with the code tickets (G3/G4), as US-048 did.
// Source of truth: docs/user-stories/US-049-retry-unsettled-images.md.
// Red until US-049 is implemented (G2, 2026-12-04).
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
const HINTS = '#let o2t-fit-hints = (:)\n#let o2t-fit-pinned = false';
const TYP = `#set page()\n${HINTS}\n#let fit-flow() = none\nBody.\n`;
const FALLBACK_TYP = '#set page()\nBody at 100.\n';

/** A decision as the helper writes it (US-028 AC-17). */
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

type Scripted = {settled?: boolean; fitDecisions?: unknown[]};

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
      return {typ: FALLBACK_TYP, warnings: [] as Warning[], uses: []};
    },
  };
};

/** Compiles 1 and 2 seeded and unchanged, so compile 3 is pinned. */
const toPinned = (): Scripted[] => [
  {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
  {settled: false, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
];

/** The hint line of `key` as withFitHints writes it, e.g. `"o2t-fit-1": (d: "full", r: 1.0)`. */
const hintLine = (key: string, d: string, r: number): string =>
  `"${key}": (d: "${d}", r: ${Number.isInteger(r) ? r.toFixed(1) : String(r)})`;

const compileStepsSeen = (host: FakeHost) =>
  host.notices.filter((n) => n.startsWith('Compiling'));

describe('US-049 AC-1, AC-2, AC-5, AC-11 the retry loop runs after a settled pinned compile', () => {
  it('US-049 AC-1, AC-2, AC-5, AC-11: 2 unsettled → 2 single retries (document order) + 1 pair retry; the singles pin one image to its want with the others seeded; the notices continue the loop’s sequence', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      // the settled pinned result: both images want full
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // single retry pinning o2t-fit-1: settles, the pin does not take,
      // still 2 unsettled → rejected (fixed at G4 #217 per SCAR-007/024: the
      // answer once showed o2t-fit-1 taking the pin, i.e. 1 unsettled, which
      // AC-3 keeps — the same input as the kept single of the AC-3 test)
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // single retry pinning o2t-fit-2: settles, the pin does not take,
      // still 2 unsettled → rejected
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // pair retry pinning both: settles with 1 unsettled → kept
      {
        settled: true,
        fitDecisions: [
          dec(1, 'full', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
    ]);
    const result = await runExport(options(host, compiler));
    expect(result).toEqual({status: 'exported'});
    expect(sources).toHaveLength(6);
    // single 1 pins o2t-fit-1 to full; o2t-fit-2 keeps the result's decision
    expect(sources[3]).toContain(hintLine('o2t-fit-1', 'full', 1));
    expect(sources[3]).toContain(hintLine('o2t-fit-2', 'float', 1));
    expect(sources[3]).toContain('#let o2t-fit-pinned = true');
    // single 2 pins o2t-fit-2 to full; o2t-fit-1 keeps the result's decision
    expect(sources[4]).toContain(hintLine('o2t-fit-2', 'full', 1));
    expect(sources[4]).toContain(hintLine('o2t-fit-1', 'move', 1));
    // the pair pins both
    expect(sources[5]).toContain(hintLine('o2t-fit-1', 'full', 1));
    expect(sources[5]).toContain(hintLine('o2t-fit-2', 'full', 1));
    // AC-11: the retries continue the loop's notice sequence
    expect(compileStepsSeen(host)).toEqual([
      'Compiling',
      'Compiling (2 of up to 30)',
      'Compiling (3 of up to 30)',
      'Compiling (4 of up to 30)',
      'Compiling (5 of up to 30)',
      'Compiling (6 of up to 30)',
    ]);
    // AC-12: the kept (pair) result's .typ and PDF are written
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[5]);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(6));
    // AC-7: the report shows the kept result's own warnings only (1 unsettled)
    const rows = report(host)
      .split('\n')
      .filter((l) => l.startsWith('| IMAGE_FIT_UNSETTLED | Image '));
    expect(rows).toHaveLength(1);
    expect(report(host)).toContain('| IMAGE_FIT_UNSETTLED | 1 |');
  });

  it('US-049 AC-3, AC-7, AC-12: a single retry that settles with fewer unsettled is kept at once; the later singles and the pair never run', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // single pinning o2t-fit-1: settles with 1 unsettled → kept
      {
        settled: true,
        fitDecisions: [
          dec(1, 'full', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(4);
    expect(compileStepsSeen(host)).toEqual([
      'Compiling',
      'Compiling (2 of up to 30)',
      'Compiling (3 of up to 30)',
      'Compiling (4 of up to 30)',
    ]);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[3]);
    expect(host.bytes.get('/out/run1/Rules.pdf')).toEqual(PDF(4));
    const rows = report(host)
      .split('\n')
      .filter((l) => l.startsWith('| IMAGE_FIT_UNSETTLED | Image '));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('img2.png');
  });

  it('US-049 AC-9: a retry that does not settle is rejected and the next retry still runs', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // single pinning o2t-fit-1: does not settle → rejected
      {
        settled: false,
        fitDecisions: [
          dec(1, 'full', 1, 'full', 1),
          dec(2, 'float', 1, 'full', 1),
        ],
      },
      // single pinning o2t-fit-2: settles with 1 unsettled → kept
      {
        settled: true,
        fitDecisions: [
          dec(1, 'move', 1, 'full', 1),
          dec(2, 'full', 1, 'full', 1),
        ],
      },
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(5);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[4]);
    expect(report(host)).toContain('| IMAGE_FIT_UNSETTLED | 1 |');
  });

  it('US-049 AC-6: 12 unsettled → exactly 8 single retries (first 8 in document order) + 1 pair (9 extra compiles); the remaining 4 are never pinned alone', async () => {
    const host = new FakeHost();
    const twelve = Array.from({length: 12}, (_, i) =>
      dec(i + 1, 'move', 1, 'full', 1),
    );
    const rejected = {settled: true, fitDecisions: twelve};
    const {compiler, sources} = scripted([
      // loop: two seeded compiles that change, so compile 3 is pinned
      {settled: false, fitDecisions: twelve},
      {settled: false, fitDecisions: twelve},
      {settled: true, fitDecisions: twelve},
      ...Array.from({length: 9}, () => rejected),
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(12);
    for (let i = 0; i < 8; i++) {
      const full = sources[3 + i]?.match(/d: "full"/g) ?? [];
      expect(full, `single ${i + 1} pins exactly one image`).toHaveLength(1);
      expect(sources[3 + i]).toContain(hintLine(`o2t-fit-${i + 1}`, 'full', 1));
    }
    // the pair pins o2t-fit-1 and o2t-fit-2 together
    expect(sources[11]?.match(/d: "full"/g)).toHaveLength(2);
    expect(sources[11]).toContain(hintLine('o2t-fit-1', 'full', 1));
    expect(sources[11]).toContain(hintLine('o2t-fit-2', 'full', 1));
    // no retry was keepable → the original settled pinned result is exported
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[2]);
    expect(report(host)).toContain('| IMAGE_FIT_UNSETTLED | 12 |');
  });
});

describe('US-049 AC-1, AC-8 guards (green today): no retries where the trigger does not fire', () => {
  it('US-049 AC-1 guard: a settled pinned compile with zero unsettled runs no retries — the output is exactly as today', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...toPinned(),
      {settled: true, fitDecisions: [dec(1, 'move'), dec(2, 'float')]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(3);
    expect(host.text.get('/out/run1/Rules.typ')).toBe(sources[2]);
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
    expect(compileStepsSeen(host)).toHaveLength(3);
  });

  it('US-049 AC-1 guard: a settled seeded result runs no retries, even with a record whose want differs', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: true, fitDecisions: [dec(1, 'move', 1, 'full', 1)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(1);
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });

  it('US-049 AC-1, AC-8 guard: after the AC-16 fallback (IMAGE_FIT_OFF) no retries run', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {settled: false, fitDecisions: [dec(1, 'float')]},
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
    expect(report(host)).toContain('IMAGE_FIT_OFF');
    expect(report(host)).not.toContain('IMAGE_FIT_UNSETTLED');
  });
});
