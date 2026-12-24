// US-024 AC-3: normalise layout diagnostics and labelled values for both
// compiler backends. The adapters supply only the query and diagnostic ports.
import {SPREAD_OVERFLOW_LABEL} from '../../core/emit/table';
import {layoutSettled} from '../../core/compile';
import {
  FIT_DECISION_LABEL,
  IMAGE_FACT_LABEL,
  MARGINALIA_SMALL_LABEL,
  MARGINALIA_PICTURE_LABEL,
  KEEP_END_LABEL,
  KEEP_PRE_LABEL,
  KEEP_START_LABEL,
} from '../../core/emit/fit-label';
import {COLUMNS_BALANCE_LABEL} from '../../core/emit/columns';
import {FOOTNOTE_EARLY_LABEL} from '../../core/emit/footnote';

/** The part of the typst.ts compiler `readLayoutFacts` uses. */
interface QueryCompiler {
  runWithWorld<T>(
    options: {mainFilePath: string},
    cb: (world: {
      compile(options?: {diagnostics: 'unix'}): Promise<unknown>;
      query(options: {selector: string; field?: string}): Promise<unknown>;
    }) => Promise<T>,
  ): Promise<T>;
}

/** The world `readLayoutFacts` queries (US-028 AC-5). */
type QueryWorld = Parameters<Parameters<QueryCompiler['runWithWorld']>[1]>[0];

/**
 * #200 (US-028 AC-5, US-032 AC-10, US-034 AC-2): the values the document
 * recorded under `label` (`query` by the label, field `value`), parsed when
 * typst.ts gives them as text. A list, or null for anything else. Throws what
 * the query or the parse throws; each caller decides what it loses then.
 */
async function queryList(
  world: QueryWorld,
  label: string,
): Promise<unknown[] | null> {
  const out = await world.query({selector: `<${label}>`, field: 'value'});
  const values: unknown = typeof out === 'string' ? JSON.parse(out) : out;
  return Array.isArray(values) ? values : null;
}

/** What the world says after a compile (US-028 AC-5, AC-14). */
export interface LayoutFacts {
  /** False when Typst warned that the layout did not converge. */
  settled?: boolean;
  /** US-014 AC-1: distinct variable-font warnings from the compiler. */
  fontWarnings?: string[];
  /** The image fit decisions in document order. */
  fitDecisions?: unknown[];
  /** US-032 AC-10: the entries' `<o2t-entry>` and `<o2t-entry-end>` facts. */
  entryPlaces?: unknown[];
  entryEnds?: unknown[];
  /** US-033 AC-13: the section openers' `<o2t-section>` facts. */
  entrySections?: unknown[];
  /** US-034 AC-2: the block images' `<o2t-image>` drawn widths. */
  images?: unknown[];
  /** US-036 AC-3: the encounter sheets' `<o2t-sheet>` facts. */
  sheets?: unknown[];
  /** US-052 AC-5 (#227): the keep regions' spans `{line, spread, start, end}`. */
  keepSpans?: unknown[];
  /** RPG Publisher US-008 AC-3, AC-9: the statblocks' `<o2t-statblock>` facts. */
  statblocks?: unknown[];
  /** RPG Publisher US-018 AC-5 (#62): the `<o2t-columns-balance>` records. */
  columnBalance?: unknown[];
  spreadOverflow?: unknown[];
  /** RPG Publisher US-021 AC-3: the folio rows shrunk below 6 pt. */
  marginaliaSmall?: unknown[];
  /** US-021 AC-10: the picture height available at each declaration. */
  marginaliaPicture?: unknown[];
  /** RPG Publisher #103 (US-022 AC-11): footnote texts before their marks. */
  footnoteEarly?: unknown[];
}

const VARIABLE_FONT_DIAGNOSTIC =
  /^.*: warning: (variable fonts are not currently supported and may render incorrectly(?:, hints: .*)?)$/;

/** US-014 AC-1, AC-2: retain Typst's warning and hint, without its Typst location. */
function variableFontWarnings(diagnostics: readonly unknown[]): string[] {
  const warnings = new Set<string>();
  for (const diagnostic of diagnostics) {
    if (typeof diagnostic !== 'string') continue;
    const message = VARIABLE_FONT_DIAGNOSTIC.exec(diagnostic)?.[1];
    if (message !== undefined) warnings.add(message);
  }
  return [...warnings];
}

/**
 * US-028 | AC-14, AC-5: Opens one typst.ts world on the compiled main file
 * (`runWithWorld`), compiles it with `diagnostics: 'unix'` (options read
 * from `compiler.d.mts`: `DiagOpts.diagnostics`; measured 2026-11-03: the
 * only call that returns Typst's warnings, 0–6 ms after the compile) and
 * sets `settled` by `layoutSettled` when the diagnostics are a list; with
 * `decisions`, also reads the image fit decisions there (`query` by the
 * label, field `value`; a list as text or array, else none). A thrown world
 * gives nothing, a thrown query no decisions: a compile never fails on it.
 */
export async function readLayoutFacts(
  compiler: QueryCompiler,
  mainFilePath: string,
  decisions: boolean,
  entries = false,
  images = false,
  keeps = false,
  statblocks = false,
  columns = false,
  spreads = false,
  marginalia = false,
  footnotes = false,
  marginaliaPictures = false,
): Promise<LayoutFacts> {
  try {
    return await compiler.runWithWorld({mainFilePath}, async (world) => {
      const compiled = await world.compile({diagnostics: 'unix'});
      const diagnostics = (compiled as {diagnostics?: unknown} | null)
        ?.diagnostics;
      const facts: LayoutFacts = {};
      if (Array.isArray(diagnostics)) {
        facts.settled = layoutSettled(diagnostics);
        const fontWarnings = variableFontWarnings(diagnostics);
        if (fontWarnings.length > 0) facts.fontWarnings = fontWarnings;
      }
      // US-032 AC-10: the entries' facts, when the document places entries.
      if (entries) {
        try {
          const read = (label: string) => queryList(world, label);
          const places = await read('o2t-entry');
          const ends = await read('o2t-entry-end');
          const sections = await read('o2t-section');
          // US-036 AC-3: the sheet page's facts (small boxes).
          const sheets = await read('o2t-sheet');
          if (sheets !== null && sheets.length > 0) facts.sheets = sheets;
          if (places !== null && ends !== null) {
            facts.entryPlaces = places;
            facts.entryEnds = ends;
            facts.entrySections = sections ?? [];
          }
        } catch {
          // no facts, no entry warnings
        }
      }
      // RPG Publisher US-008 AC-3, AC-9: the statblocks' facts (too wide, too
      // tall); a failed query gives no statblock warnings.
      if (statblocks) {
        try {
          const values = await queryList(world, 'o2t-statblock');
          if (values !== null) facts.statblocks = values;
        } catch {
          // no facts, no statblock warnings
        }
      }
      // RPG Publisher US-018 AC-5 (#62): the column segments' balance
      // records; a failed query leaves the stretches as compiled.
      if (columns) {
        try {
          const values = await queryList(world, COLUMNS_BALANCE_LABEL);
          if (values !== null) facts.columnBalance = values;
        } catch {
          // no records, no balancing compile
        }
      }
      if (spreads) {
        try {
          const values = await queryList(world, SPREAD_OVERFLOW_LABEL);
          if (values !== null) facts.spreadOverflow = values;
        } catch {
          // No measured spread warnings.
        }
      }
      // RPG Publisher US-021 AC-3: the rows too small to read.
      if (marginalia) {
        try {
          const values = await queryList(world, MARGINALIA_SMALL_LABEL);
          if (values !== null) facts.marginaliaSmall = values;
        } catch {
          // no facts, no MARGINALIA_SMALL
        }
      }
      // US-021 AC-10: the pictures shrunk to fit vertically.
      if (marginaliaPictures) {
        try {
          const values = await queryList(world, MARGINALIA_PICTURE_LABEL);
          if (values !== null) facts.marginaliaPicture = values;
        } catch {
          // No measured picture heights.
        }
      }
      // RPG Publisher #103 (US-022 AC-11): the footnotes printed before
      // their marks; a failed query gives no FOOTNOTE_BEFORE_MARK.
      if (footnotes) {
        try {
          const values = await queryList(world, FOOTNOTE_EARLY_LABEL);
          if (values !== null) facts.footnoteEarly = values;
        } catch {
          // no facts, no FOOTNOTE_BEFORE_MARK
        }
      }
      // US-034 AC-2: the drawn widths, when a helper that records them is in.
      if (images) {
        try {
          const values = await queryList(world, IMAGE_FACT_LABEL);
          if (values !== null) facts.images = values;
        } catch {
          // no facts, no IMAGE_LOW_DPI
        }
      }
      if (decisions) {
        try {
          const values = await queryList(world, FIT_DECISION_LABEL);
          if (values !== null) facts.fitDecisions = values;
        } catch {
          // AC-5: no decisions, no warning.
        }
      }
      if (keeps) {
        try {
          // US-052 AC-5 (#227): a region's start and end records, merged by
          // line; a region is too long when its end spread differs from its
          // start spread (computed by the export, which knows facing pages).
          const starts = await queryList(world, KEEP_START_LABEL);
          const ends = await queryList(world, KEEP_END_LABEL);
          // US-053 AC-7b (#235): the pre records (facing pages only); a
          // failed or empty query leaves the spans without them.
          let pres: unknown[] = [];
          try {
            pres = (await queryList(world, KEEP_PRE_LABEL)) ?? [];
          } catch {
            // no pre records: no break is taken out (AC-7b), AC-7 as before
          }
          if (starts !== null && ends !== null) {
            const num = (v: unknown): v is number =>
              typeof v === 'number' && Number.isFinite(v);
            const endByLine = new Map<
              number,
              {page: number; over: boolean; y?: number; x?: number}
            >();
            for (const e of ends) {
              const r = e as {
                line?: number;
                page?: number;
                over?: boolean;
                y?: unknown;
                x?: unknown;
              };
              if (typeof r.line === 'number' && typeof r.page === 'number')
                endByLine.set(r.line, {
                  page: r.page,
                  over: r.over === true,
                  ...(num(r.y) ? {y: r.y} : {}),
                  ...(num(r.x) ? {x: r.x} : {}),
                });
            }
            const preByLine = new Map<number, unknown>();
            for (const p of pres) {
              const r = p as Record<string, unknown>;
              if (
                num(r.line) &&
                num(r.page) &&
                num(r.y) &&
                num(r.em) &&
                num(r.top) &&
                num(r.bottom)
              ) {
                preByLine.set(r.line, {
                  page: r.page,
                  y: r.y,
                  em: r.em,
                  top: r.top,
                  bottom: r.bottom,
                });
              }
            }
            const spans: unknown[] = [];
            for (const st of starts) {
              const r = st as {
                line?: number;
                spread?: boolean;
                previous?: boolean;
                column?: boolean;
                page?: number;
                y?: unknown;
                x?: unknown;
              };
              const end =
                typeof r.line === 'number' ? endByLine.get(r.line) : undefined;
              if (
                typeof r.line === 'number' &&
                typeof r.page === 'number' &&
                end !== undefined
              ) {
                const pre = preByLine.get(r.line);
                spans.push({
                  line: r.line,
                  spread: r.spread === true,
                  ...(r.previous === true ? {previous: true} : {}),
                  // RPG Publisher US-018 D2 (#61): a region inside a column.
                  ...(r.column === true ? {column: true} : {}),
                  start: r.page,
                  end: end.page,
                  // US-053 AC-7: the end below the page's bottom margin.
                  ...(end.over ? {over: true} : {}),
                  // US-053 AC-7b: positions for the fit test.
                  ...(num(r.y) ? {startY: r.y} : {}),
                  ...(end.y !== undefined ? {endY: end.y} : {}),
                  // RPG Publisher US-018 D2 (#62): across the page, in a column.
                  ...(num(r.x) ? {startX: r.x} : {}),
                  ...(end.x !== undefined ? {endX: end.x} : {}),
                  ...(pre !== undefined ? {pre} : {}),
                });
              }
            }
            if (spans.length > 0) facts.keepSpans = spans;
          }
        } catch {
          // no keep spans, no KEEP_TOO_LONG
        }
      }
      return facts;
    });
  } catch {
    return {};
  }
}
