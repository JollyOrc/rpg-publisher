import type {FootnoteRepairBlock, LineMapEntry} from '../convert/types';
import {footnoteEarlyWarnings} from '../emit/footnote';
import {headingPlacements} from '../emit/stranded-heading';

const OPEN = ['#context {', 'let body = ['];
/**
 * RPG Publisher US-022 AC-11/12 (#94, #104), Book US-009 AC-15 (#118): the
 * lines that close a repaired block: the block is kept whole when it and the
 * first footnote entry fit the text area, else left as it was. The text area is
 * read through `o2t-margin` (`emit/margin.ts`); the helper is already in the
 * first compile whenever the body has a footnote call (preamble predicate
 * `needsMargin`). Assumes the page's width and height are set (else the body
 * is returned).
 */
function close(firstNote: number): string[] {
  return [
    ']',
    'if page.width == auto or page.height == auto { return body }',
    'let width = page.width - o2t-margin("left") - o2t-margin("right")',
    'let height = page.height - o2t-margin("top") - o2t-margin("bottom")',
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
  headings: ReadonlySet<number>;
} | null {
  if (!blocks?.length || !early?.length) return null;
  const reported = countWarnings(early);
  const headings = new Set(
    headingPlacements(early)
      .filter(({headingPage, paragraphPage}) => headingPage < paragraphPage)
      .map(({id}) => id),
  );
  const selected = blocks.filter(
    ({marks, stranded}, index) =>
      (stranded !== undefined && headings.has(index)) ||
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
    headings,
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

/**
 * AC-11/12: retain a verified improvement. When heading placement is also
 * affected, an early footnote added by the candidate takes precedence.
 */
export function footnoteRepairImproved(
  repair: Pick<
    NonNullable<ReturnType<typeof footnoteRepairPass>>,
    'marks' | 'headings'
  >,
  original: readonly unknown[],
  candidate: readonly unknown[] | undefined,
): boolean {
  if (candidate === undefined) return false;
  const before = headingPlacements(original);
  const after = new Map(
    headingPlacements(candidate).map((pair) => [pair.id, pair]),
  );
  if (before.some(({id}) => !after.has(id))) return false;

  const headingImproved = [...repair.headings].some((id) => {
    const pair = after.get(id);
    return pair !== undefined && pair.headingPage === pair.paragraphPage;
  });
  const newlyStranded = before.some(({id, headingPage, paragraphPage}) => {
    const pair = after.get(id);
    return (
      headingPage === paragraphPage &&
      pair !== undefined &&
      pair.headingPage < pair.paragraphPage
    );
  });
  if (
    (repair.headings.size > 0 || newlyStranded) &&
    addsEarlyFootnote(original, candidate)
  ) {
    return false;
  }
  const remaining = countWarnings(candidate);
  return (
    headingImproved ||
    [...repair.marks].some(
      ([line, count]) => (remaining.get(line) ?? 0) < count,
    )
  );
}

/** AC-12: compare note identities, including multiple marks on one line. */
function addsEarlyFootnote(
  original: readonly unknown[],
  candidate: readonly unknown[],
): boolean {
  const ids = (facts: readonly unknown[]) =>
    facts.flat().flatMap((value) => {
      if (typeof value !== 'object' || value === null) return [];
      const {noteIndex, mark, text} = value as Record<string, unknown>;
      return typeof noteIndex === 'number' &&
        typeof mark === 'number' &&
        typeof text === 'number'
        ? [noteIndex]
        : [];
    });
  const before = new Set(ids(original));
  const after = ids(candidate);
  if (after.some((id) => !before.has(id))) return true;
  const counts = countWarnings(original);
  return [...countWarnings(candidate)].some(
    ([line, count]) => count > (counts.get(line) ?? 0),
  );
}

function countWarnings(early: readonly unknown[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const {line} of footnoteEarlyWarnings(early)) {
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return counts;
}
