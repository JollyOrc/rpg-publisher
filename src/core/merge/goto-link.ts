// US-001 AC-7 (D3): the jump link of the warnings notes — the one writer and
// the one reader (SCAR-017; the Book part's warnings note and protocol
// handler use these). New notes link with `rpg-publisher-goto`; the old
// `obsidian2typst-goto` of existing notes is still answered. The rules are
// Obsidian2Typst's (US-006 AC-2b there), which users rely on (SCAR-027).

export const GOTO_ACTION = 'rpg-publisher-goto';
export const LEGACY_GOTO_ACTION = 'obsidian2typst-goto';
/** US-001 | AC-7: the actions the plugin answers. */
export const GOTO_ACTIONS: readonly string[] = [
  GOTO_ACTION,
  LEGACY_GOTO_ACTION,
];

/**
 * US-001 | AC-7: the link to `line` (1-based) of the vault file `file`. The
 * file is percent-encoded, parentheses included, so that the link is safe
 * inside a Markdown link.
 */
export function gotoLink(file: string, line: number): string {
  const encoded = encodeURIComponent(file)
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
  return `obsidian://${GOTO_ACTION}?file=${encoded}&line=${line}`;
}

/**
 * US-001 | AC-7: the place a jump link names, or null when the action is not
 * ours or there is no file. A missing or invalid line (not a whole number of
 * at least 1) opens the note at line 1.
 */
export function parseGoto(
  action: string,
  params: Readonly<Record<string, string | undefined>>,
): {file: string; line: number} | null {
  if (!GOTO_ACTIONS.includes(action)) return null;
  const file = params['file'];
  if (file === undefined || file === '') return null;
  const line = params['line'];
  return {
    file,
    line: line !== undefined && /^[1-9]\d*$/.test(line) ? Number(line) : 1,
  };
}
