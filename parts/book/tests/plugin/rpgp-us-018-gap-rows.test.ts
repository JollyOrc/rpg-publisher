// RPG Publisher US-018 (#40) AC-4, D6 — the Column gap row in the settings
// tab and the style panel, the Details pop-up following a preset edit
// (SCAR-016: draw, change, use), and a refused preset gap reaching the
// export's warnings (D6, owner 2026-12-15: it falls back to the default with
// a warning). Patterns: us-028-image-rows.test.ts (rows),
// us-021-groups-details.test.ts (Details). Source of truth:
// docs/user-stories/US-018-two-column-sections.md (repo root). Red until the
// code (G2, 2026-12-15); new names are read as expected names.
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {prepareNote} from '../../src/plugin/prepare-note';
import {detailRows} from '../../src/plugin/settings/details';
import {RIG_NOTE, presetNote, previewRig, rowsRig} from '../support/book-rig';
import {resetFake} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const LABEL = 'Column gap (mm)';

describe('RPG Publisher US-018 AC-4 the Column gap row', () => {
  it('AC-4: a value typed in the Defaults row is saved to page.columnGap', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('8');
    await Promise.resolve();
    expect(
      (settings.data.defaults as {page?: Record<string, unknown>}).page
        ?.columnGap,
    ).toBe(8);
  });

  it('AC-4: in the style panel a preset gap is shown, not editable, and names the preset', async () => {
    const {row} = await rowsRig({page: {columnGap: 6}});
    const drawn = row(LABEL);
    expect(drawn.controls[0]?.value).toBe('6');
    expect(drawn.controls[0]?.disabled).toBe(true);
    expect(drawn.desc).toBe(
      'Set by preset "Book"; change it in the preset note',
    );
  });

  it('AC-4 (SCAR-016): the Details rows follow the preset: drawn, edited, drawn again', () => {
    const find = (fields: unknown, defaults: unknown) =>
      detailRows(fields, defaults).find((r) => r.label === LABEL);
    expect(find({}, {})).toMatchObject({used: '5', source: 'built-in'});
    expect(find({}, {page: {columnGap: 6}})).toMatchObject({
      used: '6',
      source: 'Defaults',
    });
    expect(find({page: {columnGap: 8}}, {page: {columnGap: 6}})).toMatchObject({
      own: '8',
      used: '8',
      source: 'preset',
    });
  });
});

describe('RPG Publisher US-018 D6 a refused gap at export', () => {
  const SOURCE = '# Book\n\n## Rules %% columns %%\n\nThe lantern burns.\n';

  it('D6: gap 74 in the preset → the note is prepared, the default gap is written, COLUMNS_GAP_REFUSED names the preset and line', async () => {
    const {deps} = await previewRig(
      presetNote('page:', '  columnGap: 74'),
      SOURCE,
    );
    const prepared = await prepareNote(deps, RIG_NOTE);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.typ).toContain('#let o2t-columns-gap = 5mm');
    const refused = prepared.warnings.filter(
      (w) => w.code === 'COLUMNS_GAP_REFUSED',
    );
    expect(refused.map((w) => w.message)).toEqual([
      'Preset "Book", line 4: Columns would be only 19.5 mm wide (minimum 20 mm); the default 5 mm is used',
    ]);
  });

  it('D6: a valid gap gives no COLUMNS_GAP_REFUSED', async () => {
    const {deps} = await previewRig(
      presetNote('page:', '  columnGap: 8'),
      SOURCE,
    );
    const prepared = await prepareNote(deps, RIG_NOTE);
    if (!prepared.ok) throw new Error('prepared');
    expect(prepared.warnings.map((w) => w.code)).not.toContain(
      'COLUMNS_GAP_REFUSED',
    );
  });
});
