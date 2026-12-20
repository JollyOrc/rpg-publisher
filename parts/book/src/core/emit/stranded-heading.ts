import type {FootnoteRepairBlock} from '../convert/types';
import type {Warning} from './context';
import {FOOTNOTE_EARLY_LABEL} from './footnote';
import {typstString} from './typst-string';

const START = 'o2t-stranded-start-';
const PROBE = '#context { let o2t-stranded-headings =';

/**
 * AC-12: query the labelled heading and a zero-width marker on the first
 * line of its paragraph. Appending the probe and prefixing the existing
 * line preserve the source map. The worker reads these alongside AC-11.
 */
export function strandedHeadingProbe(
  lines: string[],
  blocks: readonly FootnoteRepairBlock[],
): string {
  if (!blocks.some(({stranded}) => stranded !== undefined)) return '';
  const occupied = new Set(
    [...lines.join('\n').matchAll(/o2t-stranded-start-(\d+)-/g)].map(
      (match) => match[1],
    ),
  );
  let namespace = 0;
  while (occupied.has(String(namespace))) namespace++;
  const pairs = blocks.flatMap(({stranded}, index) => {
    if (stranded === undefined) return [];
    const marker = `${START}${namespace}-${index}`;
    const at = stranded.paragraph - 1;
    lines[at] = `#metadata(none)<${marker}>${lines[at]}`;
    return `(${index}, ${stranded.line}, ${typstString(stranded.title)}, <${stranded.label}>, <${marker}>),`;
  });
  return `${PROBE} (); for (id, line, title, head, start) in (${pairs.join(' ')}) { let heads = query(head); let starts = query(start); if heads.len() == 1 and starts.len() == 1 { o2t-stranded-headings.push((id: id, line: line, title: title, headingPage: heads.first().location().page(), paragraphPage: starts.first().location().page())) } }; [#metadata(o2t-stranded-headings) <${FOOTNOTE_EARLY_LABEL}>] } // o2t-stranded-probe:${namespace}\n`;
}

/** AC-12: the probes are needed only to select the export. */
export function withoutStrandedHeadingProbe(source: string): string {
  const probe =
    /^#context \{ let o2t-stranded-headings =[^\n]* \/\/ o2t-stranded-probe:(\d+)\n$(?![\s\S])/m.exec(
      source,
    );
  if (probe === null) return source;
  const marker = new RegExp(
    `^#metadata\\(none\\)<${START}${probe[1]}-\\d+>`,
    'gm',
  );
  return source.slice(0, probe.index).replace(marker, '');
}

interface HeadingPlacement {
  id: number;
  title: string;
  line: number;
  headingPage: number;
  paragraphPage: number;
}

/** AC-12: read resolved pairs, including those that share a page. */
export function headingPlacements(
  values: readonly unknown[],
): HeadingPlacement[] {
  return values.flat().flatMap((value) => {
    if (typeof value !== 'object' || value === null) return [];
    const {id, title, line, headingPage, paragraphPage} = value as Record<
      string,
      unknown
    >;
    return typeof id === 'number' &&
      typeof title === 'string' &&
      typeof line === 'number' &&
      typeof headingPage === 'number' &&
      typeof paragraphPage === 'number'
      ? [{id, title, line, headingPage, paragraphPage}]
      : [];
  });
}

/** AC-12: report only the headings stranded in the selected result. */
export function strandedHeadingWarnings(values: readonly unknown[]): Warning[] {
  return headingPlacements(values)
    .filter(({headingPage, paragraphPage}) => headingPage < paragraphPage)
    .map(({title, line, headingPage, paragraphPage}) => ({
      code: 'HEADING_STRANDED',
      line,
      message: `Heading “${title}” is stranded on PDF page ${headingPage}; its paragraph begins on PDF page ${paragraphPage}`,
    }));
}
