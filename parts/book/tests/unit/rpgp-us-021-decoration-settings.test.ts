// RPG Publisher US-021 (#49, #75) AC-1, AC-7 — the preset group `decoration`:
// heading ornaments and rules by level, and the levels of the drop caps
// (drawn by #79). A value that cannot be used is left out, named with its
// line, and the preset stays valid. Placement in the PDF:
// rpgp-us-021-headings-pdf.test.ts.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {describe, expect, it} from 'vitest';
import {effectiveSettings} from '../../src/core/presets/merge';
import {parsePreset, type PresetFields} from '../../src/core/presets';
import {validateFields} from '../../src/core/presets/parse';
import {PLUGIN_NAMES} from '../../src/core/template';
import {detailRows} from '../../src/plugin/settings/details';
import {DEFAULT_FONTS, createFontCatalog} from '../../src/core/fonts';
import {SETTINGS, run} from '../support/convert';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

function parsed(...lines: string[]) {
  const result = parsePreset(note(...lines));
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result;
}

describe('RPG Publisher US-021 AC-1 the decoration group', () => {
  it('AC-1: two levels with different settings are read', () => {
    const {fields, notices} = parsed(
      'decoration:',
      '  headings:',
      '    1:',
      '      ornament: ◆',
      '      rule: true',
      '    3:',
      '      ornament: "❦"',
    );
    expect(fields.decoration).toEqual({
      headings: {1: {ornament: '◆', rule: true}, 3: {ornament: '❦'}},
    });
    expect(notices).toEqual([]);
  });

  it('AC-1: a glyph with a combining mark is one ornament; rule false and null set nothing to draw', () => {
    const {fields, notices} = parsed(
      'decoration:',
      '  headings:',
      '    2: {ornament: "✦́", rule: false}',
      '    4: {ornament: null}',
    );
    expect(fields.decoration?.headings?.[2]).toEqual({
      ornament: '✦́',
      rule: false,
    });
    expect(notices).toEqual([]);
  });

  it.each([
    ['dropCaps: true', [1]],
    ['dropCaps: {}', [1]],
    ['dropCaps: {levels: [1, 2]}', [1, 2]],
    ['dropCaps: {levels: [3, 2, 3]}', [2, 3]],
  ])('AC-5 settings: %s', (line, levels) => {
    const {fields, notices} = parsed('decoration:', `  ${line}`);
    expect(fields.decoration?.dropCaps).toEqual({levels});
    expect(notices).toEqual([]);
  });

  it('AC-5 settings: false leaves the drop caps off', () => {
    const {fields, notices} = parsed('decoration:', '  dropCaps: false');
    expect(fields.decoration?.dropCaps).toBeUndefined();
    expect(notices).toEqual([]);
  });

  it('AC-7: a preset note only; the Defaults ignore the group', () => {
    const result = validateFields({decoration: {dropCaps: true}});
    expect(result).toEqual({ok: true, fields: {}, notices: []});
  });
});

describe('RPG Publisher US-021 AC-7 values that cannot be used', () => {
  it.each([
    ['decoration: 4', 'decoration', 3],
    ['decoration: {headings: 4}', 'decoration.headings', 3],
    ['decoration: {headings: {0: {rule: true}}}', 'decoration.headings.0', 3],
    ['decoration: {headings: {7: {rule: true}}}', 'decoration.headings.7', 3],
    ['decoration: {headings: {h1: {rule: true}}}', 'decoration.headings.h1', 3],
    ['decoration: {headings: {1: ◆}}', 'decoration.headings.1', 3],
    [
      'decoration: {headings: {1: {ornament: ""}}}',
      'decoration.headings.1.ornament',
      3,
    ],
    [
      'decoration: {headings: {1: {ornament: "two"}}}',
      'decoration.headings.1.ornament',
      3,
    ],
    [
      'decoration: {headings: {1: {ornament: 5}}}',
      'decoration.headings.1.ornament',
      3,
    ],
    [
      'decoration: {headings: {1: {rule: "yes"}}}',
      'decoration.headings.1.rule',
      3,
    ],
    ['decoration: {dropCaps: 2}', 'decoration.dropCaps', 3],
    ['decoration: {dropCaps: {levels: 2}}', 'decoration.dropCaps.levels', 3],
    ['decoration: {dropCaps: {levels: []}}', 'decoration.dropCaps.levels', 3],
    [
      'decoration: {dropCaps: {levels: [1, 9]}}',
      'decoration.dropCaps.levels',
      3,
    ],
  ])('AC-7: %s gives one notice naming %s', (line, field, at) => {
    const result = parsed(line, 'highlightColor: "#000000"');
    expect(result.fields.highlightColor).toBe('#000000');
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]).toMatch(
      new RegExp(`^${field.replaceAll('.', '\\.')} .*\\(line ${at}\\)$`),
    );
  });

  it('AC-7: valid values beside an invalid one are kept, each problem with its own line', () => {
    const result = parsed(
      'decoration:',
      '  headings:',
      '    1:',
      '      ornament: long',
      '      rule: true',
      '    2: {ornament: ◆}',
      '  dropCaps:',
      '    levels: [2, 8]',
    );
    expect(result.fields.decoration).toEqual({
      headings: {1: {rule: true}, 2: {ornament: '◆'}},
      dropCaps: {levels: [2]},
    });
    expect(result.notices.map((n) => /\(line (\d+)\)$/.exec(n)?.[1])).toEqual([
      '6',
      '10',
    ]);
  });

  it('AC-7: the problems reach the export settings with their line', () => {
    const preset = parsed('decoration:', '  headings: {1: {ornament: long}}');
    const effective = effectiveSettings(preset, {}, () => false);
    if (!effective.ok) throw new Error(effective.error.message);
    expect(effective.warnings).toHaveLength(1);
    expect(effective.warnings[0]).toMatchObject({line: 4});
    expect(effective.warnings[0]?.message).toContain(
      'decoration.headings.1.ornament',
    );
  });

  it('AC-7: a preset without the group has no decoration key in its settings', () => {
    const effective = effectiveSettings(parsed(), {}, () => false);
    expect(effective.ok && 'decoration' in effective.settings).toBe(false);
  });

  it('US-021 (Book) AC-6: the preset window lists what the note sets', () => {
    const {fields} = parsed(
      'decoration:',
      '  headings: {2: {ornament: ◆, rule: true}}',
      '  dropCaps: true',
    );
    const rows = detailRows(fields, {}).filter((r) =>
      r.label.startsWith('decoration'),
    );
    expect(rows.map((r) => [r.label, r.own])).toEqual([
      ['decoration.headings.2', 'ornament: ◆, rule: true'],
      ['decoration.dropCaps.levels', '1'],
    ]);
  });
});

describe('RPG Publisher US-021 AC-1 the Typst', () => {
  const typst = async (decoration?: PresetFields['decoration']) =>
    (
      await run('# Harbour\n\nText.\n\n## Pier\n\nText.', {
        settings: {...SETTINGS, ...(decoration ? {decoration} : {})},
      })
    ).typ;

  it('AC-7: nothing to draw gives the Typst of an undecorated book', async () => {
    const plain = await typst();
    expect(plain).not.toContain('o2t-heading-decor');
    expect(await typst({})).toBe(plain);
    expect(await typst({headings: {}})).toBe(plain);
    expect(await typst({headings: {1: {rule: false}}})).toBe(plain);
  });

  it('AC-1: one helper and one rule per decorated level; the body is unchanged', async () => {
    const plain = await typst();
    const typ = await typst({
      headings: {1: {ornament: '"', rule: true}, 2: {rule: true}},
    });
    expect(typ.match(/#let o2t-heading-decor\(/g)).toHaveLength(1);
    expect(typ.match(/#show heading\.where\(level: \d\)/g)).toHaveLength(
      (plain.match(/#show heading\.where\(level: \d\)/g) ?? []).length + 2,
    );
    expect(typ).toContain('ornament: "\\""');
    const body = (text: string): string => text.slice(text.indexOf('\n= '));
    expect(body(typ)).toBe(body(plain));
    expect(PLUGIN_NAMES).toContain('o2t-heading-decor');
  });

  it('AC-1: an ornament the heading font lacks warns once, one it has does not', async () => {
    // Coverage as gap and length: ASCII, then ◆ alone.
    const catalog = createFontCatalog([
      {family: 'Libertinus Serif', coverage: [0, 128, 0x25c6 - 128, 1]},
    ]);
    const {warnings} = await run('# Harbour\n\nText.', {
      settings: {
        ...SETTINGS,
        fonts: structuredClone(DEFAULT_FONTS),
        decoration: {
          headings: {1: {ornament: '◆'}, 2: {ornament: '❦'}, 3: {ornament: '❦'}},
        },
      },
      fonts: catalog,
    });
    expect(
      warnings
        .filter((w) => w.code === 'FONT_GLYPH_MISSING')
        .map((w) => w.message),
    ).toEqual(['Font "Libertinus Serif" lacks the heading ornament ❦']);
  });
});
