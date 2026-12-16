// RPG Publisher US-021 (#49, #80) AC-6, AC-7 — the preset field
// `callouts.<style>.marginIcon`: reading, refusing, the chain of the styles and
// the Typst. Placement: rpgp-us-021-callout-icons-pdf.test.ts.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {describe, expect, it} from 'vitest';
import {DEFAULT_FONTS, createFontCatalog} from '../../src/core/fonts';
import type {CalloutsSettings} from '../../src/core/markers';
import {parsePreset} from '../../src/core/presets';
import {effectiveSettings} from '../../src/core/presets/merge';
import {SETTINGS, run} from '../support/convert';

function parsed(...lines: string[]) {
  const result = parsePreset(
    ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n'),
  );
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result;
}
const typst = async (
  callouts?: CalloutsSettings,
  source = '> [!note] N\n> x',
) =>
  (await run(source, {settings: {...SETTINGS, ...(callouts && {callouts})}}))
    .typ;

describe('RPG Publisher US-021 AC-6 reading marginIcon', () => {
  it('AC-6: one glyph, also with a combining mark, and "none" are read', () => {
    const {fields, notices} = parsed(
      'callouts:',
      '  note: {marginIcon: ◆}',
      '  tip: {marginIcon: "✦́"}',
      '  bug: {marginIcon: none}',
      '  quote: {marginIcon: null}',
    );
    expect(fields.callouts).toEqual({
      note: {marginIcon: '◆'},
      tip: {marginIcon: '✦́'},
      bug: {marginIcon: 'none'},
      quote: {},
    });
    expect(notices).toEqual([]);
  });

  it.each(['two', '""', '5', 'true', '[◆]', '" "'])(
    'AC-7: marginIcon %s gives one warning with its line; the rest of the style is kept',
    (value) => {
      const preset = parsed(
        'callouts:',
        '  note:',
        '    inset: 4',
        `    marginIcon: ${value}`,
      );
      expect(preset.fields.callouts).toEqual({note: {inset: 4}});
      const effective = effectiveSettings(preset, {}, () => false);
      if (!effective.ok) throw new Error(effective.error.message);
      expect(effective.warnings).toHaveLength(1);
      expect(effective.warnings[0]).toMatchObject({
        line: 6,
        code: 'DECORATION_REFUSED',
      });
      expect(effective.warnings[0]?.message).toContain(
        'callouts.note.marginIcon',
      );
      expect(preset.notices).toHaveLength(1);
    },
  );
});

describe('RPG Publisher US-021 AC-6 the Typst', () => {
  it('AC-7: without a glyph in a used style the Typst is as before', async () => {
    const plain = await typst();
    expect(plain).not.toContain('o2t-callout-icon');
    expect(plain).not.toContain('margin-icon');
    expect(await typst({note: {marginIcon: 'none'}})).toBe(plain);
    expect(await typst({tip: {marginIcon: '◆'}})).toBe(plain);
  });

  it('AC-6: only the preamble changes, not the calls', async () => {
    const source = '> [!note] N\n> x\n\n> [!bug] B\n> y';
    const body = (text: string): string =>
      text.slice(text.indexOf('\n#callout('));
    const plain = await typst(undefined, source);
    const typ = await typst({note: {marginIcon: '"'}}, source);
    expect(typ).toContain('margin-icon: "\\""');
    expect(typ.match(/#let o2t-callout-icon\(/g)).toHaveLength(1);
    expect(body(typ)).toBe(body(plain));
  });

  it('AC-6: an alias, the default style and "none" follow the chain of the styles', async () => {
    const callouts = {
      default: {marginIcon: '◆'},
      tip: {marginIcon: '❖'},
      bug: {marginIcon: 'none'},
    };
    const typ = await typst(
      callouts,
      '> [!hint] a\n\n> [!note] b\n\n> [!bug] c\n\n> [!banana] d',
    );
    const icon = (name: string): string | undefined =>
      new RegExp(`^  "${name}": .*margin-icon: ("[^"]*"|none)\\)`, 'm').exec(
        typ,
      )?.[1];
    expect(['tip', 'note', 'bug', 'default'].map(icon)).toEqual([
      '"❖"',
      '"◆"',
      'none',
      '"◆"',
    ]);
  });

  it('AC-6: a glyph the font of the callout lacks warns once, one it has does not', async () => {
    const {warnings} = await run(
      '> [!note] a\n\n> [!tip] b\n\n> [!tip] c\n\n> [!bug] d',
      {
        settings: {
          ...SETTINGS,
          fonts: structuredClone(DEFAULT_FONTS),
          callouts: {
            note: {marginIcon: '◆'},
            tip: {marginIcon: '❦'},
            bug: {marginIcon: '◆', font: {family: 'Plain'}},
          },
        },
        fonts: createFontCatalog([
          {family: 'Libertinus Serif', coverage: [0, 128, 0x25c6 - 128, 1]},
          {family: 'Plain', coverage: [0, 128]},
        ]),
      },
    );
    expect(
      warnings
        .filter((w) => w.code === 'FONT_GLYPH_MISSING')
        .map((w) => w.message),
    ).toEqual([
      'Font "Plain" lacks the margin icon ◆ of callout bug',
      'Font "Libertinus Serif" lacks the margin icon ❦ of callout tip',
    ]);
  });
});
