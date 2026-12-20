import type {FootnoteRepairBlock, LineMapEntry} from '../convert/types';
import {footnoteEarlyWarnings} from '../emit/footnote';

const OPEN = ['#context {', 'let body = ['];
function close(firstNote: number): string[] {
  return [
    ']',
    'let margin(side, axis, span) = {',
    '  let m = page.margin',
    '  let v = if type(m) == dictionary { m.at(side, default: m.at(if side == "left" { "inside" } else if side == "right" { "outside" } else { side }, default: m.at(axis, default: m.at("rest", default: auto)))) } else { m }',
    '  if type(v) == length { v } else if type(v) == relative { v.length + v.ratio * span } else { calc.min(page.width, page.height) * 2.5 / 21 }',
    '}',
    'if page.width == auto or page.height == auto { return body }',
    'let width = page.width - margin("left", "x", page.width) - margin("right", "x", page.width)',
    'let height = page.height - margin("top", "y", page.height) - margin("bottom", "y", page.height)',
    'let kept = block(breakable: false, body)',
    'let entries = query(footnote.entry)',
    `let entry = entries.at(${firstNote}, default: none)`,
    // Reserve the first entry and the separation from the body. Later
    // entries can be carried to the next page by Typst.
    'let reserve = if entry == none { 0pt } else { measure(entry, width: width).height + entry.clearance.to-absolute() + entry.gap.to-absolute() }',
    'if measure(kept, width: width).height + reserve <= height { kept } else { body }',
    '}',
  ];
}

/** The source and line map for the single repair pass. */
export function footnoteRepairPass(
  source: string,
  blocks: readonly FootnoteRepairBlock[] | undefined,
  early: readonly unknown[] | undefined,
  lineMap?: readonly LineMapEntry[],
): {
  source: string;
  lineMap?: LineMapEntry[];
  marks: ReadonlyMap<number, number>;
} | null {
  if (!blocks?.length || !early?.length) return null;
  const reported = countWarnings(early);
  const selected = blocks.filter(({marks}) =>
    marks.some((line) => line > 0 && reported.has(line)),
  );
  if (selected.length === 0) return null;

  const original = source.split('\n');
  const lines: string[] = [];
  const offsets = [0];
  let at = 0;
  for (const {first, last, firstNote} of selected) {
    while (at < first - 1) {
      offsets[at + 1] = lines.length - at;
      lines.push(original[at++]!);
    }
    lines.push(...OPEN);
    while (at < last) {
      offsets[at + 1] = lines.length - at;
      lines.push(original[at++]!);
    }
    lines.push(...close(firstNote));
  }
  while (at < original.length) {
    offsets[at + 1] = lines.length - at;
    lines.push(original[at++]!);
  }
  return {
    source: lines.join('\n'),
    lineMap: lineMap?.map((entry) => ({
      ...entry,
      typLine: entry.typLine + (offsets[entry.typLine] ?? 0),
    })),
    marks: new Map(
      selected.flatMap(({marks}) =>
        marks.flatMap((line) => {
          const count = reported.get(line);
          return count === undefined ? [] : [[line, count] as const];
        }),
      ),
    ),
  };
}

/** Keep the original result if no eligible warning was resolved. */
export function footnoteRepairImproved(
  marks: ReadonlyMap<number, number>,
  early: readonly unknown[] | undefined,
): boolean {
  if (early === undefined) return false;
  const remaining = countWarnings(early);
  return [...marks].some(([line, count]) => (remaining.get(line) ?? 0) < count);
}

function countWarnings(early: readonly unknown[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const {line} of footnoteEarlyWarnings(early)) {
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return counts;
}
