// US-006 AC-2b (amended 2026-12-03, #202): a click on a line of the warnings
// note opens the source note at that line. The handler is registered by
// `onload`; `registerGoto` wires `handleGoto` to `openNoteAt`, which works on
// injected stand-ins for the vault, the tab and the editor (fakes here; the
// real ones in M-check of #202).
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  GOTO_ACTION,
  openNoteAt,
  registerGoto,
  type GotoDeps,
  type LineEditor,
} from '../../src/plugin/goto';

type Pos = {line: number; ch: number};

/** A fake editor of a note with `lines` lines; records what it is told. */
function fakeEditor(lines: number) {
  const calls = {cursor: [] as Pos[], scrolled: [] as [Pos, Pos, boolean?][]};
  const editor: LineEditor = {
    lastLine: () => lines - 1,
    setCursor: (pos) => calls.cursor.push(pos),
    scrollIntoView: (range, center) =>
      calls.scrolled.push([range.from, range.to, center]),
  };
  return {editor, calls};
}

/** Deps over a vault of `paths`; `open` gives `editor` (or throws `error`). */
function fakeDeps(
  paths: string[],
  editor: LineEditor | null,
  error?: Error,
): GotoDeps & {opened: string[]; notices: string[]} {
  const opened: string[] = [];
  const notices: string[] = [];
  return {
    opened,
    notices,
    exists: (path) => paths.includes(path),
    open: async (path) => {
      opened.push(path);
      if (error) throw error;
      return editor;
    },
    notice: (text) => notices.push(text),
  };
}

const NOTE = 'Sample/compiledtext.md';

describe('US-006 AC-2b openNoteAt', () => {
  it('opens the note with the cursor at the start of the line, scrolled into view', async () => {
    const {editor, calls} = fakeEditor(500);
    const deps = fakeDeps([NOTE], editor);
    await openNoteAt(deps, NOTE, 412);
    expect(deps.opened).toEqual([NOTE]);
    expect(calls.cursor).toEqual([{line: 411, ch: 0}]);
    expect(calls.scrolled).toEqual([
      [{line: 411, ch: 0}, {line: 411, ch: 0}, true],
    ]);
    expect(deps.notices).toEqual([]);
  });

  it('line 1 is the first line', async () => {
    const {editor, calls} = fakeEditor(3);
    await openNoteAt(fakeDeps([NOTE], editor), NOTE, 1);
    expect(calls.cursor).toEqual([{line: 0, ch: 0}]);
  });

  it('a line after the last line puts the cursor on the last line', async () => {
    const {editor, calls} = fakeEditor(10);
    await openNoteAt(fakeDeps([NOTE], editor), NOTE, 50);
    expect(calls.cursor).toEqual([{line: 9, ch: 0}]);
  });

  it('a note that is not in the vault opens nothing and says so', async () => {
    const {editor, calls} = fakeEditor(10);
    const deps = fakeDeps([], editor);
    await openNoteAt(deps, NOTE, 4);
    expect(deps.opened).toEqual([]);
    expect(calls.cursor).toEqual([]);
    expect(deps.notices).toEqual([
      'The note "Sample/compiledtext.md" is not in the vault; it may have been moved or renamed.',
    ]);
  });

  it('a note opened without an editor (another view) is just opened', async () => {
    const deps = fakeDeps([NOTE], null);
    await openNoteAt(deps, NOTE, 4);
    expect(deps.opened).toEqual([NOTE]);
    expect(deps.notices).toEqual([]);
  });

  it('a failure to open becomes a notice, not an unhandled error (rule 8)', async () => {
    const deps = fakeDeps([NOTE], null, new Error('the tab is busy'));
    await openNoteAt(deps, NOTE, 4);
    expect(deps.notices).toEqual([
      '❌ Opening the note failed: the tab is busy',
    ]);
  });
});

describe('US-006 AC-2b registerGoto', () => {
  /** Registers with a fake; gives the one handler it registered. */
  function registered(deps: GotoDeps) {
    const actions: string[] = [];
    let handler: ((params: Record<string, string>) => unknown) | undefined;
    registerGoto((action, h) => {
      actions.push(action);
      handler = h;
    }, deps);
    return {actions, handler: handler!};
  }

  // RPG Publisher #2 (its US-001 AC-7, D3): the new action, and the old one
  // for the warnings notes written before.
  it('registers the rpg-publisher-goto and the old obsidian2typst-goto action, once each', () => {
    expect(GOTO_ACTION).toBe('rpg-publisher-goto');
    expect(registered(fakeDeps([], null)).actions).toEqual(['rpg-publisher-goto', 'obsidian2typst-goto']);
  });

  it('a link with file and line opens that note at that line', async () => {
    const {editor, calls} = fakeEditor(500);
    const deps = fakeDeps([NOTE], editor);
    await registered(deps).handler({
      action: GOTO_ACTION,
      file: NOTE,
      line: '412',
    });
    expect(deps.opened).toEqual([NOTE]);
    expect(calls.cursor).toEqual([{line: 411, ch: 0}]);
  });

  it('a link with an invalid line opens the note at line 1', async () => {
    const {editor, calls} = fakeEditor(500);
    await registered(fakeDeps([NOTE], editor)).handler({
      action: GOTO_ACTION,
      file: NOTE,
      line: '0',
    });
    expect(calls.cursor).toEqual([{line: 0, ch: 0}]);
  });

  it('a link without a file does nothing', async () => {
    const deps = fakeDeps([NOTE], fakeEditor(3).editor);
    await registered(deps).handler({action: GOTO_ACTION, line: '3'});
    expect(deps.opened).toEqual([]);
    expect(deps.notices).toEqual([]);
  });
});

describe('US-006 AC-2b onload registers the handler (SCAR-031)', () => {
  it('main.ts calls registerGoto with registerObsidianProtocolHandler', () => {
    const main = readFileSync(
      new URL('../../src/plugin/main.ts', import.meta.url),
      'utf8',
    );
    const onload = main.slice(
      main.indexOf('async onload()'),
      main.indexOf('onunload'),
    );
    expect(onload).toMatch(/registerGoto\(/);
    expect(onload).toMatch(/registerObsidianProtocolHandler\(/);
  });
});
