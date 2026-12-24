// US-007: the pure parts of compiling inside the plugin: the names of the
// exported files, the text of a compile error, and the request/result types.
// No Obsidian, Node or I/O imports.

import type {LineMapEntry} from '../convert/types';
import {CORE_STRINGS} from '../strings';

export {
  FIT_COMPILE_LIMIT,
  IMAGE_FIT_OFF_WARNING,
  LAYOUT_NOT_SETTLED_WARNING,
  RETRY_BUDGET_CAP,
  compilingNotice,
  keepRetry,
  layoutSettled,
  nextFitCompile,
  retrySteps,
  unsettledFitWarnings,
  withFitHints,
  withKeepDropped,
  withKeepBreakBefore,
  KEEP_DROPPED_LINE,
  KEEP_BREAK_BEFORE_LINE,
  keepTooLongLines,
  keepBreakUnneeded,
  keepPageEmptyWarnings,
  keepLastCheckLines,
  keepCrossingLines,
  keepNewlyCrossing,
  keepLateCrossers,
  keepCheckBreakLines,
  keepCheckSplit,
  keepPass,
  keepTooLongWarning,
  keepNotSettledWarning,
  keepCheckNotSettledWarning,
  keepRecompileFailedWarning,
  typstLineArray,
  KEEP_PASS_LIMIT,
  type KeepSpan,
  type KeepPre,
  type KeepPassState,
  type KeepPassResult,
  type KeepCheckSplit,
  type FitHint,
  type FitStep,
  type RetryScore,
} from './settle';
export {
  COLUMN_COMPILE_LIMIT,
  columnSegments,
  columnSegmentsFit,
  columnStep,
  columnsRecompileFailedWarning,
  columnsUnbalancedWarnings,
  repairedSlack,
  segmentFits,
  withColumnState,
  withColumnsUnbalanced,
  type ColumnSegment,
  type ColumnState,
  type ColumnStep,
} from './columns';

/** What the compiler is given (US-007 AC-11). */
export interface CompileRequest {
  /** Name of the main file, for example `Rules.typ`; errors name this file. */
  file: string;
  /** The Typst source of the main file. */
  source: string;
  /** #46: the Markdown path and marked lines for this exact Typst source. */
  markdown?: {path: string; lines: readonly LineMapEntry[]};
  /** Files the document reads (assets, template), by path below the export folder. */
  files: Readonly<Record<string, Uint8Array>>;
  /** Font files (US-010). */
  fonts: readonly Uint8Array[];
}

/** The outcome of a compile; `error` is the text for the notice (US-007 AC-4). */
export type CompileResult =
  | {
      ok: true;
      pdf: Uint8Array;
      /**
       * US-028 AC-5: the image fit decisions read back after the compile, in
       * document order; absent when the document has none or the query failed.
       */
      fitDecisions?: unknown[];
      /**
       * US-028 AC-14: false when Typst warned that the layout did not
       * converge; absent when the warnings could not be read.
       */
      settled?: boolean;
      /** US-014 AC-1: Typst variable-font diagnostics for this compile. */
      fontWarnings?: string[];
      /**
       * US-032 AC-10: the entries' `<o2t-entry>` and `<o2t-entry-end>` facts;
       * absent when the document places no entries or the query failed.
       */
      entryPlaces?: unknown[];
      entryEnds?: unknown[];
      /** US-033 AC-13: the section openers' facts. */
      entrySections?: unknown[];
      /** US-034 AC-2: the block images' drawn widths (`<o2t-image>`). */
      images?: unknown[];
      /** US-036 AC-3: the encounter sheets' facts (`<o2t-sheet>`). */
      sheets?: unknown[];
      /**
       * US-052 AC-5 (#227): the keep regions' spans read back after the
       * compile (`{line, spread, start, end}` per region); absent when the
       * document has no keep regions or the query failed.
       */
      keepSpans?: unknown[];
      /**
       * RPG Publisher US-008 AC-3, AC-9: the statblocks' `<o2t-statblock>`
       * facts; absent without the extended helper or when the query failed.
       */
      statblocks?: unknown[];
      /**
       * RPG Publisher US-018 AC-5 (#62): the column segments'
       * `<o2t-columns-balance>` records; absent without column stretches or
       * when the query failed.
       */
      columnBalance?: unknown[];
      spreadOverflow?: unknown[];
      /** RPG Publisher US-021 AC-3: the folio rows shrunk below 6 pt. */
      marginaliaSmall?: unknown[];
      /** US-021 AC-10: the picture height available at each declaration. */
      marginaliaPicture?: unknown[];
      /** RPG Publisher #103 (US-022 AC-11): footnote texts before their marks. */
      footnoteEarly?: unknown[];
      /**
       * US-024 AC-4 (#122): the version the bundled compiler reports about
       * itself (`sys.version`), asked after a Book compile; absent when it was
       * not asked or the answer failed. Informational only.
       */
      engineVersion?: string;
    }
  | {
      ok: false;
      kind: 'typst' | 'worker';
      error: string;
      /** As on success: the bundled compiler's version, when it answered. */
      engineVersion?: string;
    };

/** The names of the files an export writes for one note. */
export interface ExportNames {
  base: string;
  typ: string;
  pdf: string;
  template: string;
  /** US-036 AC-5: the A4 encounter sheet, `<base> - Encounter Sheet.*`. */
  sheetTyp: string;
  sheetPdf: string;
}

/** The fixed name of the template copy (US-008). */
const TEMPLATE_FILE = 'template.typ';

/**
 * US-007 AC-1, AC-1b: `<note>.typ` and `<note>.pdf` next to `template.typ`.
 * A note called `template` (any case) would replace the template copy, so its
 * files are `template-note.*`.
 */
export function exportNames(noteName: string): ExportNames {
  const base =
    noteName.toLowerCase() === 'template' ? 'template-note' : noteName;
  return {
    base,
    typ: `${base}.typ`,
    pdf: `${base}.pdf`,
    template: TEMPLATE_FILE,
    // US-036 AC-5: never equal to the others, also ignoring case (the
    // suffix makes the name longer than the note's own).
    sheetTyp: `${base} - Encounter Sheet.typ`,
    sheetPdf: `${base} - Encounter Sheet.pdf`,
  };
}

const ERROR_LINE = /^(.+):(\d+):(\d+): error: (.*)$/;

/**
 * US-007 AC-4: the first error of the compiler's text as a notice, for
 * example `Typst error at test.typ:41:8: unknown variable: foo`. The compiler
 * writes `<path>:<line>:<column>: error: <text>`; the leading `/` of the path
 * is dropped. Any other text becomes `Typst error: <first line>`.
 */
export function formatCompileError(raw: string): string {
  const lines = raw
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  for (const line of lines) {
    const match = ERROR_LINE.exec(line);
    if (match === null) continue;
    const [, path, row, column, text] = match;
    const shown = (path as string).replace(/^\//, '');
    return CORE_STRINGS.compile.errorAt(
      shown,
      row as string,
      column as string,
      text as string,
    );
  }
  return CORE_STRINGS.compile.error(
    lines[0] ?? CORE_STRINGS.compile.unknownError,
  );
}
