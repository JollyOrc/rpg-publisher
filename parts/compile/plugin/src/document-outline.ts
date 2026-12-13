import {LINE_MARKER, PROVENANCE_SENTINEL} from './provenance.ts';
import {codeBlockMask, matchHeading} from './utils.ts';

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
}

/**
 * US-2.3 | AC-3 to AC-7: the headings of the assembled document (outside
 * code blocks, location markers removed) and the parts each note fills,
 * read from the provenance sentinels. A heading belongs to the innermost
 * part around it.
 */
export function outlineOf(content: string): DocOutline {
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
    if (heading && heading.rest.trim() !== '') {
      headings.push({
        level: heading.level,
        text: heading.rest.trim(),
        offset,
        region: open.length > 0 ? open[open.length - 1] : -1,
      });
      headingStarts.add(offset);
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
    firstHeadingIn: (region) =>
      headings.findIndex(
        (h) =>
          h.offset >= regions[region].start && h.offset < regions[region].end,
      ),
  };
}
