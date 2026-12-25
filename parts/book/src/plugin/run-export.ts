import {
  strandedHeadingWarnings,
  withoutStrandedHeadingProbe,
} from '../core/emit/stranded-heading';
// US-007 AC-1, AC-1b, AC-3, AC-4: one export run: write the .typ, the assets
// and the template, compile, write the PDF, then the warnings report. The host,
// the compiler and the file reader are injected; nothing here imports Obsidian.
import {spreadOverflowWarnings} from '../core/emit/table';
import {
  FIT_COMPILE_LIMIT,
  imageFitOffWarning,
  LAYOUT_NOT_SETTLED_WARNING,
  RETRY_BUDGET_CAP,
  exportNames,
  keepRetry,
  nextFitCompile,
  retrySteps,
  unsettledFitWarnings,
  withFitHints,
  withKeepDropped,
  withKeepBreakBefore,
  keepPass,
  keepLastCheckLines,
  keepPageEmptyWarnings,
  keepNewlyCrossing,
  keepLateCrossers,
  keepCheckBreakLines,
  keepCheckSplit,
  keepTooLongWarning,
  keepNotSettledWarning,
  keepCheckNotSettledWarning,
  keepRecompileFailedWarning,
  KEEP_PASS_LIMIT,
  COLUMN_COMPILE_LIMIT,
  columnSegments,
  columnSegmentsFit,
  columnStep,
  columnsRecompileFailedWarning,
  columnsUnbalancedWarnings,
  withColumnState,
  type ColumnState,
  type CompileRequest,
  type CompileResult,
  type FitStep,
  type KeepPassState,
  type RetryScore,
} from '../core/compile';
import type {AssetUse} from '../core/assets';
import type {FootnoteRepairBlock, LineMapEntry} from '../core/convert/types';
import {
  footnoteRepairImproved,
  footnoteRepairPass,
} from '../core/compile/footnote-repair';
import type {ExportProgress} from '../core/export-progress';
import {CANCELLED_NOTICE, failedNotice} from '../core/report';
import {
  entryPages,
  imageFacts,
  imageWidthWarnings,
  lowDpiWarnings,
  pixelWidths,
} from '../core/checks/print';
import {
  FIT_HINT_LINES,
  fitDecisionWarnings,
  fitKindWarnings,
  marginaliaSmallWarnings,
  marginaliaPictureWarnings,
  type MarginaliaPictureSetting,
  footnoteEarlyWarnings,
  type ImageFact,
  type Warning,
} from '../core/emit';
import {sheetFailedWarning} from '../core/entries/sheet';
import {MIN_DPI_BUILTIN, type ImageKinds} from '../core/layout/page-setup';
import {
  pageLayoutFailedWarning,
  withTwoPageRight,
} from '../core/pdf/page-layout';
import {openPdf} from '../core/pdf/reader';
import {pageObjects} from '../core/pdf/text';
import {
  entryLayoutWarnings,
  sectionWarnings,
  sheetWarnings,
  statblockWarnings,
  type EntryEndFact,
  type EntryPlaceFact,
  type SectionFact,
  type SheetFact,
  type StatblockFact,
} from '../core/entries/report';
import {ENTRY_BUILTINS} from '../core/markers';
import type {CompileSession, TypstCompiler} from './compiler';
import type {BookCompilerChoice} from './compiler/book-engine';
import {copyAssets} from './copy-assets';
import {
  finishExport,
  type ExportHost,
  type ExportSource,
  type WarningSettings,
} from './warning-flow';
import {STRINGS} from './strings';

/** What a run needs from the plugin: the host of US-006 plus byte output. */
export interface RunExportHost extends ExportHost {
  /** Writes a binary file below the export folder (creates folders). */
  writeExportBytes(path: string, data: Uint8Array): Promise<void>;
}

/** Allows one export at a time (US-007 AC-3). */
export interface ExportLock {
  /** A release function, or null while another export holds the lock. */
  tryAcquire(): (() => void) | null;
}

/** US-007 AC-3: a lock; a release frees only the hold it belongs to. */
export function createExportLock(): ExportLock {
  let holder: object | null = null;
  return {
    tryAcquire() {
      if (holder !== null) return null;
      const mine = {};
      holder = mine;
      return () => {
        if (holder === mine) holder = null;
      };
    },
  };
}

export interface RunExportOptions {
  /** The note's file name without extension. */
  noteName: string;
  source: ExportSource;
  typ: string;
  lineMap?: readonly LineMapEntry[];
  footnoteRepair?: readonly FootnoteRepairBlock[];
  warnings: readonly Warning[];
  /** The assets to copy (US-003). */
  uses: readonly AssetUse[];
  /** Reads an asset from the vault. */
  readAsset: (vaultPath: string) => Promise<Uint8Array>;
  /** The text of the template copy, if one is configured (US-008). */
  template: string | null;
  /** Absolute path of the export folder. */
  exportDir: string;
  settings: WarningSettings;
  host: RunExportHost;
  compiler: TypstCompiler;
  fonts: readonly Uint8Array[];
  lock: ExportLock;
  /** US-024 AC-3: engine selection starts under the Book lock and Cancel lifetime. */
  prepareEngine?: (signal: AbortSignal) => Promise<BookCompilerChoice>;
  /** US-024 AC-4: plugin lifetime and preview hooks for an accepted run. */
  lifetime?: AbortSignal;
  started?: () => void;
  finished?: () => void;
  /**
   * US-028 AC-16: the same note converted with `images.minScale: 100`, for
   * when the image fit does not settle; null when it cannot be converted.
   * Without it the last compile is kept.
   */
  fallback?: () => Promise<FallbackNote | null>;
  /** US-028 AC-18: the most compiles before the fallback (tests only). */
  fitCompileLimit?: number;
  /** US-032 AC-9: `entries.emptyWarn` (built-in 50). */
  entryEmptyWarn?: number;
  /** US-021 AC-10: the effective chapter picture height and its source. */
  marginaliaPictureSetting?: MarginaliaPictureSetting;
  /** US-034 AC-1: `images.minDpi` (built-in 300; 0 = off). */
  minDpi?: number;
  /** US-034 AC-2: the block images whose drawn width the conversion fixes. */
  fixedImages?: readonly ImageFact[];
  /** US-034 AC-5, AC-8: `entries.maxWordGap` (built-in 200; 0 = no scan). */
  maxWordGap?: number;
  /** US-036 AC-5: the A4 encounter sheet's source; null or absent: none. */
  sheetTyp?: string | null;
  /**
   * US-037 AC-4: the effective `page.facingPages`; on, the book's PDF is
   * written to open as spreads. Absent: as compiled.
   */
  facingPages?: boolean;
  /**
   * US-048 AC-7 (#214): the preset `images.kinds`, to list the defined kinds
   * in the `IMAGE_KIND_UNDEFINED` warnings read from the fit records.
   */
  imageKinds?: ImageKinds;
  /** US-042 AC-7 to AC-9: the export's progress (steps, warnings, cancel). */
  progress?: ExportProgress;
  /**
   * RPG Publisher US-018 D4 (#62): the most extra compiles for balancing
   * the column stretches (built-in 3; tests only).
   */
  columnCompileLimit?: number;
}

/** US-028 AC-16: the note converted again without image fit. */
export interface FallbackNote {
  typ: string;
  footnoteRepair?: readonly FootnoteRepairBlock[];
  lineMap?: readonly LineMapEntry[];
  /** US-034 AC-2: its fixed-width images (sized images lose `fit-flow`). */
  images?: readonly ImageFact[];
}

/** How a run ended. */
export interface ExportResult {
  status:
    | 'exported'
    | 'aborted'
    | 'busy'
    | 'compile-error'
    | 'compiler-failed'
    | 'cancelled';
}

/**
 * US-007 AC-1 to AC-4: runs an export. The lock is released however the run
 * ends; an error of the host or the compiler reaches the caller. US-028
 * AC-15, AC-16: the compile is repeated until the layout settles, else the
 * note at 100 (`fallback`) is compiled (`compileSettled`). US-042 AC-7 to
 * AC-11: with a `progress`, each step is announced and the warnings are
 * passed on as they are known (the conversion's first); a cancel ends the
 * running compile (`compiler.dispose()`), nothing is written after it (what
 * was written before stays, P4), and the run ends `cancelled` with its
 * notice. The run never ends the progress: the command does. US-028 AC-19:
 * the loop, the fallback and the sheet compile in one compile session (one
 * worker), ended once after the sheet or however the run ends; a compiler
 * without `session` compiles each request on its own.
 */
export async function runExport(
  options: RunExportOptions,
): Promise<ExportResult> {
  const {host} = options;
  const release = options.lock.tryAcquire();
  if (release === null) {
    host.notice(STRINGS.notices.busy);
    return {status: 'busy'};
  }
  const {progress, lifetime} = options;
  const controller = new AbortController();
  let selected = options.compiler;
  let session: CompileSession | undefined;
  let identity = selected.identity;
  let failure: string | undefined;
  // US-024 AC-4: cancel preflight as well as native children or bundled workers.
  const stop = () => {
    controller.abort();
    selected.dispose();
  };
  const stopListening = progress?.onCancel(stop);
  lifetime?.addEventListener('abort', stop, {once: true});
  const cancelled = (): boolean =>
    controller.signal.aborted ||
    lifetime?.aborted === true ||
    progress?.cancelled === true;
  // US-024 AC-4 (#122): the bundled compiler's own answer about its version
  // (asked by the worker after a Book compile, also after a Typst error).
  let observed: string | undefined;
  const compile = async (request: CompileRequest): Promise<CompileResult> => {
    const result = await (session === undefined
      ? selected.compile(request)
      : session.compile(request));
    if (result.engineVersion !== undefined) observed = result.engineVersion;
    return result;
  };
  const reported = () =>
    identity?.engine === 'bundled'
      ? {engine: 'bundled' as const, version: observed}
      : identity;
  try {
    options.started?.();
    const names = exportNames(options.noteName);
    // US-042 AC-8: the conversion's warnings first.
    progress?.warnings(options.warnings);
    const dir = options.exportDir.replace(/\/+$/, '');
    let status: ExportResult['status'] = 'exported';
    // Strict conversion warnings stop the run without preflighting either compiler.
    if (
      !(options.settings.strictMode && options.warnings.length > 0) &&
      options.prepareEngine !== undefined &&
      !cancelled()
    ) {
      const choice = await options.prepareEngine(controller.signal);
      if (cancelled()) {
        if (choice.ok) choice.compiler.dispose();
        host.notice(CANCELLED_NOTICE);
        return {status: 'cancelled'};
      }
      if (!choice.ok) {
        host.notice(failedNotice(choice.error));
        return {status: 'compiler-failed'};
      }
      selected = choice.compiler;
      identity = {engine: choice.engine, version: choice.version};
    }

    const writeOutput = async (): Promise<
      void | {failed: true} | {cancelled: true} | {warnings: Warning[]}
    > => {
      if (cancelled()) return {cancelled: true};
      session = selected.session?.();
      await host.writeExportFile(
        `${dir}/${names.typ}`,
        withoutStrandedHeadingProbe(options.typ),
      );
      const files: Record<string, Uint8Array> = {};
      await copyAssets(
        options.uses,
        {
          read: options.readAsset,
          write: async (path, data) => {
            if (cancelled()) return;
            await host.writeExportBytes(path, data);
            files[path.slice(dir.length + 1)] = data;
          },
        },
        dir,
      );
      if (cancelled()) return {cancelled: true};
      if (options.template !== null) {
        await host.writeExportFile(
          `${dir}/${names.template}`,
          options.template,
        );
        files[names.template] = new TextEncoder().encode(options.template);
      }
      // #46: fit and keep passes replace lines in place. A reconverted
      // fallback has its own map, and the separate encounter sheet has none.
      const compileBook = (
        source: string,
        lineMap: readonly LineMapEntry[] | undefined,
      ) =>
        compile({
          file: names.typ,
          source,
          files,
          fonts: options.fonts,
          ...(lineMap === undefined
            ? {}
            : {markdown: {path: options.source.path, lines: lineMap}}),
        });
      // US-028 AC-15, AC-16: compile until the layout settles, else fall
      // back to the note at 100 (`compileSettled`); one compile without the
      // hints lines (the rule is off) as before.
      const done = await compileSettled({
        typ: options.typ,
        lineMap: options.lineMap,
        compile: compileBook,
        step: (n, limit) => progress?.step({kind: 'compile', n, limit}),
        cancelled,
        // AC-16: the note at 100 uses the same images as compile 1 (image
        // fit changes no image list; a US-008 test pins it), so nothing more
        // is copied.
        fallback: options.fallback,
        limit: options.fitCompileLimit ?? FIT_COMPILE_LIMIT,
      });
      if (done === null || cancelled()) return {cancelled: true};
      let {result} = done;
      let doneSource = done.source;
      if (!result.ok) {
        status = result.kind === 'typst' ? 'compile-error' : 'compiler-failed';
        failure = result.error;
        host.notice(failedNotice(result.error));
        return {failed: true};
      }
      // US-052 AC-4, AC-5, US-053 AC-7, AC-7b: the keep passes, decided by
      // `keepPass` (core, SCAR-031). A region crossing a spread boundary
      // `floor(p / 2)` (facing pages) gets a forced break to the next left
      // page; one still crossing after its break is too long: KEEP_TOO_LONG,
      // break removed, keep rule dropped. Without facing pages a region over
      // one page is dropped at once. AC-7b (#235): a break that an earlier
      // change made unneeded is taken out (one change per stretch); a region
      // that then crosses again gets it back for good. Passes repeat until
      // nothing changes, at most KEEP_PASS_LIMIT re-compiles; what still
      // newly crosses then warns KEEP_NOT_SETTLED, an unneeded break left in
      // place gives no warning from the passes (owner, 2026-12-08); the last
      // check below takes it out (US-053 AC-20, #116). A failed re-compile
      // keeps the previous result and warns KEEP_RECOMPILE_FAILED (rule 8).
      // Each pass is written from the settled source, whose keep lines are
      // still the empty placeholders; the written .typ is the last pass
      // (AC-16).
      const facingPages = options.facingPages === true;
      const keepWarnings: Warning[] = [];
      const base = doneSource;
      let passesFailed = false;
      let keep: KeepPassState = {
        breaks: [],
        dropped: [],
        removed: [],
        pinned: [],
      };
      for (let pass = 0; ; pass++) {
        const step = keepPass(result.keepSpans ?? [], keep, facingPages);
        for (const line of step.tooLong) {
          keepWarnings.push(keepTooLongWarning(line));
        }
        if (
          step.tooLong.length === 0 &&
          step.added.length === 0 &&
          step.taken.length === 0
        ) {
          break;
        }
        if (pass >= KEEP_PASS_LIMIT) {
          for (const line of step.added) {
            keepWarnings.push(keepNotSettledWarning(line));
          }
          break;
        }
        keep = step.state;
        progress?.step({kind: 'compile', n: 0, limit: 0});
        const next = withKeepDropped(
          withKeepBreakBefore(base, keep.breaks),
          keep.dropped,
        );
        const recompiled = await compileBook(
          next,
          done.fallback === undefined ? options.lineMap : done.fallback.lineMap,
        );
        if (cancelled()) return {cancelled: true};
        if (!recompiled.ok) {
          keepWarnings.push(keepRecompileFailedWarning(recompiled.error));
          passesFailed = true;
          break;
        }
        result = recompiled;
        doneSource = next;
      }
      // US-053 AC-23 (#117): the last compile of the passes, kept before the
      // column balancing and the footnote repair overwrite `result`; the last
      // check compares the layout it writes with it.
      const passesSpans = result.keepSpans ?? [];
      // RPG Publisher US-018 AC-5, D4 (#62): balancing the column stretches,
      // decided by `columnStep` (core, SCAR-031). The helper balances every
      // segment in the compile itself; a segment whose text runs past its
      // block gets more slack, at most `columnCompileLimit` extra compiles
      // for the export; the last one of the budget prints what still
      // overflows unbalanced (COLUMNS_UNBALANCED). A failed re-compile keeps
      // the previous result. Written from the keep passes' source.
      let currentLineMap =
        done.fallback === undefined ? options.lineMap : done.fallback.lineMap;
      const columnBase = doneSource;
      const columnLimit = options.columnCompileLimit ?? COLUMN_COMPILE_LIMIT;
      let columns: ColumnState = {slack: {}, off: []};
      for (let used = 0; result.columnBalance !== undefined; used++) {
        const step = columnStep(
          columnSegments(result.columnBalance),
          columns,
          used,
          columnLimit,
        );
        if (step.next === null) break;
        columns = step.next;
        progress?.step({kind: 'compile', n: 0, limit: 0});
        const next = withColumnState(columnBase, columns);
        const recompiled = await compileBook(
          next,
          done.fallback === undefined ? options.lineMap : done.fallback.lineMap,
        );
        if (cancelled()) return {cancelled: true};
        if (!recompiled.ok) {
          keepWarnings.push(columnsRecompileFailedWarning(recompiled.error));
          break;
        }
        result = recompiled;
        doneSource = next;
      }
      const repair = footnoteRepairPass(
        doneSource,
        done.fallback === undefined
          ? options.footnoteRepair
          : done.fallback.footnoteRepair,
        result.footnoteEarly,
        done.fallback === undefined ? options.lineMap : done.fallback.lineMap,
      );
      if (repair !== null) {
        progress?.step({kind: 'compile', n: 0, limit: 0});
        const candidate = await compileBook(repair.source, repair.lineMap);
        if (cancelled()) return {cancelled: true};
        if (
          candidate.ok &&
          footnoteRepairImproved(
            repair,
            result.footnoteEarly ?? [],
            candidate.footnoteEarly,
          )
        ) {
          result = candidate;
          doneSource = repair.source;
          currentLineMap = repair.lineMap;
        }
      }
      // US-053 AC-20 to AC-24 (#116, #117, #119): the last check. The passes
      // take out a break only when it is unpinned and reached; a pin read
      // against a layout that later changed leaves an unneeded break standing
      // (an empty page); the column balancing and the footnote repair can push
      // a region across a spread (facing pages) or across a page or column (a
      // pair, a column region; single pages) after the passes ended. After the
      // passes, the column balancing and the footnote repair, in one compile:
      // on facing pages every standing break that the fit test calls unneeded
      // (`keepLastCheckLines`, pinned or not) comes out; every late crosser
      // (`keepLateCrossers`: crosses now, not in the passes' last compile, no
      // break, not dropped) gets its break (`keepCheckBreakLines`: on facing
      // pages every one, on single pages only a pair; a column region is one
      // unbreakable block that a break cannot move, so it gets none and, alone,
      // no compile). In that compile `keepCheckSplit` says which removed breaks
      // go back and which regions the added or the removed breaks pushed across;
      // if any, one more compile with those (at most two compiles, one check, no
      // loop; not counted against KEEP_PASS_LIMIT). Without a late crosser that
      // compile is accepted only if nothing newly crosses in it; else the layout
      // from before stands (AC-20 item 4; until #116 was reopened a region
      // pushed across by a removal kept that layout at once). A page that a
      // standing break leaves empty is reported (AC-20 item 8,
      // `keepPageEmptyWarnings`). A failing compile keeps the layout from before
      // the check and warns KEEP_RECOMPILE_FAILED (rule 8). Every region of the
      // layout that stands that crosses and did not cross in the passes' last
      // compile warns KEEP_NOT_SETTLED (`keepNotSettledWarning`'s code, the
      // check's one text on single and facing pages), a region whose break
      // stood included; on single pages a region of the text is never one
      // (`keepNewlyCrossing`). US-053 AC-25 (#119): the balancing gave a column
      // stretch a fixed height, and a break the check adds or takes out can make
      // the stretch run over the text after it; every accept point of the check
      // (the compile after its first or its second) tests the layout it is about
      // to accept with the balancing's own rule (`columnSegmentsFit`: every
      // balanced segment fits; no column records, nothing to test) and, if a
      // segment does not fit, the layout from before stands as after a failing
      // compile, but without KEEP_RECOMPILE_FAILED (nothing failed). `result` and
      // `doneSource` always name the compile that stands, so the written .typ and
      // the PDF are one layout. Skipped after a failed re-compile of the passes.
      const checking = !passesFailed;
      // The breaks of the layout that stands.
      let standing: readonly number[] = keep.breaks;
      const unneeded =
        checking && facingPages
          ? keepLastCheckLines(result.keepSpans ?? [], keep.breaks)
          : [];
      const late = checking
        ? keepLateCrossers(
            passesSpans,
            result.keepSpans ?? [],
            keep.breaks,
            keep.dropped,
            facingPages,
          )
        : [];
      const lateBreaks = keepCheckBreakLines(
        result.keepSpans ?? [],
        late,
        facingPages,
      );
      const warnNotSettled = (layout: readonly unknown[]) => {
        for (const line of keepNewlyCrossing(
          passesSpans,
          layout,
          keep.dropped,
          facingPages,
        )) {
          keepWarnings.push(keepCheckNotSettledWarning(line));
        }
      };
      if (unneeded.length > 0 || lateBreaks.length > 0) {
        const before = result.keepSpans ?? [];
        const first = [
          ...keep.breaks.filter((line) => !unneeded.includes(line)),
          ...lateBreaks,
        ].sort((a, b) => a - b);
        progress?.step({kind: 'compile', n: 0, limit: 0});
        const sourceOut = withKeepBreakBefore(doneSource, first);
        const checked = await compileBook(sourceOut, currentLineMap);
        if (cancelled()) return {cancelled: true};
        if (!checked.ok) {
          keepWarnings.push(keepRecompileFailedWarning(checked.error));
          warnNotSettled(before);
        } else {
          const split = keepCheckSplit(
            passesSpans,
            checked.keepSpans ?? [],
            first,
            unneeded,
            keep.dropped,
            facingPages,
          );
          const more = [...split.back, ...split.pushed];
          if (more.length === 0) {
            if (columnSegmentsFit(checked.columnBalance ?? [])) {
              result = checked;
              doneSource = sourceOut;
              standing = first;
              warnNotSettled(checked.keepSpans ?? []);
            } else {
              warnNotSettled(before);
            }
          } else {
            progress?.step({kind: 'compile', n: 0, limit: 0});
            const second = [...first, ...more].sort((a, b) => a - b);
            const sourceMore = withKeepBreakBefore(doneSource, second);
            const settled = await compileBook(sourceMore, currentLineMap);
            if (cancelled()) return {cancelled: true};
            if (!settled.ok) {
              keepWarnings.push(keepRecompileFailedWarning(settled.error));
              warnNotSettled(before);
            } else if (
              !columnSegmentsFit(settled.columnBalance ?? []) ||
              (lateBreaks.length === 0 &&
                keepNewlyCrossing(
                  before,
                  settled.keepSpans ?? [],
                  keep.dropped,
                  facingPages,
                ).length > 0)
            ) {
              warnNotSettled(before);
            } else {
              result = settled;
              doneSource = sourceMore;
              standing = second;
              warnNotSettled(settled.keepSpans ?? []);
            }
          }
        }
      } else if (checking) {
        warnNotSettled(result.keepSpans ?? []);
      }
      if (checking && facingPages) {
        keepWarnings.push(
          ...keepPageEmptyWarnings(result.keepSpans ?? [], standing),
        );
      }
      keepWarnings.push(
        ...columnsUnbalancedWarnings(
          columnSegments(result.columnBalance ?? []),
        ),
      );
      // US-028 AC-17: the .typ of the result, when it is not the one written.
      if (doneSource !== options.typ) {
        await host.writeExportFile(
          `${dir}/${names.typ}`,
          withoutStrandedHeadingProbe(doneSource),
        );
      }
      // US-037 AC-4 to AC-10: the book's PDF opens as spreads when it has
      // facing pages; the sheet below is written as compiled (AC-5). The
      // scan reads the bytes written (AC-8).
      const spreads =
        options.facingPages === true ? withTwoPageRight(result.pdf) : null;
      const bookPdf = spreads?.pdf ?? result.pdf;
      progress?.step({kind: 'write'});
      await host.writeExportBytes(`${dir}/${names.pdf}`, bookPdf);
      // US-028 AC-5: the image fit warnings of the result; AC-20: of a
      // pinned result also the images it kept where they would rather not
      // be; AC-16: none after the fallback, which reports IMAGE_FIT_OFF;
      // AC-14: a layout that did not settle.
      const warnings =
        done.fallback !== undefined
          ? [imageFitOffWarning(done.fallback.fitCompiles)]
          : [
              ...fitDecisionWarnings(result.fitDecisions ?? []),
              // US-048 AC-7 (#214): an undefined `kind <name>` warns once per
              // picture, read from the same records (post-compile: strict mode
              // reports it but never stops, as the other image warnings).
              ...fitKindWarnings(
                result.fitDecisions ?? [],
                Object.keys(options.imageKinds ?? {}),
              ),
              ...(done.pinned
                ? unsettledFitWarnings(result.fitDecisions ?? [])
                : []),
            ];
      if (result.settled === false) warnings.push(LAYOUT_NOT_SETTLED_WARNING);
      // US-014 AC-2: only the retained PDF's font diagnostics are reported.
      for (const message of result.fontWarnings ?? []) {
        warnings.push({code: 'FONT_VARIABLE_UNSUPPORTED', message, line: 0});
      }
      // US-052 AC-5 (#227): one KEEP_TOO_LONG per dropped keep region, at the
      // opening marker's line (post-compile; strict mode reports it but never
      // stops, as the other post-compile warnings).
      warnings.push(...keepWarnings);
      if (spreads?.status === 'failed') {
        warnings.push(pageLayoutFailedWarning(spreads.reason));
      }
      // US-032 AC-10: the entries' layout warnings, from the compile's facts.
      warnings.push(
        ...entryLayoutWarnings(
          (result.entryPlaces ?? []) as EntryPlaceFact[],
          (result.entryEnds ?? []) as EntryEndFact[],
          {emptyWarn: options.entryEmptyWarn ?? ENTRY_BUILTINS.emptyWarn},
        ),
        // US-036 AC-3 (decision 2): the sheet page's small boxes.
        ...sheetWarnings((result.sheets ?? []) as SheetFact[]),
        // RPG Publisher US-020 AC-6: the table reverted to ordinary layout.
        ...spreadOverflowWarnings(result.spreadOverflow ?? []),
        // RPG Publisher US-021 AC-3: marginalia too small to read.
        ...marginaliaSmallWarnings(result.marginaliaSmall ?? []),
        ...marginaliaPictureWarnings(
          result.marginaliaPicture ?? [],
          options.marginaliaPictureSetting,
        ),
        // RPG Publisher #103 (US-022 AC-11): footnote texts before their marks.
        ...footnoteEarlyWarnings(result.footnoteEarly ?? []),
        ...strandedHeadingWarnings(result.footnoteEarly ?? []),
        // RPG Publisher US-008 AC-3, AC-9: too-wide values, too-tall blocks.
        ...statblockWarnings((result.statblocks ?? []) as StatblockFact[]),
        // US-033 AC-13: the openers' and unpaired pages' warnings.
        ...sectionWarnings(
          (result.entrySections ?? []) as SectionFact[],
          (result.entryPlaces ?? []) as EntryPlaceFact[],
          (result.entryEnds ?? []) as EntryEndFact[],
        ),
      );
      // US-034 AC-2, AC-3, decision 1: images below the print resolution
      // (after the strict check: never stops an export).
      warnings.push(
        ...imageWidthWarnings(result.images ?? []),
        ...lowDpiWarnings(
          [
            ...(done.fallback === undefined
              ? (options.fixedImages ?? [])
              : (done.fallback.images ?? [])),
            ...imageFacts(result.images ?? []),
          ],
          pixelWidths(files),
          options.minDpi ?? MIN_DPI_BUILTIN,
        ),
      );
      // US-036 AC-5: the A4 encounter sheet, a second compile after the
      // book's with the same files and fonts; a failure never stops the book.
      if (cancelled()) return {cancelled: true};
      if (options.sheetTyp !== undefined && options.sheetTyp !== null) {
        progress?.step({kind: 'sheet'});
        await host.writeExportFile(
          `${dir}/${names.sheetTyp}`,
          options.sheetTyp,
        );
        if (cancelled()) return {cancelled: true};
        const sheet = await compile({
          file: names.sheetTyp,
          source: options.sheetTyp,
          files,
          fonts: options.fonts,
        });
        // US-042 AC-9: a cancel during the sheet writes nothing more.
        if (cancelled()) return {cancelled: true};
        if (sheet.ok) {
          await host.writeExportBytes(`${dir}/${names.sheetPdf}`, sheet.pdf);
          warnings.push(...sheetWarnings((sheet.sheets ?? []) as SheetFact[]));
        } else {
          warnings.push(sheetFailedWarning(sheet.error));
        }
      }
      if (cancelled()) return {cancelled: true};
      // US-028 AC-19: the compiles are done; the worker goes before the scan.
      session?.end();
      // US-034 AC-7, AC-8, AC-11: the word-gap scan of the last compile's
      // PDF, in a worker; export only, never stops it (decision 1).
      const maxWordGap = options.maxWordGap ?? ENTRY_BUILTINS.maxWordGap;
      if (maxWordGap > 0 && selected.scanWordGaps !== undefined) {
        progress?.step({kind: 'gaps'});
        warnings.push(
          ...(await selected.scanWordGaps(bookPdf, {
            maxWordGap,
            entries: entryPages(
              (result.entryPlaces ?? []) as EntryPlaceFact[],
              (result.entryEnds ?? []) as EntryEndFact[],
            ),
          })),
        );
      }
      // US-042 AC-9: a cancel during the gap scan writes nothing more.
      if (cancelled()) return {cancelled: true};
      // US-042 AC-8: the run's own warnings, after it.
      progress?.warnings(warnings);
      return {warnings};
    };

    const flow = await finishExport({
      warnings: options.warnings,
      source: options.source,
      exportDir: options.exportDir,
      settings: options.settings,
      host,
      writeOutput,
      pdfName: names.pdf,
      cancelled,
      diagnostic: () => {
        const named = reported();
        return named === undefined ? undefined : {identity: named, failure};
      },
    });
    if (flow.cancelled === true) {
      host.notice(CANCELLED_NOTICE);
      return {status: 'cancelled'};
    }
    return {status: flow.aborted ? 'aborted' : status};
  } finally {
    try {
      session?.end();
      // US-024 AC-3: a native service belongs to this artefact alone.
      if (selected !== options.compiler) selected.dispose();
    } finally {
      lifetime?.removeEventListener('abort', stop);
      try {
        stopListening?.();
        options.finished?.();
      } finally {
        release();
      }
    }
  }
}

/** What `compileSettled` needs. */
interface SettleOptions {
  /** The converted text; the hints lines make it loop (AC-15). */
  typ: string;
  lineMap: readonly LineMapEntry[] | undefined;
  compile: (
    source: string,
    lineMap: readonly LineMapEntry[] | undefined,
  ) => Promise<CompileResult>;
  /** US-042 AC-7: announces compile `n` of up to `limit` (the progress). */
  step: (n: number, limit: number) => void;
  /** US-042 AC-9: true once the export was cancelled. */
  cancelled: () => boolean;
  /** The text at 100, or null; none: keep the last compile. */
  fallback: RunExportOptions['fallback'];
  limit: number;
}

/** The compile that ends the loop and the text it compiled. */
interface Settled {
  result: CompileResult;
  source: string;
  /** US-028 AC-16, AC-22: set when it was used, with the compiles before it. */
  fallback?: FallbackNote & {fitCompiles: number};
  /**
   * US-028 AC-20: the result is a pinned compile that settled — the loop's
   * own, or a kept US-049 retry (AC-7: its warnings are its own).
   */
  pinned: boolean;
}

/**
 * US-049 AC-3 (SCAR-024): the page count of a compiled PDF, read with the
 * same reader the word-gap scan uses; 0 when the pages cannot be read (the
 * keep rule then compares equal pages and rejects on the tie-break).
 */
function pageCountOf(pdf: Uint8Array): number {
  try {
    return pageObjects(openPdf(pdf)).length;
  } catch {
    return 0;
  }
}

/**
 * US-049 AC-3: the score `keepRetry` compares — the settle state, the count
 * of unsettled images (one per `IMAGE_FIT_UNSETTLED` of AC-20; the helper
 * always writes `line` and `name`) and the page count of the compiled PDF.
 */
function retryScoreOf(result: CompileResult & {ok: true}): RetryScore {
  return {
    settled: result.settled,
    unsettled: unsettledFitWarnings(result.fitDecisions ?? []).length,
    pages: pageCountOf(result.pdf),
  };
}

/**
 * US-028 | AC-15, AC-16: Compiles `typ` until the layout settles. Compile 1
 * is `typ` as converted (seeded, no hints); a text without the hints lines
 * (`FIT_HINT_LINES`, the rule off) is compiled once. After each compile
 * `nextFitCompile` picks the result, the next compile (`withFitHints` on
 * `typ`) or `'stuck'`; at `'stuck'` or after `limit` compiles the fallback's
 * text is compiled once (`fallback`), or, without one, the last compile is
 * kept. A failed compile ends the loop at once. `pinned` is true only for a
 * pinned compile of the loop that settled and is the result (AC-20); a kept
 * last compile that did not settle is never `pinned`. US-042 AC-7, AC-9: each
 * compile is announced as a step (`n` of up to `limit`; the fallback's as
 * compile 1, a new compile, not a further try); a cancel seen before or
 * after a compile ends the loop with null. Assumes `limit` ≥ 1.
 *
 * US-049 | AC-1 to AC-12: when the loop's result is a settled pinned compile
 * with unsettled images, the `retrySteps` (budget `RETRY_BUDGET_CAP`) run as
 * extra compiles on the same worker, each a single compile (never a fallback,
 * never followed by compiles of its own): the notices continue the loop's
 * sequence, and the first retry that `keepRetry` keeps against the result's
 * score becomes the returned result (AC-3); no keepable retry returns the
 * loop's result (AC-4). A failed retry compile ends the loop at once, as a
 * failed loop compile does (AC-10).
 */
async function compileSettled(options: SettleOptions): Promise<Settled | null> {
  const {typ, compile, step: announce, fallback, limit, cancelled} = options;
  const looping = typ.includes(FIT_HINT_LINES);
  let step: FitStep = {mode: 'seeded', hints: []};
  let source = typ;
  for (let n = 1; ; n++) {
    if (cancelled()) return null;
    announce(n, limit);
    const result = await compile(source, options.lineMap);
    if (cancelled()) return null;
    if (!result.ok || !looping) {
      return {result, source, pinned: false};
    }
    const next = nextFitCompile(step, result.settled, result.fitDecisions);
    if (next === null) {
      const pinned = step.mode === 'pinned' && result.settled === true;
      if (!pinned) return {result, source, pinned};
      // US-049 AC-1 to AC-12: the retry steps after a settled pinned result.
      const retries = retrySteps(
        step,
        result.fitDecisions ?? [],
        RETRY_BUDGET_CAP,
      );
      const best = retryScoreOf(result);
      let tries = 0;
      for (const retry of retries) {
        if (cancelled()) return null;
        announce(n + ++tries, limit);
        const retrySource = withFitHints(typ, retry.hints, true);
        const retryResult = await compile(retrySource, options.lineMap);
        if (cancelled()) return null;
        // AC-8, AC-10: a retry is one compile; a failed one ends the loop.
        if (!retryResult.ok) {
          return {
            result: retryResult,
            source: retrySource,
            pinned: false,
          };
        }
        // AC-3, AC-9: the first keepable retry is the result; a retry that
        // does not settle is rejected and the next step still runs.
        if (keepRetry(best, retryScoreOf(retryResult))) {
          return {
            result: retryResult,
            source: retrySource,
            pinned: true,
          };
        }
      }
      // AC-4: no keepable retry — the loop's settled pinned result stands.
      return {result, source, pinned: true};
    }
    if (next === 'stuck' || n >= limit) {
      const at100 = fallback === undefined ? null : await fallback();
      if (at100 === null) {
        return {result, source, pinned: false};
      }
      if (cancelled()) return null;
      announce(1, limit);
      return {
        result: await compile(at100.typ, at100.lineMap),
        source: at100.typ,
        fallback: {...at100, fitCompiles: n},
        pinned: false,
      };
    }
    step = next;
    source = withFitHints(typ, next.hints, next.mode === 'pinned');
  }
}
