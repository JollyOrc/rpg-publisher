// RPG Publisher US-021 (#49, #76) AC-2: the chapter declarations. The author
// writes `%% chapter-marginalia: <text> %%` on a line of its own directly
// above or below an H1, or the note property `chapter-marginalia`. This scan
// takes every such comment out of the tree (it is never printed and never
// counts as a dropped comment) and says which H1 it belongs to. Pure: no
// Obsidian, Node, or I/O imports. The only place in `src` that reads the
// declarations; `parse/markdown.ts` only knows their line shape, so that one
// directly under a text line is a comment of its own (SCAR-039). In a compiled
// note the property of each chapter note stands in an `o2t-marginalia` block
// before its heading (AC-4, #78; the writer is Compile's marginalia-block.ts).
import {isScalar, LineCounter, parseDocument} from 'yaml';
import {
  isNoteEmbed,
  parse,
  type BlockNode,
  type CodeNode,
  type CommentNode,
  type HeadingNode,
  type InlineNode,
} from '../parse';
import {
  commentText,
  headingMarkerOf,
  headingWithout,
  stripMarkers,
  type MarkerReader,
} from './marker-walk';

/** AC-2: the name of the property and of the comment. */
export const MARGINALIA_KEY = 'chapter-marginalia';

/** AC-4: the info string of the block that carries a chapter note's property. */
export const MARGINALIA_BLOCK_LANG = 'o2t-marginalia';

/** AC-2: one declaration: its text ('' clears the row) and its line. */
export interface Marginalia {
  text: string;
  line: number;
}

/** AC-2: a declaration that is not applied. */
export interface MarginaliaWarning {
  code: 'MARGINALIA_IGNORED';
  message: string;
  line: number;
}

/** AC-2: what the scan returns. */
export interface MarginaliaScan {
  /** The tree without declarations. */
  root: BlockNode[];
  /**
   * The line of an H1 → its comment. By line, because later scans replace
   * heading nodes by cleaned copies.
   */
  comments: Map<number, Marginalia>;
  /** AC-4: the line of an H1 → the property carried to it by Compile. */
  carried: Map<number, Marginalia>;
  warnings: MarginaliaWarning[];
}

const DECLARATION = new RegExp(`^${MARGINALIA_KEY}\\s*:([\\s\\S]*)$`, 'i');

/** One line of text: blanks and line breaks inside it become one blank. */
const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** The text of a declaration comment; null for any other comment. */
function declared(node: CommentNode): string | null {
  const match = DECLARATION.exec(commentText(node));
  return match === null ? null : oneLine(match[1] ?? '');
}

const ignored = (line: number, message: string): MarginaliaWarning => ({
  code: 'MARGINALIA_IGNORED',
  message,
  line,
});

const isChapter = (block: BlockNode | undefined): block is HeadingNode =>
  block?.kind === 'heading' && block.depth === 1;

const isCarried = (block: BlockNode): block is CodeNode =>
  block.kind === 'code' && block.lang === MARGINALIA_BLOCK_LANG;

/** Other comments and the blocks Compile writes do not separate a declaration from its H1. */
const isTransparent = (block: BlockNode | undefined): boolean =>
  block?.kind === 'comment' ||
  (block?.kind === 'code' && block.lang.startsWith('o2t-'));

/**
 * AC-2: takes every declaration comment out of `root`:
 * - on a line of its own next to a top-level H1 it belongs to that H1; the
 *   one above it comes first, then the one below;
 * - a second one for the same H1 is not used;
 * - one in a quote, callout, list, line of text or on a heading line, and
 *   one that is not next to an H1, is not used.
 * Each one not used warns once at its line. Code blocks and code spans are
 * never read (SCAR-026, SCAR-041).
 * AC-4: an `o2t-marginalia` block belongs to the next top-level heading; of
 * several the last one counts (a wrapper note's stands before that of the
 * note it wraps). It warns when that heading is not an H1.
 */
export function scanMarginalia(root: readonly BlockNode[]): MarginaliaScan {
  const warnings: MarginaliaWarning[] = [];
  const comments = new Map<number, Marginalia>();
  const carried = new Map<number, Marginalia>();
  // The carried property that waits for the next heading.
  let pending: Marginalia | null = null;
  const misplaced = (line: number): void => {
    warnings.push(
      ignored(
        line,
        `A %% ${MARGINALIA_KEY} %% comment must stand on its own line next to a level-1 heading; not used`,
      ),
    );
  };
  const reader: MarkerReader = {
    isMarker: (node) => declared(node) !== null,
    isBlock: isCarried,
    inContainer: misplaced,
    inLine: misplaced,
    cleanHeading: headingWithout,
  };
  /** The H1 next to block `index` in direction `step`, if any. */
  const chapterFrom = (index: number, step: 1 | -1): HeadingNode | null => {
    let at = index + step;
    while (isTransparent(root[at])) at += step;
    const block = root[at];
    return isChapter(block) ? block : null;
  };

  const noChapter = ({line}: Marginalia): void => {
    warnings.push(
      ignored(
        line,
        `The property ${MARGINALIA_KEY} of a note whose heading is not level 1 in this book; not used`,
      ),
    );
  };

  const out: BlockNode[] = [];
  for (const [index, block] of root.entries()) {
    if (isCarried(block)) {
      pending = {text: oneLine(block.value), line: block.line};
      continue;
    }
    if (block.kind === 'heading' && pending !== null) {
      if (isChapter(block)) carried.set(block.line, pending);
      else noChapter(pending);
      pending = null;
    }
    const text = block.kind === 'comment' ? declared(block) : null;
    if (text !== null) {
      const near = [chapterFrom(index, -1), chapterFrom(index, 1)].filter(
        (heading) => heading !== null,
      );
      const free = near.find((heading) => !comments.has(heading.line));
      if (free !== undefined) {
        comments.set(free.line, {text, line: block.line});
      } else if (near.length > 0) {
        warnings.push(
          ignored(
            block.line,
            `A second %% ${MARGINALIA_KEY} %% comment at the same heading; the first one is used`,
          ),
        );
      } else misplaced(block.line);
      continue;
    }
    let kept = stripMarkers(block, reader);
    if (kept.kind === 'heading') {
      let marker = headingMarkerOf(kept, reader.isMarker);
      while (marker !== null) {
        misplaced(marker.line);
        kept = headingWithout(kept, marker);
        marker = headingMarkerOf(kept, reader.isMarker);
      }
    }
    out.push(kept);
  }
  if (pending !== null) noChapter(pending);
  return {root: out, comments, carried, warnings};
}

/**
 * AC-2: the note's own `chapter-marginalia` property; null when it is absent
 * or empty, or when the YAML cannot be read. A number or a date is taken as
 * written (`1.10` stays `1.10`). A list or group cannot be used and warns at
 * its line. `frontmatter` is the YAML between the fences, which starts on
 * line 2 of the note.
 */
export function readNoteMarginalia(frontmatter: string | null): {
  found: Marginalia | null;
  warnings: MarginaliaWarning[];
} {
  const none = {found: null, warnings: []};
  if (frontmatter === null) return none;
  const lines = new LineCounter();
  const doc = parseDocument(frontmatter, {lineCounter: lines});
  if (doc.errors.length > 0 || !doc.has(MARGINALIA_KEY)) return none;
  const node: unknown = doc.get(MARGINALIA_KEY, true);
  const offset = (node as {range?: [number, number, number]} | null)
    ?.range?.[0];
  const line = offset === undefined ? 1 : lines.linePos(offset).line + 1;
  if (!isScalar(node)) {
    return {
      found: null,
      warnings: [
        ignored(
          line,
          `The property ${MARGINALIA_KEY} must be a text in quotes; not used`,
        ),
      ],
    };
  }
  if (node.value === null) return none;
  const text = oneLine(
    typeof node.value === 'string' ? node.value : (node.source ?? ''),
  );
  return {found: text === '' ? null : {text, line}, warnings: []};
}

/**
 * AC-2: the declaration of each chapter, by the line of its H1: `chapters`
 * are the top-level H1s as printed. The note's property goes to `first`, the
 * first H1 of the body; a property `carried` by Compile wins over it, and a
 * comment there wins over both, also an empty one. A property
 * without a chapter warns. Empty when no chapter has any text, so the book is
 * then written as without declarations (AC-7).
 */
export function planMarginalia(
  {comments, carried}: Pick<MarginaliaScan, 'comments' | 'carried'>,
  property: Marginalia | null,
  chapters: readonly HeadingNode[],
  first: HeadingNode | null,
): {
  byLine: Map<number, Marginalia | null>;
  warnings: MarginaliaWarning[];
} {
  const warnings =
    property !== null && first === null
      ? [
          ignored(
            property.line,
            `The property ${MARGINALIA_KEY} has no level-1 heading to belong to; not used`,
          ),
        ]
      : [];
  const byLine = new Map<number, Marginalia | null>();
  for (const chapter of chapters) {
    const own =
      comments.get(chapter.line) ??
      carried.get(chapter.line) ??
      (chapter === first ? property : null);
    byLine.set(chapter.line, own === null || own.text === '' ? null : own);
  }
  if ([...byLine.values()].every((own) => own === null)) byLine.clear();
  return {byLine, warnings};
}

/**
 * What can be an image reference: `![[file|…]]`, or `![alt](path "title")`
 * with the path in `<…>` or with at most one level of brackets in it.
 */
const IMAGE_REFERENCE =
  /!\[\[[^[\]]+\]\]|!\[[^[\]]*\]\(\s*(?:<[^<>]*>|(?:[^\s()<>]|\([^\s()]*\))+)(?:\s+"[^"]*")?\s*\)/g;

/**
 * US-021 | AC-2, AC-4: the pieces of a declaration in the order written: its
 * images as the body's parser reads them, and everything else as text. Text
 * stays literal, so formatting and links are no pieces of their own; an
 * embedded note is text too. Every piece has the line of the declaration, so
 * that a warning about an image points at it.
 */
export function marginaliaPieces({text, line}: Marginalia): InlineNode[] {
  const pieces: InlineNode[] = [];
  let from = 0;
  const addText = (to: number): void => {
    if (to > from)
      pieces.push({kind: 'text', value: text.slice(from, to), line});
  };
  for (const match of text.matchAll(IMAGE_REFERENCE)) {
    const [block] = parse(match[0]).root;
    const node = block?.kind === 'paragraph' ? block.children[0] : undefined;
    if (
      node === undefined ||
      !(
        node.kind === 'image' ||
        (node.kind === 'embed' && !isNoteEmbed(node.file))
      )
    )
      continue;
    addText(match.index);
    pieces.push({...node, line});
    from = match.index + match[0].length;
  }
  addText(text.length);
  return pieces;
}

/** {@link isChapter}, for the caller that lists the chapters. */
export {isChapter};
