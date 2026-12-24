// RPG Publisher US-018 (#40, #62) AC-5, AC-6, D4, D5: balancing the column
// stretches between compiles. The helper `o2t-columns` (core/emit/columns.ts)
// sets each column block (a segment) at a balanced height worked out from its
// one-column height and its real start, plus a slack looked up by the
// segment's key, and records where it starts, where its text ends and where
// the text after it starts. This module reads those records, decides which
// segments overflow, gives them more slack or prints them unbalanced, and
// writes the two preamble lines. Pure: no Obsidian, Node, or I/O imports.
//
// The method was measured at G1 (2026-12-15, probe
// `~/Documents/Scratch/rpg-publisher/layout-g0/probe/helper.probe.ts`): fit
// check strict (the text ends inside the text area and at least a line, less
// one point, above the text after it), repair = half the overrun plus half a
// line, at least half a line. Re-reading every position on every pass
// alternated between two layouts and is not used.
import {
  COLUMNS_ALL_OFF_LINE,
  COLUMNS_OFF_LINE,
  COLUMNS_SLACK_LINE,
} from '../emit/columns';
import type {Warning} from '../emit';

/** D4: the most extra compiles for balancing per export. */
export const COLUMN_COMPILE_LIMIT = 3;

/** One segment's three records, merged by key. */
export interface ColumnSegment {
  key: string;
  /** The source line of the section's heading (or `o2t-columns` block). */
  line: number;
  /** The slack in force, pt. */
  slack: number;
  /** One line of body text at column width, pt. */
  ln: number;
  /** The text area's top and bottom, pt from the page top. */
  top: number;
  bottom: number;
  /** Printed unbalanced. */
  off: boolean;
  start: {page: number; y: number};
  end: {page: number; y: number};
  after: {page: number; y: number};
}

const num = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/**
 * AC-5: the segments of a compile's `<o2t-columns-balance>` records, in
 * document order. A key without all three well-formed records is left out
 * (a foreign label or an older engine never makes a repair up).
 */
export function columnSegments(records: readonly unknown[]): ColumnSegment[] {
  const byKey = new Map<string, Record<string, Record<string, unknown>>>();
  const order: string[] = [];
  for (const value of records) {
    if (typeof value !== 'object' || value === null) continue;
    const r = value as Record<string, unknown>;
    if (typeof r.key !== 'string' || typeof r.part !== 'string') continue;
    let parts = byKey.get(r.key);
    if (parts === undefined) {
      parts = {};
      byKey.set(r.key, parts);
      order.push(r.key);
    }
    parts[r.part] = r;
  }
  const out: ColumnSegment[] = [];
  for (const key of order) {
    const {start, end, after} = byKey.get(key) ?? {};
    if (start === undefined || end === undefined || after === undefined)
      continue;
    if (
      !num(start.line) ||
      !num(start.slack) ||
      !num(start.ln) ||
      !num(start.top) ||
      !num(start.bottom) ||
      !num(start.page) ||
      !num(start.y) ||
      !num(end.page) ||
      !num(end.y) ||
      !num(after.page) ||
      !num(after.y)
    )
      continue;
    out.push({
      key,
      line: start.line,
      slack: start.slack,
      ln: start.ln,
      top: start.top,
      bottom: start.bottom,
      off: start.off === true,
      start: {page: start.page, y: start.y},
      end: {page: end.page, y: end.y},
      after: {page: after.page, y: after.y},
    });
  }
  return out;
}

/**
 * AC-5: true when a segment's text stays inside its block: its end lies
 * inside the text area and the text after it starts on a later page, or at
 * least one line (less one point) below the end. An unbalanced segment
 * always fits (Typst flows it).
 */
export function segmentFits(s: ColumnSegment): boolean {
  if (s.off) return true;
  if (s.end.page > s.after.page) return false;
  if (s.end.y > s.bottom + 0.5) return false;
  return s.after.page > s.end.page || s.after.y >= s.end.y + s.ln - 1;
}

/**
 * US-053 AC-25 (#119): true when every balanced column segment of a compile
 * stays inside its block (`segmentFits`, AC-5) — the test the last check puts
 * to a layout before it accepts it. A segment printed unbalanced always fits;
 * a compile without column records (or with records that are not whole, which
 * `columnSegments` leaves out) has nothing to test and fits. Pure: reports
 * nothing, changes no input (SCAR-038).
 */
export function columnSegmentsFit(records: readonly unknown[]): boolean {
  return columnSegments(records).every(segmentFits);
}

/**
 * AC-5 (G1 repair): the slack for an overflowing segment's next compile:
 * the old one plus half its overrun and half a line, at least half a line.
 * The overrun is the end's distance below the text after it: on the same
 * page, or (#62) counted over the pages between, text area by text area
 * (G1 took one line there, and needed more compiles for long sections).
 */
export function repairedSlack(s: ColumnSegment): number {
  const area = s.bottom - s.top;
  const over =
    s.end.page <= s.after.page
      ? s.end.y - s.after.y
      : s.bottom -
        s.after.y +
        (s.end.y - s.top) +
        (s.end.page - s.after.page - 1) * area;
  return round(s.slack + Math.max(s.ln / 2, (over + s.ln) / 2));
}

const round = (n: number): number => Number(n.toFixed(2));

/** AC-5, D4: the balancing state between compiles. */
export interface ColumnState {
  /** Key → slack in pt (only the segments that were repaired). */
  slack: Record<string, number>;
  /** Keys printed unbalanced. */
  off: string[];
}

/** What one balancing step decided. */
export interface ColumnStep {
  /** The next state; null when nothing is to be compiled again. */
  next: ColumnState | null;
  /** The keys newly printed unbalanced by `next`. */
  turnedOff: string[];
}

/**
 * AC-5, D4: one step of the balancing loop after a compile. `used` extra
 * compiles of `limit` are spent. Nothing overflows: done. Budget left: the
 * overflowing segments get more slack. Budget spent: the overflowing
 * segments are printed unbalanced, in one compile more — the only way to
 * print them unbalanced without overlapping text (AC-5: every word, no
 * overlap). Measured 2026-12-15 (#62 G4): spending the last budgeted
 * compile on printing unbalanced left 5 of 24 sweep exports with an
 * unbalanced section; every one of them balanced with that compile spent
 * on a repair. A segment already off and still overflowing is not changed
 * again.
 */
export function columnStep(
  segments: readonly ColumnSegment[],
  state: ColumnState,
  used: number,
  limit: number,
): ColumnStep {
  const bad = segments.filter((s) => !segmentFits(s));
  if (bad.length === 0) return {next: null, turnedOff: []};
  if (used < limit) {
    const slack = {...state.slack};
    for (const s of bad) slack[s.key] = repairedSlack(s);
    return {next: {slack, off: state.off}, turnedOff: []};
  }
  const turnedOff = bad
    .map((s) => s.key)
    .filter((key) => !state.off.includes(key));
  if (turnedOff.length === 0) return {next: null, turnedOff: []};
  return {
    next: {slack: state.slack, off: [...state.off, ...turnedOff]},
    turnedOff,
  };
}

/**
 * AC-5, D4: `typ` with the two balancing lines replaced by `state`. A text
 * without them is returned as it is.
 */
export function withColumnState(typ: string, state: ColumnState): string {
  if (!typ.includes(COLUMNS_SLACK_LINE)) return typ;
  const pairs = Object.entries(state.slack).map(
    ([key, pt]) => `"${key}": ${String(pt)}`,
  );
  const slack =
    pairs.length === 0
      ? COLUMNS_SLACK_LINE
      : `#let o2t-columns-slack = (${pairs.join(', ')})`;
  const off =
    state.off.length === 0
      ? COLUMNS_OFF_LINE
      : `#let o2t-columns-off = (${state.off.map((k) => `"${k}"`).join(', ')},)`;
  return typ
    .replace(COLUMNS_SLACK_LINE, () => slack)
    .replace(COLUMNS_OFF_LINE, () => off);
}

/**
 * AC-8 (amended, owner 2026-12-15, #63): `typ` for the preview, which
 * compiles once and cannot repair an overflowing segment: every segment is
 * printed unbalanced, left column first, so nothing runs below its columns.
 * The only line changed is the off line; a text without column stretches
 * is returned as it is.
 */
export function withColumnsUnbalanced(typ: string): string {
  if (!typ.includes(COLUMNS_OFF_LINE)) return typ;
  return typ.replace(COLUMNS_OFF_LINE, () => COLUMNS_ALL_OFF_LINE);
}

/**
 * AC-5: one `COLUMNS_UNBALANCED` per section with a segment printed
 * unbalanced, at the section heading's line, in line order.
 */
export function columnsUnbalancedWarnings(
  segments: readonly ColumnSegment[],
): Warning[] {
  const lines = new Set<number>();
  for (const s of segments) if (s.off) lines.add(s.line);
  return [...lines]
    .sort((a, b) => a - b)
    .map((line) => ({
      code: 'COLUMNS_UNBALANCED',
      message:
        "The columns of this section could not be balanced within the export's compile budget; printed unbalanced",
      line,
    }));
}

/** AC-5 (rule 8): a balancing re-compile failed; the previous result is kept. */
export function columnsRecompileFailedWarning(error: string): Warning {
  return {
    code: 'COLUMNS_RECOMPILE_FAILED',
    message: `A re-compile to balance the columns failed; the previous result is kept. Typst says: ${error}`,
    line: 0,
  };
}
