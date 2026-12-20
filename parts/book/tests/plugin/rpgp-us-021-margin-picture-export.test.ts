// RPG Publisher US-021 (#49, #99) AC-8 — the margin picture from the preset
// note to the prepared export: a picture path and `marginIconLines` read and
// carried, a missing picture reported once with the style's name, refused
// values reported with the preset's name and line, and the book ordinary.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {prepareNote} from '../../src/plugin/prepare-note';
import {RIG_NOTE, presetNote, previewRig} from '../support/book-rig';
import {resetFake} from '../support/fake-obsidian';
import {standIn} from '../support/convert';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));
beforeEach(() => resetFake());

const PICTURE = 'Layout/Icons/rune.png';
const SOURCE = '# Harbour\n\n> [!note] Watch\n> Lit.\n';

/** The note prepared with `styleLine` as the `note` style (line 4 of the preset). */
async function prepared(styleLine: string, files: string[] = [PICTURE]) {
  const {deps} = await previewRig(
    presetNote('callouts:', `  note: ${styleLine}`),
    SOURCE,
  );
  const result = await prepareNote(
    {
      ...deps,
      vault: {
        ...deps.vault,
        files: () => [RIG_NOTE, ...files],
        readHead: async (path, length = 16) =>
          standIn(path).subarray(0, length),
        readBytes: async (path) => standIn(path),
      },
    },
    RIG_NOTE,
  );
  if (!result.ok) throw new Error(result.message);
  return result;
}
/** The refusal messages of AC-8, word for word (owner, 2026-12-19; Q3). */
const MARGIN_ICON_REFUSED =
  'Preset "Book", line 4: callouts.note.marginIcon must be one character, such as ◆, a picture (png, jpg, jpeg, gif, webp, svg) or "none"; it is not used';
const LINES_REFUSED =
  'Preset "Book", line 4: callouts.note.marginIconLines must be a number from 1 to 10; it is not used';
const codes = (result: {warnings: {code: string}[]}): string[] =>
  result.warnings.map((w) => w.code);

describe('RPG Publisher US-021 AC-8 a margin picture from the preset note', () => {
  it.each([PICTURE, 'Layout/Icons/RUNE.PNG', 'Layout/Icons/rune.SVG'])(
    'AC-8: the path "%s" is carried as a file of the export without a warning',
    async (path) => {
      const result = await prepared(`{inset: 4, marginIcon: "${path}"}`, [
        path,
      ]);
      expect(result.uses.map((use) => use.from)).toEqual([path]);
      expect(result.typ).toContain('inset: 4pt');
      expect(codes(result)).not.toContain('DECORATION_REFUSED');
      expect(codes(result)).not.toContain('CALLOUT_MARGIN_ICON_MISSING');
    },
  );

  it('AC-8: marginIconLines with the picture reaches the export; a character is as before, with or without it', async () => {
    const lines = await prepared(
      `{marginIcon: "${PICTURE}", marginIconLines: 3}`,
    );
    const one = await prepared(`{marginIcon: "${PICTURE}"}`);
    expect(lines.typ).not.toBe(one.typ);
    expect(codes(lines)).toEqual(codes(one));
    const glyph = await prepared('{marginIcon: ◆}');
    expect(glyph.typ).toContain('margin-icon: "◆"');
    expect((await prepared('{marginIcon: ◆, marginIconLines: 3}')).typ).toBe(
      glyph.typ,
    );
    expect(glyph.uses).toEqual([]);
  });

  it('AC-8: a missing picture warns once, with the style’s name, and the box is drawn without it', async () => {
    const plain = await prepared('{inset: 4}', []);
    const result = await prepared(`{inset: 4, marginIcon: "${PICTURE}"}`, []);
    expect(
      result.warnings
        .filter((w) => w.code === 'CALLOUT_MARGIN_ICON_MISSING')
        .map((w) => w.message),
    ).toEqual([
      `Margin icon "${PICTURE}" of callout style "note" was not found; the box is drawn without it`,
    ]);
    expect(codes(result)).not.toContain('DECORATION_REFUSED');
    expect(codes(result)).not.toContain('FONT_GLYPH_MISSING');
    expect(result.uses).toEqual([]);
    expect(result.typ).toBe(plain.typ);
  });
});

describe('RPG Publisher US-021 AC-8 refused values name the preset and the line', () => {
  it.each(['"◆◆"', '"rune.bmp"', '"Layout/Icons"'])(
    'AC-8: marginIcon %s gives one DECORATION_REFUSED at line 4; the book is ordinary',
    async (value) => {
      const plain = await prepared('{inset: 4}');
      const result = await prepared(`{inset: 4, marginIcon: ${value}}`);
      expect(result.typ).toBe(plain.typ);
      const refused = result.warnings.filter(
        (w) => w.code === 'DECORATION_REFUSED',
      );
      expect(refused).toHaveLength(1);
      expect(refused[0]?.message).toMatch(
        /^Preset "Book", line 4: callouts\.note\.marginIcon /,
      );
      // Q3: the message names the picture extensions.
      expect(refused[0]?.message).toBe(MARGIN_ICON_REFUSED);
    },
  );

  it.each(['0', '-1', '11', '"big"', 'true'])(
    'AC-8: marginIconLines %s gives one DECORATION_REFUSED at line 4 and the style is used without it',
    async (value) => {
      const without = await prepared('{marginIcon: ◆}');
      const result = await prepared(
        `{marginIcon: ◆, marginIconLines: ${value}}`,
      );
      expect(result.typ).toBe(without.typ);
      const refused = result.warnings.filter(
        (w) => w.code === 'DECORATION_REFUSED',
      );
      expect(refused).toHaveLength(1);
      expect(refused[0]?.message).toMatch(
        /^Preset "Book", line 4: callouts\.note\.marginIconLines /,
      );
      // Q3: the message says "a number from 1 to 10".
      expect(refused[0]?.message).toBe(LINES_REFUSED);
    },
  );
});
