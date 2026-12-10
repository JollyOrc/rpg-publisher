// US-006 AC-2b (amended 2026-12-03, #202): a click on a line of the warnings
// note opens the source note at that line. The vault, the tab and the editor
// are injected, so the rules run in tests without Obsidian; `main.ts` gives
// the real ones (SCAR-031).
import {STRINGS} from './strings';
import {handleGoto, type GotoParams} from './warning-flow';

/** US-006 AC-2b: the action of the links the warnings note writes (RPG Publisher #2: `rpg-publisher-goto`; the old action is answered too). */
export {GOTO_ACTION, GOTO_ACTIONS} from '../../../../src/core/merge/goto-link';
import {GOTO_ACTIONS} from '../../../../src/core/merge/goto-link';

/** A position in a note: `line` counts from 0, `ch` is the column. */
interface Pos {
  line: number;
  ch: number;
}

/** The part of Obsidian's `Editor` that `openNoteAt` uses. */
export interface LineEditor {
  lastLine(): number;
  setCursor(pos: Pos): void;
  scrollIntoView(range: {from: Pos; to: Pos}, center?: boolean): void;
}

/** What `openNoteAt` needs from Obsidian. */
export interface GotoDeps {
  /** True when a note has this vault path now (looked up at the click). */
  exists(path: string): boolean;
  /**
   * Opens the note in the current tab (a new one when it is pinned); its
   * editor, or null when the tab shows it in another view.
   */
  open(path: string): Promise<LineEditor | null>;
  notice(text: string): void;
}

/**
 * US-006 | AC-2b: opens the note `file` with the cursor at the start of line
 * `line` (counted from 1) and that line scrolled into the middle of the view.
 *
 * A line after the last line puts the cursor on the last line. A path no note
 * has opens nothing and shows a notice; a failure to open shows a notice too
 * (rule 8). Never rejects.
 */
export async function openNoteAt(
  deps: GotoDeps,
  file: string,
  line: number,
): Promise<void> {
  if (!deps.exists(file)) {
    deps.notice(STRINGS.notices.gotoMissing(file));
    return;
  }
  try {
    const editor = await deps.open(file);
    if (editor === null) return;
    const at = {line: Math.min(line - 1, editor.lastLine()), ch: 0};
    editor.setCursor(at);
    editor.scrollIntoView({from: at, to: at}, true);
  } catch (error) {
    deps.notice(
      STRINGS.notices.gotoFailed(
        error instanceof Error ? error.message : String(error),
      ),
    );
  }
}

/**
 * US-006 | AC-2b: registers the handler of `obsidian://rpg-publisher-goto`
 * and of the old `obsidian://obsidian2typst-goto` (RPG Publisher #2, D3):
 * `handleGoto` reads `file` and `line`, `openNoteAt` opens the note. The
 * handler gives the promise of the opening (none without a file).
 */
export function registerGoto(
  register: (
    action: string,
    handler: (params: GotoParams) => Promise<void> | undefined,
  ) => void,
  deps: GotoDeps,
): void {
  for (const action of GOTO_ACTIONS) {
    register(action, (params) =>
      handleGoto(params, (file, line) => openNoteAt(deps, file, line)),
    );
  }
}
