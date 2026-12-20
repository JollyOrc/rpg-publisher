// RPG Publisher US-021 (#49, #75) AC-1, AC-7 — the decoration group from the
// preset note to the prepared export: drawn when valid, reported with the
// preset's name and line when not.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {prepareNote} from '../../src/plugin/prepare-note';
import {RIG_NOTE, presetNote, previewRig} from '../support/book-rig';
import {resetFake} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));
beforeEach(() => resetFake());

const SOURCE = '# Harbour\n\nThe lantern burns.\n';

async function prepared(...lines: string[]) {
  const {deps} = await previewRig(presetNote(...lines), SOURCE);
  const result = await prepareNote(deps, RIG_NOTE);
  if (!result.ok) throw new Error(result.message);
  return result;
}

describe('RPG Publisher US-021 the preset note at export', () => {
  it('AC-1: a valid ornament and rule reach the Typst without a warning', async () => {
    const {typ, warnings} = await prepared(
      'decoration:',
      '  headings: {1: {ornament: ◆, rule: true}}',
    );
    expect(typ).toContain(
      '#show heading.where(level: 1): it => o2t-heading-decor(it, ornament: "◆", rule: true)',
    );
    expect(warnings.map((w) => w.code)).not.toContain('DECORATION_REFUSED');
  });

  it('AC-7: a value that cannot be used gives one warning with preset and line; the book is ordinary', async () => {
    const plain = await prepared();
    const {typ, warnings} = await prepared(
      'decoration:',
      '  headings: {1: {ornament: long}}',
    );
    expect(typ).toBe(plain.typ);
    expect(
      warnings
        .filter((w) => w.code === 'DECORATION_REFUSED')
        .map((w) => w.message),
    ).toEqual([
      'Preset "Book", line 4: decoration.headings.1.ornament must be one character, such as ◆; it is not used',
    ]);
  });
});

describe('RPG Publisher US-021 AC-5 drop caps from the preset note', () => {
  it.each([
    ['dropCaps: true', 1],
    ['dropCaps: {}', 1],
    ['dropCaps: {levels: [2]}', 0],
    ['dropCaps: false', 0],
  ])('AC-5: `%s` gives %i opening under a level-1 heading', async (line, n) => {
    const {typ, warnings} = await prepared('decoration:', `  ${line}`);
    expect(
      typ.match(/^#o2t-drop-cap\(.*"T"\)\[he lantern/gm) ?? [],
    ).toHaveLength(n);
    expect(warnings.map((w) => w.code)).not.toContain('DECORATION_REFUSED');
  });
});

describe('RPG Publisher US-021 AC-6 margin icons from the preset note', () => {
  const callout = '# Harbour\n\n> [!note] Watch\n> Lit.\n';
  const withIcon = async (value: string) => {
    const {deps} = await previewRig(
      presetNote('callouts:', `  note: {inset: 4, marginIcon: ${value}}`),
      callout,
    );
    const result = await prepareNote(deps, RIG_NOTE);
    if (!result.ok) throw new Error(result.message);
    return result;
  };

  it('AC-6: a glyph reaches the Typst without a warning', async () => {
    const {typ, warnings} = await withIcon('◆');
    expect(typ).toContain('margin-icon: "◆"');
    expect(warnings.map((w) => w.code)).not.toContain('DECORATION_REFUSED');
  });

  it('AC-7: a value that cannot be used gives one warning; the callout is ordinary', async () => {
    const {typ, warnings} = await withIcon('long');
    expect(typ).toBe((await withIcon('null')).typ);
    expect(typ).toContain('inset: 4pt');
    expect(
      warnings
        .filter((w) => w.code === 'DECORATION_REFUSED')
        .map((w) => w.message),
    ).toEqual([
      // AC-8 (#99, owner 2026-12-19): the message names the picture extensions.
      'Preset "Book", line 4: callouts.note.marginIcon must be one character, such as ◆, a picture (png, jpg, jpeg, gif, webp, svg) or "none"; it is not used',
    ]);
  });
});
