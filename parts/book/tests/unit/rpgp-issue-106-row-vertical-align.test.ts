// RPG Publisher US-021 (#49, #106) AC-11 — the vertical alignment of a picture
// in the folio row, the unit side: the helpers the PDF tests rely on against
// AC-11's own numbers (SCAR-028), the preset key `page.rowVerticalAlign`
// (accepted and refused values, message, line), the chain preset › Defaults ›
// built-in `bottom`, the collection of `MARGINALIA_PICTURE_SHRUNK` with the
// side that ran out, and the Typst text: the marks stay as at 1.4.2, the value
// lives in the preamble only, written by `marginalia.ts` alone (SCAR-017). The
// pages are measured in integration/rpgp-issue-106-row-*-pdf.test.ts. Red until
// #106 is implemented (G2, 2026-12-21); the controls (named so) pass today.
// Invented text only (SCAR-035).
//
// The interface the collection test assumes (not in AC-11; the code may name it
// otherwise and then these tests change with it): a fact of a compile is
// `{line, lines, side}` with `side` `'upper'` or `'lower'` (no `side` is the
// upper one, as for the facts of 1.4.3's #101), and the setting handed to
// `marginaliaPictureWarnings` carries `align`.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {marginaliaPictureWarnings} from '../../src/core/emit/marginalia';
import {
  BUILTIN_DEFAULTS,
  effectiveSettings,
  formatPresetError,
  parsePreset,
  resolveFields,
  validateFields,
} from '../../src/core/presets';
import {builtinValue, effectiveValue} from '../../src/core/presets/owner';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {run, SETTINGS} from '../support/convert';
import {
  BLEED_MM,
  capHeight,
  drawn,
  fitLines,
  furniture,
  lowerNoRoomText,
  lowerShrunkPattern,
  lowerShrunkText,
  marginFor,
  mark,
  maxHeight,
  pictureHeight,
  reach,
  roomD,
  roomE,
  tighterSide,
  writtenMm,
} from '../support/rpgp-issue-106';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');
function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}
const MESSAGE = 'page.rowVerticalAlign must be "top", "center" or "bottom"';

describe('AC-11 the helpers of the tests against the numbers of the story (controls, SCAR-028)', () => {
  const at = (n: number) => Number(n.toFixed(2));

  it('AC-11: D and E of the three geometries of the table (A5 print 25 mm, 16 mm, 25 mm without bleed)', () => {
    expect([25, 16].map((mm) => at(roomD(mm)))).toEqual([27.18, 19.53]);
    expect([at(roomE(25)), at(roomE(16)), at(roomE(25, 10, 0))]).toEqual([
      26.68, 8.82, 35.18,
    ]);
    expect(at(roomE(25, 12))).toBe(25.49);
  });

  it('AC-11: the tallest picture per alignment (`bottom` D, `top` E + cap, `center` the smaller of 2D − cap and 2E + cap)', () => {
    expect(at(capHeight())).toBe(5.92);
    const row = (mm: number, bleed = BLEED_MM) =>
      (['bottom', 'top', 'center'] as const).map((a) =>
        at(maxHeight(a, mm, 10, bleed)),
      );
    expect(row(25)).toEqual([27.18, 32.6, 48.44]);
    expect(row(16)).toEqual([19.53, 14.74, 23.56]);
    expect(row(25, 0)).toEqual([27.18, 41.1, 48.44]);
  });

  it('AC-11: the lines that fit, as the table says them (3 and 4 lines; the default 2 at 16 mm)', () => {
    const lines = (mm: number, bleed = BLEED_MM) =>
      (['bottom', 'top', 'center'] as const).map((a) =>
        fitLines(a, mm, 10, bleed),
      );
    // 4 lines (41.23 pt) at 25 mm: bottom 2.8, top 3.2, center fits (> 4).
    expect(lines(25).slice(0, 2)).toEqual([2.8, 3.2]);
    expect(pictureHeight(4)).toBeLessThan(maxHeight('center', 25));
    expect(pictureHeight(3)).toBeLessThan(maxHeight('top', 25));
    expect(lines(16)).toEqual([2.1, 1.7, 2.4]);
    expect(lines(25, 0)[1]).toBe(3.9);
    expect(pictureHeight(2)).toBeGreaterThan(maxHeight('top', 16));
    expect(pictureHeight(2)).toBeLessThan(maxHeight('center', 16));
    expect(pictureHeight(2)).toBeLessThan(maxHeight('bottom', 16));
    expect(drawn(4, 'top', 25)).toBeCloseTo(32.6, 1);
  });

  it('AC-11: where a picture stands: 2 and 3 lines at 10 pt (measured at G0)', () => {
    const r = (a: 'top' | 'center' | 'bottom', lines: number) => {
      const {above, below} = reach(a, pictureHeight(lines));
      return [at(above), at(below)];
    };
    expect(r('bottom', 2)).toEqual([17.69, 0]);
    expect(r('top', 2)).toEqual([5.92, 11.77]);
    expect(r('center', 2)).toEqual([11.81, 5.89]);
    expect(r('top', 3)).toEqual([5.92, 23.54]);
    expect(r('center', 3)).toEqual([17.69, 11.77]);
    // A 1-line picture is the cap height: the same place under all three.
    expect(r('top', 1)).toEqual(r('bottom', 1));
    expect(r('center', 1)).toEqual(r('bottom', 1));
  });

  it('AC-11: which side runs out under `center` (the lower at 16 mm, the upper at 25 mm), and the edge margins the helpers solve for', () => {
    expect(tighterSide('center', 16)).toBe('lower');
    expect(tighterSide('center', 25)).toBe('upper');
    for (const [align, side, target, bleed] of [
      ['top', 'lower', 17.69, 3],
      ['center', 'lower', 29.46, 3],
      ['center', 'upper', 29.46, 0],
    ] as const) {
      const mm = writtenMm(marginFor(align, target, side, 10, bleed));
      expect(maxHeight(align, mm, 10, bleed), `${align} ${side}`).toBeCloseTo(
        target,
        1,
      );
      expect(tighterSide(align, mm, 10, bleed), `${align} ${side}`).toBe(side);
    }
  });

  it('AC-11: the lower-side texts of the helpers are the story’s example, word for word', () => {
    expect(
      lowerShrunkPattern(4, 3.2, 'top').test(
        'The chapter marginalia picture is set to 4 lines (page.marginaliaPictureLines of preset "Book") but only 3.2 lines fit above the trim edge with page.rowVerticalAlign "top" (3 mm are kept clear for the cut); it is printed at 3.2 lines',
      ),
    ).toBe(true);
    expect(lowerShrunkText(4, 3.2, 'top', {kind: 'preset', name: 'Book'})).toBe(
      'The chapter marginalia picture is set to 4 lines (page.marginaliaPictureLines of preset "Book") but only 3.2 lines fit above the trim edge with page.rowVerticalAlign "top" (3 mm are kept clear for the cut); it is printed at 3.2 lines',
    );
    expect(lowerNoRoomText(4, 'top', {kind: 'builtin'})).toBe(
      'The chapter marginalia picture is set to 4 lines (built-in 2) but no room is left above the trim edge with page.rowVerticalAlign "top" (3 mm are kept clear for the cut); it is not printed (a larger bottom margin gives it room)',
    );
  });
});

describe('AC-11 the preset key page.rowVerticalAlign', () => {
  it.each([
    ['top', 'top'],
    ['center', 'center'],
    ['centre', 'center'],
    ['bottom', 'bottom'],
  ])(
    'AC-11: page.rowVerticalAlign: %s is read as %s, with its line',
    (value, stored) => {
      const result = parsePreset(note('page:', `  rowVerticalAlign: ${value}`));
      expect(result.ok, value).toBe(true);
      if (!result.ok) return;
      expect(result.fields.page).toEqual({rowVerticalAlign: stored});
      expect(result.lines['page.rowVerticalAlign']).toBe(4);
    },
  );

  it.each(['"middle"', '"baseline"', '1', 'true', '""', '"Top"', '[]'])(
    'AC-11: page.rowVerticalAlign: %s is refused with its path, message and line',
    (value) => {
      expect(errorOf('page:', `  rowVerticalAlign: ${value}`)).toBe(
        `${MESSAGE} (line 4)`,
      );
    },
  );

  it('AC-11: null is unset, a refused key makes the preset invalid (no value is guessed), and the key sits beside marginaliaAlign', () => {
    expect(errorOf('page:', '  rowVerticalAlign: null')).toBeNull();
    expect(
      parsePreset(
        note('page:', '  folios: true', '  rowVerticalAlign: "middle"'),
      ).ok,
    ).toBe(false);
    const both = parsePreset(
      note('page:', '  marginaliaAlign: left', '  rowVerticalAlign: top'),
    );
    expect(both.ok && both.fields.page).toEqual({
      marginaliaAlign: 'left',
      rowVerticalAlign: 'top',
    });
  });

  it('AC-11: the Defaults take the key, and refuse a bad one without a line', () => {
    const good = validateFields({page: {rowVerticalAlign: 'centre'}});
    expect(good.ok && good.fields.page).toEqual({rowVerticalAlign: 'center'});
    for (const value of ['middle', 'baseline', 1, true, '']) {
      expect(validateFields({page: {rowVerticalAlign: value}})).toEqual({
        ok: false,
        error: {message: MESSAGE, line: null},
      });
    }
  });
});

describe('AC-11 the chain: preset, then Defaults, then built-in `bottom`', () => {
  it('AC-11: the built-in is `bottom`, and the other keys of the row keep theirs', () => {
    expect(BUILTIN_DEFAULTS.page).toMatchObject({
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
      rowVerticalAlign: 'bottom',
    });
    expect(builtinValue(['page', 'rowVerticalAlign'])).toBe('bottom');
  });

  it('AC-11: a book that sets nothing gets `bottom`, beside the two keys of #101', () => {
    const plain = effectiveSettings({fields: {}, lines: {}}, {}, () => false);
    expect(plain.ok && plain.settings.pageFurniture).toMatchObject({
      folios: true,
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
      rowVerticalAlign: 'bottom',
    });
  });

  it('AC-11: the preset beats the Defaults, the Defaults beat the built-in', () => {
    const parsed = parsePreset(note('page:', '  rowVerticalAlign: top'));
    if (!parsed.ok) throw new Error('valid');
    const preset = effectiveSettings(
      parsed,
      {page: {rowVerticalAlign: 'center'}} as never,
      () => false,
    );
    expect(preset.ok && preset.settings.pageFurniture).toMatchObject({
      rowVerticalAlign: 'top',
    });
    const defaults = effectiveSettings(
      {fields: {}, lines: {}},
      {page: {rowVerticalAlign: 'center'}} as never,
      () => false,
    );
    expect(defaults.ok && defaults.settings.pageFurniture).toMatchObject({
      rowVerticalAlign: 'center',
    });
  });

  it('AC-11: "centre" arrives as "center" in the settings', () => {
    const parsed = parsePreset(note('page:', '  rowVerticalAlign: centre'));
    if (!parsed.ok) throw new Error('valid');
    const result = effectiveSettings(parsed, {}, () => false);
    expect(result.ok && result.settings.pageFurniture).toMatchObject({
      rowVerticalAlign: 'center',
    });
  });

  it('AC-11: the key never reaches the page geometry (SCAR-001), like the other furniture', () => {
    const merged = resolveFields(
      {page: {rowVerticalAlign: 'top'}} as never,
      {page: {marginaliaAlign: 'left'}} as never,
    );
    expect(Object.keys(merged.page)).not.toContain('rowVerticalAlign');
    expect(merged.pageFurniture).toMatchObject({
      rowVerticalAlign: 'top',
      marginaliaAlign: 'left',
    });
  });

  it('AC-11: one lookup for every screen: `builtinValue` and `effectiveValue` (SCAR-017)', () => {
    const path = ['page', 'rowVerticalAlign'];
    expect(effectiveValue({}, {}, path)).toBe('bottom');
    expect(effectiveValue({}, {page: {rowVerticalAlign: 'top'}}, path)).toBe(
      'top',
    );
    expect(
      effectiveValue(
        {page: {rowVerticalAlign: 'center'}},
        {page: {rowVerticalAlign: 'top'}},
        path,
      ),
    ).toBe('center');
  });
});

describe('AC-11 the collection of MARGINALIA_PICTURE_SHRUNK with the side that ran out', () => {
  const setting = (align: 'top' | 'center' | 'bottom' = 'top') =>
    ({
      lines: 4,
      source: {preset: 'Book'},
      align,
    }) as never;
  const facts = (...values: object[]): unknown[] => values;

  it('AC-11: a lower-side fact gives the lower-side text, with the lines rounded down and the line of the declaration', () => {
    const warnings = marginaliaPictureWarnings(
      facts({line: 7, lines: 3.2478, side: 'lower'}),
      setting('top'),
    );
    expect(warnings).toEqual([
      {
        line: 7,
        code: 'MARGINALIA_PICTURE_SHRUNK',
        message:
          'The chapter marginalia picture is set to 4 lines (page.marginaliaPictureLines of preset "Book") but only 3.2 lines fit above the trim edge with page.rowVerticalAlign "top" (3 mm are kept clear for the cut); it is printed at 3.2 lines',
      },
    ]);
  });

  it('AC-11: the lower side under `center` names `center`; the upper side keeps AC-10’s text, whatever the alignment', () => {
    const lower = marginaliaPictureWarnings(
      facts({line: 7, lines: 2.4, side: 'lower'}),
      setting('center'),
    );
    expect(lower[0]!.message).toContain('page.rowVerticalAlign "center"');
    const upper = marginaliaPictureWarnings(
      facts({line: 7, lines: 4.6, side: 'upper'}),
      setting('center'),
    );
    expect(upper[0]!.message).toBe(
      'The chapter marginalia picture is set to 4 lines (page.marginaliaPictureLines of preset "Book") but only 4.6 lines fit between the page number and the text; it is printed at 4.6 lines',
    );
  });

  it('AC-11: once per declaration, the page with the fewest lines names the side, no matter the order', () => {
    const values = facts(
      {line: 3, lines: 2.9, side: 'upper'},
      {line: 3, lines: 1.96, side: 'lower'},
      {line: 3, lines: 2.3, side: 'upper'},
      {line: 9, lines: 3.9, side: 'lower'},
    );
    for (const ordered of [values, [...values].reverse()]) {
      const warnings = marginaliaPictureWarnings(ordered, setting('top'));
      expect(warnings.map((w) => w.line).sort()).toEqual([3, 9]);
      const first = warnings.find((w) => w.line === 3)!;
      expect(first.message).toContain('only 1.9 lines fit above the trim edge');
      expect(first.message).toContain('page.rowVerticalAlign "top"');
      expect(warnings.find((w) => w.line === 9)!.message).toContain(
        'only 3.9 lines fit above the trim edge',
      );
    }
  });

  it.each([
    [
      'preset',
      {preset: 'Book'},
      'page.marginaliaPictureLines of preset "Book"',
    ],
    ['defaults', 'defaults', 'page.marginaliaPictureLines in the Defaults'],
    ['built-in', 'built-in', 'built-in 4'],
  ] as const)(
    'AC-11: the three source forms of the lines value in the lower-side text (%s)',
    (_, source, text) => {
      const [warning] = marginaliaPictureWarnings(
        facts({line: 1, lines: 3.2, side: 'lower'}),
        {lines: 4, source, align: 'top'} as never,
      );
      expect(warning!.message).toBe(
        `The chapter marginalia picture is set to 4 lines (${text}) but only 3.2 lines fit above the trim edge with page.rowVerticalAlign "top" (3 mm are kept clear for the cut); it is printed at 3.2 lines`,
      );
    },
  );

  it('AC-11: no room under 1 pt (lines 0) on the lower side: the whole text of AC-11, in the three source forms', () => {
    for (const [source, text] of [
      [{preset: 'Book'}, 'page.marginaliaPictureLines of preset "Book"'],
      ['defaults', 'page.marginaliaPictureLines in the Defaults'],
      ['built-in', 'built-in 4'],
    ] as const) {
      const [warning] = marginaliaPictureWarnings(
        facts({line: 5, lines: 0, side: 'lower'}),
        {lines: 4, source, align: 'center'} as never,
      );
      expect(warning!.message).toBe(
        `The chapter marginalia picture is set to 4 lines (${text}) but no room is left above the trim edge with page.rowVerticalAlign "center" (3 mm are kept clear for the cut); it is not printed (a larger bottom margin gives it room)`,
      );
    }
  });

  it('AC-11 control (SCAR-027): a fact without a side is the upper one: AC-10’s texts are unchanged', () => {
    const [shrunk] = marginaliaPictureWarnings(facts({line: 3, lines: 2.84}), {
      lines: 3,
      source: {preset: 'Book'},
    });
    expect(shrunk!.message).toBe(
      'The chapter marginalia picture is set to 3 lines (page.marginaliaPictureLines of preset "Book") but only 2.8 lines fit between the page number and the text; it is printed at 2.8 lines',
    );
    const [none] = marginaliaPictureWarnings(facts({line: 3, lines: 0}), {
      lines: 2,
      source: 'built-in',
    });
    expect(none!.message).toBe(
      'The chapter marginalia picture is set to 2 lines (built-in 2) but no room is left between the page number and the text; it is not printed (a larger bottom margin gives it room)',
    );
  });

  it('AC-11 control: malformed facts are ignored, as in AC-10', () => {
    expect(
      marginaliaPictureWarnings(
        [
          {line: 0, lines: 1},
          {line: 1.5, lines: 1},
          {line: 2, lines: -1},
          null,
        ],
        setting(),
      ),
    ).toEqual([]);
  });
});

/** The Typst of `source` with the page numbers on and the three settings. */
async function typOf(
  source: string,
  rowAlign?: 'top' | 'center' | 'centre' | 'bottom',
  lines?: number,
  folios = true,
): Promise<string> {
  const pageFurniture = furniture(lines, rowAlign, {folios});
  const {typ} = await run(source, {
    settings: {...SETTINGS, pageFurniture} as ConvertSettings,
  });
  return typ;
}
const PICTURE_BOOK = `# Harbour\n\n${mark('Watch ![](assets/map.png)')}\n\nText.\n\n## Pier\n\n${mark('![[map.png]] east')}\n\nText.`;
/** Where the body of the Typst starts: the first heading or the first mark. */
const bodyStart = (lines: string[]): number =>
  lines.findIndex((l) => /^(= |#metadata\(\(line: \d+, body:)/.test(l));

describe('AC-11 the Typst: marks as at 1.4.2, the value in the preamble only', () => {
  it('AC-11 control: the marks are those of AC-9, the picture is still a path', async () => {
    const typ = await typOf(PICTURE_BOOK, 'top', 3);
    expect(typ).toContain(
      '#metadata((line: 3, body: [Watch #o2t-marginalia-image("assets/map.png");])) <o2t-marginalia>',
    );
    expect(typ).toContain(
      '#metadata((line: 9, body: [#o2t-marginalia-image("assets/map.png"); east])) <o2t-marginalia>',
    );
  });

  it.each(['top', 'center'] as const)(
    'AC-11: %s changes the preamble against `bottom` and nothing after it (the text from the first heading or mark on is the same)',
    async (align) => {
      const base = (await typOf(PICTURE_BOOK, 'bottom')).split('\n');
      const other = (await typOf(PICTURE_BOOK, align)).split('\n');
      const start = bodyStart(base);
      const otherStart = bodyStart(other);
      expect(start, 'the body is found').toBeGreaterThan(0);
      expect(otherStart, 'the body is found').toBeGreaterThan(0);
      // AC-11 asks for "a constant in the preamble": how many lines it takes is open.
      expect(other.slice(otherStart), 'the body').toEqual(base.slice(start));
      expect(other.slice(0, otherStart), 'the preamble differs').not.toEqual(
        base.slice(0, start),
      );
    },
  );

  it('AC-11: the three values write three different texts (the constant is written, not only read)', async () => {
    const texts = await Promise.all(
      (['top', 'center', 'bottom'] as const).map((a) => typOf(PICTURE_BOOK, a)),
    );
    expect(new Set(texts).size).toBe(3);
  });

  it('AC-11 control: nothing set writes the same Typst as `bottom` set', async () => {
    expect(await typOf(PICTURE_BOOK)).toBe(await typOf(PICTURE_BOOK, 'bottom'));
  });

  it('AC-11: "centre" writes the same Typst as "center"', async () => {
    expect(await typOf(PICTURE_BOOK, 'centre')).toBe(
      await typOf(PICTURE_BOOK, 'center'),
    );
    expect(await typOf(PICTURE_BOOK, 'center')).not.toBe(
      await typOf(PICTURE_BOOK, 'bottom'),
    );
  });

  it('AC-11 control: a book without declarations writes the same Typst whatever the key is', async () => {
    const source = '# Harbour\n\nText.\n\n## Pier\n\nText.';
    const plain = await typOf(source);
    expect(await typOf(source, 'top')).toBe(plain);
    expect(await typOf(source, 'center', 7)).toBe(plain);
  });

  it('AC-11 control: with page numbers off nothing is written for the key', async () => {
    const off = await typOf(PICTURE_BOOK, undefined, undefined, false);
    expect(await typOf(PICTURE_BOOK, 'top', 7, false)).toBe(off);
  });

  it('AC-11 control: every helper and label of the row is named for the template check, one definition each (SCAR-011, SCAR-017)', async () => {
    const typ = await typOf(PICTURE_BOOK, 'top', 3);
    const helpers = [...typ.matchAll(/^#let (o2t-[\w-]+)\(/gm)].map(
      (m) => m[1]!,
    );
    const labels = [...typ.matchAll(/<(o2t-marginalia[\w-]*)>/g)].map(
      (m) => m[1]!,
    );
    for (const name of [...helpers, ...labels])
      expect(PLUGIN_NAMES, name).toContain(name);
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

describe('AC-11 the one writer (SCAR-017)', () => {
  it('AC-11: only emit/marginalia.ts draws the picture of the row, and it reads `rowVerticalAlign`', () => {
    const files = sources('src');
    const writers = files
      .filter(([, text]) => /#let o2t-folio-row\(/.test(text))
      .map(([name]) => name.split('\\').join('/'));
    // G4 follow-up (2026-12-22): the built-in's footer is drawn from its slots,
    // so the row drawing and the reading of `rowVerticalAlign` moved with it.
    // Old: ['core/emit/marginalia.ts'] for both; new: the slots' drawing.
    expect(writers).toEqual(['core/emit/furniture-slots.ts']);
    const reads = files
      .filter(([, text]) => /rowVerticalAlign/.test(text))
      .map(([name]) => name.split('\\').join('/'));
    expect(reads).toContain('core/emit/furniture-slots.ts');
  });
});
