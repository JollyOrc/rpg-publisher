// RPG Publisher US-018 (#40, #60) AC-1 to AC-3: the two-column markers. In
// the vault the author writes `%% columns %%` on a heading; Compile writes an
// empty ` ```o2t-columns ` block before a note's heading for the note
// property `typst-columns: true` (#58). Obsidian delivers `%% … %%` as
// comment nodes (`%% … %%` → `<!-- … -->`, parse/build.ts). This scan takes
// every columns marker out of the tree (a marker is never printed and never
// counts as a dropped comment), finds the headings that open a column section
// and warns on the edge cases, with the keep marker reader's rules (US-052,
// US-053): same container, code and comment rules. Pure: no Obsidian, Node,
// or I/O imports. The only place in `src` that reads columns markers
// (SCAR-039). Where a section ends and what it contains is decided by the
// emitter; which marked heading is nested or in the front matter is decided
// by {@link planColumns}, which needs the order the book is written in.
import {parse} from 'yaml';
import type {BlockNode, CodeNode, CommentNode, HeadingNode} from '../parse';
import {
  commentText,
  headingMarkerOf,
  headingWithout,
  stripMarkers,
  type MarkerReader,
} from './marker-walk';

/** AC-2: the info string of a columns block (the writer is Compile, #58). */
export const COLUMNS_BLOCK_LANG = 'o2t-columns';

/** AC-2: the property a note asks for columns in (read by `readNoteColumns`). */
export const NOTE_COLUMNS_KEY = 'typst-columns';

/** AC-2, AC-3: one warning of the scan or the plan. */
export interface ColumnsWarning {
  code:
    | 'COLUMNS_IN_CONTAINER'
    | 'COLUMNS_NOT_ON_HEADING'
    | 'COLUMNS_NO_HEADING'
    | 'COLUMNS_NESTED'
    | 'COLUMNS_IN_FRONT_MATTER';
  message: string;
  line: number;
}

/** AC-1: what the scan returns. */
export interface ColumnsScan {
  /** The tree with every columns marker taken out. */
  root: BlockNode[];
  /**
   * Each heading that asks for columns (the heading as it stands in `root`,
   * without its marker) → the line of its marker or block, in note order.
   */
  marks: Map<HeadingNode, number>;
  warnings: ColumnsWarning[];
}

/** AC-2: options of {@link scanColumns}. */
export interface ColumnsScanOptions {
  /** The exported note's own `typst-columns: true`: its first top-level heading asks for columns. */
  noteColumns?: boolean;
}

/**
 * AC-2: whether a note's frontmatter (the YAML of the note, null without
 * one) has `typst-columns: true`. `false`, empty, absent or any other value
 * is no request (Compile warns about other values on its side); YAML that
 * does not parse, or is not a mapping, is none.
 */
export function readNoteColumns(frontmatter: string | null): boolean {
  if (frontmatter === null) return false;
  let data: unknown;
  try {
    data = parse(frontmatter);
  } catch {
    return false;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return false;
  }
  return (data as Record<string, unknown>)[NOTE_COLUMNS_KEY] === true;
}

const isColumnsBlock = (block: BlockNode): block is CodeNode =>
  block.kind === 'code' &&
  block.lang === COLUMNS_BLOCK_LANG &&
  block.value.trim() === '';

/** True for a comment that is the columns marker (`<!-- columns -->`). */
const isMarker = (node: CommentNode): boolean =>
  commentText(node).toLowerCase() === 'columns';

/** AC-3: the one writer of the `COLUMNS_IN_CONTAINER` warning (SCAR-001). */
const containerWarning = (line: number): ColumnsWarning => ({
  code: 'COLUMNS_IN_CONTAINER',
  message:
    '%% columns %% inside a list, quote or callout; not read and not printed',
  line,
});

/** AC-3: a columns marker that is not on a heading. */
const notOnHeading = (line: number): ColumnsWarning => ({
  code: 'COLUMNS_NOT_ON_HEADING',
  message:
    'A %% columns %% marker must stand on a heading; not read and not printed',
  line,
});

/**
 * AC-1 to AC-3: takes every columns marker out of `root` and finds the
 * headings that ask for columns:
 * - a `columns` comment on a top-level heading line marks that heading;
 * - an `o2t-columns` block at the top level waits for the next top-level
 *   heading and marks it (several merge, and a marker on the same heading
 *   makes one mark: the block's line);
 * - a marker inside a quote, callout, list item or footnote definition (any
 *   depth) → `COLUMNS_IN_CONTAINER`, not read and not printed (SCAR-041);
 * - a marker on a line of its own or inside a line of text, a table cell or
 *   a footnote's text at the top level → `COLUMNS_NOT_ON_HEADING`, not read
 *   and not printed;
 * - a block with no heading after it → `COLUMNS_NO_HEADING` at its line;
 * - the exported note's own key marks the first top-level heading (AC-2).
 * A block with a body is not the marker and stays an ordinary code block.
 * Runs first of the marker scans (the heading it replaces is then the one
 * every later step sees; SCAR-034).
 */
export function scanColumns(
  root: readonly BlockNode[],
  options: ColumnsScanOptions = {},
): ColumnsScan {
  const warnings: ColumnsWarning[] = [];
  const marks = new Map<HeadingNode, number>();
  const noteHeading =
    options.noteColumns === true
      ? root.find((b): b is HeadingNode => b.kind === 'heading')
      : undefined;
  // The first line of the `o2t-columns` blocks waiting for the next heading.
  let pendingBlock: number | null = null;

  const reader: MarkerReader = {
    isMarker,
    isBlock: isColumnsBlock,
    inContainer: (line) => warnings.push(containerWarning(line)),
    inLine: (line) => warnings.push(notOnHeading(line)),
    cleanHeading: headingWithout,
  };

  const out: BlockNode[] = [];
  for (const block of root) {
    if (isColumnsBlock(block)) {
      pendingBlock ??= block.line;
    } else if (block.kind === 'comment' && isMarker(block)) {
      warnings.push(notOnHeading(block.line));
    } else if (block.kind === 'heading') {
      const marker = headingMarkerOf(block, isMarker);
      const blockLine = pendingBlock;
      pendingBlock = null;
      if (marker !== null || blockLine !== null || block === noteHeading) {
        const cleaned = marker === null ? block : headingWithout(block, marker);
        marks.set(cleaned, blockLine ?? block.line);
        out.push(cleaned);
      } else out.push(block);
    } else out.push(stripMarkers(block, reader));
  }
  if (pendingBlock !== null) {
    warnings.push({
      code: 'COLUMNS_NO_HEADING',
      message:
        'An o2t-columns block with no heading after it; the block is dropped',
      line: pendingBlock,
    });
  }
  return {root: out, marks, warnings};
}

/** AC-1, AC-3: what {@link planColumns} decides. */
export interface ColumnsPlan {
  /** The headings that open a column section → the line of their marker or block. */
  starts: Map<BlockNode, number>;
  warnings: ColumnsWarning[];
}

/**
 * AC-1, AC-3: which marked headings open a column section, in the order the
 * book is written (`blocks`; the colophon comes before the body, the back
 * notes after it). A marked heading before `chapter` (the first chapter: the
 * front matter) is ignored with `COLUMNS_IN_FRONT_MATTER`; one inside the
 * section of an earlier marked heading — before a heading of its depth or
 * higher — is ignored with `COLUMNS_NESTED` and stays in the outer section.
 * Each warning is at the marker's line.
 */
export function planColumns(
  marks: ReadonlyMap<HeadingNode, number>,
  blocks: readonly BlockNode[],
  chapter: BlockNode | null,
): ColumnsPlan {
  const starts = new Map<BlockNode, number>();
  const warnings: ColumnsWarning[] = [];
  const front = chapter === null ? 0 : blocks.indexOf(chapter);
  let outer: number | null = null;
  blocks.forEach((block, index) => {
    if (block.kind !== 'heading') return;
    if (outer !== null && block.depth <= outer) outer = null;
    const line = marks.get(block);
    if (line === undefined) return;
    if (index < front) {
      warnings.push({
        code: 'COLUMNS_IN_FRONT_MATTER',
        message:
          'A %% columns %% marker on a heading of the front matter is ignored',
        line,
      });
    } else if (outer !== null) {
      warnings.push({
        code: 'COLUMNS_NESTED',
        message:
          'A %% columns %% marker inside a column section is ignored; the heading stays in the outer section',
        line,
      });
    } else {
      starts.set(block, line);
      outer = block.depth;
    }
  });
  return {starts, warnings};
}
