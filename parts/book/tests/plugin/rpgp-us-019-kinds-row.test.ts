// RPG Publisher US-019 (#48) AC-7, D2 — the "Image kinds" settings row reads
// and writes the group form (`plate: bleed`, `map: page 80`) beside today's
// number form, the style panel and the Details pop-up show a preset's group
// as that same text, and a value typed in the row is used at once
// (SCAR-016: draw the row, change the data, use the control, read the
// effect). Pattern: rpgp-us-018-gap-rows.test.ts. Not the Book part's own
// US-019 (folios), SCAR-011.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md
// (repo root). Test plan: docs/technical/tests.md, "US-019 (#48)".
// Red until the code (G2, 2026-12-15).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {effectiveSettings} from '../../src/core/presets/merge';
import type {PresetFields} from '../../src/core/presets';
import {detailRows} from '../../src/plugin/settings/details';
import {rowsRig} from '../support/book-rig';
import {resetFake} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const LABEL = 'Image kinds';

/** The saved `images.kinds` of the Defaults, as the row left it. */
const savedKinds = (data: {defaults: unknown}): unknown =>
  (data.defaults as {images?: {kinds?: unknown}}).images?.kinds;

describe('RPG Publisher US-019 AC-7, D2 the Image kinds row writes the group form', () => {
  it('AC-7: `plate: bleed` typed in the Defaults row is saved as the group {place: bleed}', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('plate: bleed');
    await Promise.resolve();
    expect(savedKinds(settings.data)).toEqual({plate: {place: 'bleed'}});
  });

  it('AC-7: `map: page 80` is saved as {place: page, min: 80}', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('map: page 80');
    await Promise.resolve();
    expect(savedKinds(settings.data)).toEqual({
      map: {place: 'page', min: 80},
    });
  });

  it('AC-7: group and number forms mixed in one text are saved side by side', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('plate: bleed, map: page 80, diagram: 90');
    await Promise.resolve();
    expect(savedKinds(settings.data)).toEqual({
      plate: {place: 'bleed'},
      map: {place: 'page', min: 80},
      diagram: 90,
    });
  });

  it('AC-7 (guard, green today): the number form `diagram: 90, flavour: 40` is unchanged', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('diagram: 90, flavour: 40');
    await Promise.resolve();
    expect(savedKinds(settings.data)).toEqual({diagram: 90, flavour: 40});
  });

  it('AC-7: a bad place word is refused: nothing is saved', async () => {
    const {row, settings} = await rowsRig(null);
    row(LABEL).controls[0]?.type('plate: wide');
    await Promise.resolve();
    expect(savedKinds(settings.data)).toBeUndefined();
  });
});

describe('RPG Publisher US-019 AC-7, D2 a preset group is shown as the row text', () => {
  it('AC-7: in the style panel the preset group is shown as `plate: bleed, map: page 80`, not editable, naming the preset', async () => {
    const {row} = await rowsRig({
      images: {kinds: {plate: {place: 'bleed'}, map: {place: 'page', min: 80}}},
    });
    const drawn = row(LABEL);
    expect(drawn.controls[0]?.value).toBe('plate: bleed, map: page 80');
    expect(drawn.controls[0]?.disabled).toBe(true);
    expect(drawn.desc).toBe(
      'Set by preset "Book"; change it in the preset note',
    );
  });

  it('AC-7 (SCAR-016): the Details rows follow the preset: drawn, edited, drawn again', () => {
    const find = (fields: unknown, defaults: unknown) =>
      detailRows(fields, defaults).find((r) => r.label === LABEL);
    expect(find({}, {})).toMatchObject({used: '—', source: 'built-in'});
    expect(
      find({}, {images: {kinds: {plate: {place: 'bleed'}}}}),
    ).toMatchObject({used: 'plate: bleed', source: 'Defaults'});
    expect(
      find(
        {images: {kinds: {map: {place: 'page', min: 80}}}},
        {images: {kinds: {plate: {place: 'bleed'}}}},
      ),
    ).toMatchObject({
      own: 'map: page 80',
      used: 'map: page 80',
      source: 'preset',
    });
  });
});

describe('RPG Publisher US-019 AC-7 (SCAR-016) typed in the row, used at once', () => {
  it('AC-7: row drawn, then `plate: bleed` typed: the effective settings carry the group', async () => {
    const {row, settings} = await rowsRig(null);
    const before = effectiveSettings(
      {fields: {}, lines: {}},
      settings.data.defaults as PresetFields,
      () => true,
    );
    if (!before.ok) throw new Error('effective');
    expect((before.settings.images as {kinds?: unknown}).kinds).toBeUndefined();

    row(LABEL).controls[0]?.type('plate: bleed');
    await Promise.resolve();

    const after = effectiveSettings(
      {fields: {}, lines: {}},
      settings.data.defaults as PresetFields,
      () => true,
    );
    if (!after.ok) throw new Error('effective');
    expect((after.settings.images as {kinds?: unknown}).kinds).toEqual({
      plate: {place: 'bleed'},
    });
  });
});
