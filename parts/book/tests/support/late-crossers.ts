// Test support for RPG Publisher #117 (US-053 AC-23, late crossers): the
// invented books that reproduce a kept region pushed across a spread by the
// column balancing (US-018) or the footnote repair (US-022 AC-11) after the
// keep passes, the readers of the facts the stories talk about, and the facts
// measured for them. Pure: no compiler, no fonts, no file reads — the root
// test of Publish Game imports it too (as `keep-books.ts`); the export harness
// is tests/support/keep-last-check.ts.
// Everything here is invented (SCAR-035): filler words, the generated picture
// `assets/map.png`; the books are written from parameters, not copied.
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import {
  REGIONS,
  filler,
  standingBreaks,
  type RecordedSpan,
} from './keep-books';

/** A kept unit: `## Part <label>`, `before` paragraphs, `### Skill <label> %% keep %%`, `inside` paragraphs. */
export type LateUnit = readonly [label: number, before: number, inside: number];

/** The kept units of the G0 books, written as `## Part k` / `### Skill k %% keep %%` blocks. */
export function lateUnits(units: readonly LateUnit[]): string {
  return units
    .map(
      ([k, before, inside]) =>
        `## Part ${k}\n\n${filler(before, `P${k}-`)}\n\n### Skill ${k} %% keep %%\n\n${filler(inside, `S${k}-`)}`,
    )
    .join('\n\n');
}

/**
 * A section of the #62 sweep (RPG Publisher US-018): `## Section i %%
 * columns %%`, `n` filler paragraphs, a sub-heading, a list, a callout and the
 * map picture, two closing paragraphs and the text after the section. A copy of
 * `section(i, n, true)` of tests/support/rpgp-us-018.ts (which reads fonts);
 * tests/unit/us-053-late-crossers-support.test.ts checks that both give the
 * same text (SCAR-028).
 */
export function columnSection(
  i: number,
  n: number,
  callout = 'example',
): string {
  return `## Section ${i} %% columns %%\n\n${filler(n, `S${i}w`)}\n\n### Gear ${i}\n\n- Lantern ${i}\n- Rope ${i}\n- Hook ${i}\n\n> [!${callout}] Harbour ${i}\n> Callout text ${i} about the quay.\n\n![](assets/map.png)\n\n${filler(2, `S${i}z`)} LAST${i}\n\n## After ${i}\n\nAfter${i} text follows the section.`;
}

/** The sections of the G0 column books: 2, 9 and 26 paragraphs. */
export const COLUMN_SECTIONS: readonly number[] = [2, 9, 26];

/** The head of a column book: a chapter, `lead` paragraphs, the sections (`sweepBook(lead, [[2, true], [9, true], [26, true]])`). */
export const columnHead = (
  lead = 0,
  sections: readonly number[] = COLUMN_SECTIONS,
  callout = 'example',
): string =>
  `# Book\n\nIntro.\n\n${filler(lead, 'Lead')}\n\n` +
  sections.map((n, i) => columnSection(i, n, callout)).join('\n\n');

/** The kinds and shapes of the footnote block of the #104 books that the G0 hits use. */
export type BlockKind = 'paragraph' | 'list item' | 'quote';
export type BlockShape = 'first' | 'lastButOne';

const SENTENCE =
  'Sentence lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod. ';
const SHAPES: Record<BlockShape, string> = {
  first: `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
  lastButOne: `${SENTENCE}${SENTENCE}Third line here.^[Note one.] ${SENTENCE}`,
};

/**
 * The head of a footnote book: a chapter, `pos` one-line paragraphs, a `### Cove`
 * heading, the block with its footnote mark, a tail line. A copy of
 * `blockSource(kind, shape, pos)` of tests/support/rpgp-issue-104.ts (same
 * check, SCAR-028). Written for the options of that file's `PLAIN` (no heading
 * numbers, no folios): a number in a heading would read as a mark.
 */
export function footnoteHead(
  kind: BlockKind,
  shape: BlockShape,
  pos: number,
): string {
  const text = SHAPES[shape];
  const block =
    kind === 'paragraph' ? text : kind === 'list item' ? `- ${text}` : `> ${text}`;
  const lines = Array.from({length: pos}, (_, i) => `Line ${i}.`).join('\n\n');
  return ['# Rules', lines, '### Cove', block, 'Tail text.'].join('\n\n');
}

/** A book of a head and kept units. */
export const lateBook = (head: string, units: readonly LateUnit[]): string =>
  `${head}\n\n${lateUnits(units)}`;

/** The options of the footnote books (the file `rpgp-issue-104.ts`: `PLAIN`), written out so that this file stays pure. */
export const FOOTNOTE_OPTIONS = {
  over: {headingNumbering: 'none'},
  furniture: null,
} as const;

/** The settings of the column books (`images.minScale: 60`, as the G0 sweep). */
export const COLUMN_EXTRA = {images: {minScale: 60}} as const;

/** One measured late crosser: the region's opener line, its pages without and with the break. */
export interface Late {
  line: number;
  /** Pages (start–end) in the layout the later pass leaves, no break (the G0 measurement). */
  crossing: readonly [number, number];
  /** The page it lies on once its break is added (the G0 cure). */
  cured: number;
}

/** A book that reproduces a late crosser, with what was measured for it (2026-12-23, Typst 0.14.2, A5 print, facing pages). */
export interface LateBook {
  name: string;
  source: string;
  options: Record<string, unknown>;
  /** The later pass that moves the text. */
  pass: 'column balancing' | 'footnote repair';
  /** The kept units of the book. */
  units: readonly LateUnit[];
  /** The late crossers, in line order. */
  late: readonly Late[];
  /** Pages of the PDF today (the layout with the late crossers). */
  pagesToday: number;
  /** Pages with the late crossers' breaks added. */
  pagesCured: number;
  /** Compiles of the export today (fit loop, passes, later passes). */
  compilesToday: number;
  /** Pages of the PDF of the same book without facing pages (measured: nothing is added there). */
  pagesSingle: number;
}

const columns = (
  name: string,
  units: readonly LateUnit[],
  late: readonly Late[],
  pagesToday: number,
  pagesCured: number,
  pagesSingle: number,
): LateBook => ({
  name,
  source: lateBook(columnHead(0), units),
  options: {extra: COLUMN_EXTRA},
  pass: 'column balancing',
  units,
  late,
  pagesToday,
  pagesCured,
  compilesToday: 3,
  pagesSingle,
});

const footnote = (
  name: string,
  kind: BlockKind,
  shape: BlockShape,
  pos: number,
  units: readonly LateUnit[],
  late: readonly Late[],
  pagesToday: number,
  pagesCured: number,
  pagesSingle: number,
): LateBook => ({
  name,
  source: lateBook(footnoteHead(kind, shape, pos), units),
  options: {...FOOTNOTE_OPTIONS},
  pass: 'footnote repair',
  units,
  late,
  pagesToday,
  pagesCured,
  compilesToday: 2,
  pagesSingle,
});

/**
 * The seven books of the G0 sweep (2026-12-23, 240 exports, seeded) in which a
 * kept region crosses a spread after the later pass with no break and no
 * warning; every one reproduced from parameters (the unit test of this file's
 * support checks them against the sweep's own text). `late` is what the G0
 * cure measured: the written `.typ` with the break added, compiled once.
 */
export const LATE_BOOKS: readonly LateBook[] = [
  columns(
    'columns, one late crosser (178)',
    [
      [0, 5, 2],
      [1, 7, 2],
      [2, 9, 2],
      [3, 5, 2],
      [4, 3, 2],
    ],
    [{line: 178, crossing: [5, 6], cured: 6}],
    7,
    7,
    7,
  ),
  columns(
    'columns, two late crossers (180, 248)',
    [
      [0, 3, 2],
      [1, 1, 2],
      [2, 5, 2],
      [3, 3, 2],
      [4, 5, 2],
      [5, 1, 2],
      [6, 9, 2],
      [7, 1, 2],
    ],
    [
      {line: 180, crossing: [5, 6], cured: 6},
      {line: 248, crossing: [7, 8], cured: 8},
    ],
    8,
    8,
    8,
  ),
  columns(
    'columns, a page more (244)',
    [
      [0, 9, 2],
      [1, 9, 2],
      [2, 7, 2],
      [3, 5, 2],
      [4, 3, 2],
      [5, 5, 2],
      [6, 9, 2],
      [7, 7, 2],
    ],
    [{line: 244, crossing: [7, 8], cured: 8}],
    9,
    10,
    10,
  ),
  footnote(
    'footnote repair, a list item (109)',
    'list item',
    'lastButOne',
    21,
    [
      [0, 9, 2],
      [1, 3, 2],
      [2, 3, 2],
      [3, 1, 2],
      [4, 5, 2],
    ],
    [{line: 109, crossing: [3, 4], cured: 4}],
    4,
    4,
    4,
  ),
  footnote(
    'footnote repair, a paragraph (107), a page more',
    'paragraph',
    'lastButOne',
    21,
    [
      [0, 9, 2],
      [1, 3, 2],
      [2, 7, 2],
      [3, 9, 2],
      [4, 3, 2],
      [5, 3, 2],
      [6, 3, 2],
    ],
    [{line: 107, crossing: [3, 4], cured: 4}],
    5,
    6,
    6,
  ),
  footnote(
    'footnote repair, a list item (107, 173)',
    'list item',
    'lastButOne',
    21,
    [
      [0, 9, 2],
      [1, 1, 2],
      [2, 9, 2],
      [3, 9, 2],
      [4, 3, 2],
      [5, 9, 3],
    ],
    [
      {line: 107, crossing: [3, 4], cured: 4},
      {line: 173, crossing: [5, 6], cured: 6},
    ],
    6,
    6,
    6,
  ),
  footnote(
    'footnote repair, a list item at position 48 (195)',
    'list item',
    'first',
    48,
    [
      [0, 1, 2],
      [1, 9, 2],
      [2, 3, 2],
      [3, 1, 2],
      [4, 7, 2],
      [5, 3, 2],
    ],
    [{line: 195, crossing: [5, 6], cured: 6}],
    6,
    6,
    6,
  ),
];

/** The late crossers' lines of a book. */
export const lateLines = (book: LateBook): number[] =>
  book.late.map((l) => l.line);

/** The kept regions of a compile's records that stand on a page: `start` and `end` of the span of `line`. */
export function spanOf<T extends Pick<RecordedSpan, 'line'>>(
  spans: readonly T[],
  line: number,
): T | undefined {
  return spans.find((s) => s.line === line);
}

/** The lines in `typ`'s break list that are not in `before`'s: what a check added. */
export const addedBreaks = (before: string, after: string): number[] => {
  const was = new Set(standingBreaks(before));
  return standingBreaks(after).filter((line) => !was.has(line));
};

/** A compile of an export as the harness records it (only what the readers here need). */
interface Compiled {
  source: string;
}

const LATER_PASS =
  /#let o2t-columns-slack = \("|#let o2t-columns-off = \("|let kept = block\(breakable: false, body\)/;

/**
 * The index of the first compile that a later pass made (the column balancing
 * with slack or off, or the footnote repair), or -1 when the export made none.
 * The compile before it is the last of the keep passes; the compiles from it
 * on are the later passes' and, after the #117 check, the check's.
 */
export const laterIndex = (compiles: readonly Compiled[]): number =>
  compiles.findIndex((c) => LATER_PASS.test(c.source));

/** A book with a later pass and nothing for the check to do (measured 2026-12-23). */
export interface QuietBook {
  name: string;
  source: string;
  options: Record<string, unknown>;
  pass: 'column balancing' | 'footnote repair';
  /** Compiles of the export (fit loop, passes, later passes): the check adds none. */
  compiles: number;
  /** The breaks the keep passes left standing. */
  breaks: readonly number[];
  pages: number;
}

/**
 * Books whose later pass moves text and whose kept regions all stay on one
 * spread ("Nothing to do", AC-23): 67 of 70 column exports and 21 of 24
 * footnote exports of the G0 sweep were of this kind. Two of each, and one of
 * each with a break that the keep passes made (it stands, needed).
 */
export const QUIET_BOOKS: readonly QuietBook[] = [
  {
    name: 'columns, no break',
    source: lateBook(columnHead(0, [2, 8, 26]), [
      [0, 7, 2],
      [1, 9, 2],
      [2, 3, 2],
      [3, 3, 6],
      [4, 7, 2],
      [5, 7, 2],
      [6, 9, 2],
    ]),
    options: {extra: COLUMN_EXTRA},
    pass: 'column balancing',
    compiles: 3,
    breaks: [],
    pages: 9,
  },
  {
    name: 'columns, no break (second)',
    source: lateBook(columnHead(8, [2, 11, 25]), [
      [0, 5, 2],
      [1, 7, 2],
      [2, 1, 2],
    ]),
    options: {extra: COLUMN_EXTRA},
    pass: 'column balancing',
    compiles: 2,
    breaks: [],
    pages: 7,
  },
  {
    name: 'columns, a break of the passes stands',
    source: lateBook(columnHead(4, [3, 8, 22]), [
      [0, 3, 2],
      [1, 5, 2],
      [2, 3, 2],
      [3, 1, 2],
      [4, 5, 2],
      [5, 5, 2],
      [6, 5, 2],
    ]),
    options: {extra: COLUMN_EXTRA},
    pass: 'column balancing',
    compiles: 4,
    breaks: [246],
    pages: 8,
  },
  {
    name: 'footnote repair, no break',
    source: lateBook(footnoteHead('paragraph', 'lastButOne', 47), [
      [0, 1, 2],
      [1, 1, 5],
      [2, 7, 2],
    ]),
    options: {...FOOTNOTE_OPTIONS},
    pass: 'footnote repair',
    compiles: 2,
    breaks: [],
    pages: 4,
  },
  {
    name: 'footnote repair, no break (second)',
    source: lateBook(footnoteHead('list item', 'first', 22), [
      [0, 9, 2],
      [1, 1, 6],
      [2, 7, 2],
    ]),
    options: {...FOOTNOTE_OPTIONS},
    pass: 'footnote repair',
    compiles: 2,
    breaks: [],
    pages: 4,
  },
  {
    name: 'footnote repair, a break of the passes stands',
    source: lateBook(footnoteHead('paragraph', 'lastButOne', 47), [
      [0, 7, 9],
      [1, 1, 6],
      [2, 3, 2],
    ]),
    options: {...FOOTNOTE_OPTIONS},
    pass: 'footnote repair',
    compiles: 3,
    breaks: [119],
    pages: 5,
  },
];

/** The pages of the PDF that hold the region's heading and its last paragraph (0 when a text is missing). */
export function unitPages(
  pages: readonly {text: string}[],
  [label, , inside]: LateUnit,
): [number, number] {
  const find = (needle: string): number =>
    pages.findIndex((p) => p.text.includes(needle)) + 1;
  return [find(`Skill ${label}`), find(`S${label}- ${inside - 1} lorem`)];
}

/** The labels of the units whose region runs over a spread in the PDF (facing pages: `floor(page / 2)`). */
export const splitUnits = (
  pages: readonly {text: string}[],
  units: readonly LateUnit[],
): number[] =>
  units
    .filter((unit) => {
      const [a, b] = unitPages(pages, unit);
      return a === 0 || b === 0 || Math.floor(a / 2) !== Math.floor(b / 2);
    })
    .map(([label]) => label);

/** What stands in the middle of a column section of the pair and column-region books. */
export type Mid = 'none' | 'pair' | 'marker' | 'callout' | 'both';

/** A section of a column book: `a` paragraphs, a middle part, `c` paragraphs, the closing lines. */
export type Sec = readonly [a: number, mid: Mid, b: number, c: number, width: number];

/**
 * A pair (RPG Publisher US-017, with the setting `callouts.example.keepWithPrevious`):
 * an introductory paragraph and a box with a picture of `width` px.
 */
export const pairBox = (k: number, width: number): string =>
  `Intro words for pair ${k}.\n\n> [!example] Pair ${k}\n> ![[grid.png|${width}]]\n> Tail words ${k}.`;

/** A kept box of text (a column region inside a column section, setting `callouts.example.keep`). */
export const keptBox = (k: number): string =>
  `> [!example] Box ${k}\n> Round ${k} the lanterns burn low.\n>\n> Round ${k} again and the ropes creak.`;

/** `%% keep %%` lines around `n` paragraphs. */
export const keptLines = (k: number, n: number): string =>
  `%% keep %%\n\n${filler(n, `M${k}-`)}\n\n%% /keep %%`;

/** A column section with a pair, a kept box and kept lines, or none of them. */
export function midSection(i: number, [a, mid, b, c, width]: Sec): string {
  const middle =
    mid === 'pair'
      ? `${filler(c, `S${i}c`)}\n\n${pairBox(i, width)}\n\n`
      : mid === 'marker'
        ? `${keptLines(i, b)}\n\n${filler(c, `S${i}c`)}\n\n`
        : mid === 'callout'
          ? `${keptBox(i)}\n\n${filler(c, `S${i}c`)}\n\n`
          : mid === 'both'
            ? `${keptLines(i, b)}\n\n${filler(c, `S${i}c`)}\n\n${keptBox(i)}\n\n`
            : '';
  return `## Section ${i} %% columns %%\n\n${filler(a, `S${i}a`)}\n\n${middle}${filler(2, `S${i}z`)} LAST${i}\n\n## After ${i}\n\nAfter${i} text.`;
}

/** The head of a book of such sections. */
export const midHead = (lead: number, sections: readonly Sec[]): string =>
  `# Book\n\nIntro.\n\n${filler(lead, 'Lead')}\n\n` +
  sections.map((s, i) => midSection(i, s)).join('\n\n');

/** The sources of a kept region of AC-21 that a book can hold together (`typst-keep` cannot: AC-21). */
export type Source = 'heading' | 'marker' | 'oblock' | 'callout' | 'pair';

/** A kept unit of any source: `## Part <label>`, `before` paragraphs, the region of `inside` paragraphs (rounds for a callout, the picture's width in px for a pair). */
export type SourceUnit = readonly [
  source: Source,
  label: number,
  before: number,
  inside: number,
];

/** A kept callout of `rounds` text paragraphs (kept by the preset: `callouts.example.keep` or `callouts.default.keep`). */
export const keptRounds = (label: number, rounds: number): string =>
  [
    `> [!example] Box ${label}`,
    ...Array.from(
      {length: rounds},
      (_, i) =>
        `> Round ${label}.${i} the lanterns burn low and the ropes creak under the weight.\n>`,
    ),
  ].join('\n');

/** The units, each of its source (the kinds of `REGIONS`, and the kept callout). */
export function sourceUnits(units: readonly SourceUnit[]): string {
  return units
    .map(([source, label, before, inside]) => {
      const region =
        source === 'callout'
          ? keptRounds(label, inside)
          : source === 'pair'
            ? pairBox(label, inside)
            : REGIONS[source](label, inside);
      return `## Part ${label}\n\n${filler(before, `P${label}-`)}\n\n${region}`;
    })
    .join('\n\n');
}

/** The texts at the start and at the end of a unit's region in the PDF. */
const ENDS: Record<Source, (label: number, inside: number) => [string, string]> =
  {
    heading: (k, n) => [`Skill ${k}`, `S${k}- ${n - 1} lorem`],
    marker: (k, n) => [`K${k}- 0 lorem`, `K${k}- ${n - 1} lorem`],
    oblock: (k, n) => [`Block ${k}`, `B${k}- ${n - 1} lorem`],
    callout: (k, n) => [`Box ${k}`, `Round ${k}.${n - 1} the lanterns`],
    pair: (k) => [`Intro words for pair ${k}`, `Tail words ${k}`],
  };

/**
 * The labels of the units whose region is split in the PDF (a missing text
 * counts as split): over a spread for a region of the text (AC-7), over a page
 * for a pair (RPG Publisher US-017).
 */
export const splitSourceUnits = (
  pages: readonly {text: string}[],
  units: readonly SourceUnit[],
): number[] =>
  units
    .filter(([source, label, , inside]) => {
      const [first, last] = ENDS[source](label, inside);
      const find = (needle: string): number =>
        pages.findIndex((p) => p.text.includes(needle)) + 1;
      const [a, b] = [find(first), find(last)];
      const unit = (p: number): number =>
        source === 'pair' ? p : Math.floor(p / 2);
      return a === 0 || b === 0 || unit(a) !== unit(b);
    })
    .map(([, label]) => label);

/** Where the later pass comes from: the column sections, a footnote block, or both in one book. */
export type Head =
  | {kind: 'mid'; lead: number; sections: readonly Sec[]}
  | {kind: 'columns'; lead: number; sections: readonly number[]}
  | {kind: 'footnote'; block: BlockKind; shape: BlockShape; pos: number}
  | {
      kind: 'both';
      lead: number;
      sections: readonly number[];
      block: BlockKind;
      shape: BlockShape;
      pos: number;
    };

/** The settings a book is exported with (SCAR-019). */
export type Variant = 'default' | 'min100' | 'letter' | 'a6';
/** How kept callouts are kept: by `callouts.example.keep`, or by `callouts.default.keep` with `note` unkept. */
export type Setting = 'example' | 'default' | 'pair';

/**
 * A book written from parameters: a head and kept units. `units` are either
 * `LateUnit`s (the kept heading of the books above, callouts not kept) or
 * `SourceUnit`s (any source, kept callouts by `setting`).
 */
export interface Spec {
  head: Head;
  units: readonly LateUnit[] | readonly SourceUnit[];
  variant: Variant;
  setting: Setting;
}

const PAGE_OF: Partial<Record<Variant, string>> = {
  letter: 'US Letter',
  a6: 'A6',
};

const isSourceUnits = (
  units: Spec['units'],
): units is readonly SourceUnit[] => typeof units[0]?.[0] === 'string';

/**
 * The text and the export options of `spec` (the options of `exportBook` in
 * tests/support/keep-last-check.ts). A pair book (units of the source `pair`)
 * sets `callouts.example.keepWithPrevious`. The column sections of a book of
 * `SourceUnit`s hold `note` callouts, so that the setting that keeps callouts
 * leaves them. `letter` and `a6` are other page sizes with the margins of A5
 * print.
 */
export function specBook(spec: Spec): {
  source: string;
  options: Record<string, unknown>;
} {
  const sources = isSourceUnits(spec.units);
  const pairs = sources && spec.units.some((u) => u[0] === 'pair');
  const callouts =
    spec.head.kind === 'mid'
      ? spec.setting === 'pair'
        ? {example: {keepWithPrevious: true}}
        : {example: {keep: true}}
      : !sources
    ? undefined
    : pairs
      ? {example: {keepWithPrevious: true}}
      : spec.setting === 'default'
        ? {default: {keep: true}, note: {keep: false}}
        : {example: {keep: true}};
  const extra = {
    images: {minScale: spec.variant === 'min100' ? 100 : 60},
    ...(callouts === undefined ? {} : {callouts}),
  };
  const trim = PAGE_OF[spec.variant];
  const over: Record<string, unknown> = {};
  if (trim !== undefined) {
    const page = resolvePageSetup({
      ...BUILTIN_PAGE_PRESETS['A5 print'],
      trimSize: trim,
    });
    if (!page.ok) throw new Error(`the test page ${trim} is invalid`);
    over.page = page.value;
  }
  const body = (head: string): string =>
    isSourceUnits(spec.units)
      ? `${head}\n\n${sourceUnits(spec.units)}`
      : lateBook(head, spec.units);
  const callout = sources ? 'note' : 'example';
  const h = spec.head;
  if (h.kind === 'mid') {
    return {source: body(midHead(h.lead, h.sections)), options: {extra, over}};
  }
  if (h.kind === 'columns') {
    return {
      source: body(columnHead(h.lead, h.sections, callout)),
      options: {extra, over},
    };
  }
  const footnote = {
    ...FOOTNOTE_OPTIONS,
    over: {...FOOTNOTE_OPTIONS.over, ...over},
    extra,
  };
  if (h.kind === 'footnote') {
    return {
      source: body(footnoteHead(h.block, h.shape, h.pos)),
      options: footnote,
    };
  }
  const columns = columnHead(h.lead, h.sections, 'note')
    .replace('# Book\n\nIntro.', '# Book')
    .replace('# Book', '# Columns');
  return {
    source: body(`${footnoteHead(h.block, h.shape, h.pos)}\n\n${columns}`),
    options: footnote,
  };
}

/**
 * A book of the second sweeps (G2, 2026-12-23: seeded random books of 40
 * exports per seed, shrunk by dropping units; invented words) with its measured
 * outcome today, and what AC-23 makes of it: `late` the lines that cross only
 * in the layout the later pass leaves, `pushed` the lines the first break
 * pushes across (they get theirs in the second check compile), `notSettled`
 * those still across after that.
 */
export interface SpecCase {
  name: string;
  /** The source of the kept units (`heading`: the kept heading of the books above; `mixed`: all four). */
  source: Source | 'mixed';
  spec: Spec;
  late: readonly number[];
  passBreaks: readonly number[];
  pushed: readonly number[];
  notSettled: readonly number[];
  compilesToday: number;
  pagesToday: number;
  /** Pages of the PDF with the breaks AC-23 adds. */
  pagesFinal: number;
  /** Pages of the same book without facing pages. */
  pagesSingle: number;
  /** Compiles of the export of the same book without facing pages (AC-24: the check runs there too, for a pair). */
  compilesSingle: number;
  /** Lines the check adds to the passes' breaks without facing pages (AC-24 items 2, 3: a pair's break; none for a text region). */
  singleAdded: readonly number[];
  /** Lines that warn KEEP_NOT_SETTLED without facing pages (AC-24 item 4). */
  singleNotSettled: readonly number[];
  /**
   * AC-25 (2026-12-24): the layout the check would accept leaves a column stretch
   * over the text after it, so the layout from before the check stands: the
   * written breaks are the passes' (facing and single), the single pages add
   * nothing (`singleAdded` is empty), the same number of compiles. Measured with AC-25.
   */
  noFit?: true;
  /** Body pages without text in the PDF, each reported by KEEP_PAGE_EMPTY (AC-20 item 8); none if left out. */
  empty?: readonly number[];
}

export const SPEC_CASES: readonly SpecCase[] = [
  {
    name: "pushed on: a late crosser\u2019s break pushes a second region across (column balancing)",
    source: 'heading',
    spec: {"head": {"kind": "columns", "lead": 8, "sections": [3, 8, 28]}, "units": [[0, 5, 2], [1, 9, 2], [2, 3, 2], [3, 5, 2], [4, 7, 5], [5, 1, 6], [6, 5, 6]], "variant": "default", "setting": "example"},
    late: [174],
    passBreaks: [],
    pushed: [296],
    notSettled: [],
    compilesToday: 3,
    pagesToday: 9,
    pagesFinal: 10,
    pagesSingle: 10,
    compilesSingle: 3,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "pushed on (footnote repair)",
    source: 'heading',
    spec: {"head": {"kind": "footnote", "block": "paragraph", "shape": "lastButOne", "pos": 47}, "units": [[0, 1, 2], [1, 3, 6], [2, 9, 2], [3, 9, 6]], "variant": "default", "setting": "example"},
    late: [121],
    passBreaks: [],
    pushed: [181],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 5,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "pushed twice: the third region stays across (column balancing)",
    source: 'heading',
    spec: {"head": {"kind": "columns", "lead": 8, "sections": [2, 8, 28]}, "units": [[0, 5, 2], [1, 10, 2], [2, 9, 2], [3, 1, 2], [5, 9, 2], [6, 7, 2], [7, 3, 2], [8, 1, 6], [9, 9, 2], [10, 3, 2]], "variant": "default", "setting": "example"},
    late: [172],
    passBreaks: [308],
    pushed: [236],
    notSettled: [298],
    compilesToday: 4,
    pagesToday: 11,
    pagesFinal: 13,
    pagesSingle: 11,
    compilesSingle: 3,
    singleAdded: [],
    singleNotSettled: [],
    empty: [11],
  },
  {
    name: "images.minScale 100 (column balancing)",
    source: 'heading',
    spec: {"head": {"kind": "columns", "lead": 0, "sections": [4, 8, 22]}, "units": [[0, 6, 2], [2, 9, 2], [3, 1, 2], [4, 3, 2], [5, 3, 2], [6, 7, 2], [7, 9, 2], [8, 9, 2]], "variant": "min100", "setting": "example"},
    late: [178],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 9,
    pagesFinal: 9,
    pagesSingle: 9,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "images.minScale 100 (footnote repair)",
    source: 'heading',
    spec: {"head": {"kind": "footnote", "block": "paragraph", "shape": "lastButOne", "pos": 47}, "units": [[0, 5, 2], [1, 1, 2], [2, 1, 2], [3, 9, 6], [4, 7, 2], [5, 1, 6], [6, 3, 2], [7, 3, 2], [8, 3, 2], [9, 3, 2]], "variant": "min100", "setting": "example"},
    late: [265],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 8,
    pagesFinal: 8,
    pagesSingle: 8,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "US Letter page (column balancing)",
    source: 'heading',
    spec: {"head": {"kind": "columns", "lead": 8, "sections": [2, 8, 24]}, "units": [[0, 5, 2], [1, 1, 2], [2, 7, 2], [3, 3, 2], [4, 5, 6], [5, 1, 2]], "variant": "letter", "setting": "example"},
    late: [246],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 5,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 6,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "A6 page (column balancing)",
    source: 'heading',
    spec: {"head": {"kind": "columns", "lead": 4, "sections": [4, 8, 27]}, "units": [[0, 5, 2]], "variant": "a6", "setting": "example"},
    late: [166],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 12,
    pagesFinal: 12,
    pagesSingle: 12,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "kept callout (column balancing)",
    source: 'callout',
    spec: {"head": {"kind": "columns", "lead": 6, "sections": [3, 8, 24]}, "units": [["callout", 0, 7, 2], ["callout", 2, 1, 2], ["callout", 3, 3, 2], ["callout", 4, 9, 2]], "variant": "default", "setting": "default"},
    late: [176],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 7,
    pagesFinal: 7,
    pagesSingle: 7,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "kept callout (footnote repair)",
    source: 'callout',
    spec: {"head": {"kind": "footnote", "block": "list item", "shape": "first", "pos": 22}, "units": [["callout", 0, 5, 2], ["callout", 1, 1, 2], ["callout", 2, 9, 2], ["callout", 3, 5, 2], ["callout", 4, 1, 2], ["callout", 5, 1, 2], ["callout", 6, 9, 6], ["callout", 7, 3, 2]], "variant": "default", "setting": "default"},
    late: [187],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "marker lines (column balancing)",
    source: 'marker',
    spec: {"head": {"kind": "columns", "lead": 6, "sections": [3, 8, 26]}, "units": [["marker", 0, 9, 2]], "variant": "default", "setting": "default"},
    late: [174],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 4,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 4,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "marker lines (footnote repair)",
    source: 'marker',
    spec: {"head": {"kind": "footnote", "block": "list item", "shape": "first", "pos": 22}, "units": [["marker", 0, 5, 2], ["marker", 2, 5, 2], ["marker", 3, 7, 6], ["marker", 4, 7, 2], ["marker", 5, 7, 2], ["marker", 6, 3, 2]], "variant": "default", "setting": "default"},
    late: [109],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 5,
    pagesFinal: 5,
    pagesSingle: 5,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "o2t-keep block (column balancing)",
    source: 'oblock',
    spec: {"head": {"kind": "columns", "lead": 0, "sections": [2, 8, 25]}, "units": [["oblock", 0, 9, 2], ["oblock", 1, 5, 2]], "variant": "default", "setting": "example"},
    late: [181],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 3,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 3,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "o2t-keep block (footnote repair)",
    source: 'oblock',
    spec: {"head": {"kind": "footnote", "block": "list item", "shape": "first", "pos": 22}, "units": [["oblock", 0, 7, 2], ["oblock", 1, 7, 2], ["oblock", 2, 9, 2], ["oblock", 3, 9, 2], ["oblock", 4, 3, 2], ["oblock", 5, 5, 2]], "variant": "default", "setting": "default"},
    late: [190],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "pair in a column section: late crosser with the pair across the columns",
    source: 'pair',
    spec: {"head": {"kind": "mid", "lead": 4, "sections": [[1, "pair", 2, 5, 212], [11, "pair", 2, 7, 275], [25, "none", 4, 5, 276]]}, "units": [[0, 1, 2]], "variant": "default", "setting": "pair"},
    late: [81],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 5,
    pagesFinal: 5,
    pagesSingle: 5,
    compilesSingle: 3,
    singleAdded: [81],
    singleNotSettled: [],
  },
  {
    name: "pair in a column section (second book)",
    source: 'pair',
    spec: {"head": {"kind": "mid", "lead": 4, "sections": [[1, "pair", 2, 5, 205], [11, "pair", 2, 7, 275], [23, "pair", 2, 5, 265]]}, "units": [[0, 5, 2]], "variant": "default", "setting": "pair"},
    late: [81],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 3,
    singleAdded: [81],
    singleNotSettled: [],
  },
  {
    name: "pair that stays across with its break: KEEP_NOT_SETTLED",
    source: 'pair',
    spec: {"head": {"kind": "mid", "lead": 2, "sections": [[4, "pair", 2, 1, 278], [11, "pair", 2, 1, 376], [19, "none", 2, 1, 271]]}, "units": [[0, 5, 2]], "variant": "default", "setting": "pair"},
    late: [63],
    passBreaks: [23],
    pushed: [],
    notSettled: [63],
    compilesToday: 5,
    pagesToday: 5,
    pagesFinal: 5,
    pagesSingle: 5,
    compilesSingle: 6,
    singleAdded: [],
    singleNotSettled: [63],
    noFit: true,
  },
  {
    name: "one book of all four sources, two late crossers of two sources (column balancing)",
    source: 'mixed',
    spec: {"head": {"kind": "columns", "lead": 2, "sections": [3, 8, 24]}, "units": [["heading", 0, 5, 2], ["marker", 1, 7, 2], ["oblock", 2, 9, 6], ["callout", 3, 9, 6]], "variant": "default", "setting": "default"},
    late: [176, 241],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 3,
    pagesToday: 8,
    pagesFinal: 8,
    pagesSingle: 8,
    compilesSingle: 3,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "one book of all four sources, heading and marker late crossers (column balancing)",
    source: 'mixed',
    spec: {"head": {"kind": "columns", "lead": 6, "sections": [3, 8, 24]}, "units": [["heading", 0, 1, 2], ["marker", 1, 7, 2], ["oblock", 2, 6, 2], ["callout", 3, 7, 2], ["heading", 4, 9, 2]], "variant": "default", "setting": "default"},
    late: [176, 249],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 8,
    pagesFinal: 8,
    pagesSingle: 8,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "one book of all four sources, heading and callout late crossers (footnote repair)",
    source: 'mixed',
    spec: {"head": {"kind": "footnote", "block": "paragraph", "shape": "lastButOne", "pos": 47}, "units": [["heading", 0, 5, 5], ["marker", 1, 9, 2], ["oblock", 2, 7, 2], ["callout", 3, 1, 6], ["heading", 4, 1, 2], ["marker", 5, 9, 2], ["oblock", 6, 7, 2], ["callout", 7, 5, 6]], "variant": "default", "setting": "default"},
    late: [202, 273],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 2,
    pagesToday: 8,
    pagesFinal: 8,
    pagesSingle: 8,
    compilesSingle: 2,
    singleAdded: [],
    singleNotSettled: [],
  },
  {
    name: "one book with both later passes (column balancing, then footnote repair)",
    source: 'heading',
    spec: {"head": {"kind": "both", "lead": 0, "sections": [3, 8, 21], "block": "paragraph", "shape": "lastButOne", "pos": 21}, "units": [["heading", 0, 1, 2]], "variant": "default", "setting": "example"},
    late: [186],
    passBreaks: [],
    pushed: [],
    notSettled: [],
    compilesToday: 4,
    pagesToday: 6,
    pagesFinal: 6,
    pagesSingle: 6,
    compilesSingle: 4,
    singleAdded: [],
    singleNotSettled: [],
  },
];

/** The labels of the units of `spec` whose region runs over a spread in `pages`. */
export const splitSpec = (
  pages: readonly {text: string}[],
  spec: Spec,
): number[] =>
  isSourceUnits(spec.units)
    ? splitSourceUnits(pages, spec.units)
    : splitUnits(pages, spec.units);

/**
 * The lines of the regions that cross, by the rule of their kind (AC-23, the
 * crossing rule of AC-20): a text region a spread (facing pages), a pair a
 * page, a region in a column section a page or a column (it ends in the column
 * to the right of where it starts: end x more than 10 pt beyond start x).
 */
export function across(
  spans: readonly {
    line: number;
    start: number;
    end: number;
    over?: boolean;
    previous?: boolean;
    column?: boolean;
    startX?: number;
    endX?: number;
  }[],
  facing = true,
): number[] {
  return spans
    .filter((s) => {
      if (s.over === true) return true;
      const unit = (p: number): number =>
        facing && s.previous !== true && s.column !== true
          ? Math.floor(p / 2)
          : p;
      if (unit(s.start) !== unit(s.end)) return true;
      return (
        s.column === true &&
        s.startX !== undefined &&
        s.endX !== undefined &&
        s.endX > s.startX + 10
      );
    })
    .map((s) => s.line);
}
