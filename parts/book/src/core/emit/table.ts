// US-005: tables. Pure: no Obsidian, Node, or I/O imports.
//
// Layout (AC-1): `#table(`, `columns: n,`, `align: (...),`, the header, one body
// row per line, `)`. Every line inside is indented by two blanks.
import type {CellNode, TableNode} from '../parse';
import type {EmitContext} from './context';

const ALIGN = {left: 'left', center: 'center', right: 'right'} as const;

/** Words for the number of cells that were cut (AC-3). */
function longRow(extra: number): string {
  return extra === 1
    ? 'Row has 1 more cell than the header; it is cut'
    : `Row has ${extra} more cells than the header; they are cut`;
}

/**
 * US-005 AC-1, AC-2, AC-3, AC-3b: Typst for one table. `cell` renders the
 * content of one cell (without the brackets). `mark` gives the text put before
 * the table and each row for the line map (US-015 AC-8); default none. A short row is padded with empty
 * cells; the cells beyond the header are cut and reported.
 */
export function emitTable(
  table: TableNode,
  ctx: EmitContext,
  cell: (cell: CellNode) => string,
  mark: (line: number) => string = () => '',
  spreadWidth?: number,
): string {
  const header = table.children.find((row) => row.header);
  const columns = header?.children.length ?? table.align.length;
  if (columns === 0) return '';
  const aligns = Array.from(
    {length: columns},
    (_, i) => ALIGN[table.align[i] ?? 'left'],
  );
  const spread = spreadWidth !== undefined;
  const lines = [
    spread
      ? `${mark(table.line)}#o2t-spread-table(${spreadWidth}mm, (${aligns.join(', ')}), (`
      : `${mark(table.line)}#table(`,
    ...(spread
      ? []
      : [
          `  columns: ${columns},`,
          `  align: (${aligns.join(', ')}${columns === 1 ? ',' : ''}),`,
        ]),
  ];
  for (const row of table.children) {
    const extra =
      (row.extraCells ?? 0) + Math.max(0, row.children.length - columns);
    if (extra > 0) ctx.warn('TABLE_ROW_LONG', longRow(extra), row.line);
    const cells = Array.from({length: columns}, (_, i) => {
      const node = row.children[i];
      return `[${node === undefined ? '' : cell(node)}]`;
    });
    const at = `  ${mark(row.line)}`;
    lines.push(
      spread
        ? `${at}(header: ${row.header}, cells: (${cells.join(', ')})),`
        : row.header
          ? `${at}table.header(${cells.join(', ')}),`
          : `${at}${cells.join(', ')},`,
    );
  }
  lines.push(spread ? '))' : ')');
  return lines.join('\n');
}

/** US-020: reserve a facing pair and give both halves the same row heights. */
export const SPREAD_TABLE_HELPER = `#let o2t-spread-table(width, aligns, rows) = {
  let split = calc.ceil(aligns.len() / 2)
  let left-widths = (width / split,) * split
  let right-count = aligns.len() - split
  let right-widths = (width / right-count,) * right-count
  pagebreak(to: "even", weak: true)
  context {
    let heights = rows.map(row => {
      let left = measure(table(columns: left-widths, ..row.cells.slice(0, split))).height
      let right = measure(table(columns: right-widths, ..row.cells.slice(split))).height
      calc.max(left, right)
    })
    let half(widths, from, to) = {
      let cells = rows.map(row => {
        let slice = row.cells.slice(from, to)
        if row.header { (table.header(..slice),) } else { slice }
      }).flatten()
      table(columns: widths, rows: heights, align: aligns.slice(from, to), ..cells)
    }
    half(left-widths, 0, split)
    pagebreak()
    half(right-widths, split, aligns.len())
  }
  pagebreak(weak: true)
}`;
