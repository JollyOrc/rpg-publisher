// US-053 AC-20 to AC-22 (amendment 2026-12-22, RPG Publisher #116) in the
// plugin: the last check that follows the keep passes in `runExport`. A
// scripted compiler as in tests/plugin/us-053-keep-passes.test.ts, with one
// addition: it also checks, for every compile, the break list of the source it
// is asked to compile, so an export that asks for another source fails at that
// compile and not three assertions later.
//
// SCAR-028: the records are constructed from the numbers of the story
// (AC-22: A5 print, top 65.20, bottom 532.91, text size 10 pt; the pre record
// of page 44 at y 357.5, the box of 292.5 pt, and so on). Their fields and
// their relations are the ones of real records: the file
// tests/integration/us-053-keep-last-check-pdf.test.ts reads a real compile's
// records and checks the same fields and the same relations (test "the
// constructed records have the shape of real ones"). The states they
// construct (a pinned break that the fit test calls unneeded; a removal that
// makes its region cross) are the ones the real book of that file reaches
// end to end.
//
// Red until #116 is implemented: every test that expects the check's compile
// fails with an AssertionError. "(control)" tests describe what must stay as
// it is: they pass today and must stay green. Invented data only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md
// AC-20 to AC-22.
import {describe, expect, it} from 'vitest';
import type {CompileRequest, CompileResult} from '../../src/core/compile';
import {withKeepBreakBefore} from '../../src/core/compile';
import type {Warning} from '../../src/core/emit';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {
  KEEP_TOP,
  columnRecord,
  keepRecord,
  pairRecord,
  recordProblems,
  type RecordedSpan,
} from '../support/keep-books';

const PDF = (n: number) => new Uint8Array([37, 80, 68, 70, n]);
const TYP =
  '#set page()\n#let o2t-keep-dropped = ()\n#let o2t-keep-break-before = ()\nBody with kept regions.\n';

const TOP = KEEP_TOP;

type Span = RecordedSpan;

/**
 * A record of the shape of a real one (see the header): the constructor is
 * `keepRecord` of tests/support/keep-books.ts, which the integration test
 * "the constructed records have the shape of real ones" also reads.
 */
const rec = keepRecord;

/** The AC-22 "removed" region (line 21), with its break: stands on page 46. */
const withBreak21 = rec(21, 46, TOP, 46, 357.7, {page: 44, y: 357.5});
/** The same region without its break: from the foot of page 44 to page 45. */
const withoutBreak21 = rec(21, 44, 369.5, 45, 194.29, {page: 44, y: 369.5});
/** The region crossing a spread: what the passes see in the first compile. */
const crossing21 = rec(21, 43, 400, 44, 100);
/** AC-22 "put back": pre on page 40 at y 400, box 560 pt: unneeded by the test. */
const putBackWith = rec(21, 42, TOP, 43, 157.5, {page: 40, y: 400});
/** … and without its break the region splits over pages 40 to 42. */
const putBackWithout = rec(21, 40, 412, 42, 150, {page: 40, y: 412});

type Answer =
  | {spans: Span[]; breaks: number[]}
  | {ok: false; kind: 'typst'; error: string; breaks: number[]};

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

const BREAKS = /#let o2t-keep-break-before = \(([^)]*)\)/;
const breaksOf = (source: string): number[] =>
  (BREAKS.exec(source)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);

/** The records that `scripted` served although no real compile gives them. */
const UNREAL: string[] = [];

/**
 * A compiler answering compile `i` with `script[i]` and checking that the
 * source of compile `i` has the break list `script[i].breaks`. A compile past
 * the script is an error of the export under test: it is recorded and fails
 * with a Typst error, so the test sees it as `sources.length` too large.
 */
function scripted(script: Answer[], {deliberate = false} = {}) {
  const sources: string[] = [];
  const wrong: string[] = [];
  const compiler: TypstCompiler = {
    fontInfo: () => Promise.resolve([]),
    compile: async (request: CompileRequest): Promise<CompileResult> => {
      const i = sources.length;
      sources.push(request.source);
      const answer = script[i];
      if (answer === undefined) {
        wrong.push(`compile ${i}: not in the script`);
        return {ok: false, kind: 'typst', error: 'not in the script'};
      }
      const got = breaksOf(request.source);
      if (JSON.stringify(got) !== JSON.stringify(answer.breaks)) {
        wrong.push(
          `compile ${i}: breaks (${got.join(', ')}), the script expects (${answer.breaks.join(', ')})`,
        );
      }
      // SCAR-020, SCAR-028: a record that no real compile could give is a
      // defect of the test (the last test of this file reports them); only a
      // test that feeds records on purpose that do not fit its export says so.
      if (!deliberate && !('ok' in answer)) {
        for (const span of answer.spans) {
          for (const problem of recordProblems(span, got.includes(span.line))) {
            UNREAL.push(`compile ${i}, line ${span.line}: ${problem}`);
          }
        }
      }
      if ('ok' in answer) {
        const failed = {...answer};
        delete (failed as {breaks?: unknown}).breaks;
        return failed as CompileResult;
      }
      return {
        ok: true,
        pdf: PDF(i + 1),
        keepSpans: answer.spans,
      } as CompileResult;
    },
    dispose: () => undefined,
  };
  return {compiler, sources, wrong};
}

function options(
  host: FakeHost,
  compiler: TypstCompiler,
  facingPages = true,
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
    facingPages,
  } as RunExportOptions;
}

const report = (host: FakeHost) =>
  host.text.get('/out/run1/export-warnings.md') ?? '';
/** The KEEP rows of the report's detail table: code and message. */
const keepRows = (host: FakeHost): string[] =>
  [...report(host).matchAll(/^\| (KEEP_[A-Z_]+) \| ([A-Z][^|]*?) \|/gm)].map(
    (m) => `${m[1]}: ${m[2]!.trim()}`,
  );
const emptyRow = (line: number, start: number): string =>
  `KEEP_PAGE_EMPTY: The keep-together region from line ${line} starts on PDF page ${start}, the next left-hand page; page ${start - 1} before it holds no text`;
const written = (host: FakeHost) => host.text.get('/out/run1/Rules.typ');
const pdf = (host: FakeHost) => host.bytes.get('/out/run1/Rules.pdf');

/**
 * The compiles the passes make for one region (line 21) that ends pinned with
 * an unneeded break (AC-22 "removed"): crossing; its break, unneeded and taken
 * out; crossing again without it (the fit test was wrong), put back and pinned;
 * its break again, unneeded and left alone by the passes. Four compiles.
 */
const pinned21: Answer[] = [
  {breaks: [], spans: [crossing21]},
  {breaks: [21], spans: [withBreak21]},
  {breaks: [], spans: [crossing21]},
  {breaks: [21], spans: [withBreak21]},
];

describe('US-053 AC-20, AC-22 (removed): a pinned break that the fit test calls unneeded', () => {
  it('(control) the passes alone: four compiles, and the break stays pinned (the passes never test it again)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(pinned21);
    await runExport(options(host, compiler));
    // The only compile outside the script is the last check's own (a fifth):
    // the passes themselves make four. (G4 #116: the control said `[]`, which
    // no export that implements AC-20 can give for this very input.)
    expect(wrong).toEqual(['compile 4: not in the script']);
    expect(sources.slice(0, 4)).toHaveLength(4);
    expect(breaksOf(sources[3] as string)).toEqual([21]);
  });

  it('AC-20 items 1 to 3: the last check takes it out and compiles once more from the same source with the break list shortened; that compile is the result (5 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...pinned21,
      {breaks: [], spans: [withoutBreak21]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(5);
    expect(sources[4]).toBe(withKeepBreakBefore(sources[3] as string, []));
    expect(written(host)).toBe(sources[4]);
    expect(pdf(host)).toEqual(PDF(5));
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
  });

  it('AC-20 item 7 (SCAR-021): the written layout holds no standing break that the fit test calls unneeded, and the last compile’s records are the result’s', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...pinned21,
      {breaks: [], spans: [withoutBreak21]},
    ]);
    await runExport(options(host, compiler));
    expect(breaksOf(written(host) as string)).toEqual([]);
    // The check did not loop: a sixth compile would be a second check.
    expect(sources).toHaveLength(5);
  });

  it('AC-20 item 5: after a failed re-compile of the passes the check is skipped (KEEP_RECOMPILE_FAILED once, no extra compile) — control', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [crossing21]},
      {breaks: [21], spans: [withBreak21]},
      {
        breaks: [],
        ok: false,
        kind: 'typst',
        error: 'the second pass failed',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(report(host).match(/KEEP_RECOMPILE_FAILED/g)).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('AC-20 item 5: a compile that fails inside the check keeps the layout from before it and warns KEEP_RECOMPILE_FAILED with Typst’s message (rule 8)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...pinned21,
      {
        breaks: [],
        ok: false,
        kind: 'typst',
        error: 'the check compile failed',
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(5);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(report(host)).toContain('KEEP_RECOMPILE_FAILED');
    expect(report(host)).toContain('the check compile failed');
    // One warning: one row in the count table and one in the details (G4
    // #116: the test said 1 for both together; the passes-failed control
    // above counts the same warning twice for the same reason).
    expect(report(host)).toContain('| KEEP_RECOMPILE_FAILED | 1 |');
    expect(
      report(host).match(/^\| KEEP_RECOMPILE_FAILED \| A keep-together/gm),
    ).toHaveLength(1);
  });
});

describe('US-053 AC-20 item 4, AC-22 (put back): the region crosses without its break', () => {
  const pinnedPutBack: Answer[] = [
    {breaks: [], spans: [rec(21, 41, 300, 42, 100)]},
    {breaks: [21], spans: [putBackWith]},
    {breaks: [], spans: [putBackWithout]},
    {breaks: [21], spans: [putBackWith]},
  ];

  it('AC-20 item 4, AC-22: the break goes back, the export compiles once more with exactly that break, and that compile is the result (6 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...pinnedPutBack,
      {breaks: [], spans: [putBackWithout]},
      {breaks: [21], spans: [putBackWith]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(sources[5]).toBe(withKeepBreakBefore(sources[3] as string, [21]));
    expect(written(host)).toBe(sources[5]);
    expect(pdf(host)).toEqual(PDF(6));
    expect(keepRows(host)).toEqual([emptyRow(21, 42)]);
  });

  it('AC-20 item 4: when the compile with the break back has a region newly crossing, the layout from before the last check stands, every break as the passes left it; only the empty page is reported (item 8)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...pinnedPutBack,
      {breaks: [], spans: [putBackWithout]},
      // with the break back another region (line 30) now crosses
      {
        breaks: [21],
        spans: [putBackWith, rec(30, 45, 400, 46, 100, {page: 45, y: 400})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(keepRows(host)).toEqual([emptyRow(21, 42)]);
  });

  it('AC-20 item 4: when the compile with the break back has a region too long (crossing with its break), the layout from before stands', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...pinnedPutBack,
      {breaks: [], spans: [putBackWithout]},
      {breaks: [21], spans: [rec(21, 42, TOP, 44, 150, {page: 40, y: 400})]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[3]);
    expect(keepRows(host)).toEqual([emptyRow(21, 42)]);
  });
});

describe('US-053 AC-20 items 4, 8 (#116 reopened): a removed break pushes another region across', () => {
  /** Line 30, no break: fits while line 21 has its break, crosses (67 to 68) without it. */
  const quiet30 = rec(30, 66, 300, 67, 200, {page: 66, y: 300});
  const pushed30 = rec(30, 67, 430, 68, 150, {page: 67, y: 430});
  const with30 = rec(30, 68, TOP, 68, 400, {page: 67, y: 430});
  const passes: Answer[] = pinned21.map((a) =>
    'ok' in a ? a : {...a, spans: [...a.spans, quiet30]},
  );
  const without: Answer = {breaks: [], spans: [withoutBreak21, pushed30]};

  it('item 4: that region gets its own break in the check’s second compile, which is the result (6 compiles, no warning)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      without,
      {breaks: [30], spans: [withoutBreak21, with30]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[5]);
    expect(pdf(host)).toEqual(PDF(6));
    expect(keepRows(host)).toEqual([]);
  });

  it('item 4: one break goes back and another is added in the same second compile', async () => {
    const host = new FakeHost();
    const back = rec(21, 43, 400, 44, 100);
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {breaks: [], spans: [back, pushed30]},
      {breaks: [21, 30], spans: [withBreak21, with30]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(breaksOf(written(host) as string)).toEqual([21, 30]);
    expect(keepRows(host)).toEqual([emptyRow(21, 46)]);
  });

  it('items 4, 8: the second compile pushes a third region across: the layout from before stands, no third compile, the empty page is reported', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      without,
      {
        breaks: [30],
        spans: [
          withoutBreak21,
          with30,
          rec(40, 71, 430, 72, 150, {page: 71, y: 430}),
        ],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(6);
    expect(written(host)).toBe(sources[3]);
    expect(pdf(host)).toEqual(PDF(4));
    expect(keepRows(host)).toEqual([emptyRow(21, 46)]);
  });

  it('items 5, 8: the second compile fails: the layout from before stands with its two warnings', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      ...passes,
      without,
      {breaks: [30], ok: false, kind: 'typst', error: 'second failed'},
    ]);
    await runExport(options(host, compiler));
    expect(written(host)).toBe(sources[3]);
    expect(keepRows(host)).toHaveLength(2);
    expect(keepRows(host)).toContain(emptyRow(21, 46));
    expect(report(host)).toContain('second failed');
  });

  it('item 8: the break added in the second compile leaves a page empty itself: that page is reported, the filled one is not', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {
        breaks: [],
        spans: [withoutBreak21, rec(30, 66, 300, 68, 150, {page: 66, y: 300})],
      },
      {
        breaks: [30],
        spans: [withoutBreak21, rec(30, 68, TOP, 69, 383, {page: 66, y: 300})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(written(host)).toBe(sources[5]);
    expect(keepRows(host)).toEqual([emptyRow(30, 68)]);
  });

  it('item 8: after a failed re-compile of the passes only KEEP_RECOMPILE_FAILED is warned, no empty page', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {breaks: [], spans: [crossing21, quiet30]},
      {
        breaks: [21],
        spans: [rec(21, 46, TOP, 47, 237.5, {page: 44, y: 357.5}), pushed30],
      },
      {breaks: [21, 30], ok: false, kind: 'typst', error: 'pass failed'},
    ]);
    await runExport(options(host, compiler));
    expect(written(host)).toBe(sources[1]);
    expect(report(host)).toContain('pass failed');
    expect(report(host)).not.toContain('KEEP_PAGE_EMPTY');
  });

  it('item 8: a needed break that leaves a page empty is reported too, one that starts on the very next page is not', async () => {
    // A box of 640 pt after text ending on page 44 at y 357.5: needed (room 631).
    for (const [region, rows] of [
      [rec(21, 46, TOP, 47, 237.5, {page: 44, y: 357.5}), [emptyRow(21, 46)]],
      [rec(21, 44, TOP, 44, 300, {page: 43, y: 400}), []],
    ] as const) {
      const host = new FakeHost();
      const {compiler, sources, wrong} = scripted([
        {breaks: [], spans: [crossing21]},
        {breaks: [21], spans: [region]},
      ]);
      await runExport(options(host, compiler));
      expect(wrong).toEqual([]);
      expect(sources).toHaveLength(2);
      expect(keepRows(host)).toEqual(rows);
    }
  });
});

describe('US-053 AC-22 (two in a row): lines 21 and 30', () => {
  const at = (line: number, shift: number) => ({
    unneeded: rec(line, 46 + shift, TOP, 46 + shift, 357.7, {
      page: 44 + shift,
      y: 357.5,
    }),
    crosses: rec(line, 43 + shift, 400, 44 + shift, 100),
    fits: rec(line, 44 + shift, 369.5, 45 + shift, 194.29, {
      page: 44 + shift,
      y: 369.5,
    }),
  });
  const a = at(21, 0);
  const b = at(30, 8);
  // Both pinned and unneeded after the passes: 21 first, then 30, one change
  // at a time (the passes' own rule): six compiles.
  const passes: Answer[] = [
    {breaks: [], spans: [a.crosses, b.crosses]},
    {breaks: [21, 30], spans: [a.unneeded, b.unneeded]},
    {breaks: [30], spans: [a.crosses, b.unneeded]},
    {breaks: [21, 30], spans: [a.unneeded, b.unneeded]},
    {breaks: [21], spans: [a.unneeded, b.crosses]},
    {breaks: [21, 30], spans: [a.unneeded, b.unneeded]},
  ];

  it('(control) the passes alone leave both breaks standing and pinned after six compiles', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(passes);
    await runExport(options(host, compiler));
    // As above: the seventh compile is the last check's own (G4 #116).
    expect(wrong).toEqual(['compile 6: not in the script']);
    expect(sources.slice(0, 6)).toHaveLength(6);
    expect(breaksOf(sources[5] as string)).toEqual([21, 30]);
  });

  it('AC-22: both are taken out by the check in one compile (the one-change rule belongs to the passes): 7 compiles', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {breaks: [], spans: [a.fits, b.fits]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(7);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });

  it('AC-22: if the second then crosses, only its break goes back: 8 compiles, the written break list is (30,)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...passes,
      {breaks: [], spans: [a.fits, b.crosses]},
      {breaks: [30], spans: [a.fits, b.unneeded]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(8);
    expect(breaksOf(written(host) as string)).toEqual([30]);
    expect(pdf(host)).toEqual(PDF(8));
  });
});

describe('US-053 AC-20 item 1: the fit test, its boundary, and the breaks that are needed', () => {
  // y0 = pre.y + 12; room = 532.91 − y0 + 467.71 (pre on a left page);
  // h + 12 ≤ room is unneeded. Pre page 44 at y 357.5: room 631.13.
  const boundary = (h: number): Answer[] => {
    const region = rec(21, 46, TOP, 46, TOP + h, {page: 44, y: 357.5});
    return [
      {breaks: [], spans: [crossing21]},
      {breaks: [21], spans: [region]},
    ];
  };
  const unneededH = 631.13 - 12 - 0.5;
  const neededH = 631.13 - 12 + 0.5;

  it('(control) the AC-22 example “left alone”: pre page 65 at y 486.57, region 118.01 pt on page 66 — needed; the break stays and no compile is made for it (2 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [rec(21, 65, 400, 66, 100)]},
      {
        breaks: [21],
        spans: [rec(21, 66, TOP, 66, TOP + 118.01, {page: 65, y: 486.57})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('(control) a region 0.5 pt over the test’s limit is needed: the break stays, no compile is made for it', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted(boundary(neededH));
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
  });

  it('a region 0.5 pt under the test’s limit is unneeded: with the passes’ own removal (compile 3) it is out, and the result fits (3 compiles)', async () => {
    // Unpinned: the passes take it out themselves — control for the fit test
    // the check uses; the check adds nothing here (nothing is left to take).
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      ...boundary(unneededH),
      {breaks: [], spans: [withoutBreak21]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });

  it('AC-20 item 1: the same 0.5 pt under the limit, pinned, is taken out by the check (5 compiles); 0.5 pt over, pinned, stays (4 compiles)', async () => {
    const under = scripted([
      {breaks: [], spans: [crossing21]},
      {
        breaks: [21],
        spans: [rec(21, 46, TOP, 46, TOP + unneededH, {page: 44, y: 357.5})],
      },
      {breaks: [], spans: [crossing21]},
      {
        breaks: [21],
        spans: [rec(21, 46, TOP, 46, TOP + unneededH, {page: 44, y: 357.5})],
      },
      {breaks: [], spans: [withoutBreak21]},
    ]);
    const host = new FakeHost();
    await runExport(options(host, under.compiler));
    expect(under.wrong).toEqual([]);
    expect(under.sources).toHaveLength(5);
    const over = scripted([
      {breaks: [], spans: [crossing21]},
      {
        breaks: [21],
        spans: [rec(21, 46, TOP, 46, TOP + neededH, {page: 44, y: 357.5})],
      },
    ]);
    const host2 = new FakeHost();
    await runExport(options(host2, over.compiler));
    expect(over.wrong).toEqual([]);
    expect(over.sources).toHaveLength(2);
  });
});

describe('US-053 AC-20 item 6: not touched', () => {
  // A pair and a column region stand on one page in either mode (no spread).
  it('(control) a pair (RPG Publisher US-017: no pre record, `previous`) is never called unneeded: its break stays and no compile is added', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {
        breaks: [],
        spans: [pairRecord(21, 43, 400, 44, 100)],
      },
      {breaks: [21], spans: [pairRecord(21, 44, 369.5, 44, 520)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });

  it('(control) a column region (no pre record) is never called unneeded: no compile is added', async () => {
    const host = new FakeHost();
    const {compiler, sources} = scripted([
      {breaks: [], spans: [columnRecord(21, 44, 369.5, 44, 520)]},
    ]);
    await runExport(options(host, compiler));
    expect(sources).toHaveLength(1);
  });

  it('(control) a region dropped as too long has no break: the last check leaves it alone (3 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [rec(21, 43, 400, 44, 100)]},
      {breaks: [21], spans: [rec(21, 44, TOP, 46, 100, {page: 43, y: 400})]},
      {breaks: [], spans: [rec(21, 44, 369.5, 46, 100, {page: 44, y: 369.5})]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(3);
    expect(report(host)).toContain('KEEP_TOO_LONG');
  });

  it('(control) without facing pages the break lists stay empty and the check makes no compile, whatever the records say', async () => {
    const host = new FakeHost();
    // Deliberately a facing-pages record in an export without them (what the
    // test is about); recordProblems would call it unreal.
    const {compiler, sources} = scripted(
      [{breaks: [], spans: [{...withBreak21, spread: false}]}],
      {deliberate: true},
    );
    await runExport(options(host, compiler, false));
    expect(sources).toHaveLength(1);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });
});

describe('US-053 AC-21 (SCAR-019): another text area and text size — the fit test reads them from the record', () => {
  // A4 with 20 mm margins and 11 pt text: area 728.5 pt. A box of 700 pt after
  // text ending at y 300 on page 44 is unneeded here (room 1200.5 pt, needs
  // 713.2) and would be needed with the A5 numbers of AC-22 (room 688.6 pt,
  // needs 712); `keepBreakUnneeded` must take the numbers from the record.
  const A4 = {em: 11, top: 56.69, bottom: 785.2};
  const a4 = (
    line: number,
    start: number,
    startY: number,
    end: number,
    endY: number,
    pre?: {page: number; y: number},
  ) => keepRecord(line, start, startY, end, endY, pre, {}, A4);
  // A tiny page (top 40, bottom 380, area 340, 9 pt text): a box of 100 pt
  // after text ending at y 360 on page 43 is needed here (room 9.2 pt, needs
  // 110.8) and unneeded with the A5 numbers (room 160.9 pt, needs 112).
  const SMALL = {em: 9, top: 40, bottom: 380};
  const small = (
    line: number,
    start: number,
    startY: number,
    end: number,
    endY: number,
    pre?: {page: number; y: number},
  ) => keepRecord(line, start, startY, end, endY, pre, {}, SMALL);

  it('a pinned break that is unneeded by the A4 numbers (and needed by the A5 ones) is taken out by the check (5 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [a4(21, 43, 400, 44, 100)]},
      {
        breaks: [21],
        spans: [a4(21, 46, 56.69, 46, 756.69, {page: 44, y: 300})],
      },
      {breaks: [], spans: [a4(21, 43, 400, 44, 100)]},
      {
        breaks: [21],
        spans: [a4(21, 46, 56.69, 46, 756.69, {page: 44, y: 300})],
      },
      {breaks: [], spans: [a4(21, 44, 300, 45, 271.5)]},
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(5);
    expect(breaksOf(written(host) as string)).toEqual([]);
  });

  it('(control) a break that is needed by the small page’s numbers (and would be unneeded by the A5 ones) stays: the passes and the check make no compile for it (2 compiles)', async () => {
    const host = new FakeHost();
    const {compiler, sources, wrong} = scripted([
      {breaks: [], spans: [small(21, 43, 300, 44, 60)]},
      {
        breaks: [21],
        spans: [small(21, 44, 40, 44, 140, {page: 43, y: 360})],
      },
    ]);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(2);
    expect(breaksOf(written(host) as string)).toEqual([21]);
  });
});

describe('US-053 AC-20 item 1, AC-7 limit: a break never reached', () => {
  const placed = (
    line: number,
    start: number,
    startY: number,
    end: number,
    endY: number,
    pre?: {page: number; y: number},
  ) => rec(line, start, startY, end, endY, pre);

  it('the passes’ limit of 10 does not use up the check: 11 compiles, then the check’s 12th, which is the result; KEEP_NOT_SETTLED still names only the regions newly crossing', async () => {
    // As the AC-7b “unneeded break left at the limit” test of
    // us-053-keep-passes.test.ts: region 5's break is needed until the last
    // compile of the passes (the 11th), where it is unneeded; every compile
    // moves a new region (lines 20, 21, …) across a spread.
    const host = new FakeHost();
    const script: Answer[] = Array.from({length: 11}, (_, i) => ({
      breaks: i === 0 ? [] : [5, ...Array.from({length: i}, (_, j) => 20 + j)],
      spans: [
        i === 0
          ? placed(5, 3, 300, 4, 200)
          : i >= 10
            ? placed(5, 6, TOP, 6, 200, {page: 4, y: 300})
            : placed(5, 4, TOP, 4, 300, {page: 3, y: 500}),
        ...Array.from({length: i + 1}, (_, j) =>
          j === i
            ? placed(20 + j, 3, 300, 4, 200)
            : placed(20 + j, 4, TOP, 5, 200, {page: 3, y: 500}),
        ),
      ],
    }));
    // The check's compile: the break list without 5; the regions as before.
    const lines = Array.from({length: 10}, (_, j) => 20 + j);
    script.push({
      breaks: lines,
      spans: [
        placed(5, 4, 312, 5, 100),
        // Line 30 has no break in this compile: a real record of such a region
        // reads its pre record at its own start (`recordProblems`; G4 #116: it
        // was served with a break's start and a pre record of the page before).
        ...Array.from({length: 11}, (_, j) =>
          j === 10
            ? placed(30, 4, 300, 5, 100)
            : placed(20 + j, 4, TOP, 5, 200, {page: 3, y: 500}),
        ),
      ],
    });
    const {compiler, sources, wrong} = scripted(script);
    await runExport(options(host, compiler));
    expect(wrong).toEqual([]);
    expect(sources).toHaveLength(12);
    expect(breaksOf(written(host) as string)).not.toContain(5);
    expect(report(host)).toContain('KEEP_NOT_SETTLED');
    expect(report(host)).not.toMatch(/\| KEEP_[A-Z_]+ \|[^\n]*\| 5 \|/);
  });
});

describe('SCAR-020, SCAR-028: the constructed records of this file', () => {
  it('every record the scripted compiler served has the shape and the relations of a real one (tests/support/keep-books.ts `recordProblems`, checked against real compiles in tests/integration/us-053-keep-last-check-pdf.test.ts)', () => {
    expect(UNREAL).toEqual([]);
  });
});
