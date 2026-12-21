import {strandedHeadingWarnings} from '../../core/emit/stranded-heading';
import {
  footnoteRepairImproved,
  footnoteRepairPass,
} from '../../core/compile/footnote-repair';
// US-012 AC-4, AC-5, AC-6, AC-8, AC-9, AC-11: the preview controller. It decides
// which note is shown, when a compile starts, which result is shown, and who has
// priority; it draws nothing and imports nothing from Obsidian. Timers, the
// preparation and the compile are injected.
import {spreadOverflowWarnings} from '../../core/emit/table';
import {imageFacts, lowDpiWarnings} from '../../core/checks/print';
import type {CompileRequest} from '../../core/compile';
import {
  fitDecisionWarnings,
  fitKindWarnings,
  marginaliaSmallWarnings,
  marginaliaPictureWarnings,
  footnoteEarlyWarnings,
} from '../../core/emit';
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
} from '../../core/entries/report';
import {MIN_DPI_BUILTIN} from '../../core/layout/page-setup';
import {ENTRY_BUILTINS} from '../../core/markers';
import {aspectOf} from '../../core/preview/canvas';
import {
  RANGE_MESSAGE,
  pagesToShow,
  parsePageRange,
  type PageRange,
} from '../../core/preview/range';
import type {StatusState} from '../../core/preview/status';
import type {PreviewChecks} from './request';
import {STRINGS} from '../strings';

/** US-012 AC-5: the delay after the last style change. */
export const PREVIEW_DELAY_MS = 500;

/** The outcome of one compile: the pages of the document or an error. */
export type PreviewCompile =
  | {
      ok: true;
      pageCount: number;
      /** The page size in points. */
      pageSize: {width: number; height: number};
      /** What the drawing needs (the renderer document). */
      document: unknown;
      /** Frees the document (US-012 AC-8, memory). */
      release?: () => void;
      /** US-028 AC-5: the image fit decisions of this compile, if any. */
      fitDecisions?: unknown[];
      /** US-028 AC-14: false when Typst's layout did not settle. */
      settled?: boolean;
      /** US-032 AC-10: the entries' facts of this compile, if any. */
      entryPlaces?: unknown[];
      entryEnds?: unknown[];
      entrySections?: unknown[];
      /** US-034 AC-2: the block images' drawn widths of this compile. */
      images?: unknown[];
      /** US-036 AC-3: the encounter sheets' facts of this compile. */
      sheets?: unknown[];
      /** RPG Publisher US-008 AC-3, AC-9: the statblocks' facts of this compile. */
      statblocks?: unknown[];
      spreadOverflow?: unknown[];
      /** RPG Publisher US-021 AC-3: the folio rows shrunk below 6 pt. */
      marginaliaSmall?: unknown[];
      /** US-021 AC-10: the picture height available at each declaration. */
      marginaliaPicture?: unknown[];
      /** RPG Publisher #103 (US-022 AC-11): footnote texts before their marks. */
      footnoteEarly?: unknown[];
    }
  | {ok: false; error: string};

/** A running compile that can be ended (US-012 AC-8). */
export interface CompileJob {
  result: Promise<PreviewCompile>;
  cancel(): void;
}

/** What the preparation gives: the request and the warning count, or a message. */
export type PreparedPreview =
  | ({
      ok: true;
      request: CompileRequest;
      warnings: number;
    } & Partial<PreviewChecks>)
  | {ok: false; error: string};

export interface PreviewDeps {
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  prepare(notePath: string): Promise<PreparedPreview>;
  compile(request: CompileRequest): CompileJob;
  onState(state: PreviewState): void;
}

/** What the panel shows (see the status line, AC-11). */
export interface PreviewState extends StatusState {
  /** The vault path of the shown note, or null. */
  note: string | null;
  /** True while the shown pages are not the current result (AC-4, AC-11). */
  greyed: boolean;
  pages: {
    count: number;
    document: unknown;
    /** Width over height of a page (AC-5). */
    aspect: number;
    size: {width: number; height: number};
  } | null;
  /** The text of the range field and the pages it shows (AC-6). */
  rangeText: string;
  rangeError: string | null;
  rangeMessage: string | null;
  shown: number[];
}

export interface PreviewController {
  readonly state: PreviewState;
  /** AC-4: the last active Markdown note, or null. */
  setNote(path: string | null): void;
  renamed(oldPath: string, newPath: string): void;
  deleted(path: string): void;
  /** AC-4, AC-5: re-reads the note and compiles at once. */
  refresh(): void;
  /** AC-5: a value the conversion reads changed; compiles after the delay. */
  styleChanged(): void;
  /** AC-6: applies the text of the range field; never compiles. */
  setRange(text: string): void;
  /** AC-9 */
  exportStarted(): void;
  exportFinished(): void;
  /** Ends the compile and the timer and frees the document. */
  dispose(): void;
}

const nameOf = (path: string | null): string | null =>
  path === null
    ? null
    : path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/i, '');

/**
 * US-012 AC-4 to AC-11: creates the controller. A result is shown only when no
 * newer request, style change, export or `dispose` happened since its compile
 * began (a counter, AC-8); a result that is not shown is released at once.
 */
export function createPreviewController(deps: PreviewDeps): PreviewController {
  let target: string | null = null;
  let running: CompileJob | null = null;
  let timer: unknown = null;
  let counter = 0;
  let exporting = false;
  let waiting = false;
  let disposed = false;
  let statusBeforeExport: PreviewState['status'] = 'no-note';
  let range: PageRange = {kind: 'all'};
  let release: (() => void) | null = null;
  let state: PreviewState = {
    status: 'no-note',
    note: null,
    noteName: null,
    error: null,
    hint: null,
    warnings: null,
    greyed: false,
    pages: null,
    rangeText: '',
    rangeError: null,
    rangeMessage: null,
    shown: [],
  };

  const emit = (patch: Partial<PreviewState>): void => {
    state = {...state, ...patch};
    if (!disposed) deps.onState(state);
  };

  const applyRange = (): Partial<PreviewState> => {
    if (state.pages === null) return {shown: [], rangeMessage: null};
    const shown = pagesToShow(range, state.pages.count);
    return {shown: shown.pages, rangeMessage: shown.message};
  };

  const freeDocument = (): void => {
    const free = release;
    release = null;
    free?.();
  };

  const clearTimer = (): void => {
    if (timer !== null) deps.clearTimer(timer);
    timer = null;
  };

  const endRunning = (): void => {
    const job = running;
    running = null;
    job?.cancel();
  };

  const fail = (message: string): void => {
    emit({
      status: 'error',
      error: message,
      greyed: state.pages !== null,
    });
  };

  const start = async (): Promise<void> => {
    if (target === null || disposed) return;
    const mine = ++counter;
    const path = target;
    endRunning();
    emit({status: 'compiling', error: null, hint: null, greyed: false});
    let prepared: PreparedPreview;
    try {
      prepared = await deps.prepare(path);
    } catch (error) {
      if (mine !== counter) return;
      const text = error instanceof Error ? error.message : String(error);
      fail(STRINGS.preview.failed(text));
      return;
    }
    if (mine !== counter) return;
    if (!prepared.ok) {
      fail(prepared.error);
      return;
    }
    let job = deps.compile(prepared.request);
    running = job;
    let result: PreviewCompile;
    try {
      result = await job.result;
      if (mine === counter && result.ok) {
        const repair = footnoteRepairPass(
          prepared.request.source,
          prepared.footnoteRepair,
          result.footnoteEarly,
        );
        if (repair !== null) {
          const original = result;
          let candidate: PreviewCompile | undefined;
          try {
            job = deps.compile({...prepared.request, source: repair.source});
            running = job;
            candidate = await job.result;
          } catch {
            // The original preview and its warning remain available.
          }
          if (
            candidate?.ok &&
            footnoteRepairImproved(
              repair,
              result.footnoteEarly ?? [],
              candidate.footnoteEarly,
            )
          ) {
            original.release?.();
            result = candidate;
          } else if (candidate?.ok) {
            candidate.release?.();
          }
        }
      }
    } catch (error) {
      if (running === job) running = null;
      if (mine !== counter) return;
      const text = error instanceof Error ? error.message : String(error);
      fail(STRINGS.preview.failed(text));
      return;
    }
    if (running === job) running = null;
    if (mine !== counter) {
      if (result.ok) result.release?.();
      return;
    }
    if (!result.ok) {
      fail(result.error);
      return;
    }
    freeDocument();
    release = result.release ?? null;
    state = {
      ...state,
      pages: {
        count: result.pageCount,
        document: result.document,
        aspect: aspectOf(result.pageSize),
        size: result.pageSize,
      },
    };
    emit({
      status: 'ready',
      error: null,
      hint: null,
      greyed: false,
      // US-028 AC-5 (decision 8): the fit warnings of this run count too;
      // AC-14 (decision C): and LAYOUT_NOT_SETTLED when it did not settle.
      warnings:
        prepared.warnings +
        fitDecisionWarnings(result.fitDecisions ?? []).length +
        // US-048 AC-7 (#214): the undefined-kind warnings of this run count too.
        fitKindWarnings(
          result.fitDecisions ?? [],
          Object.keys(prepared.imageKinds ?? {}),
        ).length +
        (result.settled === false ? 1 : 0) +
        // US-032 AC-10: the entries' layout warnings of this compile.
        entryLayoutWarnings(
          (result.entryPlaces ?? []) as EntryPlaceFact[],
          (result.entryEnds ?? []) as EntryEndFact[],
          {emptyWarn: prepared.emptyWarn ?? ENTRY_BUILTINS.emptyWarn},
        ).length +
        sectionWarnings(
          (result.entrySections ?? []) as SectionFact[],
          (result.entryPlaces ?? []) as EntryPlaceFact[],
          (result.entryEnds ?? []) as EntryEndFact[],
        ).length +
        // US-034 AC-4: images below the print resolution, as in the export.
        lowDpiWarnings(
          [...(prepared.fixedImages ?? []), ...imageFacts(result.images ?? [])],
          prepared.pixelWidths ?? {},
          prepared.minDpi ?? MIN_DPI_BUILTIN,
        ).length +
        // US-036 AC-3 (decision 2): boxes under 2.0 mm on the sheet page.
        sheetWarnings((result.sheets ?? []) as SheetFact[]).length +
        // RPG Publisher US-008 AC-3, AC-9: the statblock warnings, as in the export.
        statblockWarnings((result.statblocks ?? []) as StatblockFact[]).length +
        spreadOverflowWarnings(result.spreadOverflow ?? []).length +
        marginaliaSmallWarnings(result.marginaliaSmall ?? []).length +
        marginaliaPictureWarnings(result.marginaliaPicture ?? []).length +
        footnoteEarlyWarnings(result.footnoteEarly ?? []).length +
        strandedHeadingWarnings(result.footnoteEarly ?? []).length,
      ...applyRange(),
    });
  };

  const due = (): void => {
    timer = null;
    if (exporting) waiting = true;
    else void start();
  };

  return {
    get state() {
      return state;
    },

    setNote(path) {
      if (path === null) {
        target = null;
        counter++;
        clearTimer();
        endRunning();
        freeDocument();
        state = {...state, pages: null};
        emit({
          status: 'no-note',
          note: null,
          noteName: null,
          error: null,
          hint: null,
          greyed: false,
          ...applyRange(),
        });
        return;
      }
      if (path === target) return;
      const first = target === null;
      target = path;
      if (first) {
        emit({note: path, noteName: nameOf(path)});
        if (exporting) waiting = true;
        else void start();
        return;
      }
      emit({
        note: path,
        noteName: nameOf(path),
        hint: STRINGS.preview.noteChanged,
        greyed: state.pages !== null,
      });
    },

    renamed(oldPath, newPath) {
      if (target !== oldPath) return;
      target = newPath;
      emit({note: newPath, noteName: nameOf(newPath)});
    },

    deleted(path) {
      if (target !== path) return;
      this.setNote(null);
    },

    refresh() {
      if (target === null) return;
      clearTimer();
      if (exporting) {
        waiting = true;
        return;
      }
      void start();
    },

    styleChanged() {
      if (target === null || disposed) return;
      counter++;
      clearTimer();
      timer = deps.setTimer(due, PREVIEW_DELAY_MS);
    },

    setRange(text) {
      const parsed = parsePageRange(text);
      if (!parsed.ok) {
        emit({rangeError: parsed.message || RANGE_MESSAGE});
        return;
      }
      range = parsed.range;
      emit({rangeText: text, rangeError: null, ...applyRange()});
    },

    exportStarted() {
      if (exporting) return;
      exporting = true;
      if (running !== null || state.status === 'compiling') waiting = true;
      counter++;
      endRunning();
      statusBeforeExport =
        state.status === 'compiling' ? 'ready' : state.status;
      emit({status: 'export'});
    },

    exportFinished() {
      if (!exporting) return;
      exporting = false;
      if (waiting) {
        waiting = false;
        void start();
        return;
      }
      emit({status: statusBeforeExport});
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      counter++;
      clearTimer();
      endRunning();
      freeDocument();
      state = {...state, pages: null};
    },
  };
}
