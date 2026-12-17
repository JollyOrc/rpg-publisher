// RPG Publisher US-022 (#87) AC-1, AC-2: the book-part marker. Compile writes
// an `o2t-book-part` block holding one role (`colophon`, `glossary` or
// `back-notes`) right before the heading of a note with the property
// `book-part` (#88). This scan takes every such block out of the tree (it is
// never printed), marks the heading after it with the role and warns on the
// edge cases, with the columns reader's rules (`scanColumns`): same container
// rules, a block with any other text is no marker and stays a code block
// (SCAR-039). Which role a heading finally has, and the conflict with a
// heading rule, is decided by `findGlossary` (SCAR-017, SCAR-031). Pure: no
// Obsidian, Node, or I/O imports. The only place in `src` that reads the
// block (SCAR-039).
import {parse} from 'yaml';
import type {BlockNode, HeadingNode} from '../parse';
import {stripMarkers, type MarkerReader} from './marker-walk';

/** AC-1: the info string of a book-part block (the writer is Compile, #88). */
export const BOOK_PART_BLOCK_LANG = 'o2t-book-part';

/** AC-1: the property a note names its role in (read by `readNoteBookPart`). */
export const NOTE_BOOK_PART_KEY = 'book-part';

/** AC-1: the three roles a block or a note property can hold. */
export type BookPartRole = 'colophon' | 'glossary' | 'back-notes';

/** AC-1: one warning of the scan. */
export interface BookPartScanWarning {
  code: 'BOOK_PART_IN_CONTAINER' | 'BOOK_PART_NO_HEADING';
  message: string;
  line: number;
}

/** AC-1: the role of one heading and the line of its block. */
export interface BookPartMark {
  role: BookPartRole;
  /** The line of the `o2t-book-part` block (the heading's own for a note property). */
  line: number;
}

/** AC-1: what the scan returns. */
export interface BookPartScan {
  /** The tree with every book-part block taken out. */
  root: BlockNode[];
  /**
   * The source line of each top-level heading that a block gave a role →
   * the role. Keyed by line, not node: later scans replace a heading by a
   * cleaned copy (`%% columns %%`, keep) that keeps its line.
   */
  marks: Map<number, BookPartMark>;
  warnings: BookPartScanWarning[];
}

/** AC-1: options of {@link scanBookParts}. */
export interface BookPartScanOptions {
  /** The exported note's own `book-part` role: its first top-level heading takes it. */
  noteRole?: BookPartRole | null;
}

/**
 * AC-1: the role a text names: `colophon`, `glossary` or `back-notes`,
 * matched without case and surrounding blanks; null for anything else.
 */
export function bookPartRole(text: string): BookPartRole | null {
  const value = text.trim().toLowerCase();
  return value === 'colophon' || value === 'glossary' || value === 'back-notes'
    ? value
    : null;
}

/**
 * AC-1: the role of a note's frontmatter (the YAML of the note, null without
 * one) from `book-part`; null for an absent, empty or invalid value or YAML
 * that does not parse (Compile warns about invalid values on its side).
 */
export function readNoteBookPart(
  frontmatter: string | null,
): BookPartRole | null {
  if (frontmatter === null) return null;
  let data: unknown;
  try {
    data = parse(frontmatter);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return null;
  }
  const value = (data as Record<string, unknown>)[NOTE_BOOK_PART_KEY];
  return typeof value === 'string' ? bookPartRole(value) : null;
}

/** The role a code block holds, or null when it is no book-part marker. */
const blockRole = (block: BlockNode): BookPartRole | null =>
  block.kind === 'code' && block.lang === BOOK_PART_BLOCK_LANG
    ? bookPartRole(block.value)
    : null;

/**
 * AC-1 (SCAR-041): takes every book-part block out of `root` and marks the
 * headings after them:
 * - a valid block at the top level waits for the next top-level heading and
 *   gives it its role (several before one heading: the last wins);
 * - a valid block inside a quote, callout, list item or footnote definition
 *   (any depth) → `BOOK_PART_IN_CONTAINER` at the block, not read and not
 *   printed;
 * - a block with no heading after it → `BOOK_PART_NO_HEADING` at its line;
 * - the exported note's own role marks its first top-level heading when no
 *   block does.
 * A block with other text, no text or no role is not the marker and stays an
 * ordinary code block (SCAR-039).
 */
export function scanBookParts(
  root: readonly BlockNode[],
  options: BookPartScanOptions = {},
): BookPartScan {
  const warnings: BookPartScanWarning[] = [];
  const marks = new Map<number, BookPartMark>();
  const noteHeading =
    options.noteRole == null
      ? undefined
      : root.find((b): b is HeadingNode => b.kind === 'heading');
  let pending: BookPartMark | null = null;
  let pendingLine = 0;

  const reader: MarkerReader = {
    isMarker: () => false,
    isBlock: (block) => blockRole(block) !== null,
    inContainer: (line) =>
      warnings.push({
        code: 'BOOK_PART_IN_CONTAINER',
        message:
          'An o2t-book-part block inside a list, quote or callout; not read and not printed',
        line,
      }),
    inLine: () => undefined,
    cleanHeading: (heading) => heading,
  };

  const out: BlockNode[] = [];
  for (const block of root) {
    const role = blockRole(block);
    if (role !== null) {
      pendingLine = pending === null ? block.line : pendingLine;
      pending = {role, line: block.line};
    } else if (block.kind === 'heading') {
      if (pending !== null) marks.set(block.line, pending);
      else if (block === noteHeading && options.noteRole != null) {
        marks.set(block.line, {role: options.noteRole, line: block.line});
      }
      pending = null;
      out.push(block);
    } else out.push(stripMarkers(block, reader));
  }
  if (pending !== null) {
    warnings.push({
      code: 'BOOK_PART_NO_HEADING',
      message:
        'An o2t-book-part block with no heading after it; the block is dropped',
      line: pendingLine,
    });
  }
  return {root: out, marks, warnings};
}
