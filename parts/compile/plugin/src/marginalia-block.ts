/**
 * RPG Publisher US-021 (#49, #78) AC-4: a chapter note's `chapter-marginalia`
 * property, carried into the compiled note as an `o2t-marginalia` block
 * before the chapter's heading, as `typst-columns` is carried as
 * `o2t-columns` (US-018). The block's only line is the text. Its format is
 * owned by its reader, Book (`core/markers/marginalia.ts`, SCAR-040), which
 * also reads the comment form; this module finds both forms, and the compiler
 * makes their image links portable. Pure: no Obsidian import.
 */
import {isScalar, LineCounter, parseDocument} from 'yaml';
import {fencedBlock} from './entries.ts';
import {STRINGS} from './strings.ts';
import {matchHeading, codeBlockMask} from './utils.ts';
import {LINE_MARKER, PROVENANCE_SENTINEL} from './provenance.ts';

/** US-021 AC-2: the name of the property and of the comment. */
export const MARGINALIA_KEY = 'chapter-marginalia';

/** US-021 AC-4: the block's info string. */
export const MARGINALIA_BLOCK_LANG = 'o2t-marginalia';

/** One line of text: blanks and line breaks inside it become one blank. */
export const oneLine = (text: string): string =>
  text.replace(/\s+/g, ' ').trim();

/** US-021 AC-4: the block as markdown, `text` (one line) as its only line. */
export function marginaliaBlock(text: string): string {
  return fencedBlock(MARGINALIA_BLOCK_LANG, `${text}\n`);
}

/** US-021 AC-4: what a note's frontmatter says about its marginalia. */
export interface MarginaliaKeyRead {
  /** The text, on one line; absent when there is none. */
  text?: string;
  /** The line of the value in the note; 1 without the property. */
  line: number;
  /** The warning for a list or a group; absent when none. */
  warning?: string;
}

/**
 * US-021 AC-2, AC-4: the top-level key `chapter-marginalia` of `yaml` (the
 * note's frontmatter, which starts on line 2), read as Book reads it in a
 * direct export: a number or a date is taken as written, an empty value is
 * none, a list or a group warns. YAML that does not parse is no key.
 */
export function readMarginaliaKey(
  yaml: string | null,
  noteName: string,
): MarginaliaKeyRead {
  if (yaml === null) return {line: 1};
  const lines = new LineCounter();
  const doc = parseDocument(yaml, {lineCounter: lines});
  if (doc.errors.length > 0 || !doc.has(MARGINALIA_KEY)) return {line: 1};
  const node: unknown = doc.get(MARGINALIA_KEY, true);
  const offset = (node as {range?: [number, number, number]} | null)
    ?.range?.[0];
  const line = offset === undefined ? 1 : lines.linePos(offset).line + 1;
  if (!isScalar(node))
    return {line, warning: STRINGS.reasons.marginaliaNotText(noteName)};
  if (node.value === null) return {line};
  const text = oneLine(
    typeof node.value === 'string' ? node.value : (node.source ?? ''),
  );
  return text === '' ? {line} : {line, text};
}

/** US-021 AC-2: a declaration comment on a line of its own, in either form. */
const DECLARATION_LINE =
  /^( {0,3}(%%|<!--)\s*chapter-marginalia\s*:)(.*?)((?:%%|-->)[ \t]*)$/i;

/**
 * US-021 AC-4: the parts of `line` when it is a declaration comment — what
 * stands before its text, the text and what closes it — or null.
 */
export function declarationLine(
  line: string,
): {open: string; text: string; close: string} | null {
  const match = DECLARATION_LINE.exec(line);
  if (match === null) return null;
  const [, open, mark, text, close] = match;
  const end = mark === '%%' ? '%%' : '-->';
  if (close.trimEnd() !== end || text.includes(end)) return null;
  return {open, text, close};
}

/** US-021 AC-4: an image reference in a declaration, as Book reads them. */
const IMAGE_REFERENCE =
  /!\[\[([^[\]|]+)(?:\|([^[\]]*))?\]\]|!\[([^[\]]*)\]\(\s*((?:<[^<>]*>|(?:[^\s()<>]|\([^\s()]*\))+)(?:\s+"[^"]*")?)\s*\)/g;

/**
 * US-021 AC-4: `text` with every image reference replaced by what `image`
 * gives for its target and caption (null: as written); everything else stays
 * literal, because the declaration is printed without formatting.
 */
export function replaceImages(
  text: string,
  image: (ref: {wiki: boolean; target: string; alt?: string}) => string | null,
): string {
  return text.replace(
    IMAGE_REFERENCE,
    (written, wiki?: string, display?: string, alt?: string, path?: string) =>
      image(
        wiki !== undefined
          ? {wiki: true, target: wiki.trim(), alt: display}
          : {wiki: false, target: path ?? '', alt},
      ) ?? written,
  );
}

/**
 * US-021 AC-4: the level of the first heading of compiled `content` (embedded
 * notes included), or null without one.
 */
export function firstHeadingLevel(content: string): number | null {
  const lines = content.split('\n');
  const inCode = codeBlockMask(lines);
  for (const [i, line] of lines.entries()) {
    const heading = inCode[i]
      ? null
      : matchHeading(line.replace(LINE_MARKER, ''));
    if (heading !== null) return heading.level;
  }
  return null;
}

/**
 * US-021 AC-4, AC-9 (#100): the index of the first heading line of level 1
 * to 3 of the note itself in its compiled `content`, or -1: headings of the
 * notes it embeds (between provenance lines) and lines of code are not its
 * own; headings of level 4 to 6 before it are passed.
 */
export function firstOwnSection(content: string): number {
  const lines = content.split('\n');
  const inCode = codeBlockMask(lines);
  let nesting = 0;
  return lines.findIndex((line, i) => {
    for (const mark of line.matchAll(PROVENANCE_SENTINEL))
      nesting += mark[1] === 's' ? 1 : -1;
    return (
      nesting === 0 &&
      !inCode[i] &&
      (matchHeading(line.replace(LINE_MARKER, ''))?.level ?? 7) <= 3
    );
  });
}

/**
 * US-021 AC-4: `ranges` (sorted, of code) together with the declaration lines
 * of `content`: what the link steps leave as written. Sorted and without
 * overlaps, as `inRanges` needs them.
 */
export function withDeclarations(
  content: string,
  ranges: Array<[number, number]>,
): Array<[number, number]> {
  if (!content.toLowerCase().includes(MARGINALIA_KEY)) return ranges;
  const all = [...ranges];
  let offset = 0;
  for (const line of content.split('\n')) {
    if (declarationLine(line) !== null)
      all.push([offset, offset + line.length]);
    offset += line.length + 1;
  }
  const merged: Array<[number, number]> = [];
  for (const [start, end] of all.sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last !== undefined && start < last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}
