// RPG Publisher US-021 (#49, #99) AC-8 — the callout margin picture: the preset
// fields `callouts.<style>.marginIcon` (now also a picture path) and
// `callouts.<style>.marginIconLines`, their refusals, the chain of the styles,
// the missing-picture warning, the copied file, and the controls that a
// character or `none` still gives the Typst it gave before. Placement and
// size in the PDF: rpgp-us-021-margin-picture-pdf.test.ts.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  convert,
  type ConvertResult,
  type ConvertSettings,
} from '../../src/core/convert';
import {DEFAULT_FONTS, createFontCatalog} from '../../src/core/fonts';
import {
  resolveCalloutStyle,
  type CalloutsSettings,
} from '../../src/core/markers';
import {parsePreset} from '../../src/core/presets';
import {effectiveSettings} from '../../src/core/presets/merge';
import {FakeIndex, NOTE_PATH, SETTINGS} from '../support/convert';

function parsed(...lines: string[]) {
  const result = parsePreset(
    ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n'),
  );
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result;
}

/** Styles as a preset note writes them; the new fields are not typed yet. */
const styles = (value: Record<string, unknown>): CalloutsSettings =>
  value as unknown as CalloutsSettings;

const ICONS = 'Layouting/Icons';
/** A folder whose first letter is in no ASCII-only font. */
const ELEMENTS = 'Éléments';
const FILES = [
  NOTE_PATH,
  `${ICONS}/quill.png`,
  `${ICONS}/fake.png`,
  `${ICONS}/Rune.PNG`,
  'Sample/icons/rune.svg',
  'Sample/assets/map.png',
  `${ELEMENTS}/quill.png`,
  'Other/quill-2.png',
];

/** Converts with callout styles; `fake.png` holds text, not a picture. */
function convertWith(
  source: string,
  callouts?: Record<string, unknown>,
  more: Partial<ConvertSettings> = {},
  catalog?: ReturnType<typeof createFontCatalog>,
): Promise<ConvertResult> {
  const index = new FakeIndex(FILES);
  index.images.set(`${ICONS}/fake.png`, new TextEncoder().encode('not a png'));
  return convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings: {
      ...SETTINGS,
      ...(callouts && {callouts: styles(callouts)}),
      ...more,
    },
    assets: index,
    ...(catalog && {fonts: catalog}),
  });
}

const sha = (text: string): string =>
  createHash('sha256').update(text).digest('hex');

/** The effective settings of a preset note, with the warnings it gave. */
function effective(...lines: string[]) {
  const preset = parsed(...lines);
  const result = effectiveSettings(preset, {}, () => false);
  if (!result.ok) throw new Error(result.error.message);
  return {preset, warnings: result.warnings};
}

/** A resolved style as a record, for the fields the types do not have yet. */
const resolved = (type: string, callouts: Record<string, unknown>) =>
  resolveCalloutStyle(type, styles(callouts)).style as unknown as Record<
    string,
    unknown
  >;

describe('RPG Publisher US-021 AC-8 reading marginIcon as a picture', () => {
  it.each([
    'Layout/Icons/rune.png',
    'Layout/Icons/RUNE.PNG',
    'Layout/Icons/Rune.Png',
    'Layout/Icons/rune.jpg',
    'Layout/Icons/rune.JPEG',
    'Layout/Icons/rune.jpeg',
    'Layout/Icons/rune.gif',
    'Layout/Icons/rune.webp',
    'Layout/Icons/rune.svg',
    'Layout/Icons/rune.SVG',
    'rune.png',
  ])('AC-8: the path "%s" is read as written, without a notice', (path) => {
    const {fields, notices} = parsed(
      'callouts:',
      '  note:',
      '    inset: 4',
      `    marginIcon: "${path}"`,
    );
    expect(fields.callouts).toEqual({note: {inset: 4, marginIcon: path}});
    expect(notices).toEqual([]);
    expect(
      effective('callouts:', `  note: {marginIcon: "${path}"}`).warnings,
    ).toEqual([]);
  });

  it('AC-8 (control): a character, a character with a combining mark and "none" are read as before', () => {
    const {fields, notices} = parsed(
      'callouts:',
      '  note: {marginIcon: ◆}',
      '  tip: {marginIcon: "✦́"}',
      '  bug: {marginIcon: none}',
    );
    expect(fields.callouts).toEqual({
      note: {marginIcon: '◆'},
      tip: {marginIcon: '✦́'},
      bug: {marginIcon: 'none'},
    });
    expect(notices).toEqual([]);
  });

  it.each(['"◆◆"', '"rune.bmp"', '"Layout/Icons"'])(
    'AC-8 (control): %s stays refused with DECORATION_REFUSED, its line and the style without a margin icon',
    (value) => {
      const {preset, warnings} = effective(
        'callouts:',
        '  note:',
        '    inset: 4',
        `    marginIcon: ${value}`,
      );
      expect(preset.fields.callouts).toEqual({note: {inset: 4}});
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatchObject({line: 6, code: 'DECORATION_REFUSED'});
      expect(warnings[0]?.message).toContain('callouts.note.marginIcon');
      expect(preset.notices).toHaveLength(1);
    },
  );

  it.each(['"rune.png.txt"', '"png"', '"Layout/Icons/rune.pn"'])(
    'AC-8 (control): the value %s does not end in a picture extension and stays refused',
    (value) => {
      const {preset, warnings} = effective(
        'callouts:',
        `  note: {marginIcon: ${value}}`,
      );
      expect(preset.fields.callouts).toEqual({note: {}});
      expect(warnings.map((w) => w.code)).toEqual(['DECORATION_REFUSED']);
    },
  );
});

describe('RPG Publisher US-021 AC-8 reading marginIconLines', () => {
  it.each([1, 1.5, 2.25, 3, 10])(
    'AC-8: %s is read as a number, at both ends and in the interior of 1 ≤ n ≤ 10',
    (lines) => {
      const {fields, notices} = parsed(
        'callouts:',
        '  note:',
        '    marginIcon: ◆',
        `    marginIconLines: ${lines}`,
      );
      expect(fields.callouts).toEqual({
        note: {marginIcon: '◆', marginIconLines: lines},
      });
      expect(notices).toEqual([]);
    },
  );

  it.each([
    '0',
    '0.01',
    '0.5',
    '0.99',
    '-1',
    '11',
    '10.5',
    '"big"',
    'true',
    '[3]',
    '""',
  ])(
    'AC-8: marginIconLines %s gives one DECORATION_REFUSED with its line; the rest of the style is kept',
    (value) => {
      const {preset, warnings} = effective(
        'callouts:',
        '  note:',
        '    inset: 4',
        '    marginIcon: ◆',
        `    marginIconLines: ${value}`,
      );
      expect(preset.fields.callouts).toEqual({
        note: {inset: 4, marginIcon: '◆'},
      });
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toMatchObject({line: 7, code: 'DECORATION_REFUSED'});
      expect(warnings[0]?.message).toContain('callouts.note.marginIconLines');
      expect(preset.notices).toHaveLength(1);
    },
  );

  it('AC-8: a null is unset, as for the other fields, and gives no warning', () => {
    const {preset, warnings} = effective(
      'callouts:',
      '  note: {marginIcon: ◆, marginIconLines: null}',
      '  tip: {marginIcon: ◆, marginIconLines: 3}',
    );
    expect(preset.fields.callouts).toEqual({
      note: {marginIcon: '◆'},
      tip: {marginIcon: '◆', marginIconLines: 3},
    });
    expect(warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-8 the chain of marginIconLines', () => {
  const callouts = {
    default: {marginIcon: 'Layout/Icons/rune.png', marginIconLines: 2},
    tip: {marginIconLines: 3},
    note: {marginIcon: 'Layout/Icons/other.png'},
  };

  it('AC-8: the style, an alias of it, the style without the field and the default style follow the chain, as the other fields', () => {
    expect(resolved('tip', callouts)['marginIconLines']).toBe(3);
    // `hint` is an alias of `tip` (US-016 AC-8).
    expect(resolved('hint', callouts)['marginIconLines']).toBe(3);
    const note = resolved('note', callouts);
    expect(note['marginIconLines']).toBe(2);
    expect(note['marginIcon']).toBe('Layout/Icons/other.png');
    expect(resolved('bug', callouts)['marginIconLines']).toBe(2);
    expect(resolved('banana', callouts)['marginIconLines']).toBe(2);
  });

  it('AC-8: without any marginIconLines in the chain a picture is one line high', () => {
    expect(
      resolved('note', {note: {marginIcon: 'Layout/Icons/rune.png'}})[
        'marginIconLines'
      ],
    ).toBe(1);
  });

  it.each(['0', '-1', '11', '"big"', 'true'])(
    'AC-8: a refused %s in the style gives its warning and the next value of the chain, here the default style’s',
    (value) => {
      const {preset, warnings} = effective(
        'callouts:',
        '  default: {marginIconLines: 2}',
        '  note: {marginIcon: ◆, marginIconLines: ' + `${value}}`,
      );
      expect(warnings.map((w) => [w.code, w.line])).toEqual([
        ['DECORATION_REFUSED', 5],
      ]);
      // The style's refused value is gone, so the chain goes on to the default
      // style's; the character is swapped for a picture only because the
      // lines are meant for one (the parser above is isolated from pictures).
      const fields = preset.fields.callouts as Record<
        string,
        Record<string, unknown>
      >;
      expect(fields['note']).toEqual({marginIcon: '◆'});
      const style = resolved('note', {
        ...fields,
        note: {...fields['note'], marginIcon: 'Layout/Icons/rune.png'},
      });
      expect(style['marginIconLines']).toBe(2);
    },
  );

  it('AC-8: a refused value with nothing else in the chain ends at the default 1', () => {
    const {preset} = effective(
      'callouts:',
      '  note: {marginIcon: ◆, marginIconLines: 0}',
    );
    // The refused value is gone; with a picture, what is left of the chain
    // gives the default 1 (the parser above is isolated from the picture).
    expect(preset.fields.callouts).toEqual({note: {marginIcon: '◆'}});
    expect(
      resolved('note', {note: {marginIcon: 'Layout/Icons/rune.png'}})[
        'marginIconLines'
      ],
    ).toBe(1);
  });
});

describe('RPG Publisher US-021 AC-8 controls: a character or none gives the Typst of before', () => {
  const SOURCE = '> [!note] N\n> x\n\n> [!tip] T\n> y';
  // Written from the Typst of the code before #99 (2026-12-19, 64 lines for
  // the character, 33 without). They change only by a decision of the owner.
  const BEFORE = {
    plain: '0e132ae9f105d6f18b3e0a395fab9a4ae0f873d56277c09628f9654496f535dc',
    character:
      '9d05a6fe4ba1e8be1d8f2aa00e3a5ed4f9961ca551a453709c32d3f9561de3a7',
  };

  it('AC-8 (control): no margin icon, "none" and a style that is not used give the Typst of before', async () => {
    expect(sha((await convertWith(SOURCE)).typ)).toBe(BEFORE.plain);
    expect(
      sha((await convertWith(SOURCE, {note: {marginIcon: 'none'}})).typ),
    ).toBe(BEFORE.plain);
    expect(
      sha(
        (
          await convertWith(SOURCE, {
            bug: {marginIcon: 'Layouting/Icons/quill.png'},
          })
        ).typ,
      ),
    ).toBe(BEFORE.plain);
  });

  it('AC-8 (control): a character gives the Typst of before, with or without marginIconLines, which has no effect on it', async () => {
    const typ = (await convertWith(SOURCE, {note: {marginIcon: '◆'}})).typ;
    expect(typ).toContain('margin-icon: "◆"');
    expect(sha(typ)).toBe(BEFORE.character);
    expect(
      sha(
        (
          await convertWith(SOURCE, {
            note: {marginIcon: '◆', marginIconLines: 3},
          })
        ).typ,
      ),
    ).toBe(BEFORE.character);
  });

  it('AC-8 (control): a character beside an icon picture does not change the picture’s handling', async () => {
    const {typ, assets, warnings} = await convertWith(SOURCE, {
      note: {marginIcon: '◆', icon: 'Sample/assets/map.png'},
    });
    expect(typ).toContain('margin-icon: "◆"');
    expect(assets).toEqual([
      {from: 'Sample/assets/map.png', to: 'assets/map.png'},
    ]);
    expect(warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-8 a picture that is found', () => {
  it('AC-8: is copied like an icon (outside the note folder: assets/_external) and its destination is written', async () => {
    const {typ, assets, warnings} = await convertWith('> [!note] N\n> x', {
      note: {marginIcon: `${ICONS}/quill.png`},
    });
    expect(assets).toEqual([
      {from: `${ICONS}/quill.png`, to: 'assets/_external/quill.png'},
    ]);
    expect(typ).toContain('"assets/_external/quill.png"');
    expect(typ).not.toContain(`${ICONS}/quill.png`);
    expect(warnings).toEqual([]);
  });

  it('AC-8: a path inside the note folder keeps its relative path, in any case of its extension', async () => {
    const {assets, warnings} = await convertWith(
      '> [!note] N\n\n> [!tip] T\n\n> [!bug] B',
      {
        note: {marginIcon: 'Sample/icons/rune.svg'},
        tip: {marginIcon: `${ICONS}/Rune.PNG`},
      },
    );
    expect(assets).toEqual([
      {from: 'Sample/icons/rune.svg', to: 'icons/rune.svg'},
      {from: `${ICONS}/Rune.PNG`, to: 'assets/_external/Rune.PNG'},
    ]);
    expect(warnings).toEqual([]);
  });

  it('AC-8: one file used as icon and as margin picture, by two styles and three boxes, is copied once', async () => {
    const {typ, assets, warnings} = await convertWith(
      '> [!note] a\n\n> [!tip] b\n\n> [!tip] c',
      {
        note: {icon: `${ICONS}/quill.png`},
        tip: {marginIcon: `${ICONS}/quill.png`},
      },
    );
    expect(assets).toEqual([
      {from: `${ICONS}/quill.png`, to: 'assets/_external/quill.png'},
    ]);
    // The icon's destination and the margin picture's, both written.
    expect(typ.match(/assets\/_external\/quill\.png/g)).toHaveLength(2);
    expect(warnings).toEqual([]);
  });

  it('AC-8: the picture of a style that is not used is neither copied nor warned about', async () => {
    const {assets, warnings} = await convertWith('> [!note] N', {
      tip: {marginIcon: `${ICONS}/quill.png`},
      bug: {marginIcon: `${ICONS}/nope.png`},
    });
    expect(assets).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('AC-8: the picture is not checked for a glyph in the font (the font has ASCII but not the É of the path)', async () => {
    const {warnings} = await convertWith(
      '> [!note] A\n> B',
      {note: {marginIcon: `${ELEMENTS}/quill.png`}},
      {fonts: structuredClone(DEFAULT_FONTS)},
      createFontCatalog([{family: 'Libertinus Serif', coverage: [0, 128]}]),
    );
    expect(warnings.map((w) => w.code)).not.toContain('FONT_GLYPH_MISSING');
    expect(warnings.filter((w) => w.code !== 'FONT_MISSING')).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-8 a picture that is missing', () => {
  it('AC-8: warns once per style with the style name only, and says "not found" or "is not an image"', async () => {
    const {typ, assets, warnings} = await convertWith(
      '> [!note] a\n\n> [!note] b\n\n> [!tip] c\n\n> [!bug] d',
      {
        note: {marginIcon: `${ICONS}/nope.png`},
        tip: {marginIcon: `${ICONS}/fake.png`},
        bug: {marginIcon: '◆'},
      },
    );
    expect(warnings).toEqual([
      {
        code: 'CALLOUT_MARGIN_ICON_MISSING',
        message: `Margin icon "${ICONS}/nope.png" of callout style "note" was not found; the box is drawn without it`,
        line: 0,
      },
      {
        code: 'CALLOUT_MARGIN_ICON_MISSING',
        message: `Margin icon "${ICONS}/fake.png" of callout style "tip" is not an image; the box is drawn without it`,
        line: 0,
      },
    ]);
    expect(assets).toEqual([]);
    expect(typ).not.toContain('nope.png');
    expect(typ).not.toContain('fake.png');
    // The character of the third style is still drawn.
    expect(typ).toContain('margin-icon: "◆"');
  });

  it('AC-8: gives no FONT_GLYPH_MISSING for the path, only the missing warning', async () => {
    const {warnings} = await convertWith(
      '> [!note] A\n> B',
      {note: {marginIcon: `${ELEMENTS}/nope.png`}},
      {fonts: structuredClone(DEFAULT_FONTS)},
      createFontCatalog([{family: 'Libertinus Serif', coverage: [0, 128]}]),
    );
    // Other families of the default fonts are not in this small catalog.
    expect(
      warnings.map((w) => w.code).filter((code) => code !== 'FONT_MISSING'),
    ).toEqual(['CALLOUT_MARGIN_ICON_MISSING']);
  });

  it('AC-8: a style that is missing as icon and as margin picture gives one warning of each kind', async () => {
    const {warnings} = await convertWith('> [!note] N\n\n> [!note] M', {
      note: {icon: `${ICONS}/nope.png`, marginIcon: `${ICONS}/nope2.png`},
    });
    expect(warnings.map((w) => w.code).sort()).toEqual([
      'CALLOUT_ICON_MISSING',
      'CALLOUT_MARGIN_ICON_MISSING',
    ]);
  });
});

/** The refusal messages of AC-8, word for word (owner, 2026-12-19; Q3). */
const MARGIN_ICON_REFUSED =
  'callouts.note.marginIcon must be one character, such as ◆, a picture (png, jpg, jpeg, gif, webp, svg) or "none"; it is not used';
const LINES_REFUSED =
  'callouts.note.marginIconLines must be a number from 1 to 10; it is not used';

describe('RPG Publisher US-021 AC-8 the wording of the refusals (Q3)', () => {
  it.each(['"◆◆"', '"rune.bmp"', '"Layout/Icons"', '"rune.png.txt"', 'true'])(
    'AC-8: marginIcon %s is refused with the words of AC-8: the picture extensions are named',
    (value) => {
      const {warnings} = effective(
        'callouts:',
        `  note: {inset: 4, marginIcon: ${value}}`,
      );
      expect(warnings.map((w) => [w.code, w.line, w.message])).toEqual([
        ['DECORATION_REFUSED', 4, MARGIN_ICON_REFUSED],
      ]);
      // The extensions as AC-8 lists them, in this order.
      expect(warnings[0]?.message).toContain('png, jpg, jpeg, gif, webp, svg');
    },
  );

  it.each(['0', '0.5', '-1', '11', '"big"', 'true', '"3"'])(
    'AC-8: marginIconLines %s is refused with "a number from 1 to 10", not with the old wording',
    (value) => {
      const {warnings} = effective(
        'callouts:',
        `  note: {marginIcon: ◆, marginIconLines: ${value}}`,
      );
      expect(warnings.map((w) => [w.code, w.line, w.message])).toEqual([
        ['DECORATION_REFUSED', 4, LINES_REFUSED],
      ]);
      expect(warnings[0]?.message).not.toContain('greater than 0');
    },
  );
});

describe('RPG Publisher US-021 AC-8 the forms a preset note writes (SCAR-009)', () => {
  it.each([
    [
      'unquoted',
      '  note:\n    marginIcon: Layout/Icons/rune.png',
      'Layout/Icons/rune.png',
    ],
    [
      'unquoted, with spaces',
      '  note:\n    marginIcon: Layout/Icons/Lantern Rune.png',
      'Layout/Icons/Lantern Rune.png',
    ],
    [
      'single-quoted',
      "  note:\n    marginIcon: 'Layout/Icons/rune.png'",
      'Layout/Icons/rune.png',
    ],
    [
      'with a trailing comment',
      '  note:\n    marginIcon: Layout/Icons/rune.png # the rune',
      'Layout/Icons/rune.png',
    ],
    [
      'with a # inside quotes',
      '  note:\n    marginIcon: "Layout/Icons/#1 rune.png"',
      'Layout/Icons/#1 rune.png',
    ],
    [
      'in flow style',
      '  note: {marginIcon: Layout/Icons/rune.png, marginIconLines: 3}',
      'Layout/Icons/rune.png',
    ],
  ])(
    'AC-8: a path %s is read as the path, without a warning',
    (_, form, path) => {
      const {preset, warnings} = effective('callouts:', ...form.split('\n'));
      const style = (
        preset.fields.callouts as Record<string, Record<string, unknown>>
      )['note']!;
      expect(style['marginIcon']).toBe(path);
      expect(warnings).toEqual([]);
    },
  );

  it('AC-8: a path with a trailing space does not end in an extension and is refused', () => {
    const {preset, warnings} = effective(
      'callouts:',
      '  note: {marginIcon: "Layout/Icons/rune.png "}',
    );
    expect(preset.fields.callouts).toEqual({note: {}});
    expect(warnings.map((w) => w.code)).toEqual(['DECORATION_REFUSED']);
  });

  it.each([
    ['3.0', 3],
    ['1e1', 10],
    ['+2', 2],
  ])(
    'AC-8: marginIconLines written as %s is the number %s',
    (written, value) => {
      const {preset, warnings} = effective(
        'callouts:',
        `  note: {marginIcon: ◆, marginIconLines: ${written}}`,
      );
      expect(preset.fields.callouts).toEqual({
        note: {marginIcon: '◆', marginIconLines: value},
      });
      expect(warnings).toEqual([]);
    },
  );

  it('AC-8: a number in quotes is text, not a number, and is refused (AC-8 does not state this case)', () => {
    const {preset, warnings} = effective(
      'callouts:',
      '  note: {marginIcon: ◆, marginIconLines: "3"}',
    );
    expect(preset.fields.callouts).toEqual({note: {marginIcon: '◆'}});
    expect(warnings.map((w) => w.code)).toEqual(['DECORATION_REFUSED']);
  });
});

describe('RPG Publisher US-021 AC-8 a path is read like the path of icon (SCAR-001, SCAR-033)', () => {
  /** What a style gives with `field` set to `value`: files and the kind of warnings. */
  async function given(field: 'icon' | 'marginIcon', value: string) {
    const {assets, warnings} = await convertWith('> [!note] N\n> x', {
      note: {[field]: value},
    });
    return {
      assets,
      warnings: warnings.map((w) =>
        w.message.replace(/^(Margin icon|Icon) /, ''),
      ),
      codes: warnings.map((w) => w.code),
    };
  }

  it.each([
    [
      'a path from the vault root with a leading /',
      '/Layouting/Icons/quill.png',
      true,
    ],
    ['a path with ../', '../Layouting/Icons/quill.png', false],
    ['a backslash path', 'Layouting\\Icons\\quill.png', false],
    ['a home path', '~/quill.png', false],
    ['a URL', 'https://example.org/quill.png', false],
    ['a name in the wrong case', 'layouting/icons/QUILL.png', false],
    [
      'a path as the note writes it, from its own folder',
      'assets/map.png',
      false,
    ],
    [
      'a decomposed (NFD) name of a composed (NFC) folder',
      `${ELEMENTS}/quill.png`.normalize('NFD'),
      true,
    ],
    ['a plain path', `${ICONS}/quill.png`, true],
  ])(
    'AC-8: %s is found or not as for icon (found: %s)',
    async (_, path, found) => {
      const icon = await given('icon', path);
      const margin = await given('marginIcon', path);
      expect(margin.assets).toEqual(icon.assets);
      expect(margin.warnings).toEqual(icon.warnings);
      expect(margin.assets.length > 0, path).toBe(found);
      expect(margin.codes).toEqual(
        found ? [] : ['CALLOUT_MARGIN_ICON_MISSING'],
      );
    },
  );

  it('AC-8: a margin picture and an icon with the same file name in two folders get two files', async () => {
    const both = async (iconPath: string, marginPath: string) =>
      (
        await convertWith('> [!note] N\n> x', {
          note: {icon: iconPath, marginIcon: marginPath},
        })
      ).assets;
    for (const assets of [
      await both(`${ICONS}/quill.png`, `${ELEMENTS}/quill.png`),
      await both(`${ELEMENTS}/quill.png`, `${ICONS}/quill.png`),
    ]) {
      expect(assets).toHaveLength(2);
      expect(new Set(assets.map((a) => a.to)).size).toBe(2);
      expect(new Set(assets.map((a) => a.from))).toEqual(
        new Set([`${ICONS}/quill.png`, `${ELEMENTS}/quill.png`]),
      );
    }
  });

  it('AC-8: a third file that is already called quill-2.png keeps three different destinations', async () => {
    const {assets, warnings} = await convertWith(
      '> [!note] a\n\n> [!tip] b\n\n> [!bug] c',
      {
        note: {marginIcon: `${ICONS}/quill.png`},
        tip: {icon: `${ELEMENTS}/quill.png`},
        bug: {marginIcon: 'Other/quill-2.png'},
      },
    );
    expect(warnings).toEqual([]);
    expect(assets).toHaveLength(3);
    expect(new Set(assets.map((a) => a.to)).size).toBe(3);
  });
});

describe('RPG Publisher US-021 AC-8 the registry of warning codes', () => {
  const text = readFileSync('docs/technical/warning-codes.md', 'utf8');
  const row = (code: string): string | undefined =>
    text.split('\n').find((l) => l.includes(`\`${code}\``));

  it('AC-8: CALLOUT_MARGIN_ICON_MISSING is listed as active for US-021 AC-8, once per used style, line 0', () => {
    expect(
      row('CALLOUT_MARGIN_ICON_MISSING'),
      'the registry row',
    ).toBeDefined();
    expect(row('CALLOUT_MARGIN_ICON_MISSING')).toMatch(
      /\| RPG Publisher US-021 AC-8 \|.*\| active \|$/,
    );
  });

  it('AC-8: the row of DECORATION_REFUSED names marginIconLines', () => {
    expect(row('DECORATION_REFUSED')).toContain('marginIconLines');
  });
});
