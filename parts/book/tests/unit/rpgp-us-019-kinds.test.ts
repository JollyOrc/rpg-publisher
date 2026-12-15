// RPG Publisher US-019 (#48) AC-7, D2 — `images.kinds` as a group with
// `place` (and `min`) beside today's number form: preset parsing and its
// settings errors naming the exact path, the merge passing the group on, and
// the Image kinds row's text both ways (`plate: bleed`, `map: page 80`).
// Not the Book part's own US-019 (folios), SCAR-011.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md
// (repo root). Test plan: docs/technical/tests.md, "US-019 (#48)".
// Red until the code (G2, 2026-12-15). The parsed shape of a group is the
// one the story writes: `{place: 'bleed' | 'page', min?: number}`.
import {describe, expect, it} from 'vitest';
import {
  formatPresetError,
  kindsTextToValue,
  kindsValueToText,
  parsePreset,
  type PresetFields,
} from '../../src/core/presets';
import {effectiveSettings} from '../../src/core/presets/merge';
import {
  effectiveMinOf,
  fitKindWarnings,
  parseImagePieces,
} from '../../src/core/emit/image';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

/** The settings error of a preset note, formatted, or null when it is valid. */
function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}

/** The parsed `images.kinds` of a valid preset note (fails when it is not). */
function kindsOf(...lines: string[]): unknown {
  const result = parsePreset(note(...lines));
  expect(result.ok, errorOf(...lines) ?? '').toBe(true);
  if (!result.ok) return undefined;
  return (result.fields as unknown as {images?: {kinds?: unknown}}).images
    ?.kinds;
}

describe('RPG Publisher US-019 AC-7 the group form in a preset note', () => {
  it('AC-7: `plate: {place: bleed}` and `map: {place: page, min: 80}` are read, beside a number', () => {
    expect(
      kindsOf(
        'images:',
        '  kinds:',
        '    diagram: 90',
        '    plate:',
        '      place: bleed',
        '    map:',
        '      place: page',
        '      min: 80',
      ),
    ).toEqual({
      diagram: 90,
      plate: {place: 'bleed'},
      map: {place: 'page', min: 80},
    });
  });

  it('AC-7 (guard, green today): the number form is unchanged', () => {
    expect(
      kindsOf('images:', '  kinds:', '    diagram: 90', '    flavour: 40'),
    ).toEqual({diagram: 90, flavour: 40});
  });

  it('AC-7: the group form works with the inline YAML style too', () => {
    expect(
      kindsOf(
        'images:',
        '  kinds:',
        '    plate: {place: bleed}',
        '    map: {place: page, min: 80}',
      ),
    ).toEqual({plate: {place: 'bleed'}, map: {place: 'page', min: 80}});
  });

  it('AC-7: a bad `place` value is a settings error naming images.kinds.plate.place', () => {
    for (const bad of ['wide', 'fullpage', '12', 'true']) {
      expect(
        errorOf('images:', '  kinds:', '    plate:', `      place: ${bad}`),
        bad,
      ).toMatch(/images\.kinds\.plate\.place\b/);
    }
  });

  it('AC-7: an unknown key in the group is a settings error naming images.kinds.plate.colour', () => {
    expect(
      errorOf(
        'images:',
        '  kinds:',
        '    plate:',
        '      place: bleed',
        '      colour: red',
      ),
    ).toMatch(/images\.kinds\.plate\.colour\b/);
  });

  it('AC-7: a bad `min` in the group is a settings error naming images.kinds.map.min (below 10, above 100, text, fraction)', () => {
    for (const bad of ['5', '105', '"80"', '0.5']) {
      expect(
        errorOf(
          'images:',
          '  kinds:',
          '    map:',
          '      place: page',
          `      min: ${bad}`,
        ),
        bad,
      ).toMatch(/images\.kinds\.map\.min\b/);
    }
  });

  it('AC-7: both ends of the min range are accepted in a group (10 and 100)', () => {
    for (const min of [10, 100]) {
      expect(
        kindsOf(
          'images:',
          '  kinds:',
          '    map:',
          '      place: page',
          `      min: ${min}`,
        ),
      ).toEqual({map: {place: 'page', min}});
    }
  });

  it('AC-7: one bad group does not hide the path of the problem: a good kind beside it stays valid', () => {
    expect(
      errorOf(
        'images:',
        '  kinds:',
        '    diagram: 90',
        '    plate:',
        '      place: wide',
      ),
    ).toMatch(/images\.kinds\.plate\.place\b/);
  });
});

describe('RPG Publisher US-019 AC-7 the merge passes the group through', () => {
  const effective = (preset: PresetFields, defaults: PresetFields) => {
    const result = effectiveSettings(
      {fields: preset, lines: {}},
      defaults,
      () => true,
    );
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    return result.settings.images as unknown as {kinds?: unknown};
  };
  const GROUPS = {
    plate: {place: 'bleed'},
    map: {place: 'page', min: 80},
    diagram: 90,
  };

  it('AC-7: the preset’s kinds reach the effective settings unchanged', () => {
    const fields = {images: {kinds: GROUPS}} as unknown as PresetFields;
    expect(effective(fields, {}).kinds).toEqual(GROUPS);
  });

  it('AC-7: the Defaults’ kinds reach the effective settings when the preset sets none', () => {
    const defaults = {images: {kinds: GROUPS}} as unknown as PresetFields;
    expect(effective({}, defaults).kinds).toEqual(GROUPS);
  });

  it('AC-7: the preset’s kinds replace the Defaults’ as a whole', () => {
    const fields = {
      images: {kinds: {plate: {place: 'page'}}},
    } as unknown as PresetFields;
    const defaults = {images: {kinds: GROUPS}} as unknown as PresetFields;
    expect(effective(fields, defaults).kinds).toEqual({
      plate: {place: 'page'},
    });
  });

  it('AC-7 (guard, green today): with no kinds set there are none', () => {
    expect(effective({}, {}).kinds).toBeUndefined();
  });
});

describe('RPG Publisher US-019 D2 the Image kinds row text', () => {
  it('D2: `plate: bleed, map: page 80, diagram: 90` becomes the groups and the number', () => {
    expect(kindsTextToValue('plate: bleed, map: page 80, diagram: 90')).toEqual(
      {plate: {place: 'bleed'}, map: {place: 'page', min: 80}, diagram: 90},
    );
  });

  it('D2: `plate: bleed` alone and `map: page 80` alone', () => {
    expect(kindsTextToValue('plate: bleed')).toEqual({
      plate: {place: 'bleed'},
    });
    expect(kindsTextToValue('map: page 80')).toEqual({
      map: {place: 'page', min: 80},
    });
  });

  it('D2: the place word is read without case (`Bleed`)', () => {
    expect(kindsTextToValue('plate: Bleed')).toEqual({
      plate: {place: 'bleed'},
    });
  });

  it('D2 (guard, green today): the number form `diagram: 90, flavour: 40` is unchanged', () => {
    expect(kindsTextToValue('diagram: 90, flavour: 40')).toEqual({
      diagram: 90,
      flavour: 40,
    });
  });

  it('D2: the groups as the row writes them', () => {
    expect(
      kindsValueToText({
        plate: {place: 'bleed'},
        map: {place: 'page', min: 80},
        diagram: 90,
      }),
    ).toBe('plate: bleed, map: page 80, diagram: 90');
  });

  it('D2 (guard, green today): the numbers as the row writes them', () => {
    expect(kindsValueToText({diagram: 90, flavour: 40})).toBe(
      'diagram: 90, flavour: 40',
    );
  });

  it('D2: value → text → value is stable for the group and number forms', () => {
    for (const value of [
      {plate: {place: 'bleed'}},
      {map: {place: 'page', min: 80}},
      {plate: {place: 'bleed'}, map: {place: 'page', min: 80}, diagram: 90},
    ]) {
      expect(kindsTextToValue(kindsValueToText(value))).toEqual(value);
    }
  });

  it('D2: the row text, saved and read back from a preset note, is valid', () => {
    const value = kindsTextToValue('plate: bleed, map: page 80') as Record<
      string,
      unknown
    >;
    const lines = [
      'images:',
      '  kinds:',
      ...Object.entries(value).flatMap(([name, kind]) => {
        const group = kind as {place: string; min?: number};
        return [
          `    ${name}:`,
          `      place: ${group.place}`,
          ...(group.min === undefined ? [] : [`      min: ${group.min}`]),
        ];
      }),
    ];
    expect(kindsOf(...lines)).toEqual(value);
  });
});

// Added while coding #64 (2026-12-15): cases the G2 tests left open.
describe('RPG Publisher US-019 AC-7 a group without `min`, and a group without `place`', () => {
  const KINDS = {
    plate: {place: 'bleed'},
    map: {place: 'page', min: 80},
    diagram: 90,
  } as const;
  const minOf = (piece: string) =>
    effectiveMinOf(parseImagePieces([piece]), {min: 0.7, kinds: KINDS});

  it('AC-7: the smallest size of a kind: the group’s `min`, the number, else the preset’s', () => {
    expect(minOf('kind map')).toMatchObject({min: 0.8, minOf: 'picture'});
    expect(minOf('kind diagram')).toMatchObject({min: 0.9, minOf: 'picture'});
    expect(minOf('kind Plate')).toMatchObject({min: 0.7, minOf: 'run'});
  });

  it('AC-7 (SCAR-017): a defined kind without `min` is not reported as IMAGE_KIND_UNDEFINED, an undefined one is', () => {
    const record = (kind: string) => ({
      line: 5,
      name: 'harbour.png',
      kind,
      min: 70,
      minOf: 'run',
    });
    const defined = Object.keys(KINDS);
    expect(fitKindWarnings([record('Plate')], defined)).toEqual([]);
    expect(
      fitKindWarnings([record('plaet')], defined).map((w) => w.code),
    ).toEqual(['IMAGE_KIND_UNDEFINED']);
  });

  it('AC-7: a group without `place` is a settings error naming images.kinds.map.place', () => {
    for (const lines of [
      ['    map:', '      min: 80'],
      ['    map: {}'],
      ['    map:', '      place:', '      min: 80'],
    ]) {
      expect(errorOf('images:', '  kinds:', ...lines), lines.join('|')).toMatch(
        /images\.kinds\.map\.place\b/,
      );
    }
  });

  it('D2: a bad number after the place word is kept, so the error names images.kinds.map.min', () => {
    expect(kindsTextToValue('map: page 80%')).toEqual({
      map: {place: 'page', min: '80%'},
    });
    expect(kindsTextToValue('map: page 80 wide')).toEqual({
      map: 'page 80 wide',
    });
  });
});
