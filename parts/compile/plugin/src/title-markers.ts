/**
 * RPG Publisher US-018 AC-10 (#82): the markers of an embedded note's opening
 * heading, kept on the title line Compile writes in its place. What a marker
 * means, and whether it can stand on a heading, is decided by its reader,
 * Book (SCAR-040); this module only knows their names. A new marker of Book
 * must be added to `MARKER` (guarded by tests/integration/issue-82-title-markers.test.ts).
 * Pure: no Obsidian import.
 */
import {inlineCodeRanges, matchHeading} from './utils.ts';

/** US-018 AC-10: the inner text of a comment that is one of Book's markers. */
const MARKER =
  /^(?:columns|\/?keep|spread|\/images|images(?:\s.*)?|chapter-marginalia\s*:.*)$/i;

/** One-line comments, in both forms. */
const COMMENT = /%%(.+?)%%|<!--(.*?)-->/g;

/**
 * US-018 AC-10: the markers of heading line `line` as written, in order, each
 * with a space in front; '' when `line` is no heading or has none. Other
 * comments and everything inside inline code are left out.
 */
export function titleMarkers(line: string): string {
  if (matchHeading(line) === null) return '';
  const code = inlineCodeRanges(line);
  return [...line.matchAll(COMMENT)]
    .filter(
      (m) =>
        MARKER.test((m[1] ?? m[2] ?? '').trim()) &&
        !code.some(([start, end]) => m.index >= start && m.index < end),
    )
    .map((m) => ` ${m[0]}`)
    .join('');
}

/** US-018 AC-10: heading text without its comments, as Book reads it. */
export function withoutComments(text: string): string {
  return text.replace(COMMENT, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * RPG Publisher US-018 AC-11 (#83): `%%` as Obsidian compares it, a space
 * (`## Pier %% columns %%` is found by `#Pier columns`). Both sides of a
 * comparison of heading text go through this; nothing else is changed.
 */
export function marksAsSpaces(text: string): string {
  return text.replace(/%%/g, ' ');
}
