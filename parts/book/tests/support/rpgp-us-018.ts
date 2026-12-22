// Test support for RPG Publisher US-018 (#40, two-column sections): the
// export through `runExport` with the real compiler and counted compiles
// (copied from us-028-settle-pdf.test.ts, where it is local), the column
// readers over `PdfPage.runs`, and the invented Lantern Coast sources.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
// Not to be confused with the Book part's own US-018 (statblock rows,
// `us-018-*.test.ts`), a story of the former Obsidian2Typst (SCAR-011).
import {readFileSync} from 'node:fs';
import type {Warning} from '../../src/core/emit';
import {createTypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  bookSettings,
  convertBook,
  filler,
  type BookOptions,
} from './book';
import {LoopbackWorker} from './fake-worker';
import {readPdfPages, type PdfPage, type PdfRun} from './pdf';

const wasm = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);

/** A real worker that counts the compiles posted to it. */
class CountingWorker extends LoopbackWorker {
  compiles = 0;
  override postMessage(message: unknown): void {
    if ((message as {type?: string}).type === 'compile') this.compiles++;
    super.postMessage(message);
  }
}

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

/** What an export wrote and reported. */
export interface Exported {
  typ: string;
  pages: PdfPage[];
  report: string;
  /** The compiles posted to the export's workers. */
  compiles: number;
  /** The assets beside the `.typ`, for a recompile (AC-8). */
  files: Record<string, Uint8Array>;
}

/**
 * Converts `source` with `options` and exports it through `runExport` with
 * a compiler of its own, handing the run the same note at 100 as its
 * fallback, as the export command does. `more` overrides run options (the
 * column compile budget of D4 is read by its expected name,
 * `columnCompileLimit`; red until the code).
 */
export async function exportBook(
  source: string,
  options: BookOptions = {},
  more: Record<string, unknown> = {},
): Promise<Exported> {
  const result = await convertBook(source, options, {planFootnoteRepair: true});
  const furniture = bookSettings(options).pageFurniture;
  const lines = furniture?.marginaliaPictureLines;
  const extra = (options.extra ?? {}) as Record<string, unknown>;
  const at100 = await convertBook(
    source,
    {
      ...options,
      extra: {...extra, images: {minScale: 100}},
    },
    {planFootnoteRepair: true},
  );
  const workers: CountingWorker[] = [];
  const compiler = createTypstCompiler({
    createWorker: () => {
      const worker = new CountingWorker();
      workers.push(worker);
      return worker;
    },
    compilerWasm: async () => wasm,
  });
  const host = new Host();
  try {
    await runExport({
      noteName: 'Rules',
      source: {path: 'Sample/Rules.md', inVault: true},
      typ: result.typ,
      footnoteRepair: result.footnoteRepair,
      warnings: result.warnings as Warning[],
      uses: result.assets,
      fixedImages: result.images,
      ...(lines === undefined
        ? {}
        : {
            // US-021 AC-11: as `prepare-note.ts` hands it over, with the
            // row's alignment for the message of the lower side.
            marginaliaPictureSetting: {
              lines,
              source: {preset: 'Book'},
              ...(furniture?.rowVerticalAlign === undefined
                ? {}
                : {align: furniture.rowVerticalAlign}),
            },
          }),
      readAsset: async (from: string) => BOOK_IMAGES[from] as Uint8Array,
      template: null,
      exportDir: '/out',
      settings: {...DEFAULT_WARNING_SETTINGS},
      host,
      compiler,
      fonts: [...BOOK_FONTS],
      lock: createExportLock(),
      // The keep passes read the spread rule from here (US-052 AC-4);
      // `bookSettings` defaults to facing pages.
      facingPages: options.facingPages ?? true,
      fallback: async () => ({
        typ: at100.typ,
        footnoteRepair: at100.footnoteRepair,
        warnings: at100.warnings,
        images: at100.images,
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
    files,
  };
}

/**
 * The A5 test book's text width in points: 113.0 mm (154 mm page with bleed,
 * less 23 mm inside and 18 mm outside); #43 measured an unsized body image
 * at 320.31 pt.
 */
export const TEXT_WIDTH_PT = 320.31;
/** Points per millimetre. */
export const PT_PER_MM = 72 / 25.4;
/**
 * The bottom of the A5 test book's text area, from the top edge, with the
 * page furniture on (612.28 − 70.87 pt; measured 2026-12-15 through the
 * converter's own template).
 */
export const TEXT_BOTTOM_PT = 541.41;
/** One line of body text plus a margin, in points (the AC-5 tolerance unit). */
export const LINE_PT = 13;

/** The page's left text edge: the smallest x of its body runs. */
export const leftEdge = (page: PdfPage): number =>
  Math.min(...page.runs.map((r) => r.x));

/**
 * The column of a run: 1 when it starts at the left text edge (within a
 * quarter column, room for list bullets), 2 when it starts right of it.
 * Full-width text also reads as column 1; tests that need "full width" use
 * `spansPast` as well.
 */
export const columnOfRun = (page: PdfPage, run: PdfRun): 1 | 2 =>
  run.x > leftEdge(page) + TEXT_WIDTH_PT / 4 ? 2 : 1;

/** The first run on `page` whose text contains `needle`; undefined if none. */
export const runOf = (page: PdfPage, needle: string): PdfRun | undefined =>
  page.runs.find((r) => r.text.includes(needle));

/** The 1-based page and the run where `needle` first appears. */
export function find(
  pages: readonly PdfPage[],
  needle: string,
): {page: number; run: PdfRun; column: 1 | 2} | null {
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i] as PdfPage;
    const run = runOf(page, needle);
    if (run !== undefined) {
      return {page: i + 1, run, column: columnOfRun(page, run)};
    }
  }
  return null;
}

/** The body text of all pages, joined (SCAR-015 word checks). */
export const allText = (pages: readonly PdfPage[]): string =>
  pages.map((p) => p.text).join(' ');

/**
 * The runs of `page` whose top lies strictly between `from` and `to`,
 * split by column.
 */
export function columnsBetween(
  page: PdfPage,
  from: number,
  to: number,
): {left: PdfRun[]; right: PdfRun[]} {
  const inside = page.runs.filter((r) => r.top > from && r.top < to);
  return {
    left: inside.filter((r) => columnOfRun(page, r) === 1),
    right: inside.filter((r) => columnOfRun(page, r) === 2),
  };
}

/** The number of distinct baselines (lines) among `runs`. */
export const lineCount = (runs: readonly PdfRun[]): number =>
  new Set(runs.map((r) => Math.round(r.top))).size;

/** The lowest baseline among `runs`; -Infinity for none. */
export const lowest = (runs: readonly PdfRun[]): number =>
  Math.max(...runs.map((r) => r.top));

/**
 * A section of the sweep: heading `## Section i %% columns %%`, `n` filler
 * paragraphs `S{i}w {j} …`, optionally a sub-heading, a list, a callout and
 * the map picture, two closing paragraphs ending in `LAST{i}`, and the text
 * after it, `After{i}`.
 */
export function section(i: number, n: number, extras: boolean): string {
  const more = extras
    ? `\n\n### Gear ${i}\n\n- Lantern ${i}\n- Rope ${i}\n- Hook ${i}\n\n> [!example] Harbour ${i}\n> Callout text ${i} about the quay.\n\n![](assets/map.png)\n\n`
    : '\n\n';
  return `## Section ${i} %% columns %%\n\n${filler(n, `S${i}w`)}${more}${filler(2, `S${i}z`)} LAST${i}\n\n## After ${i}\n\nAfter${i} text follows the section.`;
}

/** A book: a chapter, `lead` filler paragraphs, then the sections. */
export const sweepBook = (
  lead: number,
  sections: readonly [number, boolean][],
): string =>
  `# Book\n\nIntro.\n\n${filler(lead, 'Lead')}\n\n` +
  sections.map(([n, x], i) => section(i, n, x)).join('\n\n');
