import {LINE_MARKER, PROVENANCE_SENTINEL} from './provenance.ts';
import {
  codeBlockMask,
  fenceOf,
  inRanges,
  matchHeading,
  splitQuote,
} from './utils.ts';

interface BlockDestination {
  path: string;
  heading?: string;
}

const BLOCK_END = /(?:^|[ \t])\^([A-Za-z0-9-]+)[ \t]*$/;

/**
 * US-2.3 | AC-3 to AC-7: the headings of the assembled document and the parts
 * of it each note fills (by sentinel), for link conversion.
 */
export interface DocOutline {
  headings: Array<{
    level: number;
    text: string;
    offset: number;
    region: number;
  }>;
  /** Whether the line holding `pos` is a heading line. */
  isHeadingLine(pos: number): boolean;
  /** The parts filled by note `path`, in document order. */
  regionsOf(path: string): number[];
  /** The innermost part filled by note `path` around `pos`, or -1. */
  regionAt(pos: number, path: string): number;
  /** The first heading inside part `region`, or -1. */
  firstHeadingIn(region: number): number;
  /** US-015 AC-3: first output block with this ID, if the named note has it. */
  blockDestination(id: string, path: string): BlockDestination | undefined;
}

/**
 * US-2.3 | AC-3 to AC-7: the headings of the assembled document (outside
 * code blocks, location markers removed) and the parts each note fills,
 * read from the provenance sentinels. A heading belongs to the innermost
 * part around it.
 */
export function outlineOf(
  content: string,
  code?: Array<[number, number]>,
): DocOutline {
  const sentinels = [...content.matchAll(PROVENANCE_SENTINEL)];
  const regions: Array<{path: string; start: number; end: number}> = [];
  const open: number[] = [];
  const headings: Array<{
    level: number;
    text: string;
    offset: number;
    region: number;
  }> = [];
  const lineStarts: number[] = [];
  const headingStarts = new Set<number>();
  const lastHeading = new Map<number, string>();
  const blocks = new Map<
    string,
    {first: BlockDestination; paths: Set<string>}
  >();
  const lines = content.split('\n');
  const inCode = codeBlockMask(lines);
  let next = 0;
  let offset = 0;
  const consume = (upTo: number) => {
    while (next < sentinels.length && (sentinels[next].index ?? 0) < upTo) {
      const [, kind, path] = sentinels[next];
      const at = sentinels[next].index ?? 0;
      if (kind === 's') {
        regions.push({path, start: at, end: content.length});
        open.push(regions.length - 1);
      } else {
        const pos = open.map((r) => regions[r].path).lastIndexOf(path);
        if (pos !== -1) {
          regions[open[pos]].end = at;
          open.splice(pos);
        }
      }
      next++;
    }
  };
  lines.forEach((line, i) => {
    consume(offset);
    lineStarts.push(offset);
    const heading = inCode[i]
      ? null
      : matchHeading(line.replace(LINE_MARKER, ''));
    const region = open[open.length - 1] ?? -1;
    if (heading && heading.rest.trim() !== '') {
      const text = heading.rest.trim();
      headings.push({level: heading.level, text, offset, region});
      headingStarts.add(offset);
      lastHeading.set(region, text);
    } else if (code !== undefined && region !== -1 && line.includes('^')) {
      // US-015 AC-1, AC-3: use the assembled lines, where excluded
      // sections are already gone and the first occurrence is known.
      const block = BLOCK_END.exec(line);
      if (
        block !== null &&
        !inRanges(code, offset + line.lastIndexOf('^')) &&
        fenceOf(splitQuote(line).body) === null
      ) {
        const path = regions[region].path;
        const id = block[1];
        const target = blocks.get(id);
        if (target === undefined) {
          blocks.set(id, {
            first: {path, heading: lastHeading.get(region)},
            paths: new Set([path]),
          });
        } else {
          target.paths.add(path);
        }
      }
    }
    offset += line.length + 1;
  });
  const lineStartOf = (pos: number): number => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lineStarts[lo];
  };
  return {
    headings,
    isHeadingLine: (pos) => headingStarts.has(lineStartOf(pos)),
    regionsOf: (path) =>
      regions.flatMap((r, i) => (r.path === path ? [i] : [])),
    regionAt: (pos, path) => {
      let best = -1;
      regions.forEach((r, i) => {
        if (
          r.path === path &&
          r.start <= pos &&
          pos < r.end &&
          (best === -1 || r.start >= regions[best].start)
        )
          best = i;
      });
      return best;
    },
    blockDestination: (id, path) => {
      const block = blocks.get(id);
      return block?.paths.has(path) ? block.first : undefined;
    },
    firstHeadingIn: (region) =>
      headings.findIndex(
        (h) =>
          h.offset >= regions[region].start && h.offset < regions[region].end,
      ),
  };
}
