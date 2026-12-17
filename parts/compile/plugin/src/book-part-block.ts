/**
 * RPG Publisher US-022 (#88) AC-1: a note's `book-part` property, carried
 * into the compiled note as an `o2t-book-part` block before the note's
 * heading, exactly as `typst-columns` is carried as `o2t-columns`. The block
 * holds the role and nothing else; its reader is Book (SCAR-039, SCAR-040).
 * This module reads the key and writes the block. Pure: no Obsidian import.
 */
import {frontmatterMapping} from './break-block.ts';
import {STRINGS} from './strings.ts';

/** US-022 AC-1: the block's info string. */
export const BOOK_PART_BLOCK_LANG = 'o2t-book-part';

/** US-022 AC-1: the roles a note can name. */
export type BookPartRole = 'colophon' | 'glossary' | 'back-notes';

/** US-022 AC-1: the block as markdown, the role as its only line. */
export function bookPartBlock(role: BookPartRole): string {
  return `\`\`\`${BOOK_PART_BLOCK_LANG}\n${role}\n\`\`\``;
}

/** US-022 AC-1: what a note's frontmatter says about its book part. */
export interface BookPartKeyRead {
  /** A valid role, lower case; absent when there is none. */
  role?: BookPartRole;
  /** The warning for an invalid value; absent when none. */
  warning?: string;
}

/**
 * US-022 AC-1: the top-level key `book-part` of `yaml` (the note's
 * frontmatter, null without one). A text matched without case and surrounding
 * blanks as `colophon`, `glossary` or `back-notes` is the role. An absent key
 * is nothing; every other value (empty, unknown word, boolean, number, list,
 * two roles in one text) warns `The property book-part of "<note>" must be
 * colophon, glossary or back-notes; not carried`. YAML that does not parse,
 * or is not a mapping, is no key. Read independently of the `typst-` keys.
 */
export function readBookPartKey(
  yaml: string | null,
  noteName: string,
): BookPartKeyRead {
  const data = frontmatterMapping(yaml);
  if (data === null || !('book-part' in data)) return {};
  const value = data['book-part'];
  if (typeof value === 'string') {
    const word = value.trim().toLowerCase();
    if (word === 'colophon' || word === 'glossary' || word === 'back-notes') {
      return {role: word};
    }
  }
  return {warning: STRINGS.reasons.bookPartInvalid(noteName)};
}
