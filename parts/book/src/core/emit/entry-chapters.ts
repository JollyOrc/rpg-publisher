import {bookSheetCall} from '../entries/sheet';
import {visibleText, type BlockNode, type HeadingIndex} from '../parse';
import {breakLines} from './breaks';
import {escapeMarkup} from './escape-markup';
import {typstString} from './typst-string';

/** US-031 AC-3, AC-4, AC-7: what the layout knows of one entry. */
export interface EntryLayoutInfo {
  /** The heading's text (the facts and the messages). */
  text: string;
  /** `page` / `spread` placement in a chapter, or `inline` (AC-1, AC-2). */
  inline: boolean;
  /** The layout to use (`auto` for the measured choice). */
  layout: string;
  /** AC-4: the layout asked for when it was replaced, and why. */
  asked: string | null;
  reason: string | null;
  /** US-033 AC-1: the section this entry is the first entry of, or null. */
  opensSection: string | null;
  /** US-033 AC-9: the entries chapter's heading; null outside chapters. */
  chapter: BlockNode | null;
  /** US-033 AC-9 to AC-11: the entry's row of the quick reference. */
  quick: QuickRow | null;
  /** US-032 AC-2: the layout is chosen in the compile (`auto` or replaced). */
  auto: boolean;
  /** The block's line (the warnings made from the facts). */
  line: number;
  /** The illustration's Typst path, size in px and credit; null without. */
  image: {
    path: string;
    width: number;
    height: number;
    credit: string | null;
    /**
     * US-048 #213 (AC-4, AC-5, AC-8): the illustration's effective min as a
     * whole percent (override `min N%` → `images.kinds` → `entries.image.minScale`),
     * the kind as written (or null), and where the min came from.
     */
    min: number;
    kind: string | null;
    minOf: 'picture' | 'run';
  } | null;
}

/** US-031: what the emitter needs to place entries. */
export interface EntryLayoutEnv {
  entries: ReadonlyMap<BlockNode, EntryLayoutInfo>;
  /** Text width and height, top margin in mm, facing pages, `entries.fullImageHeader`. */
  textWidth: number;
  textHeight: number;
  marginTop: number;
  /** US-032 AC-4: `entries.image.minScale`. */
  minScale: number;
  /**
   * US-047 AC-9, AC-13: `images.minDpi` (built-in 300; 0 = no cap), the cap
   * of an illustration that grows alone on its run-on page.
   */
  minDpi: number;
  /** US-034 AC-6: the narrow columns' justification limits (a Typst dictionary). */
  narrow: string;
  facingPages: boolean;
  fullImageHeader: boolean;
  /**
   * RPG Publisher US-023 AC-11: the book overrides `entriesChapter`, so each
   * chapter's last run writes the marker of its end (`ENTRIES_END_LABEL`).
   */
  entriesMark?: boolean;
  /** The top-level blocks of the chapter entries (headings included). */
  bodies: ReadonlySet<BlockNode>;
  /** US-033 AC-1, AC-2: the chapter headings and section headings. */
  chapters: ReadonlySet<BlockNode>;
  sections: ReadonlySet<BlockNode>;
  /** US-033 AC-6: `toc.depth` when a contents is written, else 0. */
  tocDepth: number;
  /** US-033 AC-9, AC-12: the quick reference; null when it is off. */
  quick: QuickReference | null;
  /**
   * US-036 AC-6: the encounter sheet page after each chapter (its data as a
   * Typst dictionary, its title); null when it is off or empty.
   */
  sheet?: {data: string; title: string} | null;
}

/** US-033 AC-9: the columns of the quick reference. */
export interface QuickReference {
  /** The heading text (built-in `Quick Reference`); '' → no heading. */
  title: string;
  /** The box column's label (the stats label, else the key); null without boxes. */
  boxLabel: string | null;
  statLabels: string[];
  /** A Track column (`entries.statblock.track` set). */
  track: boolean;
}

/** US-033 AC-9, AC-10: one entry's row (values as written; null → —). */
export interface QuickRow {
  section: string | null;
  box: string | null;
  stats: (string | null)[];
  /** AC-10: '' for the default, `+ …`, `− …`, `none` or the cells. */
  track: string;
}

/**
 * US-033 | AC-1 to AC-3, AC-5, AC-7: the lines in front of the chapter and
 * section headings of the entries chapters and at the end of a chapter not
 * closed by a run: the chapter heading opens a right page (it replaces
 * US-025's rule for it), the first section shares it, every later section
 * opens the next right page (`breakLines`, so an added page is `o2t-blank`);
 * markers for the running header and the section facts.
 */
export function openerLines(
  blocks: readonly BlockNode[],
  layout: EntryLayoutEnv | undefined,
  covered: ReadonlySet<number>,
  quick: (chapter: BlockNode) => string,
): {before: Map<number, string>; end: string | null} {
  const before = new Map<number, string>();
  let end: string | null = null;
  if (layout === undefined) return {before, end};
  const open = breakLines('right', layout.facingPages) ?? '';
  let chapter: {depth: number; firstSection: boolean; node: BlockNode} | null =
    null;
  const close = (k: number, node: BlockNode): void => {
    // A run that ends the chapter writes its own end marker; US-033 AC-9:
    // the quick reference follows it.
    const tail = [
      quick(node),
      // US-036 AC-6: the sheet page after the quick reference.
      sheetPageText(node, layout),
    ].filter((line) => line !== '');
    const lines = [
      ...(covered.has(k - 1) ? [] : [CHAPTER_END_LINE]),
      ...tail,
      // US-033 AC-7 (#139): the end of the pages written after the chapter.
      ...(tail.length > 0 ? [`#metadata(none) <${TAIL_END_LABEL}>`] : []),
    ];
    if (lines.length === 0) return;
    if (k >= blocks.length) end = lines.join('\n');
    else add(k, lines.join('\n'));
  };
  // Lines meeting at one block (a chapter's end, the next chapter's opener)
  // are kept in that order.
  const add = (k: number, lines: string): void => {
    const known = before.get(k);
    before.set(k, known === undefined ? lines : `${known}\n${lines}`);
  };
  blocks.forEach((block, k) => {
    if (block.kind !== 'heading') return;
    if (chapter !== null && block.depth <= chapter.depth) {
      close(k, chapter.node);
      chapter = null;
    }
    if (layout.chapters.has(block)) {
      chapter = {depth: block.depth, firstSection: true, node: block};
      add(k, `${open}\n${CHAPTER_START_LINE}`);
    } else if (layout.sections.has(block) && chapter !== null) {
      const marker = `#metadata((name: ${typstString(headingText(block))}, first: ${chapter.firstSection})) <${SECTION_START_LABEL}>`;
      add(k, chapter.firstSection ? marker : `${open}\n${marker}`);
      chapter.firstSection = false;
    }
  });
  const last = chapter as {node: BlockNode} | null;
  if (last !== null) close(blocks.length, last.node);
  return {before, end};
}

/**
 * US-033 | AC-9 to AC-12: the quick reference of one entries chapter, or ''
 * when it is off or the chapter has no entry: a new left page (US-025's
 * `breakLines`), the heading at the chapter's section level (in the
 * contents; none for an empty title), and a table with a repeated header
 * row — Entry, Section, the box key's label, the stats, Track, Page — one
 * row per entry in the note's order, nested entries left out and a repeated
 * heading once; a missing value is `—`; the page is the entry's first page.
 */
export function quickReferenceText(
  chapter: BlockNode,
  layout: EntryLayoutEnv | undefined,
  headings: HeadingIndex,
  content: (value: string) => string,
): string {
  const quick = layout?.quick ?? null;
  if (layout === undefined || quick === null || chapter.kind !== 'heading')
    return '';
  const seen = new Set<string>();
  const rows: {info: EntryLayoutInfo; row: QuickRow; label: string}[] = [];
  for (const [node, info] of layout.entries) {
    if (info.chapter !== chapter || info.inline || info.quick === null)
      continue;
    if (seen.has(info.text)) continue;
    seen.add(info.text);
    const label = headings.byNode.get(
      node as Extract<BlockNode, {kind: 'heading'}>,
    )?.label;
    if (label === undefined) continue;
    rows.push({info, row: info.quick, label});
  }
  if (rows.length === 0) return '';
  const plain = (text: string): string =>
    `[${escapeMarkup(text, {atBlockStart: true})}]`;
  const cell = (value: string | null): string =>
    value === null ? '[—]' : `[${content(value)}]`;
  // US-033 AC-9 (amended for #139): no Section column; section rows.
  const head = [
    'Entry',
    ...(quick.boxLabel === null ? [] : [quick.boxLabel]),
    ...quick.statLabels,
    ...(quick.track ? ['Track'] : []),
    'Page',
  ];
  const columns = [
    '1.5fr',
    ...(quick.boxLabel === null ? [] : ['auto']),
    ...quick.statLabels.map(() => 'auto'),
    ...(quick.track ? ['1fr'] : []),
    'auto',
  ];
  // US-033 AC-9 (amended for #139): the name links to the entry (no page
  // number; the Page column has it); a row spanning the columns with the
  // section's name before each section's entries, repeated after the header
  // row on a page that starts inside the section (a leveled table header).
  const body: string[] = [];
  let current: string | null = null;
  for (const {info, row, label} of rows) {
    if (row.section !== null && row.section !== current) {
      current = row.section;
      body.push(
        `table.header(level: 2, repeat: true, table.cell(colspan: ${head.length})[*${escapeMarkup(row.section, {atBlockStart: true})}*])`,
      );
    }
    body.push(
      [
        `link(<${label}>)[${escapeMarkup(info.text, {atBlockStart: true})}]`,
        ...(quick.boxLabel === null ? [] : [cell(row.box)]),
        ...row.stats.map(cell),
        ...(quick.track ? [plain(row.track)] : []),
        `context numbering("1", ..counter(page).at(<${label}>))`,
      ].join(', '),
    );
  }
  const heading =
    quick.title === ''
      ? []
      : [
          `${'='.repeat(chapter.depth + 1)} ${escapeMarkup(quick.title, {atBlockStart: false})}`,
        ];
  return [
    breakLines('left', layout.facingPages) ?? '',
    // US-033 AC-7 (amended for #139): the header of these pages.
    `#metadata((title: ${typstString(quick.title)})) <${TAIL_LABEL}>`,
    ...heading,
    // Set a little smaller, as reference tables are, so the columns fit.
    '#block[',
    '#set text(size: 0.85em)',
    // M21 (2026-11-07): Entry, Section and Track share the width left by
    // the number columns, which take their content's width; a narrow cell
    // inset. With equal columns, words such as "Horrors" ran into the next
    // cell (12 pt body, 100 mm text width).
    `#table(columns: (${columns.join(', ')}), align: left, inset: (x: 3pt, y: 4pt),`,
    `  table.header(repeat: true, ${head.map((h) => `[*${escapeMarkup(h, {atBlockStart: true})}*]`).join(', ')}),`,
    ...body.map((r) => `  ${r},`),
    ')',
    ']',
  ]
    .filter((line) => line !== '')
    .join('\n');
}

/**
 * US-036 | AC-6 (decision 1): the encounter sheet page of one entries
 * chapter, or '' when it is off: a new page (any side, US-025's
 * `breakLines`), the heading at the chapter's section level (in the
 * contents; none for an empty title) given to the sheet so it is measured,
 * and as many rows as fit the text area.
 */
function sheetPageText(chapter: BlockNode, layout: EntryLayoutEnv): string {
  const sheet = layout.sheet ?? null;
  if (sheet === null || chapter.kind !== 'heading') return '';
  const head =
    sheet.title === ''
      ? ''
      : `${'='.repeat(chapter.depth + 1)} ${escapeMarkup(sheet.title, {atBlockStart: false})}`;
  return [
    breakLines('page', layout.facingPages) ?? '',
    // US-036 AC-6, US-033 AC-7 (amended for #139): the header of this page.
    `#metadata((title: ${typstString(sheet.title)})) <${TAIL_LABEL}>`,
    bookSheetCall(sheet.data, layout.textWidth, layout.textHeight, head),
  ]
    .filter((line) => line !== '')
    .join('\n');
}

/** US-033 AC-7 (#139): a page written after a chapter's last entry, and their end. */
const TAIL_LABEL = 'o2t-tail';
const TAIL_END_LABEL = 'o2t-tail-end';
const CHAPTER_START_LINE = '#metadata(none) <o2t-chapter-start>';
const CHAPTER_END_LINE = '#metadata(none) <o2t-chapter-end>';
const SECTION_START_LABEL = 'o2t-section-start';
const headingText = (block: Extract<BlockNode, {kind: 'heading'}>): string =>
  visibleText(block.children, {dropImages: true});
