// Test support for RPG Publisher #116 (US-053 AC-20 to AC-22): the invented
// books that reproduce the defect and the readers of the facts the stories
// talk about (the breaks that stand, the ones the fit test calls unneeded, the
// empty body pages). Pure: no compiler, no fonts, no file reads — the root
// tests (Publish Game) import it too; the export harness is
// tests/support/keep-last-check.ts.
// Everything here is invented (SCAR-035): filler words, the box titles `Box n`.
import {keepBreakUnneeded, type KeepSpan} from '../../src/core/compile/settle';
import type {PdfPage} from './pdf';

/**
 * `n` filler paragraphs, each about two lines on A5: the text of
 * `filler` in tests/support/book.ts (that file reads fonts when it is
 * imported; the unit test tests/unit/us-053-keep-books-support.test.ts checks
 * that both give the same text).
 */
export const filler = (n: number, word = 'Filler'): string =>
  Array.from(
    {length: n},
    (_, i) =>
      `${word} ${i} lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.`,
  ).join('\n\n');

/** The text area of the A5 print preset of AC-22 (pt from the page top). */
export const KEEP_TOP = 65.2;
export const KEEP_BOTTOM = 532.91;

/** The pre record of a keep span (US-053 AC-7b), as the worker sends it. */
export interface RecordedPre {
  page: number;
  y: number;
  em: number;
  top: number;
  bottom: number;
}

/** One keep span as the worker sends it (`KeepSpan` without its optional extras). */
export interface RecordedSpan {
  line: number;
  spread: boolean;
  start: number;
  end: number;
  startY: number;
  endY: number;
  previous?: boolean;
  column?: boolean;
  startX?: number;
  endX?: number;
  pre?: RecordedPre;
}

/**
 * A record built by hand from the numbers of the story (AC-22), with the
 * fields and relations of a real one (SCAR-028: `recordProblems` states them
 * and the integration test of tests/integration/us-053-keep-last-check-pdf.test.ts
 * checks them against real compiles). `pre` is given as page and y; left out,
 * it is where a compile without the break reads it, the region's own start;
 * `null` writes none (a pair, a column region, an export without facing
 * pages). The text size and the text area are those of AC-22 unless `area`
 * gives another page (SCAR-019).
 */
export function keepRecord(
  line: number,
  start: number,
  startY: number,
  end: number,
  endY: number,
  pre?: {page: number; y: number} | null,
  more: Partial<RecordedSpan> = {},
  area: {em: number; top: number; bottom: number} = {
    em: 10,
    top: KEEP_TOP,
    bottom: KEEP_BOTTOM,
  },
): RecordedSpan {
  const at = pre === undefined ? {page: start, y: startY} : pre;
  return {
    line,
    spread: true,
    start,
    end,
    startY,
    endY,
    ...(at === null ? {} : {pre: {...at, ...area}}),
    ...more,
  };
}

/**
 * The record of a pair region (RPG Publisher US-017, `keepWithPrevious`): no
 * pre record, `spread: false`, `previous: true`. Measured in a real export
 * 2026-12-23 (see the shape test of the integration file).
 */
export const pairRecord = (
  line: number,
  start: number,
  startY: number,
  end: number,
  endY: number,
): RecordedSpan =>
  keepRecord(line, start, startY, end, endY, null, {
    spread: false,
    previous: true,
  });

/**
 * The record of a region inside a column stretch (US-018 D2): no pre record,
 * `spread: false`, `column: true`, and the x of its start and end. Measured in
 * a real export 2026-12-23: a region that stays in its column has the same x
 * at its start and its end (the column's left edge, here 65.2 pt).
 */
export const columnRecord = (
  line: number,
  start: number,
  startY: number,
  end: number,
  endY: number,
  x = 65.2,
): RecordedSpan =>
  keepRecord(line, start, startY, end, endY, null, {
    spread: false,
    column: true,
    startX: x,
    endX: x,
  });

/**
 * The ways in which `span` is not a record that a real compile can give
 * (SCAR-020, SCAR-028). `standing` says whether the compile's break list holds
 * the region's line. The relations are those measured in real exports on
 * 2026-12-23 (about 450 records of three invented books: the stale-pin book,
 * the mixed book, the marker book; every one satisfied them):
 * - a record with a pre record has `spread: true` and is no pair or column;
 * - with the break standing the region starts on the next left page (page of
 *   the pre record + 1, or + 2 when that page is itself a left page) at the
 *   top of the text area (`startY` = `pre.top`);
 * - without it the pre record reads the region's own start: the same page and
 *   the same y;
 * - a pair has `previous: true`, `spread: false`, no pre record; a column
 *   region has `column: true`, `spread: false`, no pre record, and an x at
 *   its start and its end;
 * - a plain region (no pair, no column) has a pre record and `spread: true`
 *   on facing pages, and neither without them;
 * - a region ends on or after its start page.
 */
export function recordProblems(
  span: RecordedSpan,
  standing: boolean,
  facing = true,
): string[] {
  const out: string[] = [];
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.01;
  if (span.end < span.start) out.push('ends before it starts');
  if (span.pre !== undefined) {
    const {pre} = span;
    if (span.spread !== true)
      out.push('has a pre record but spread is not true');
    if (span.previous === true || span.column === true) {
      out.push('a pair or column region has a pre record');
    }
    if (standing) {
      const next = pre.page % 2 === 0 ? pre.page + 2 : pre.page + 1;
      if (span.start !== next) {
        out.push(`break standing: starts on ${span.start}, not ${next}`);
      }
      if (!near(span.startY, pre.top)) {
        out.push('break standing: does not start at the text area top');
      }
    } else {
      if (span.start !== pre.page) out.push('no break: not on the pre page');
      if (!near(span.startY, pre.y)) {
        out.push('no break: the pre record is not at the region’s start');
      }
    }
    if (!facing) out.push('a pre record without facing pages');
  } else if (span.previous === true) {
    if (span.spread !== false) out.push('a pair has spread: true');
  } else if (span.column === true) {
    if (span.spread !== false) out.push('a column region has spread: true');
    if (typeof span.startX !== 'number' || typeof span.endX !== 'number') {
      out.push('a column region lacks its x');
    }
  } else if (facing) {
    out.push('a region on facing pages has no pre record');
  } else if (span.spread !== false) {
    out.push('a region without facing pages has spread: true');
  }
  return out;
}

const BREAK_LINE = /^#let o2t-keep-break-before = \(([^)]*)\)$/m;

/** The region lines whose break stands in `typ`. */
export function standingBreaks(typ: string): number[] {
  return (BREAK_LINE.exec(typ)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);
}

/** `typ` with exactly `lines` in its break list. */
export function withBreaks(typ: string, lines: readonly number[]): string {
  const list = lines.length === 1 ? `(${lines[0]},)` : `(${lines.join(', ')})`;
  return typ.replace(BREAK_LINE, `#let o2t-keep-break-before = ${list}`);
}

/**
 * The standing breaks that the fit test of US-053 AC-7b calls unneeded, read
 * from the records of a compile of `typ` (its own last compile: the breaks
 * and the records belong to one layout).
 */
export function unneededStanding(
  typ: string,
  spans: readonly KeepSpan[],
): number[] {
  const standing = standingBreaks(typ);
  return spans
    .filter((s) => standing.includes(s.line) && keepBreakUnneeded(s))
    .map((s) => s.line);
}

/** The lines of the regions that cross a spread (facing pages: floor(p / 2)). */
export function crossing(spans: readonly KeepSpan[], facing = true): number[] {
  const of = (p: number): number => (facing ? Math.floor(p / 2) : p);
  return spans
    .filter((s) => of(s.start) !== of(s.end) || s.over === true)
    .map((s) => s.line);
}

/**
 * The numbers of the body pages without body text or picture, between the
 * first and the last page (a running header or a folio does not count: it is
 * what the owner's empty page had).
 */
export function emptyBodyPages(pages: readonly PdfPage[]): number[] {
  return pages
    .map((p, i) => (p.text.trim() === '' && !p.hasImage ? i + 1 : 0))
    .filter((n) => n > 1 && n < pages.length);
}

/** The text of every page, whitespace squeezed: what two layouts must share. */
export const textOf = (pages: readonly PdfPage[]): string[] =>
  pages.map((p) => p.text.replace(/\s+/g, ' ').trim());

/**
 * One block of the invented *stale pin* book: a heading `Part <label>`,
 * `filler` paragraphs, a kept `[!example]` box `Box <label>` with an optional
 * `Round` line, a picture `width` px wide and `tail` short paragraphs.
 */
export type Unit = readonly [
  label: number,
  filler: number,
  width: number,
  round: boolean,
  tail: number,
];

/**
 * The book of the stale pin: 10 units, 16 pages at A5 print (facing pages,
 * `callouts.default.keep: true`, `images.minScale: 60`). The keep passes end
 * after 7 compiles (no change left) with the break of `Box 11` (line 214)
 * standing: its text before ends on page 14, a left page, the box stands on
 * page 16 and page 15 is empty; the fit test calls the break unneeded (pre y
 * 79.2, box 343.6 pt). Measured 2026-12-23, Typst 0.14.2: region 214 is taken
 * out in pass 2, crosses without its break, is put back and pinned in pass 5,
 * and is never tested again.
 *
 * G4 (#116, 2026-12-23): replaces the 13-unit book of G2/G3, whose stale pin
 * the title rule of AC-14b (D3) removes — most of its boxes open with a
 * picture right after a title, and their titles now move with the pictures,
 * which moves every later page (measured: the same book now ends its passes
 * after 9 compiles with no unneeded break standing). This one was found by
 * the same kind of search with the title rule in place (about 10,000
 * exports of random kept-callout books; 6 hits, this the smallest), then minimised by
 * dropping units.
 */
export const STALE_PIN_UNITS: readonly Unit[] = [
  [1, 2, 385, false, 6],
  [2, 10, 329, false, 0],
  [3, 8, 344, true, 6],
  [5, 4, 199, true, 5],
  [6, 4, 232, true, 0],
  [7, 3, 399, true, 0],
  [8, 12, 199, true, 0],
  [9, 5, 371, false, 1],
  [10, 5, 317, true, 0],
  [11, 5, 247, true, 6],
];

/** The settings of the book above (SCAR-019: a non-default `minScale`). */
export const STALE_PIN_EXTRA = {
  callouts: {default: {keep: true}},
  images: {minScale: 60},
};

/**
 * RPG Publisher #116 (reopened 2026-12-24): the stale-pin book with one more
 * box. The passes end with the same unneeded break (line 214, page 15 empty);
 * without it the text moves up and the box of line 241, which has no break,
 * crosses a spread. Found by a search of 329 books made of the stale-pin book
 * and one to four random boxes.
 */
export const STALE_PUSH_UNITS: readonly Unit[] = [
  ...STALE_PIN_UNITS,
  [12, 4, 376, false, 6],
];
/** The opener line of the box that the removal pushes across. */
export const STALE_PUSH_LINE = 241;

/** The opener line of the stale-pin book's region that keeps the stale break. */
export const STALE_PIN_LINE = 214;

/** Builds a book of `units`, each box written by `box`. */
export function unitsBook(
  units: readonly Unit[],
  box: (unit: Unit) => string = calloutBox,
): string {
  const parts = ['# Rules'];
  for (const unit of units) {
    const [label, count] = unit;
    parts.push(
      `## Part ${label}\n\n${filler(count, `P${label}-`)}\n\n${box(unit)}`,
    );
  }
  parts.push(`Closing ${filler(3, 'End')}`);
  return parts.join('\n\n');
}

/** The kept callout of a unit (kept by `callouts.default.keep`). */
export function calloutBox([label, , width, round, tail]: Unit): string {
  return [
    `> [!example] Box ${label}`,
    ...(round ? [`> **Round ${label}**`, '>'] : []),
    `> ![[grid.png|${width}]]`,
    ...Array.from(
      {length: tail},
      (_, i) => `>\n> Tail ${label}.${i} the lanterns burn low.`,
    ),
  ].join('\n');
}

/**
 * A unit of a book whose kept region is a section: the label (as in
 * `Part <label>`), the paragraphs before it and the paragraphs in it.
 */
export type SectionUnit = readonly [
  label: number,
  before: number,
  inside: number,
];

/** The kept regions of AC-21 that are not callouts (the sources of AC-5, AC-9, AC-11). */
export const REGIONS = {
  /** `### Skill n %% keep %%`: the section up to the next heading of its level or above. */
  heading: (k: number, n: number): string =>
    `### Skill ${k} %% keep %%\n\n${filler(n, `S${k}-`)}`,
  /** `%% keep %%` … `%% /keep %%` around paragraphs. */
  marker: (k: number, n: number): string =>
    `%% keep %%\n\n${filler(n, `K${k}-`)}\n\n%% /keep %%`,
  /** An `o2t-keep` block before a heading: keeps that heading's section. */
  oblock: (k: number, n: number): string =>
    `\`\`\`o2t-keep\n\`\`\`\n\n### Block ${k}\n\n${filler(n, `B${k}-`)}`,
} as const;

/** A book of `units`, each with the kept region `region` (see `REGIONS`). */
export function sectionBook(
  units: readonly SectionUnit[],
  region: (label: number, inside: number) => string,
): string {
  const parts = ['# Rules'];
  for (const [label, before, inside] of units) {
    parts.push(
      `## Part ${label}\n\n${filler(before, `P${label}-`)}\n\n${region(label, inside)}`,
    );
  }
  parts.push(`Closing ${filler(3, 'End')}`);
  return parts.join('\n\n');
}

/**
 * Books of the other sources that the G2 search found (2026-12-23), each with
 * the settings it was found with. Each ends the passes with a break standing
 * that the fit test calls unneeded and an empty body page (measured, Typst
 * 0.14.2, A5 print, facing pages): heading marker 15 units, minScale 60, the
 * passes stop after 8 compiles; `%% keep %%` markers 18 units, minScale 100;
 * `o2t-keep` blocks 15 units, minScale 100 (the last two: the passes stop at
 * the limit, 11 compiles).
 */
export const HEADING_UNITS: readonly SectionUnit[] = [
  [0, 5, 14],
  [1, 4, 7],
  [2, 3, 2],
  [3, 6, 3],
  [4, 5, 14],
  [5, 3, 10],
  [6, 5, 9],
  [7, 9, 11],
  [9, 8, 8],
  [10, 6, 9],
  [11, 6, 8],
  [12, 6, 10],
  [16, 7, 6],
  [17, 5, 13],
  [18, 6, 12],
];
export const MARKER_UNITS: readonly SectionUnit[] = [
  [0, 6, 13],
  [1, 6, 13],
  [3, 3, 2],
  [5, 5, 4],
  [6, 5, 10],
  [7, 7, 7],
  [8, 10, 2],
  [9, 4, 7],
  [10, 4, 12],
  [11, 7, 5],
  [12, 8, 9],
  [13, 6, 11],
  [14, 8, 4],
  [15, 6, 6],
  [16, 4, 14],
  [17, 4, 12],
  [18, 3, 2],
  [19, 7, 8],
];
export const OBLOCK_UNITS: readonly SectionUnit[] = [
  [2, 7, 14],
  [4, 7, 11],
  [5, 7, 9],
  [7, 9, 9],
  [8, 6, 11],
  [9, 6, 9],
  [10, 8, 6],
  [11, 8, 13],
  [12, 4, 11],
  [13, 8, 9],
  [14, 7, 1],
  [15, 5, 14],
  [16, 8, 13],
  [17, 8, 4],
  [21, 6, 9],
];

/** A unit of a book that mixes the sources (AC-21 "all in a row"). */
export type MixedUnit =
  | readonly [
      'heading' | 'marker' | 'oblock',
      label: number,
      before: number,
      inside: number,
    ]
  | readonly ['rounds', label: number, before: number, rounds: number]
  | readonly [
      'callout',
      label: number,
      before: number,
      width: number,
      round: boolean,
      tail: number,
    ];

/** A kept callout of `rounds` text paragraphs and no picture. */
const roundsBox = (label: number, rounds: number): string =>
  [
    `> [!example] Box ${label}`,
    ...Array.from(
      {length: rounds},
      (_, i) =>
        `> Round ${label}.${i} the lanterns burn low and the ropes creak under the weight.\n>`,
    ),
  ].join('\n');

/**
 * A book of mixed units (see `MIXED_UNITS`). `heading` writes the text of a
 * part's `##` heading from its label (default `Part <label>`); `closing`
 * adds the last paragraphs `Closing End 0 …`.
 */
export function mixedBook(
  units: readonly MixedUnit[],
  {
    heading = (label: number): string => `Part ${label}`,
    closing = false,
  }: {heading?: (label: number) => string; closing?: boolean} = {},
): string {
  const parts = ['# Rules'];
  for (const unit of units) {
    const [kind, label, before] = unit;
    let region: string;
    if (unit[0] === 'callout') {
      region = calloutBox([label, before, unit[3], unit[4], unit[5]]);
    } else if (unit[0] === 'rounds') {
      region = roundsBox(label, unit[3]);
    } else {
      region = REGIONS[unit[0]](label, unit[3]);
    }
    void kind;
    parts.push(
      `## ${heading(label)}\n\n${filler(before, `P${label}-`)}\n\n${region}`,
    );
  }
  if (closing) parts.push(`Closing ${filler(3, 'End')}`);
  return parts.join('\n\n');
}

/**
 * The book of all four sources that a region can come from in one document
 * (kept callouts with `callouts.default.keep`, `%% keep %%` blocks, heading
 * markers, `o2t-keep` blocks), found by the G2 search (2026-12-23): 12 units;
 * `images.minScale: 60`. With `typst-keep: true` in the note's frontmatter the
 * first top-level heading's section is a fifth source (that section is one
 * region at the start of the book; its own case is the unit test of the five
 * sources, the book of all five is not built: the one top-level heading of
 * these books holds the whole book).
 */
export const MIXED_UNITS: readonly MixedUnit[] = [
  ['rounds', 1, 9, 13],
  ['oblock', 5, 11, 14],
  ['callout', 6, 15, 404, true, 0],
  ['marker', 8, 18, 7],
  ['heading', 9, 8, 4],
  ['heading', 10, 8, 12],
  ['callout', 11, 12, 293, true, 0],
  ['oblock', 13, 17, 2],
  ['marker', 14, 10, 14],
  ['marker', 15, 14, 1],
  ['oblock', 16, 10, 13],
  ['callout', 18, 20, 320, false, 6],
];

/**
 * The book of the D2 end-to-end test (US-047 AC-20, RPG Publisher #116): 11
 * units, A5 print, facing pages, contents on (`toc.depth: 2`), kept callouts
 * (`callouts.default.keep`), `images.minScale: 60`. Found by a search of about
 * 600 exports of random books with contents (G4, 2026-12-23, with the title
 * rule of AC-14b in place) whose last compile holds a `move` or `float`
 * decision with `need` at or above `min`, then minimised by dropping units.
 * Measured 2026-12-23, Typst 0.14.2: the picture on line 219 has the record
 * `d: move, want: full, need: 266, min: 60` (the pinned decision and the
 * fresh number disagree: SCAR-024, not measured why), so before D2 the report
 * held `IMAGE_MOVED … It needs 266 % to fit there; minScale for this run is 60
 * %.`; the report also holds three `IMAGE_FIT_UNSETTLED`, with and without
 * the title rule. The titles are long so that a contents line sits near the
 * line width, which is how the search found it.
 *
 * G4 replaces the 12-unit book of G2/G3 (`need` 161 at line 156): its picture
 * stood right after a box title, and with the title rule (D3) the title moves
 * with the picture, so the picture is no longer moved alone and the row is gone.
 */
export const D2_TOC_UNITS: readonly MixedUnit[] = [
  ['callout', 1, 14, 216, true, 6],
  ['heading', 3, 7, 6],
  ['oblock', 4, 3, 2],
  ['rounds', 6, 9, 13],
  ['callout', 7, 12, 314, true, 6],
  ['callout', 8, 13, 217, true, 0],
  ['marker', 9, 14, 2],
  ['marker', 10, 9, 6],
  ['callout', 11, 12, 373, true, 1],
  ['callout', 12, 14, 309, true, 1],
  ['callout', 13, 10, 357, true, 0],
];

/** How many characters of `and the winding way` follow `Number <label> ` in each title. */
const D2_TOC_TAIL: Readonly<Record<number, number>> = {
  1: 7,
  3: 10,
  4: 0,
  6: 0,
  7: 0,
  8: 3,
  9: 13,
  10: 10,
  11: 6,
  12: 2,
  13: 14,
};

/** The heading text of a part of the D2 book. */
export const d2TocHeading = (label: number): string =>
  `The Long Road Of The Lantern Coast Number ${label} ${'and the winding way'.slice(0, D2_TOC_TAIL[label])}`;

/** The settings of the D2 book (SCAR-019: contents on, `minScale` 60). */
export const D2_TOC_EXTRA = {
  callouts: {default: {keep: true}},
  images: {minScale: 60},
  toc: {depth: 2},
};
