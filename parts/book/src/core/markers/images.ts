// RPG Publisher US-019 (#48, #67) AC-8: the region marker for pictures. In
// the vault the author writes `%% images <pieces> %%` … `%% /images %%`, or
// the opening marker on a heading; Obsidian delivers `%% … %%` as comment
// nodes (parse/build.ts). This scan takes every images marker out of the tree
// (a marker is never printed and never counts as a dropped comment) and
// writes the region's pieces on each picture inside (`region`); the emitter
// resolves them against the picture's own pieces and its kind (AC-9,
// `piecesOfNode`). Pure: no Obsidian, Node, or I/O imports. The only place in
// `src` that reads images markers; `parse/markdown.ts` only knows their line
// shape, so that one directly under a text line is a marker (SCAR-039).
import {parseImagePieces} from '../emit/image';
import type {BlockNode, CommentNode, ImageRegion, InlineNode} from '../parse';
import {
  commentText,
  headingMarkerOf,
  headingWithout,
  stripMarkers,
  type MarkerReader,
} from './marker-walk';

/** AC-8: one warning of the scan. */
export interface ImagesWarning {
  code:
    | 'IMAGES_IN_CONTAINER'
    | 'IMAGES_NOT_ALONE'
    | 'IMAGES_NESTED'
    | 'IMAGES_UNCLOSED'
    | 'IMAGES_PIECE_UNKNOWN'
    | 'IMAGE_PLACE_CONFLICT';
  message: string;
  line: number;
}

/** AC-8: what the scan returns. */
export interface ImagesScan {
  /** The tree without images markers, the pictures of a region marked. */
  root: BlockNode[];
  warnings: ImagesWarning[];
}

/** The pieces' text of an opening marker, `null` for a closing one; undefined for any other comment. */
function markerPieces(node: CommentNode): string | null | undefined {
  const text = commentText(node);
  if (/^\/images$/i.test(text)) return null;
  return /^images(?:\s+([\s\S]*))?$/i.test(text)
    ? text.slice('images'.length).trim()
    : undefined;
}

const isMarker = (node: CommentNode): boolean =>
  markerPieces(node) !== undefined;

/** D5: one piece of a marker; `min 40 %` and `kind plate` hold blanks themselves. */
const PIECE =
  /(?:min\s*\d{1,3}\s*%?|kind\s+[A-Za-z0-9][A-Za-z0-9-]*|\S+)(?=\s|$)/gi;

/**
 * AC-8, D5: reads the pieces of an opening marker with the reference's own
 * reader (`parseImagePieces`: the first `min` and `kind`, the last place).
 * What it does not know is reported once per marker and the rest applies; so
 * is a marker without any piece, which would change nothing.
 */
function readPieces(
  text: string,
  line: number,
  warn: (warning: ImagesWarning) => void,
): ImageRegion {
  const {min, kind, place, placeConflict, rest} = parseImagePieces(
    text.match(PIECE) ?? [],
  );
  if (rest.length > 0 || text === '') {
    warn({
      code: 'IMAGES_PIECE_UNKNOWN',
      message:
        text === ''
          ? 'An %% images %% marker without a piece (page, bleed, kind <name>, min N%) changes nothing'
          : `The %% images %% marker does not know ${rest.map((r) => `"${r}"`).join(', ')}; only page, bleed, kind <name> and min N% (10 to 100) are read`,
      line,
    });
  }
  if (placeConflict) {
    warn({
      code: 'IMAGE_PLACE_CONFLICT',
      message: `The %% images %% marker has both page and bleed; the last one, ${String(place)}, is used`,
      line,
    });
  }
  return {min, kind, place};
}

/** `node` with `region` on every picture in it (any depth). */
function withRegion<T extends BlockNode | InlineNode>(
  node: T,
  region: ImageRegion,
): T {
  if (node.kind === 'image' || node.kind === 'embed') return {...node, region};
  if (!('children' in node)) return node;
  const before = node.children as (BlockNode | InlineNode)[];
  const children = before.map((child) => withRegion(child, region));
  return children.every((child, i) => child === before[i])
    ? node
    : {...node, children};
}

/**
 * AC-8: takes every images marker out of `root` and marks the pictures of
 * each region, with the keep marker's rules (US-052, US-053):
 * - an opening marker on its own line opens a region, `/images` closes it;
 * - an opening marker on a heading opens one for the heading's section (to
 *   the next heading of the same or a higher level); a marked heading that
 *   ends an open section opens its own;
 * - an opening marker inside an open region → `IMAGES_NESTED`, ignored; its
 *   closer is consumed silently in a heading region, in a line region the
 *   first `/images` closes the outer one;
 * - a marker in a quote, callout, list item or footnote definition →
 *   `IMAGES_IN_CONTAINER`; inside a line of text, or a closer on a heading →
 *   `IMAGES_NOT_ALONE`; neither is read nor printed;
 * - a line region without closer runs to the note's end, a closer without a
 *   region does nothing → `IMAGES_UNCLOSED`.
 * Runs before every other scan: it copies the blocks that hold a picture of a
 * region, so each later step sees one and the same tree (SCAR-034).
 */
export function scanImageRegions(root: readonly BlockNode[]): ImagesScan {
  const warnings: ImagesWarning[] = [];
  const warn = (warning: ImagesWarning): void => {
    warnings.push(warning);
  };
  const notAlone = (line: number): void => {
    warn({
      code: 'IMAGES_NOT_ALONE',
      message:
        'An %% images %% marker must stand on its own line or on a heading; not read and not printed',
      line,
    });
  };
  const nested = (line: number): void => {
    warn({
      code: 'IMAGES_NESTED',
      message:
        'An %% images %% marker inside another images region is ignored; the outer one applies',
      line,
    });
  };
  const reader: MarkerReader = {
    isMarker,
    inContainer: (line) => {
      warn({
        code: 'IMAGES_IN_CONTAINER',
        message:
          '%% images %% inside a list, quote or callout; not read and not printed',
        line,
      });
    },
    inLine: notAlone,
    cleanHeading: headingWithout,
  };

  // `depth` is the heading's level for a heading region, null for a line one.
  let open: {line: number; depth: number | null; region: ImageRegion} | null =
    null;
  // Ignored openers in a heading region whose `/images` is still to come.
  let nestedOpen = 0;
  const out: BlockNode[] = [];
  for (const block of root) {
    if (block.kind === 'comment') {
      const pieces = markerPieces(block);
      if (pieces === undefined) {
        out.push(block);
      } else if (pieces !== null) {
        if (open === null) {
          const region = readPieces(pieces, block.line, warn);
          open = {line: block.line, depth: null, region};
        } else {
          nested(block.line);
          if (open.depth !== null) nestedOpen += 1;
        }
      } else if (nestedOpen > 0) {
        nestedOpen -= 1;
      } else if (open !== null) {
        open = null;
      } else {
        warn({
          code: 'IMAGES_UNCLOSED',
          message:
            'A %% /images %% marker with no open images region; the marker is dropped',
          line: block.line,
        });
      }
      continue;
    }
    let kept = stripMarkers(block, reader);
    if (kept.kind === 'heading') {
      if (open !== null && open.depth !== null && kept.depth <= open.depth) {
        open = null;
        nestedOpen = 0;
      }
      let marker = headingMarkerOf(kept, isMarker);
      while (marker !== null) {
        kept = headingWithout(kept, marker);
        const pieces = markerPieces(marker) ?? null;
        if (pieces === null) notAlone(marker.line);
        else if (open !== null) nested(marker.line);
        else {
          const region = readPieces(pieces, marker.line, warn);
          open = {line: marker.line, depth: kept.depth, region};
        }
        marker = headingMarkerOf(kept, isMarker);
      }
    }
    out.push(open === null ? kept : withRegion(kept, open.region));
  }
  if (open !== null && open.depth === null) {
    warn({
      code: 'IMAGES_UNCLOSED',
      message:
        'An %% images %% marker with no %% /images %% before the end of the note; the region runs to the end',
      line: open.line,
    });
  }
  return {root: out, warnings};
}
