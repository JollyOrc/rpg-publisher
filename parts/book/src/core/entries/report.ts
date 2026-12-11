// US-032 AC-2, AC-5, AC-7, AC-9 to AC-11: the layout warnings of the entries,
// made from the facts the compile records (`<o2t-entry>`, `<o2t-entry-end>`,
// read with `world.query` after the compile). Pure: no Obsidian, Node, or
// I/O imports. Measuring candidates records nothing, so each warning comes
// from the placed entry only, once (SCAR-038).
import type {Warning} from '../emit/context';

/** What `<o2t-entry>` records (US-031 AC-14, US-032 AC-2, AC-4). */
export interface EntryPlaceFact {
  heading: string;
  layout: string;
  size: 'page' | 'spread' | 'inline';
  page: number;
  /** The block's line in the note (0 when unknown). */
  line?: number;
  asked?: string;
  reason?: string;
  auto?: boolean;
  scale?: number;
}

/** What `<o2t-entry-end>` records (US-032 AC-5, AC-7, AC-9). */
export interface EntryEndFact {
  heading: string;
  page: number;
  overflowLines?: number;
  rightEmpty?: number;
  partnerMoved?: string;
  /** US-047 AC-5, AC-13: the landscape illustration ran on to its own page. */
  runOn?: string;
  /** US-047 AC-5, AC-6, AC-13: the needed scale, whole %, rounded down. */
  need?: number;
  /** US-047 AC-5, AC-6, AC-13: the run's `entries.image.minScale`, whole %. */
  min?: number;
  /** US-048 AC-5 (#213): the illustration's kind as written, or none. */
  kind?: string;
  /** US-048 AC-5 (#213): where `min` came from — the picture or the run. */
  minOf?: string;
  /** US-047 AC-7, AC-13: the lines the text alone runs over. */
  textLines?: number;
}

/**
 * US-047 AC-5 to AC-7: the layouts with an illustration slot; text-only
 * layouts and `full-image` keep the US-032 text.
 */
const SLOT_LAYOUTS = new Set([
  'page-landscape',
  'page-portrait',
  'spread-landscape',
  'spread-portrait',
]);

/**
 * US-047 | AC-5 to AC-8, AC-13 (#209): the `ENTRY_OVERFLOW` message after
 * the heading. A slot layout whose text alone runs over (`textLines`) says
 * so, without a percentage; a run-on illustration (`runOn: "image"`) is
 * named instead of "lines over"; portrait columns over keep "about N lines
 * over"; both add the needed scale when `need` and `min` are whole numbers
 * (under 10: no allowed scale fits). The partner ending closes the first
 * sentence. Facts without the new fields, text-only layouts and
 * `full-image` give the US-032 text.
 */
function overflowText(
  layout: string,
  end: EntryEndFact,
  over: number,
  moved: string,
): string {
  const today = `${layout}, about ${over} lines over${moved}`;
  if (!SLOT_LAYOUTS.has(layout)) return today;
  const {textLines, runOn, need, min} = end;
  if (Number.isInteger(textLines) && (textLines as number) > 0) {
    return `${layout}, the text alone runs over by about ${String(textLines)} lines${moved}.`;
  }
  if (!Number.isInteger(need) || !Number.isInteger(min)) return today;
  // US-048 AC-6 (#213/#214 seam): a record with `minOf: 'picture'` names
  // that picture's own floor; without it the US-047 "for this run" text stays.
  const whose = end.minOf === 'picture' ? 'this picture' : 'this run';
  const scale =
    (need as number) < 10
      ? 'It does not fit there at any allowed scale (10–100 %).'
      : `It needs ${String(need)} % to fit; minScale for ${whose} is ${String(min)} %.`;
  const first =
    runOn === 'image'
      ? `${layout}, the illustration runs on to its own page${moved}`
      : today;
  return `${first}. ${scale}`;
}

/** US-032 AC-9: the layouts whose right page can stay empty. */
const SPREADS_WITH_TEXT = new Set([
  'spread-text',
  'spread-landscape',
  'spread-portrait',
]);

/**
 * US-032 | AC-2, AC-5, AC-7, AC-9 to AC-11, US-031 AC-4: the warnings of the
 * placed entries, in their order, each at most once (facts repeated for an
 * entry laid out twice give one warning):
 * - `ENTRY_LAYOUT_CONFLICT "<h>": <asked> → <used> (<reason>)` for a replaced
 *   layout, else `ENTRY_AUTO "<h>": <layout>` for a chosen one;
 * - `ENTRY_OVERFLOW "<h>": <layout>, about <N> lines over` (with
 *   `(partner "<p>" moved)`); US-047 AC-5 to AC-8 name a run-on
 *   illustration, portrait columns over or the text alone (`overflowText`);
 * - `ENTRY_SPREAD_EMPTY "<h>": <layout>, right page <P> % empty – consider an
 *   illustration or trimming` when `emptyWarn` is above 0 and the right page
 *   of a spread with text is at least that empty.
 * Inline entries (outside the chapters, nested) have no layout and no facts
 * of their own here. Ends pair with places by heading, in order.
 */
export function entryLayoutWarnings(
  places: readonly EntryPlaceFact[],
  ends: readonly EntryEndFact[],
  options: {emptyWarn: number},
): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  const add = (code: string, message: string, line: number): void => {
    const key = `${code} ${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({code, message, line});
  };
  const used = new Set<number>();
  for (const place of places) {
    if (place.size === 'inline') continue;
    const name = `"${place.heading}"`;
    const line = place.line ?? 0;
    if (place.asked !== undefined) {
      add(
        'ENTRY_LAYOUT_CONFLICT',
        `${name}: ${place.asked} → ${place.layout} (${place.reason ?? ''})`,
        line,
      );
    } else if (place.auto === true) {
      add('ENTRY_AUTO', `${name}: ${place.layout}`, line);
    }
    const at = ends.findIndex(
      (end, i) => !used.has(i) && end.heading === place.heading,
    );
    if (at < 0) continue;
    used.add(at);
    const end = ends[at] as EntryEndFact;
    const over = end.overflowLines ?? 0;
    if (over > 0) {
      const moved =
        end.partnerMoved === undefined
          ? ''
          : ` (partner "${end.partnerMoved}" moved)`;
      add(
        'ENTRY_OVERFLOW',
        `${name}: ${overflowText(place.layout, end, over, moved)}`,
        line,
      );
    }
    const empty = end.rightEmpty;
    if (
      options.emptyWarn > 0 &&
      empty !== undefined &&
      SPREADS_WITH_TEXT.has(place.layout) &&
      empty >= options.emptyWarn
    ) {
      add(
        'ENTRY_SPREAD_EMPTY',
        `${name}: ${place.layout}, right page ${empty} % empty – consider an illustration or trimming`,
        line,
      );
    }
  }
  return out;
}

/** What `<o2t-section>` records (US-033 AC-1, AC-4). */
export interface SectionFact {
  section: string;
  /** The opener page. */
  page: number;
  /** The page the intro ends on. */
  introEnd: number;
  /** The chapter's first section (it shares the chapter's opener page). */
  first?: boolean;
}

/**
 * US-033 | AC-3, AC-4, AC-13, US-031 AC-10: the page warnings of the
 * entries chapters, from the compile's facts, each once:
 * - `SECTION_INTRO_OVERFLOW "<section>"` for an intro that runs on;
 * - `ENTRY_BLANK_PAGE "<section>"` when a page between the previous
 *   section's last page and this opener holds nothing (the opener could not
 *   reuse a free right page);
 * - `ENTRY_UNPAIRED "<heading>"` for a page entry on a left page that does
 *   not overflow, is followed by another entry or opener, and whose right
 *   page holds neither an entry nor an opener.
 * The gap page after a long intro is not reported as blank (AC-4).
 */
export function sectionWarnings(
  sections: readonly SectionFact[],
  places: readonly EntryPlaceFact[],
  ends: readonly EntryEndFact[],
): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  const add = (code: string, message: string, line: number): void => {
    const key = `${code} ${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({code, message, line});
  };
  const placed = places.filter((p) => p.size !== 'inline');
  const endOf = (heading: string, page: number): number =>
    ends.find((e) => e.heading === heading && e.page >= page)?.page ?? page;
  const unique = sections.filter(
    (s, i) =>
      sections.findIndex(
        (t) => t.section === s.section && t.page === s.page,
      ) === i,
  );
  unique.forEach((s, i) => {
    if (s.introEnd > s.page) add('SECTION_INTRO_OVERFLOW', `"${s.section}"`, 0);
    const before = unique[i - 1];
    // The first section of a chapter shares the chapter's opener page.
    if (before === undefined || s.first === true) return;
    const used = placed
      .filter((p) => p.page > before.page && p.page < s.page)
      .map((p) => endOf(p.heading, p.page));
    const last = Math.max(before.introEnd, ...used);
    if (s.page - last > 1) add('ENTRY_BLANK_PAGE', `"${s.section}"`, 0);
  });
  const openers = new Set(unique.map((s) => s.page));
  const starts = new Set(placed.map((p) => p.page));
  const lastPage = Math.max(0, ...placed.map((p) => p.page), ...openers);
  for (const p of placed) {
    if (p.size !== 'page' || p.page % 2 !== 0) continue;
    if (endOf(p.heading, p.page) > p.page) continue;
    // Something placed after it: the last entry's right page is what the
    // chapter's next part (US-033's quick reference, the next chapter) uses.
    if (p.page >= lastPage) continue;
    if (!starts.has(p.page + 1) && !openers.has(p.page + 1))
      add('ENTRY_UNPAIRED', `"${p.heading}"`, p.line ?? 0);
  }
  return out;
}

/** What `<o2t-sheet>` records (US-036 AC-3, AC-8, AC-7a). */
export interface SheetFact {
  form: 'A4' | 'book';
  rows: number;
  columns: number;
  /** The tick boxes' size in mm. */
  boxMm: number;
  /**
   * US-036 AC-7a (#157): the key line — the gap between its items in mm
   * (4 to 1.5), its number of lines (0 without a track), and how far each
   * icon is moved below the baseline in mm. Read by the tests; no warning
   * is made from it. Optional: facts written before #157 lack it.
   */
  key?: {gapMm: number; lines: number; shiftMm: number};
}

/**
 * US-036 | AC-3 (decision 2): `ENCOUNTER_SHEET_SMALL_BOXES "<form>": <size>
 * mm (min 2.0)` once per form whose boxes are under 2.0 mm (the size
 * rounded to 0.1 mm), in the order the forms come.
 */
export function sheetWarnings(sheets: readonly SheetFact[]): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  for (const s of sheets) {
    if (seen.has(s.form) || !(s.boxMm < 2.0)) continue;
    seen.add(s.form);
    out.push({
      code: 'ENCOUNTER_SHEET_SMALL_BOXES',
      message: `"${s.form}": ${s.boxMm.toFixed(1)} mm (min 2.0)`,
      line: 0,
    });
  }
  return out;
}

/**
 * What `<o2t-statblock>` records (US-030 AC-15; RPG Publisher US-008 AC-3,
 * AC-9 add `tables`, `height`, `room` and `line`, written only by the
 * extended helper).
 */
export interface StatblockFact {
  band: string;
  parts?: string[];
  /** US-008 AC-3: each drawn table row, its values' size (pt) and wide columns. */
  tables?: {name: string; size: number; wide: string[]}[];
  /** US-008 AC-9: the drawn statblock's height in mm. */
  height?: number;
  /** US-008 AC-9: the page's text height in mm; none outside a page. */
  room?: number | null;
  /** The block's line in the note (0 when unknown). */
  line?: number;
}

/**
 * RPG Publisher US-008 | AC-3, AC-9: the statblock warnings of a compile,
 * from its `<o2t-statblock>` facts, each once, in fact order:
 * - `STATBLOCK_VALUE_TOO_WIDE "<band>": <labels>` for a fact whose table
 *   rows name wide columns (the labels joined with `, `, rows in order);
 * - `STATBLOCK_TOO_TALL "<band>"` for a fact whose `height` is over its
 *   `room` (a fact without both gives none: the old helper, or the API).
 * Only reads the facts (SCAR-038).
 */
export function statblockWarnings(
  facts: readonly StatblockFact[],
): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  const add = (code: string, message: string, line: number): void => {
    const key = `${code} ${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({code, message, line});
  };
  for (const f of facts) {
    const name = `"${f.band}"`;
    const line = f.line ?? 0;
    const wide = (f.tables ?? []).flatMap((t) => t.wide);
    if (wide.length > 0)
      add('STATBLOCK_VALUE_TOO_WIDE', `${name}: ${wide.join(', ')}`, line);
    if (
      typeof f.height === 'number' &&
      typeof f.room === 'number' &&
      f.height > f.room
    )
      add('STATBLOCK_TOO_TALL', name, line);
  }
  return out;
}
