// US-052 AC-1 (read half), AC-2, AC-6 to AC-8: the keep-together markers.
// In the vault the writer writes `%% keep %%` / `%% /keep %%`; Obsidian
// delivers them as comment nodes (`%% … %%` → `<!-- … -->`, parse/build.ts).
// This scan takes every keep marker out of the tree (a marker is never
// printed and never counts as a dropped comment), computes the keep regions,
// and warns on the edge cases. Pure: no Obsidian, Node, or I/O imports. The
// only place in `src` that reads keep markers (SCAR-039); the regions are
// emitted as unbreakable blocks by #226. US-053 AC-9, AC-10: also the one
// reader of the ` ```o2t-keep ` block (writer: Vault Compiler US-9.9) and,
// AC-11, of the exported note's own `typst-keep` key once the plugin has read
// it (`noteKeep`).
import type {BlockNode, CodeNode, CommentNode, HeadingNode} from '../parse';
import {
  commentText,
  headingMarkerOf,
  same,
  stripMarkers,
  type MarkerReader,
} from './marker-walk';

/** US-053 AC-9: the info string of a keep block. */
export const KEEP_BLOCK_LANG = 'o2t-keep';

/** US-052 AC-6 to AC-8: one warning of the scan. */
export interface KeepWarning {
  code:
    | 'KEEP_NESTED'
    | 'KEEP_IN_CONTAINER'
    | 'KEEP_UNCLOSED'
    | 'KEEP_NOT_ALONE'
    | 'KEEP_BLOCK_INVALID'
    | 'KEEP_NO_HEADING';
  message: string;
  line: number;
}

/** US-052 AC-1, AC-2: one keep region. */
export interface KeepRegion {
  /** The opening marker's source line (for KEEP_TOO_LONG, #227). */
  openLine: number;
  /** The heading the region is attached to, when heading-attached (AC-2). */
  heading?: HeadingNode;
  /** The region's top-level blocks, in order (references into `root`). */
  blocks: BlockNode[];
  /** RPG Publisher #44: try normal image fitting, then keep on one page. */
  withPrevious?: boolean;
  /** RPG Publisher #44: fall back to the style's ordinary box keep. */
  keepCallout?: boolean;
}

/** US-052 AC-1: what the scan returns. */
export interface KeepScan {
  /** The tree with every keep marker taken out. */
  root: BlockNode[];
  regions: KeepRegion[];
  warnings: KeepWarning[];
  /**
   * US-053: each heading the scan replaced by one without its marker → the
   * replacement, so steps keyed by the original node (break rules, entry
   * headings) can follow it.
   */
  replaced: Map<BlockNode, BlockNode>;
}

/** US-053 AC-11: options of {@link scanKeepRegions}. */
export interface KeepScanOptions {
  /** The exported note's own `typst-keep: true`: keep its first top-level heading's section. */
  noteKeep?: boolean;
}

const isKeepBlock = (block: BlockNode): block is CodeNode =>
  block.kind === 'code' && block.lang === KEEP_BLOCK_LANG;

const KEEP = 'keep';
const END_KEEP = '/keep';

const markerOf = (node: CommentNode): 'keep' | 'end' | null => {
  const text = commentText(node).toLowerCase();
  if (text === KEEP) return 'keep';
  if (text === END_KEEP) return 'end';
  return null;
};

const isMarker = (node: CommentNode): boolean => markerOf(node) !== null;

/** US-053 AC-4: the one writer of the `KEEP_IN_CONTAINER` warning (SCAR-001). */
const containerWarning = (line: number): KeepWarning => ({
  code: 'KEEP_IN_CONTAINER',
  message:
    '%% keep %% inside a list, quote or callout; not read and not printed',
  line,
});

/** US-053 AC-3: a keep marker inside a line of text at the top level. */
const notAlone = (line: number): KeepWarning => ({
  code: 'KEEP_NOT_ALONE',
  message:
    'A %% keep %% marker must stand on its own line; not read and not printed',
  line,
});

/** US-053 AC-6: a keep opening inside an open region (owner G-2). */
const nested = (line: number): KeepWarning => ({
  code: 'KEEP_NESTED',
  message: 'A %% keep %% marker inside another keep region is ignored',
  line,
});

/**
 * US-053 AC-13: each top-level block for which `kept` is true (a callout of a
 * kept style; the caller reads callouts) is one keep region at its first
 * line, unless it lies in a region already (AC-6: no second region, no
 * warning) or `skip` holds it (an entry body). Returns the regions of
 * `existing` and the new ones, in note order. #44 pairs eligible neighbours
 * before considering the callout on its own.
 */
export function calloutRegions(
  root: readonly BlockNode[],
  kept: (block: BlockNode) => boolean,
  existing: readonly KeepRegion[],
  skip: ReadonlySet<BlockNode> = new Set(),
  previousOf?: (block: BlockNode, previous: BlockNode) => boolean,
): KeepRegion[] {
  const inRegion = new Set(existing.flatMap((r) => r.blocks));
  const added: KeepRegion[] = [];
  for (const [index, block] of root.entries()) {
    if (inRegion.has(block) || skip.has(block)) continue;
    const previous = root[index - 1];
    if (
      previous !== undefined &&
      !inRegion.has(previous) &&
      !skip.has(previous) &&
      previousOf?.(block, previous) === true
    ) {
      const keepCallout = kept(block);
      added.push({
        openLine: keepCallout ? previous.line : block.line,
        blocks: [previous, block],
        withPrevious: true,
        keepCallout,
      });
      inRegion.add(previous);
      inRegion.add(block);
    } else if (kept(block)) {
      added.push({openLine: block.line, blocks: [block]});
      inRegion.add(block);
    }
  }
  if (added.length === 0) return [...existing];
  return [...existing, ...added].sort((a, b) => a.openLine - b.openLine);
}

/** The heading without its keep marker; text and label unchanged (AC-2). */
const cleanHeading = (
  heading: HeadingNode,
  marker: CommentNode,
): HeadingNode => {
  const children = heading.children.filter((c) => c !== marker);
  // US-053 AC-9: the space before a closing marker goes with it, so the
  // heading reads as with an `o2t-keep` block (`### A %% keep %%` = `### A`).
  const last = children[children.length - 1];
  if (
    heading.children[heading.children.length - 1] === marker &&
    last?.kind === 'text'
  ) {
    children[children.length - 1] = {...last, value: last.value.trimEnd()};
  }
  return same(children, heading.children) ? heading : {...heading, children};
};

/**
 * US-052 AC-1, AC-2, AC-6 to AC-8: takes every keep marker out of `root` and
 * computes the regions:
 * - a block-level `keep` comment on its own line opens a region, `/keep`
 *   closes it; the region is the top-level blocks between the markers;
 * - a `keep` comment on a heading line opens a region from after that heading
 *   to the next heading of the same or higher level (sub-headings included);
 * - any opener inside an open region (block or heading marker) →
 *   `KEEP_NESTED`, ignored, the outer region kept whole; the closer of a
 *   block opener nested in a heading region is consumed silently (in a block
 *   region the first `/keep` closes it, US-052 AC-6); a heading marker of equal or
 *   higher level than an open heading region closes it first (US-053 AC-6);
 *   so does a block `keep` marker that stands directly before such a heading
 *   (only ordinary comments between, the heading without a keep mark of its
 *   own): it closes the region and opens its own (US-053 AC-6, #127);
 * - a marker inside a quote, callout, list item or footnote definition (any
 *   depth) → `KEEP_IN_CONTAINER`, not read and not printed (SCAR-041);
 * - a marker inside a line of text, a table cell or a footnote's text at the
 *   top level → `KEEP_NOT_ALONE`, not read and not printed (US-053 AC-3);
 * - an opener with no closer → the region runs to the note's end plus one
 *   `KEEP_UNCLOSED` at the opener's line; a stray closer → one
 *   `KEEP_UNCLOSED` at its line, nothing kept.
 * Runs after the other marker scans, before any step reads the tree
 * (SCAR-034). #225 computes and removes; #226 emits the regions.
 */
export function scanKeepRegions(
  root: readonly BlockNode[],
  options: KeepScanOptions = {},
): KeepScan {
  const warnings: KeepWarning[] = [];
  const replaced = new Map<BlockNode, BlockNode>();
  // US-053 AC-11: the note's own key marks its first top-level heading.
  const noteHeading =
    options.noteKeep === true
      ? root.find((b): b is HeadingNode => b.kind === 'heading')
      : undefined;
  // US-053 AC-9: the first line of the `o2t-keep` blocks waiting for the
  // next top-level heading (several merge into one).
  let pendingBlock: number | null = null;
  const regions: KeepRegion[] = [];
  let open: {
    openLine: number;
    heading?: HeadingNode;
    blocks: BlockNode[];
  } | null = null;
  // Block openers ignored as nested whose `/keep` is still to come.
  let nestedOpen = 0;

  const close = (): void => {
    nestedOpen = 0;
    // US-053 AC-8: a heading region holding only its heading is dropped
    // silently (AC-5: nothing to keep the heading with).
    if (open?.heading !== undefined && open.blocks.length <= 1) open = null;
    if (open !== null) {
      regions.push({
        openLine: open.openLine,
        heading: open.heading,
        blocks: open.blocks,
      });
      open = null;
    }
  };

  // A marker in a container is the container case (US-052 AC-7); in a line of
  // text at the top level or in a footnote's text it is not alone on its line
  // (US-053 AC-3).
  const reader: MarkerReader = {
    isMarker,
    isBlock: isKeepBlock,
    inContainer: (line) => warnings.push(containerWarning(line)),
    inLine: (line) => warnings.push(notAlone(line)),
    cleanHeading,
  };

  /**
   * US-053 AC-6 (#127): true when the `keep` marker at `root[index]`, read
   * while a heading-attached region is open, stands directly before a heading
   * that ends that region: only ordinary comments between, the heading of the
   * same or a higher level than the region's heading, and no keep mark of its
   * own (an `o2t-keep` block before it, or a marker on it, is the writer
   * asking twice and keeps the nested handling). A block region, a deeper
   * heading, text, or the end of the note: false.
   */
  const endsHeadingRegion = (index: number): boolean => {
    const heading = open?.heading;
    if (heading === undefined) return false;
    for (let i = index + 1; i < root.length; i++) {
      const next = root[i];
      if (next === undefined) break;
      if (next.kind === 'comment' && !isMarker(next)) continue;
      return (
        next.kind === 'heading' &&
        next.depth <= heading.depth &&
        headingMarkerOf(next, isMarker) === null
      );
    }
    return false;
  };

  const topLevel = (): BlockNode[] => {
    const out: BlockNode[] = [];
    for (const [index, block] of root.entries()) {
      if (isKeepBlock(block)) {
        // US-053 AC-10: a body → invalid.
        if (block.value.trim() !== '') {
          warnings.push({
            code: 'KEEP_BLOCK_INVALID',
            message: 'The o2t-keep block must be empty; the block is dropped',
            line: block.line,
          });
        } else pendingBlock ??= block.line;
        continue;
      }
      if (block.kind === 'comment') {
        const marker = markerOf(block);
        if (marker === null) {
          out.push(block);
          continue;
        }
        if (marker === 'keep') {
          if (open !== null && endsHeadingRegion(index)) {
            // US-053 AC-6 (#127): the marker stands at the end of the kept
            // section above; it closes that region and opens its own.
            close();
            open = {openLine: block.line, blocks: []};
          } else if (open !== null) {
            warnings.push(nested(block.line));
            // A heading region has no closer, so this opener's `/keep` is
            // consumed silently; in a block region the first `/keep` closes
            // the outer region (US-052 AC-6).
            if (open.heading !== undefined) nestedOpen += 1;
          } else {
            open = {openLine: block.line, blocks: []};
          }
        } else if (nestedOpen > 0) {
          nestedOpen -= 1;
        } else if (open !== null) {
          close();
        } else {
          warnings.push({
            code: 'KEEP_UNCLOSED',
            message:
              'A %% /keep %% marker with no open keep region; the marker is dropped',
            line: block.line,
          });
        }
        continue;
      }
      if (block.kind === 'heading') {
        const marker = headingMarkerOf(block, isMarker);
        const blockLine = pendingBlock;
        pendingBlock = null;
        if (marker !== null || blockLine !== null || block === noteHeading) {
          // A heading closes a heading-attached region of its own level or
          // higher; the marked heading opens a new one, itself its first
          // block (US-053 AC-5). An `o2t-keep` block before it, the note's
          // own key and the heading's marker are one opener (AC-9, AC-11).
          if (open?.heading != null && block.depth <= open.heading.depth)
            close();
          const cleaned = marker === null ? block : cleanHeading(block, marker);
          if (cleaned !== block) replaced.set(block, cleaned);
          out.push(cleaned);
          const openLine = blockLine ?? block.line;
          if (open !== null) {
            // US-053 AC-6: the outer region wins.
            warnings.push(nested(openLine));
            open.blocks.push(cleaned);
          } else {
            open = {openLine, heading: cleaned, blocks: [cleaned]};
          }
          continue;
        }
        if (open?.heading != null && block.depth <= open.heading.depth) close();
        if (open !== null) open.blocks.push(block);
        out.push(block);
        continue;
      }
      const kept = stripMarkers(block, reader);
      if (open !== null) open.blocks.push(kept);
      out.push(kept);
    }
    return out;
  };

  const out = topLevel();
  if (pendingBlock !== null) {
    warnings.push({
      code: 'KEEP_NO_HEADING',
      message:
        'An o2t-keep block with no heading after it; the block is dropped',
      line: pendingBlock,
    });
  }
  // Read through an un-narrowed alias: `open` is assigned inside
  // closures, which the control-flow analysis does not see. A heading-attached
  // region ends at the note's end without a warning (AC-2); only a block
  // opener without `/keep` warns (AC-8).
  const stillOpen = open as {openLine: number; heading?: HeadingNode} | null;
  if (stillOpen !== null) {
    if (stillOpen.heading === undefined) {
      warnings.push({
        code: 'KEEP_UNCLOSED',
        message:
          'A %% keep %% marker with no %% /keep %% before the end of the note; the keep region runs to the end',
        line: stillOpen.openLine,
      });
    }
    close();
  }
  return {root: out, regions, warnings, replaced};
}
