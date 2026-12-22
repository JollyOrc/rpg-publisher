// RPG Publisher US-021 (#49, #101, first step) AC-10 — the size and the place
// of the chapter picture, the unit side: the helpers the PDF tests rely on
// against AC-10's own numbers (SCAR-028), the two preset keys (accepted and
// refused values, messages, lines), the chain preset › Defaults › built-in,
// and the Typst text: the marks stay as at 1.4.2, size and alignment live in
// the preamble only, written by `marginalia.ts` alone (SCAR-017). The pages
// are measured in integration/rpgp-issue-101-marginalia-picture*-pdf.test.ts.
// Red until #101 is implemented (G2, 2026-12-21); the controls pass today.
// Invented text only (SCAR-035).
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {
  BUILTIN_DEFAULTS,
  effectiveSettings,
  formatPresetError,
  parsePreset,
  resolveFields,
  validateFields,
} from '../../src/core/presets';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {run, SETTINGS} from '../support/convert';
import {
  drawnHeight,
  furniture,
  linesThatFit,
  mark,
  pictureHeight,
  roomD,
} from '../support/rpgp-issue-101';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');
function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}
const LINES_MESSAGE =
  'page.marginaliaPictureLines must be a number from 1 to 10';
const ALIGN_MESSAGE =
  'page.marginaliaAlign must be "beside", "left", "center" or "right"';

describe('AC-10 the helpers of the tests against the numbers of the story (controls, SCAR-028)', () => {
  it('AC-10: a picture of N lines, 10 pt and 12 pt body', () => {
    const at = (lines: number, body: number) =>
      Number(pictureHeight(lines, body).toFixed(1));
    expect([1, 1.5, 2, 3].map((n) => at(n, 10))).toEqual([
      5.9, 11.8, 17.7, 29.5,
    ]);
    expect([1, 2, 3].map((n) => at(n, 12))).toEqual([7.1, 21.2, 35.4]);
  });

  it('AC-10: D at the five measured geometries', () => {
    const at = (mm: number, body: number) => Number(roomD(mm, body).toFixed(1));
    expect([at(25, 10), at(30, 10), at(20, 10), at(25, 12), at(25, 8)]).toEqual(
      [27.2, 31.4, 22.9, 28.4, 26.0],
    );
  });

  it('AC-10: what shrinks, and to how many lines (3 lines at 25, 18 mm and 12 pt; 2 lines at 13, 14 mm)', () => {
    expect(linesThatFit(roomD(25, 10), 10)).toBe(2.8);
    expect(linesThatFit(roomD(18, 10), 10)).toBe(2.3);
    expect(linesThatFit(roomD(25, 12), 12)).toBe(2.5);
    expect(pictureHeight(3, 10)).toBeGreaterThan(roomD(25, 10));
    expect(pictureHeight(3, 10)).toBeLessThan(roomD(30, 10));
    expect(pictureHeight(2, 10)).toBeGreaterThan(roomD(13, 10));
    expect(linesThatFit(roomD(13, 10), 10)).toBe(1.9);
    expect(pictureHeight(2, 10)).toBeLessThan(roomD(14, 10));
    expect(drawnHeight(4, 25, 10)).toBeCloseTo(27.18, 2);
  });
});

describe('AC-10 the preset keys', () => {
  it('AC-10: page.marginaliaPictureLines reads 1, 1.5, 2 and 10, with its line', () => {
    for (const value of [1, 1.5, 2, 10]) {
      const result = parsePreset(
        note('page:', `  marginaliaPictureLines: ${value}`),
      );
      expect(result.ok, `${value}`).toBe(true);
      if (!result.ok) continue;
      expect(result.fields.page).toEqual({marginaliaPictureLines: value});
      expect(result.lines['page.marginaliaPictureLines']).toBe(4);
    }
  });

  it.each(['0', '0.5', '11', '"big"', 'true'])(
    'AC-10: page.marginaliaPictureLines: %s is refused with its path, message and line',
    (value) => {
      expect(errorOf('page:', `  marginaliaPictureLines: ${value}`)).toBe(
        `${LINES_MESSAGE} (line 4)`,
      );
    },
  );

  it.each([
    ['beside', 'beside'],
    ['left', 'left'],
    ['center', 'center'],
    ['centre', 'center'],
    ['right', 'right'],
  ])('AC-10: page.marginaliaAlign: %s is read as %s', (value, stored) => {
    const result = parsePreset(note('page:', `  marginaliaAlign: ${value}`));
    expect(result.ok, value).toBe(true);
    if (!result.ok) return;
    expect(result.fields.page).toEqual({marginaliaAlign: stored});
    expect(result.lines['page.marginaliaAlign']).toBe(4);
  });

  it.each(['"middle"', '1', 'true'])(
    'AC-10: page.marginaliaAlign: %s is refused with its path, message and line',
    (value) => {
      expect(errorOf('page:', `  marginaliaAlign: ${value}`)).toBe(
        `${ALIGN_MESSAGE} (line 4)`,
      );
    },
  );

  it('AC-10: null is unset, and a refused key makes the preset invalid (no value is guessed)', () => {
    expect(errorOf('page:', '  marginaliaPictureLines: null')).toBeNull();
    expect(errorOf('page:', '  marginaliaAlign: null')).toBeNull();
    const bad = parsePreset(
      note('page:', '  folios: true', '  marginaliaPictureLines: 11'),
    );
    expect(bad.ok).toBe(false);
  });

  it('AC-10: the Defaults take both keys, and refuse a bad one without a line', () => {
    const good = validateFields({
      page: {marginaliaPictureLines: 3, marginaliaAlign: 'centre'},
    });
    expect(good.ok && good.fields.page).toEqual({
      marginaliaPictureLines: 3,
      marginaliaAlign: 'center',
    });
    expect(validateFields({page: {marginaliaPictureLines: 11}})).toEqual({
      ok: false,
      error: {message: LINES_MESSAGE, line: null},
    });
    expect(validateFields({page: {marginaliaAlign: 'middle'}})).toEqual({
      ok: false,
      error: {message: ALIGN_MESSAGE, line: null},
    });
  });
});

describe('AC-10 the chain: preset, then Defaults, then built-in', () => {
  it('AC-10: the built-ins are 2 lines and beside', () => {
    expect(BUILTIN_DEFAULTS.page).toMatchObject({
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
    });
  });

  it('AC-10: a book that sets nothing gets 2 and beside, field by field', () => {
    const plain = effectiveSettings({fields: {}, lines: {}}, {}, () => false);
    expect(plain.ok && plain.settings.pageFurniture).toMatchObject({
      folios: true,
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
    });
  });

  it('AC-10: the preset beats the Defaults, the Defaults beat the built-in, each key on its own', () => {
    const parsed = parsePreset(note('page:', '  marginaliaPictureLines: 3'));
    if (!parsed.ok) throw new Error('valid');
    const result = effectiveSettings(
      parsed,
      {
        page: {marginaliaPictureLines: 5, marginaliaAlign: 'right'},
      } as never,
      () => false,
    );
    expect(result.ok && result.settings.pageFurniture).toMatchObject({
      marginaliaPictureLines: 3,
      marginaliaAlign: 'right',
    });
  });

  it('AC-10: "centre" arrives as "center" in the settings', () => {
    const parsed = parsePreset(note('page:', '  marginaliaAlign: centre'));
    if (!parsed.ok) throw new Error('valid');
    const result = effectiveSettings(parsed, {}, () => false);
    expect(result.ok && result.settings.pageFurniture).toMatchObject({
      marginaliaAlign: 'center',
    });
  });

  it('AC-10: like the other furniture, the two keys never reach the page geometry (SCAR-001)', () => {
    const merged = resolveFields(
      {page: {marginaliaPictureLines: 3}} as never,
      {page: {marginaliaAlign: 'left'}} as never,
    );
    for (const key of ['marginaliaPictureLines', 'marginaliaAlign'])
      expect(Object.keys(merged.page), key).not.toContain(key);
    expect(merged.pageFurniture).toMatchObject({
      marginaliaPictureLines: 3,
      marginaliaAlign: 'left',
    });
  });
});

/** The Typst of `source` with the page numbers on and the two settings. */
async function typOf(
  source: string,
  lines?: number,
  align?: 'beside' | 'left' | 'center' | 'centre' | 'right',
  folios = true,
): Promise<string> {
  const pageFurniture = furniture(lines, align, {folios});
  const {typ} = await run(source, {
    settings: {...SETTINGS, pageFurniture} as ConvertSettings,
  });
  return typ;
}
const PICTURE_BOOK = `# Harbour\n\n${mark('Watch ![](assets/map.png)')}\n\nText.\n\n## Pier\n\n${mark('![[map.png]] east')}\n\nText.`;

describe('AC-10 the Typst: marks as at 1.4.2, constants in the preamble only', () => {
  it('AC-10 control: the marks are the ones of AC-9, the picture is still a path', async () => {
    const typ = await typOf(PICTURE_BOOK, 3, 'right');
    expect(typ).toContain(
      '#metadata((line: 3, body: [Watch #o2t-marginalia-image("assets/map.png");])) <o2t-marginalia>',
    );
    expect(typ).toContain(
      '#metadata((line: 9, body: [#o2t-marginalia-image("assets/map.png"); east])) <o2t-marginalia>',
    );
  });

  it('AC-10: a different size or place changes lines of the preamble and none after it', async () => {
    const base = (await typOf(PICTURE_BOOK, 2, 'beside')).split('\n');
    // G4 follow-up (2026-12-22), owner decision A. Old: [2, 'right'] changed a
    // preamble line (the old row wrote `position`). New: the built-in's slots
    // for facing pages are the same for `beside` and `right` (AC-12: the
    // marginalia, then the number, in the right slot), so the text is the same
    // and so is the page; the case is `left` at 2 lines instead.
    for (const [lines, align] of [
      [3, 'beside'],
      [2, 'left'],
      [1.5, 'center'],
      [10, 'left'],
    ] as const) {
      const other = (await typOf(PICTURE_BOOK, lines, align)).split('\n');
      expect(other.length, `${lines} ${align}`).toBe(base.length);
      const changed = base.flatMap((line, i) => (line === other[i] ? [] : [i]));
      expect(
        changed.length,
        `${lines} ${align} changes the preamble`,
      ).toBeGreaterThan(0);
      // The body starts at the first heading or mark written for a section.
      const body = base.findIndex((l) =>
        /^(= |#metadata\(\(line: \d+, body:)/.test(l),
      );
      expect(body, 'the body is found').toBeGreaterThan(0);
      expect(Math.max(...changed), `${lines} ${align}`).toBeLessThan(body);
    }
  });

  it('AC-10: size and place differ between the two helpers texts, so the constants are written (not only read)', async () => {
    const two = await typOf(PICTURE_BOOK, 2, 'beside');
    const three = await typOf(PICTURE_BOOK, 3, 'beside');
    // G4 follow-up (2026-12-22), decision A. Old: `right` differs from
    // `beside`; new: it is the same text on facing pages (same slots, AC-12),
    // `left` is the one that differs.
    const right = await typOf(PICTURE_BOOK, 2, 'right');
    const left = await typOf(PICTURE_BOOK, 2, 'left');
    expect(three).not.toBe(two);
    expect(right).toBe(two);
    expect(left).not.toBe(two);
    expect(three).not.toBe(left);
  });

  it('AC-10 control: the default is the same text as 2 lines and beside, written out', async () => {
    expect(await typOf(PICTURE_BOOK)).toBe(
      await typOf(PICTURE_BOOK, 2, 'beside'),
    );
  });

  it('AC-10 control: "centre" writes the same Typst as "center"', async () => {
    expect(await typOf(PICTURE_BOOK, 2, 'centre')).toBe(
      await typOf(PICTURE_BOOK, 2, 'center'),
    );
  });

  it('AC-10 control: a book without declarations writes the same Typst whatever the two settings are', async () => {
    const source = '# Harbour\n\nText.\n\n## Pier\n\nText.';
    const plain = await typOf(source);
    expect(await typOf(source, 7, 'right')).toBe(plain);
    // Old: no row helper at all; new (decision A, G4 follow-up): the one row
    // helper draws the page number, and nothing of the marginalia is written.
    expect(plain).not.toContain('o2t-marginalia');
  });

  it('AC-10 control: with page numbers off nothing is written for the two settings', async () => {
    const off = await typOf(PICTURE_BOOK, undefined, undefined, false);
    expect(await typOf(PICTURE_BOOK, 7, 'center', false)).toBe(off);
    expect(off).not.toContain('o2t-marginalia-image(path)');
  });

  it('AC-10 control: every helper and label of the row is named for the template check (SCAR-011)', async () => {
    const typ = await typOf(PICTURE_BOOK, 3, 'center');
    const helpers = [...typ.matchAll(/^#let (o2t-[\w-]+)\(/gm)].map(
      (m) => m[1]!,
    );
    const labels = [...typ.matchAll(/<(o2t-marginalia[\w-]*)>/g)].map(
      (m) => m[1]!,
    );
    expect(helpers).toContain('o2t-marginalia-image');
    for (const name of [...helpers, ...labels])
      expect(PLUGIN_NAMES, name).toContain(name);
    // One definition of each (SCAR-017, SCAR-011).
    expect(typ.split('#let o2t-marginalia-image(')).toHaveLength(2);
    expect(typ.split('#let o2t-folio-row(')).toHaveLength(2);
  });
});

/** The `.ts` files under `dir`, with their text. */
function sources(dir: string): [string, string][] {
  return readdirSync(dir, {recursive: true})
    .map(String)
    .filter((name) => name.endsWith('.ts'))
    .map((name): [string, string] => [
      name,
      readFileSync(join(dir, name), 'utf8'),
    ]);
}

describe('AC-10 the one writer (SCAR-017)', () => {
  it('AC-10 control: only emit/marginalia.ts defines the picture and row helpers', () => {
    const writers = sources('src')
      .filter(([, text]) =>
        /#let o2t-marginalia-image\(|#let o2t-folio-row\(/.test(text),
      )
      .map(([name]) => name.split('\\').join('/'));
    // G4 follow-up (2026-12-22): the built-in's footer is drawn from its slots,
    // so the row drawing moved with it. Old: ['core/emit/marginalia.ts'] wrote
    // both helpers; new: the picture helper is still written there and the row
    // in the slots' drawing, each by one file.
    expect([...writers].sort()).toEqual([
      'core/emit/furniture-slots.ts',
      'core/emit/marginalia.ts',
    ]);
  });
});
