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
  spread?: {width: number; line: number; collect?: (data: string) => void},
): string {
  const header = table.children.find((row) => row.header);
  const columns = header?.children.length ?? table.align.length;
  if (columns === 0) return '';
  const aligns = Array.from(
    {length: columns},
    (_, i) => ALIGN[table.align[i] ?? 'left'],
  );
  const alignment = `(${aligns.join(', ')}${columns === 1 ? ',' : ''})`;
  const start = mark(table.line);
  const ordinary = [
    `${start}#table(`,
    `  columns: ${columns},`,
    `  align: ${alignment},`,
  ];
  const rows: string[] = [];
  for (const row of table.children) {
    const extra =
      (row.extraCells ?? 0) + Math.max(0, row.children.length - columns);
    if (extra > 0) ctx.warn('TABLE_ROW_LONG', longRow(extra), row.line);
    const cells = Array.from({length: columns}, (_, i) => {
      const node = row.children[i];
      return `[${node === undefined ? '' : cell(node)}]`;
    }).join(', ');
    const at = `  ${mark(row.line)}`;
    ordinary.push(
      row.header ? `${at}table.header(${cells}),` : `${at}${cells},`,
    );
    rows.push(`${at}(header: ${row.header}, cells: (${cells})),`);
  }
  ordinary.push(')');
  const fallback = ordinary.join('\n');
  if (spread === undefined) return fallback;
  const data = `(width: ${spread.width}mm, aligns: ${alignment}, line: ${spread.line}, rows: (\n${rows.join('\n')}\n))`;
  if (spread.collect !== undefined) {
    spread.collect(data);
    return fallback;
  }
  return `${start}#o2t-spread-table(${data}, [\n${fallback}\n])`;
}

export const SPREAD_OVERFLOW_LABEL = 'o2t-spread-overflow';

/**
 * US-020: share the measured row heights and keep both halves on one pair.
 * Book US-009 AC-15 (#118): the page's text height is read through
 * `o2t-margin`; the helper is written after it (preamble rule `spread-tables`,
 * order 31.5), only when the body holds a spread table.
 */
export const SPREAD_TABLE_HELPER = `#let o2t-spread-layout(data) = {
  let split = calc.ceil(data.aligns.len() / 2)
  let left-widths = (data.width / split,) * split
  let right-count = data.aligns.len() - split
  let right-widths = (data.width / right-count,) * right-count
  let heights = data.rows.map(row => {
    let left = measure(table(columns: left-widths, ..row.cells.slice(0, split))).height
    let right = measure(table(columns: right-widths, ..row.cells.slice(split))).height
    calc.max(left, right)
  })
  let half(widths, from, to) = {
    let cells = data.rows.map(row => {
      let slice = row.cells.slice(from, to)
      if row.header { (table.header(..slice),) } else { slice }
    }).flatten()
    table(columns: widths, rows: heights, align: data.aligns.slice(from, to), ..cells)
  }
  let left = half(left-widths, 0, split)
  let right = half(right-widths, split, data.aligns.len())
  let available = page.height - o2t-margin("top") - o2t-margin("bottom")
  (fits: heights.sum() <= available + 0.01pt, left: left, right: right)
}
#let o2t-spread-pair(pair) = {
  pagebreak(to: "even", weak: true)
  pair.left
  pagebreak()
  pair.right
  pagebreak(weak: true)
}
#let o2t-spread-overflow(line) = [#metadata(line) <${SPREAD_OVERFLOW_LABEL}>]
#let o2t-spread-table(data, fallback) = context {
  let pair = o2t-spread-layout(data)
  if pair.fits { o2t-spread-pair(pair) }
  else { o2t-spread-overflow(data.line); fallback }
}`;

/** A measured table that used ordinary layout, at its spread marker. */
export function spreadOverflowWarnings(lines: readonly unknown[]) {
  return lines.flatMap((line) =>
    typeof line === 'number' && Number.isInteger(line) && line > 0
      ? [
          {
            code: 'TABLE_SPREAD_IGNORED',
            message:
              'Table is too tall for one spread; using ordinary table layout',
            line,
          },
        ]
      : [],
  );
}
