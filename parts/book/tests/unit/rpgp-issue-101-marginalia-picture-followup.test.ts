// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up
// (2026-12-21) to rpgp-issue-101-marginalia-picture.test.ts, the unit side:
// F5 the name guard covers every `<o2t-…>` label and a new label of the row is
// named `o2t-marginalia-…` (SCAR-011); F6 the built-in of both keys through
// the one lookup the settings screens use (`builtinValue`, `effectiveValue`,
// SCAR-017) and the Typst lookup `o2t-marginalia(p)` stays a reader that
// writes no fact (SCAR-038); F7 the edges of the range of the lines value
// (10.01, `.nan`, `.inf`, a quoted `2`). Red until #101 is implemented; the
// controls (named so) pass today. Invented text only (SCAR-035).
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {
  formatPresetError,
  parsePreset,
  validateFields,
} from '../../src/core/presets';
import {builtinValue, effectiveValue} from '../../src/core/presets/owner';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {run, SETTINGS} from '../support/convert';
import {furniture, mark} from '../support/rpgp-issue-101';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');
function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}
const LINES_MESSAGE =
  'page.marginaliaPictureLines must be a number from 1 to 10';

const SOURCE = `# Harbour\n\n${mark('Watch ![](assets/map.png)')}\n\nText.\n\n## Pier\n\n${mark('![[map.png]] east')}\n\nText.`;
async function typOf(source = SOURCE, lines = 3, align = 'center') {
  const pageFurniture = furniture(lines, align as 'center');
  const {typ} = await run(source, {
    settings: {...SETTINGS, pageFurniture} as ConvertSettings,
  });
  return typ;
}
/** The text of the helpers of the row: from `o2t-marginalia-image` to the end of `o2t-folio-row`. */
function helpersOf(typ: string): string {
  const from = typ.indexOf('#let o2t-marginalia-image(');
  const folio = typ.indexOf('#let o2t-folio-row(');
  expect(from, 'the helpers are written').toBeGreaterThan(-1);
  expect(folio, 'the folio row is written').toBeGreaterThan(from);
  const end = typ.indexOf('\n})', folio);
  return typ.slice(from, end + 3);
}

/** The one label the row only reads (a part's start, written by the breaks: SCAR-039). */
const READ_ONLY = 'o2t-part-start';
/** The labels the helpers of the row mention, less the one it only reads. */
const labelsOf = (helpers: string): string[] =>
  [
    ...new Set([...helpers.matchAll(/<(o2t-[\w-]+)>/g)].map((m) => m[1]!)),
  ].filter((name) => name !== READ_ONLY);

describe('AC-10 (F5) the name guard covers every label the row’s helpers write (SCAR-011)', () => {
  it('AC-10 control (F5): every `<o2t-…>` label and `#let o2t-…` helper of the row is named for the template check', async () => {
    const helpers = helpersOf(await typOf());
    const names = [
      ...labelsOf(helpers),
      ...[...helpers.matchAll(/^#let (o2t-[\w-]+)\(/gm)].map((m) => m[1]!),
    ];
    expect(names.length, 'names are written').toBeGreaterThan(2);
    for (const name of names) expect(PLUGIN_NAMES, name).toContain(name);
  });

  it('AC-10 control (F5): the labels of the row are named `o2t-marginalia-…`; the only other label it mentions is the breaks’ `o2t-part-start`, read and not written', async () => {
    const helpers = helpersOf(await typOf());
    for (const name of labelsOf(helpers))
      expect(name).toMatch(/^o2t-marginalia(-|$)/);
    expect(helpers).toContain(`<${READ_ONLY}>`);
    expect(helpers).not.toMatch(/metadata\([^\n]*<o2t-part-start>/);
  });

  it('AC-10 (F5): the row writes a second fact beside `o2t-marginalia-small`, for the picture that was shrunk, under a label named `o2t-marginalia-…` and known to the template check', async () => {
    const helpers = helpersOf(await typOf());
    const others = labelsOf(helpers).filter(
      (name) => name !== 'o2t-marginalia' && name !== 'o2t-marginalia-small',
    );
    expect(others, 'a label for the picture fact').toHaveLength(1);
    expect(others[0]).toMatch(/^o2t-marginalia-/);
    expect(PLUGIN_NAMES).toContain(others[0]);
  });

  it('AC-10 control (F6, SCAR-038): the lookup `o2t-marginalia(p)` only reads; the facts are written where the row is drawn', async () => {
    const helpers = helpersOf(await typOf());
    const start = helpers.indexOf('#let o2t-marginalia(p) = {');
    expect(start).toBeGreaterThan(-1);
    const lookup = helpers.slice(start, helpers.indexOf('\n}\n', start));
    expect(lookup).not.toContain('metadata(');
    // The facts of the row are in `o2t-folio-row`.
    expect(helpers.slice(helpers.indexOf('#let o2t-folio-row('))).toContain(
      'metadata(',
    );
  });
});

describe('AC-10 (F6) the built-in of both keys is one lookup for every screen (SCAR-017)', () => {
  it('AC-10 (F6): `builtinValue` of page.marginaliaPictureLines is 2 and of page.marginaliaAlign is "beside"', () => {
    expect(builtinValue(['page', 'marginaliaPictureLines'])).toBe(2);
    expect(builtinValue(['page', 'marginaliaAlign'])).toBe('beside');
  });

  it('AC-10 (F6): with nothing set `effectiveValue` is the built-in; the Defaults count, the preset first', () => {
    const lines = ['page', 'marginaliaPictureLines'];
    const align = ['page', 'marginaliaAlign'];
    expect(effectiveValue({}, {}, lines)).toBe(2);
    expect(effectiveValue({}, {}, align)).toBe('beside');
    expect(effectiveValue({}, {page: {marginaliaPictureLines: 5}}, lines)).toBe(
      5,
    );
    expect(effectiveValue({}, {page: {marginaliaAlign: 'left'}}, align)).toBe(
      'left',
    );
    expect(
      effectiveValue(
        {page: {marginaliaPictureLines: 3}},
        {page: {marginaliaPictureLines: 5}},
        lines,
      ),
    ).toBe(3);
  });
});

describe('AC-10 (F7) the edges of the lines value', () => {
  it.each(['10.01', '.nan', '.inf', '-.inf', '"2"', '"10"'])(
    'AC-10 (F7): page.marginaliaPictureLines: %s is refused with its path, message and line',
    (value) => {
      expect(errorOf('page:', `  marginaliaPictureLines: ${value}`)).toBe(
        `${LINES_MESSAGE} (line 4)`,
      );
    },
  );

  it.each([1, 10, 10.0, 9.99, 1.01])(
    'AC-10 control (F7): page.marginaliaPictureLines: %s is read',
    (value) => {
      const result = parsePreset(
        note('page:', `  marginaliaPictureLines: ${value}`),
      );
      expect(result.ok, `${value}`).toBe(true);
    },
  );

  it.each([10.01, Number.NaN, Infinity, -Infinity, '2', '10', 0.99, 11])(
    'AC-10 (F7): the Defaults refuse %s with the message of the preset and no line',
    (value) => {
      expect(validateFields({page: {marginaliaPictureLines: value}})).toEqual({
        ok: false,
        error: {message: LINES_MESSAGE, line: null},
      });
    },
  );
});
