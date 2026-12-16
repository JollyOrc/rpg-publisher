// RPG Publisher US-020: a standalone marker requests the next top-level
// table. Keep node identity for the later layout passes and retain the
// marker's source line for diagnostics.
import type {BlockNode, CommentNode, TableNode} from '../parse';
import type {KeepRegion} from './keep';
import {
  commentText,
  headingMarkerOf,
  headingWithout,
  stripMarkers,
  type MarkerReader,
} from './marker-walk';

interface SpreadWarning {
  code: 'TABLE_SPREAD_IGNORED';
  message: string;
  line: number;
}

const warning = (line: number, message: string): SpreadWarning => ({
  code: 'TABLE_SPREAD_IGNORED',
  message,
  line,
});

const isMarker = (node: CommentNode): boolean =>
  commentText(node).toLowerCase() === 'spread';

/** Removes spread markers before the other node-based scans. */
export function scanSpreadTables(root: readonly BlockNode[]) {
  const warnings: SpreadWarning[] = [];
  const tables = new Map<TableNode, number>();
  const cleaned: BlockNode[] = [];
  let pending: number | undefined;
  const reader: MarkerReader = {
    isMarker,
    inContainer: (line) =>
      warnings.push(
        warning(
          line,
          'A spread marker inside a container cannot mark a top-level table',
        ),
      ),
    inLine: (line) =>
      warnings.push(warning(line, 'A spread marker must be on its own line')),
    cleanHeading: headingWithout,
  };
  for (const block of root) {
    if (block.kind === 'comment' && isMarker(block)) {
      pending ??= block.line;
      continue;
    }
    let node = stripMarkers(block, reader);
    if (node.kind === 'heading') {
      let marker = headingMarkerOf(node, isMarker);
      while (marker !== null) {
        reader.inLine(marker.line);
        node = headingWithout(node, marker);
        marker = headingMarkerOf(node, isMarker);
      }
    }
    if (node.kind === 'table' && pending !== undefined) {
      tables.set(node, pending);
      pending = undefined;
    }
    cleaned.push(node);
  }
  if (pending !== undefined) {
    warnings.push(warning(pending, 'A spread marker has no following table'));
  }
  return {root: cleaned, tables, warnings};
}

/** Applies static restrictions after the keep scan. Height is decided by layout. */
export function planSpreadTables(
  tables: ReadonlyMap<TableNode, number>,
  root: readonly BlockNode[],
  facingPages: boolean,
  keeps: readonly KeepRegion[],
) {
  const eligible = new Map<TableNode, number>();
  const warnings: SpreadWarning[] = [];
  const kept = new Set(keeps.flatMap((region) => region.blocks));
  if (tables.size === 0) return {tables: eligible, warnings};
  // Later marker scans can replace a table to clean a cell. Its original
  // source line identifies the corresponding final node.
  const markersByLine = new Map(
    [...tables].map(([table, marker]) => [table.line, marker]),
  );
  for (const table of root) {
    if (table.kind !== 'table') continue;
    const line = markersByLine.get(table.line);
    if (line === undefined) continue;
    const columns =
      table.children.find((row) => row.header)?.children.length ??
      table.align.length;
    if (kept.has(table)) {
      warnings.push(
        warning(
          line,
          'A spread table inside a kept passage uses ordinary table layout',
        ),
      );
    } else if (!facingPages) {
      warnings.push(
        warning(
          line,
          'A spread table needs facing pages; using ordinary table layout',
        ),
      );
    } else if (columns < 2) {
      warnings.push(
        warning(
          line,
          'A spread table needs at least two columns; using ordinary table layout',
        ),
      );
    } else {
      eligible.set(table, line);
    }
  }
  return {tables: eligible, warnings};
}
