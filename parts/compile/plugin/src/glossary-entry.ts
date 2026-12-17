/**
 * RPG Publisher US-022 (#90) AC-5, AC-6: a note's `glossary` property, read
 * into a glossary entry, and the `o2t-glossary-entries` block that hands the
 * assembled entries to Book. The block is one fenced block at the very end
 * of the compiled note, one JSON object per line (`term`, `file`, `text`);
 * its only reader is Book (SCAR-039, SCAR-040). Compile cannot see the
 * preset's heading rules, so it does not place the entries: Book does (AC-7).
 * This module reads the key, finds the first paragraph and writes the block.
 * Pure: no Obsidian import.
 */
import {frontmatterMapping} from './break-block.ts';
import {matchHeading} from './utils.ts';

/** US-022 AC-7: the block's info string. */
export const GLOSSARY_ENTRIES_BLOCK_LANG = 'o2t-glossary-entries';

/** US-022 AC-5: what a note's frontmatter says about a glossary entry. */
export type GlossaryKeyRead =
  /** Absent, `false`, null or an empty text: the note is no entry; no warning. */
  | {kind: 'none'}
  /** A number, a list, a mapping: warns `must be text or true`. */
  | {kind: 'invalid'}
  /** A text: the explanation, as one paragraph of inline Markdown. */
  | {kind: 'text'; text: string}
  /** `true`: the explanation is the note's first paragraph. */
  | {kind: 'first-paragraph'};

/**
 * US-022 AC-5: the top-level key `glossary` of `yaml` (the note's
 * frontmatter, null without one). The text is trimmed and its line breaks and
 * runs of blanks become one blank (one paragraph). YAML that does not parse,
 * or is not a mapping, is no key.
 */
export function readGlossaryKey(yaml: string | null): GlossaryKeyRead {
  const data = frontmatterMapping(yaml);
  if (data === null || !('glossary' in data)) return {kind: 'none'};
  const value = data['glossary'];
  if (value === null || value === false) return {kind: 'none'};
  if (value === true) return {kind: 'first-paragraph'};
  if (typeof value === 'string') {
    const text = value.replace(/\s+/g, ' ').trim();
    return text === '' ? {kind: 'none'} : {kind: 'text', text};
  }
  return {kind: 'invalid'};
}

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const RULE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;

/** The lines of the block that starts at `from` and runs to the next blank line. */
function untilBlank(lines: readonly string[], from: number): number {
  let end = from;
  while (end < lines.length && lines[end].trim() !== '') end += 1;
  return end;
}

/**
 * US-022 AC-5: the first paragraph of a note's text (frontmatter already
 * removed): the first block of running text after the note's first heading,
 * or from the top when it has none. Lists, quotes and callouts, tables, code,
 * math, comments, rules, footnote definitions, headings and a line that is
 * only an embed or an image are not paragraphs and are skipped. The lines of
 * the paragraph are joined with one blank each; a trailing block id (`^id`)
 * is dropped. Null when the note has no paragraph.
 */
export function firstParagraph(body: string): string | null {
  const lines = body.split('\n');
  let at = 0;
  let fence: string | null = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const open = FENCE.exec(line);
    if (fence !== null) {
      if (open !== null && open[1].startsWith(fence[0])) fence = null;
      continue;
    }
    if (open !== null) {
      fence = open[1]!;
      continue;
    }
    if (matchHeading(line) !== null) {
      at = i + 1;
      break;
    }
  }
  while (at < lines.length) {
    const line = lines[at];
    if (line.trim() === '') {
      at += 1;
      continue;
    }
    const open = FENCE.exec(line);
    if (open !== null) {
      let end = at + 1;
      while (end < lines.length) {
        const close = FENCE.exec(lines[end]);
        if (close !== null && close[1].startsWith(open[1][0])) break;
        end += 1;
      }
      at = end + 1;
      continue;
    }
    if (line.trimStart().startsWith('$$')) {
      let end = at + 1;
      while (end < lines.length && !lines[end].includes('$$')) end += 1;
      at = end + 1;
      continue;
    }
    if (line.trimStart().startsWith('%%')) {
      // A comment block: one line when it closes there, else to its closing line.
      let end = at;
      if ((line.match(/%%/g) ?? []).length < 2) {
        end += 1;
        while (end < lines.length && !lines[end].includes('%%')) end += 1;
      }
      at = end + 1;
      continue;
    }
    const skipsBlock =
      LIST_ITEM.test(line) ||
      /^\s{0,3}>/.test(line) ||
      line.trimStart().startsWith('|') ||
      line.trimStart().startsWith('<!--') ||
      /^\s{0,3}\[\^[^\]]+\]:/.test(line) ||
      RULE.test(line) ||
      /^\s*\^[A-Za-z0-9-]+\s*$/.test(line) ||
      /^\s*!\[\[[^\]]*\]\]\s*$/.test(line) ||
      /^\s*!\[[^\]]*\]\([^)]*\)\s*$/.test(line);
    if (skipsBlock || matchHeading(line) !== null) {
      at = matchHeading(line) !== null ? at + 1 : untilBlank(lines, at);
      continue;
    }
    let end = at;
    while (
      end < lines.length &&
      lines[end].trim() !== '' &&
      FENCE.exec(lines[end]) === null &&
      matchHeading(lines[end]) === null
    ) {
      end += 1;
    }
    const text = lines
      .slice(at, end)
      .map((l) => l.trim())
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/\s*\^[A-Za-z0-9-]+$/, '')
      .trim();
    return text === '' ? null : text;
  }
  return null;
}

/** US-022 AC-7: one assembled entry, as the block carries it. */
export interface GlossaryEntryData {
  /** The note's name as Compile writes it: number removed, first letter a capital. */
  term: string;
  /** The note's file name as written (`2 Gambit.md`), for Book's warnings. */
  file: string;
  /** The explanation: one paragraph of inline Markdown, links converted. */
  text: string;
}

/**
 * US-022 AC-7: the `o2t-glossary-entries` block of `entries` (never empty):
 * one JSON object per line, so a text holding backticks or line breaks cannot
 * end the fence (no line of the block starts with a backtick).
 */
export function glossaryEntriesBlock(
  entries: readonly GlossaryEntryData[],
): string {
  const lines = entries.map(({term, file, text}) =>
    JSON.stringify({term, file, text}),
  );
  return `\`\`\`${GLOSSARY_ENTRIES_BLOCK_LANG}\n${lines.join('\n')}\n\`\`\``;
}
