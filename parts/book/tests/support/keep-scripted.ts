// Test support for RPG Publisher #117 (US-053 AC-23): a scripted compiler for
// `runExport` as in tests/plugin/us-053-keep-last-check.test.ts (#116), with
// one addition: an answer may carry column balancing records, so that the
// export makes the compile of the column balancing (US-018 D5) between the
// keep passes and the last check — the later pass that moves a kept region.
//
// SCAR-028: the records are constructed (`keepRecord`, `pairRecord`,
// `columnRecord` of tests/support/keep-books.ts, whose shape is checked
// against real compiles in tests/integration/us-053-keep-last-check-pdf.test.ts
// and, for the late crossers, in tests/integration/us-053-late-crossers-pdf.test.ts);
// the scripted compiler itself checks, for every compile, that the break list
// of the source it is asked to compile is the one the script expects, and
// refuses a constructed record that no real compile could give (`UNREAL`).
// Invented numbers only (SCAR-035).
import type {CompileRequest, CompileResult} from '../../src/core/compile';
import {COLUMNS_OFF_LINE, COLUMNS_SLACK_LINE} from '../../src/core/emit/columns';
import type {Warning} from '../../src/core/emit';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {recordProblems, type RecordedSpan} from './keep-books';

/** A source with the three placeholders of a book: no kept break, no dropped, and a column stretch. */
export const TYP = `#set page()\n#let o2t-keep-dropped = ()\n#let o2t-keep-break-before = ()\n${COLUMNS_SLACK_LINE}\n${COLUMNS_OFF_LINE}\nBody with kept regions.\n`;

export const PDF = (n: number) => new Uint8Array([37, 80, 68, 70, n]);

/** The column balancing records of one segment (US-018 D5): `bad` overflows its block, else it fits. */
export function columnRecords(bad: boolean): unknown[] {
  const at = (part: string, page: number, y: number) => ({
    key: 'k1',
    part,
    page,
    y,
  });
  return [
    {
      ...at('start', 3, 100),
      line: 5,
      slack: 0,
      ln: 12,
      top: 65.2,
      bottom: 532.91,
      off: false,
    },
    at('end', 3, bad ? 420 : 300),
    at('after', 3, bad ? 424 : 340),
  ];
}

export type Answer =
  | {
      spans: RecordedSpan[];
      breaks: number[];
      /** The column balancing records: `'bad'` makes the export balance again, `'fits'` ends it. */
      columns?: 'bad' | 'fits';
    }
  | {ok: false; kind: 'typst'; error: string; breaks: number[]};

export class FakeHost implements RunExportHost {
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
export const breaksOf = (source: string): number[] =>
  (BREAKS.exec(source)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);

/** The records that `scripted` served although no real compile gives them. */
export const UNREAL: string[] = [];

/**
 * A compiler answering compile `i` with `script[i]` and checking the break
 * list of the source of compile `i`. A compile past the script is an error of
 * the export under test: it is recorded in `wrong` and fails with a Typst
 * error, so a test sees it as `sources.length` too large.
 */
export function scripted(script: Answer[], {deliberate = false} = {}) {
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
      const asked = JSON.stringify(got) === JSON.stringify(answer.breaks);
      if (!asked) {
        wrong.push(
          `compile ${i}: breaks (${got.join(', ')}), the script expects (${answer.breaks.join(', ')})`,
        );
      }
      // Records are checked only for a compile the script expected: an export
      // that asks for another source gets records that were written for a
      // different layout, and `wrong` says so (an export that fails here is
      // red at its own assertion, not at the shape of the records).
      if (asked && !deliberate && !('ok' in answer)) {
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
        ...(answer.columns === undefined
          ? {}
          : {columnBalance: columnRecords(answer.columns === 'bad')}),
      } as CompileResult;
    },
    dispose: () => undefined,
  };
  return {compiler, sources, wrong};
}

export function options(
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

export const report = (host: FakeHost) =>
  host.text.get('/out/run1/export-warnings.md') ?? '';
export const written = (host: FakeHost) => host.text.get('/out/run1/Rules.typ');
export const pdf = (host: FakeHost) => host.bytes.get('/out/run1/Rules.pdf');

/** The count rows of the report: `KEEP_NOT_SETTLED | 2`, as a map from code to count. */
export function counts(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of text.matchAll(/^\| (KEEP_[A-Z_]+) \| (\d+) \|$/gm)) {
    out[m[1] as string] = Number(m[2]);
  }
  return out;
}

/** The source lines of the detail rows of one code (the last cell is `21` or a link `[21](…)`), ascending. */
export function linesOf(text: string, code: string): number[] {
  return [
    ...text.matchAll(
      new RegExp(`^\\| ${code} \\| .* \\| \\[?(\\d+)\\]?(?:\\([^)]*\\))? \\|$`, 'gm'),
    ),
  ]
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
}
