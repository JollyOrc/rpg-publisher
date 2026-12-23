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

/**
 * RPG Publisher US-021 AC-8 (#99, D7): the key of the Typst state that is
 * true inside the two columns of a stretch. Written only when a used callout
 * style has a margin picture; the callout helper reads it.
 */
export const COLUMNS_FLAG_KEY = 'o2t-columns-inside';

/** AC-1: the label of the record every stretch ends with. */
export const COLUMNS_END_LABEL = 'o2t-columns-end';

/**
 * AC-5 (#62): the label of the balance record of one column block (a
 * segment: a stretch, or the part of a stretch between two wide tables).
 */
export const COLUMNS_BALANCE_LABEL = 'o2t-columns-balance';

/**
 * AC-5, D4 (#62): the two preamble lines the export replaces between its
 * balancing compiles: the extra height per segment key (pt), and the keys
 * printed unbalanced (out of budget).
 */
export const COLUMNS_SLACK_LINE = '#let o2t-columns-slack = (:)';
export const COLUMNS_OFF_LINE = '#let o2t-columns-off = ()';

/**
 * AC-8 (amended, #63): the off line of the preview, which compiles once:
 * `auto` prints every segment unbalanced (left column first).
 */
export const COLUMNS_ALL_OFF_LINE = '#let o2t-columns-off = auto';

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
 * Book US-009 AC-15 (#118): the page's text area (`top`, `bottom`) is read
 * through `o2t-margin` (`emit/margin.ts`), defined before this helper.
 */
const columnsStart = (flagged: boolean): string => `${COLUMNS_SLACK_LINE}
${COLUMNS_OFF_LINE}
#let o2t-columns(line: 0, id: 0, parts) = {
  let two(key, body) = layout(size => context {
    let gap = o2t-columns-gap
    let w = (size.width - gap) / 2
    let ln = measure(block(width: w)[X \\ X]).height - measure(block(width: w)[X]).height
    let top = o2t-margin("top")
    let bottom = page.height - o2t-margin("bottom")
    let pos = here().position()
    let off = o2t-columns-off == auto or o2t-columns-off.contains(key)
    let h1 = measure(block(width: w, body)).height
    let r1 = bottom - pos.y
    let full = bottom - top
    let breaks = if h1 <= 2 * r1 { 0 } else { calc.floor((h1 - 2 * r1) / (2 * full)) + 1 }
    let h = if breaks == 0 { h1 / 2 } else {
      let rest = h1 - 2 * r1
      let k = breaks - 1
      r1 + k * full + (rest - k * 2 * full) / 2
    }
    let slack = o2t-columns-slack.at(key, default: (0.5 + breaks) * ln / 1pt) * 1pt
    let ends = context [#metadata((key: key, part: "end", page: here().page(), x: here().position().x / 1pt, y: here().position().y / 1pt)) <${COLUMNS_BALANCE_LABEL}>]
    let cols = columns(2, gutter: gap, ${flagged ? `state("${COLUMNS_FLAG_KEY}").update(true) + ` : ''}body + parbreak() + ends)
    [#metadata((key: key, part: "start", line: line, page: pos.page, x: pos.x / 1pt, y: pos.y / 1pt, w: w / 1pt, ln: ln / 1pt, top: top / 1pt, bottom: bottom / 1pt, slack: slack / 1pt, off: off)) <${COLUMNS_BALANCE_LABEL}>]
    if off { cols } else { block(height: h + slack, breakable: true, cols) }${flagged ? `
    state("${COLUMNS_FLAG_KEY}").update(false)` : ''}
    context [#metadata((key: key, part: "after", page: here().page(), y: here().position().y / 1pt)) <${COLUMNS_BALANCE_LABEL}>]
  })
  if type(parts) != array { return two(str(id) + "-0", parts) }`;

const COLUMNS_ORDINARY = `  layout(size => {
    let column = (size.width - o2t-columns-gap) / 2
    let k = 0
    let open = ()
    for part in parts {
      if type(part) != dictionary {
        open.push(part)
      } else if measure(part.wide).width > column {
        if open.len() > 0 { two(str(id) + "-" + str(k), open.join(parbreak())) }
        k += 1
        open = ()
        part.wide
      } else {
        open.push(part.wide)
      }
    }
    if open.len() > 0 { two(str(id) + "-" + str(k), open.join(parbreak())) }
  })`;

export const COLUMNS_HELPER_DEF = `${columnsStart(false)}
${COLUMNS_ORDINARY}
}`;

/** Only stretches containing a spread need a page-level context. */
const columnsWithSpread = (flagged: boolean): string => `${columnsStart(flagged)}
  let spreads = parts.filter(part => type(part) == dictionary and "spread" in part)
  if spreads.len() > 0 {
    return context {
      let column = (spreads.first().spread.width - o2t-columns-gap) / 2
      let k = 0
      let open = ()
      for part in parts {
        if type(part) != dictionary {
          open.push(part)
          continue
        }
        let pair = if "spread" in part { o2t-spread-layout(part.spread) } else { none }
        if pair != none and not pair.fits { o2t-spread-overflow(part.spread.line) }
        if (pair != none and pair.fits) or measure(part.wide).width > column {
          if open.len() > 0 { two(str(id) + "-" + str(k), open.join(parbreak())) }
          k += 1
          open = ()
          if pair != none and pair.fits { o2t-spread-pair(pair) }
          else { part.wide }
        } else {
          open.push(part.wide)
        }
      }
      if open.len() > 0 { two(str(id) + "-" + str(k), open.join(parbreak())) }
    }
  }
${COLUMNS_ORDINARY}
}`;

export const COLUMNS_WITH_SPREAD = columnsWithSpread(false);

/**
 * AC-1, AC-6: the helper of the stretches with their spreads (or without,
 * `spreads` false); `flagged` (RPG Publisher US-021 AC-8) also tells the
 * callouts inside the columns where they stand.
 */
export function columnsHelper(spreads: boolean, flagged: boolean): string {
  if (spreads) return columnsWithSpread(flagged);
  return `${columnsStart(flagged)}\n${COLUMNS_ORDINARY}\n}`;
}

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
  spread?: string;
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
  id = 0,
): string {
  const record = endRecord(line);
  const last = parts.length - 1;
  const ended = (part: StretchPart, i: number): StretchPart =>
    i === last ? {...part, text: `${part.text}\n\n${record}`} : part;
  if (!parts.some((part) => part.table)) {
    const body = join(parts.map(ended));
    return `#o2t-columns(line: ${line}, id: ${id})[\n${body}\n]`;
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
    items.push(
      `(wide: [\n${ended(part, i).text}\n]${part.spread === undefined ? '' : `, spread: ${part.spread}`})`,
    );
  });
  close();
  return `#o2t-columns(line: ${line}, id: ${id}, (\n${items.join(',\n')},\n))`;
}
