/**
 * RPG Publisher US-018 (#40) AC-2: a note's `typst-columns` property, carried
 * into the compiled note as an `o2t-columns` block before the note's heading,
 * exactly as `typst-keep` is carried as `o2t-keep` (US-9.9). The block's
 * format is owned by its reader, Book (US-018 AC-1, SCAR-040); this module
 * reads the key and writes the block. Pure: no Obsidian import.
 */
import {readFlagKey} from './keep-block.ts';
import {STRINGS} from './strings.ts';

/** US-018 AC-2: the block's info string. */
export const COLUMNS_BLOCK_LANG = 'o2t-columns';

/** US-018 AC-2: the block as markdown, with an empty body. */
export function columnsBlock(): string {
  return `\`\`\`${COLUMNS_BLOCK_LANG}\n\`\`\``;
}

/** US-018 AC-2: what a note's frontmatter says about columns. */
export interface ColumnsKeyRead {
  /** True when the section is set in two columns; absent otherwise. */
  columns?: true;
  /** The warning for a value that is not true or false; absent when none. */
  warning?: string;
}

/**
 * US-018 AC-2: the top-level key `typst-columns` of `yaml`. `true` sets the
 * note's section in columns; `false`, null, empty or absent is nothing; any
 * other value warns `The property typst-columns of "<note>" must be true or
 * false; not carried`. Read independently of `typst-break` and `typst-keep`.
 */
export function readColumnsKey(
  yaml: string | null,
  noteName: string,
): ColumnsKeyRead {
  const flag = readFlagKey(yaml, 'typst-columns');
  if (flag === 'off') return {};
  if (flag === 'on') return {columns: true};
  return {warning: STRINGS.reasons.columnsNotBoolean(noteName)};
}
