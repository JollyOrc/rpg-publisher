// The container and line rules the comment markers share (US-052, US-053 keep;
// RPG Publisher US-018 columns, US-019 images): a marker inside a quote,
// callout, list item or footnote definition is the container case, a marker
// inside a line of text, a table cell or a footnote's text is the line case;
// both are taken out of the tree, so neither is printed. What a marker on a
// line of its own or on a heading means is each scan's own decision. Pure: no
// Obsidian, Node, or I/O imports.
import type {BlockNode, CommentNode, HeadingNode, InlineNode} from '../parse';

/** What one kind of marker tells the walk (SCAR-001). */
export interface MarkerReader {
  /** True for a comment that is one of this kind's markers. */
  isMarker: (node: CommentNode) => boolean;
  /** True for a code block that is one of this kind's markers. */
  isBlock?: (block: BlockNode) => boolean;
  /** Reports a marker in a container. */
  inContainer: (line: number) => void;
  /** Reports a marker in a line of text outside a container. */
  inLine: (line: number) => void;
  /** The heading without `marker`, for a heading inside a container. */
  cleanHeading: (heading: HeadingNode, marker: CommentNode) => HeadingNode;
}

/** The comment's inner text, trimmed (`<!-- keep -->` → `keep`). */
export const commentText = (node: CommentNode): string =>
  node.value.replace(/^<!--/, '').replace(/-->$/, '').trim();

/** True when both lists hold the same nodes (nothing was taken out). */
export const same = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/** The heading's first marker of this kind, if any. */
export const headingMarkerOf = (
  heading: HeadingNode,
  isMarker: (node: CommentNode) => boolean,
): CommentNode | null =>
  heading.children.find(
    (c): c is CommentNode => c.kind === 'comment' && isMarker(c),
  ) ?? null;

/**
 * RPG Publisher US-018 AC-1, US-019 AC-8: the heading without its marker: the
 * blanks that stood around the marker are collapsed (`## Rules %% columns %%`
 * reads `## Rules`), text and label unchanged.
 */
export function headingWithout(
  heading: HeadingNode,
  marker: CommentNode,
): HeadingNode {
  const children: InlineNode[] = [];
  for (const c of heading.children) {
    if (c === marker) continue;
    const last = children[children.length - 1];
    if (c.kind === 'text' && last?.kind === 'text') {
      children[children.length - 1] = {...last, value: last.value + c.value};
    } else children.push(c);
  }
  const last = children[children.length - 1];
  if (last?.kind === 'text') {
    const value = last.value.trimEnd();
    if (value === '') children.pop();
    else children[children.length - 1] = {...last, value};
  }
  return {...heading, children};
}

/**
 * US-052 AC-7, US-053 AC-3: takes the markers out of a line's inline nodes
 * (into formatting, links and inline notes too), one `warn` each. Code spans
 * are their own node, so their text is never read. Returns `children` itself
 * when there is none.
 */
function stripInline(
  children: readonly InlineNode[],
  isMarker: (node: CommentNode) => boolean,
  warn: (line: number) => void,
): InlineNode[] {
  const out: InlineNode[] = [];
  let changed = false;
  for (const c of children) {
    if (c.kind === 'comment' && isMarker(c)) {
      warn(c.line);
      changed = true;
      continue;
    }
    if ('children' in c) {
      const inner = stripInline(c.children, isMarker, warn);
      if (!same(inner, c.children)) {
        out.push({...c, children: inner});
        changed = true;
        continue;
      }
    }
    out.push(c);
  }
  return changed ? out : (children as InlineNode[]);
}

/**
 * US-052 AC-7, US-053 AC-3, AC-4 (SCAR-041): one top-level block without the
 * markers inside it, each reported through `reader`: in a quote, callout,
 * list item or footnote definition (any depth) as the container case, in a
 * line of text, a table cell or a footnote's text as the line case. A marker
 * that is `block` itself, or stands on it when it is a top-level heading, is
 * the caller's. Returns `block` itself when nothing was taken out, so steps
 * keyed by the node still find it.
 */
export function stripMarkers(
  block: BlockNode,
  reader: MarkerReader,
): BlockNode {
  const contained = (
    blocks: readonly BlockNode[],
    inFootnote: boolean,
  ): BlockNode[] => {
    const out: BlockNode[] = [];
    for (const b of blocks) {
      if (
        reader.isBlock?.(b) === true ||
        (b.kind === 'comment' && reader.isMarker(b))
      ) {
        reader.inContainer(b.line);
      } else out.push(inner(b, true, inFootnote));
    }
    return out;
  };

  const inner = (
    b: BlockNode,
    inContainer: boolean,
    inFootnote = false,
  ): BlockNode => {
    const warn = (line: number): void => {
      if (inContainer && !inFootnote) reader.inContainer(line);
      else reader.inLine(line);
    };
    switch (b.kind) {
      case 'blockquote':
      case 'footnote-def': {
        const children = contained(b.children, b.kind === 'footnote-def');
        return same(children, b.children) ? b : {...b, children};
      }
      case 'list': {
        const children = b.children.map(
          (item) => inner(item, true) as typeof item,
        );
        return same(children, b.children) ? b : {...b, children};
      }
      case 'item': {
        const children = contained(b.children, false);
        return same(children, b.children) ? b : {...b, children};
      }
      case 'heading': {
        const marker = headingMarkerOf(b, reader.isMarker);
        if (marker === null || !inContainer) return b;
        reader.inContainer(b.line);
        return reader.cleanHeading(b, marker);
      }
      case 'paragraph': {
        const children = stripInline(b.children, reader.isMarker, warn);
        return same(children, b.children) ? b : {...b, children};
      }
      case 'table': {
        const rows = b.children.map((row) => {
          const cells = row.children.map((cell) => {
            const children = stripInline(cell.children, reader.isMarker, warn);
            return same(children, cell.children) ? cell : {...cell, children};
          });
          return same(cells, row.children) ? row : {...row, children: cells};
        });
        return same(rows, b.children) ? b : {...b, children: rows};
      }
      default:
        return b;
    }
  };
  return inner(block, false);
}
