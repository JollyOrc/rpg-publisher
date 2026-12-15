// RPG Publisher US-018 (#40, #60) AC-1, AC-6, D1, D2, D5: the Typst of the
// column stretches. A column section is written as one or more stretches: the
// marked heading stands before them, full width; each stretch is one call of
// `o2t-columns` holding the blocks that flow in two columns. What cannot
// stand inside a Typst column block interrupts the section — a written page
// break (Typst refuses `#pagebreak` inside a container, measured 2026-12-15),
// an entry (a statblock layout), a wide table (D1: found by Typst, in
// `o2t-columns`) — and the next stretch resumes after it. Pure: no Obsidian,
// Node, or I/O imports. The only place in `src` that writes `o2t-columns`
// and the gap (SCAR-017, SCAR-039); balancing is #62, images inside the
// columns #61.
import type {BlockNode} from '../parse';

/** AC-1: the label of the record every stretch ends with. */
export const COLUMNS_END_LABEL = 'o2t-columns-end';

/** AC-4: the gap of the preamble, in millimetres, as Typst reads it. */
export const columnsGapLine = (gap: number): string =>
  `#let o2t-columns-gap = ${Number(gap.toFixed(4))}mm`;

/**
 * AC-1, AC-6, D1: the helper that sets one stretch. A stretch is the content
 * of a trailing block (all of it in two columns) or an array of parts: a
 * content block in two columns, `(wide: …)` a table that spans both columns
 * when its natural width is more than a column (measured against the column
 * width of the place it stands in), else stays in its column. Stretches are
 * unbalanced here: Typst fills the left column first (#62 balances).
 */
export const COLUMNS_HELPER_DEF = `#let o2t-columns(line: 0, parts) = {
  let two(body) = columns(2, gutter: o2t-columns-gap, body)
  if type(parts) != array { return two(parts) }
  layout(size => {
    let column = (size.width - o2t-columns-gap) / 2
    let flush(open) = if open.len() > 0 { two(open.join(parbreak())) }
    let open = ()
    for part in parts {
      if type(part) != dictionary {
        open.push(part)
      } else if measure(part.wide).width > column {
        flush(open)
        open = ()
        part.wide
      } else {
        open.push(part.wide)
      }
    }
    flush(open)
  })
}`;

/** AC-1: the section of a marked heading, as block indexes: after the heading up to `to`. */
export interface ColumnRange {
  /** The marked heading's index. */
  head: number;
  /** The first block of the section. */
  from: number;
  /** One past the section's last block: the next heading of the same or a higher level. */
  to: number;
  /** The line of the marker or `o2t-columns` block. */
  line: number;
}

/**
 * AC-1: the sections of the marked headings among `blocks`, in order: each
 * runs from under its heading to the next heading of the same or a higher
 * level (a level-one marker to the next level-one heading), else to the end.
 * Marked headings inside another's section are not in `columns` (the plan
 * dropped them, AC-3), so the ranges do not overlap.
 */
export function columnRanges(
  blocks: readonly BlockNode[],
  columns: ReadonlyMap<BlockNode, number>,
): ColumnRange[] {
  const ranges: ColumnRange[] = [];
  blocks.forEach((block, head) => {
    const line = columns.get(block);
    if (line === undefined || block.kind !== 'heading') return;
    let to = head + 1;
    while (to < blocks.length) {
      const next = blocks[to] as BlockNode;
      if (next.kind === 'heading' && next.depth <= block.depth) break;
      to++;
    }
    ranges.push({head, from: head + 1, to, line});
  });
  return ranges;
}

/** One piece of a stretch: its text, and whether it is a table that may span (D1). */
export interface StretchPart {
  text: string;
  /** What the block is, for the separator before the next block. */
  kind: 'paragraph' | 'list' | 'other';
  /** A table: spans both columns when wider than a column. */
  table: boolean;
}

/** AC-1: the record that ends a stretch: its line, page and height on the page. */
const endRecord = (line: number): string =>
  `#context [#metadata((line: ${line}, page: here().page(), y: here().position().y / 1pt)) <${COLUMNS_END_LABEL}>]`;

/**
 * AC-1, AC-6, D1: the call of one stretch from its parts (`join` writes a
 * run of parts as the blocks of one level). Without a table a trailing
 * content block; with one an array of parts, the tables as `(wide: …)`. The
 * end record is the last thing in the stretch (the last part's text), so the
 * text of a stretch ends with it.
 */
export function stretchText(
  parts: readonly StretchPart[],
  line: number,
  join: (parts: readonly StretchPart[]) => string,
): string {
  const record = endRecord(line);
  const last = parts.length - 1;
  const ended = (part: StretchPart, i: number): StretchPart =>
    i === last ? {...part, text: `${part.text}\n\n${record}`} : part;
  if (!parts.some((part) => part.table)) {
    const body = join(parts.map(ended));
    return `#o2t-columns(line: ${line})[\n${body}\n]`;
  }
  // Runs of plain parts are one content block; each table its own.
  const items: string[] = [];
  let run: StretchPart[] = [];
  const close = (): void => {
    if (run.length > 0) items.push(`[\n${join(run)}\n]`);
    run = [];
  };
  parts.forEach((part, i) => {
    if (!part.table) {
      run.push(ended(part, i));
      return;
    }
    close();
    items.push(`(wide: [\n${ended(part, i).text}\n])`);
  });
  close();
  return `#o2t-columns(line: ${line}, (\n${items.join(',\n')},\n))`;
}
