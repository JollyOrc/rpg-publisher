// RPG Publisher US-018 (#40) AC-4 — the column gap: the preset key
// `page.columnGap` (mm, default 5), its refusals, the narrowest column
// (D3, 20 mm) through the page setup, and the Page settings row beside
// Gutter. D6 (owner, 2026-12-15): a refused gap does not make the preset
// invalid; it falls back to the Defaults' gap (5 mm when that is unusable
// too) with a warning that names the line. The column widths in the PDF: rpgp-us-018-columns-pdf.test.ts.
// SCAR-019: the default, both ends of the range and a middle value.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
// Red until the code (G2, 2026-12-15); new fields are read by their
// expected names.
import {describe, expect, it} from 'vitest';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import {effectiveSettings} from '../../src/core/presets/merge';
import {shownValue} from '../../src/core/presets/owner';
import {parsePreset, type PresetFields} from '../../src/core/presets';
import {BUILTIN_DEFAULTS} from '../../src/core/presets/schema';
import {DEFAULT_ROWS} from '../../src/plugin/settings/row-data';
import {STRINGS} from '../../src/plugin/strings';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

function ok(text: string): {
  fields: PresetFields;
  lines: Record<string, number>;
} {
  const result = parsePreset(text);
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result as unknown as {
    fields: PresetFields;
    lines: Record<string, number>;
  };
}

const A5 = BUILTIN_PAGE_PRESETS['A5 print'];

describe('RPG Publisher US-018 AC-4 the preset key', () => {
  it('AC-4: page.columnGap 8 is read', () => {
    const {fields} = ok(note('page:', '  columnGap: 8'));
    expect((fields.page as Record<string, unknown>).columnGap).toBe(8);
  });

  it('AC-4: 0 is valid (columns touch)', () => {
    const {fields} = ok(note('page:', '  columnGap: 0'));
    expect((fields.page as Record<string, unknown>).columnGap).toBe(0);
  });

  for (const value of ['-1', 'wide', '"5"']) {
    it(`D6: ${value} leaves the preset valid`, () => {
      expect(parsePreset(note('page:', `  columnGap: ${value}`)).ok).toBe(true);
    });
  }

  it('AC-4: the built-in default is 5 mm', () => {
    expect((BUILTIN_DEFAULTS.page as Record<string, unknown>).columnGap).toBe(
      5,
    );
  });
});

describe('RPG Publisher US-018 AC-4, D3 the narrowest column (page setup)', () => {
  // A5 print: 113.0 mm of text, so a gap g leaves (113 − g) / 2 per column.
  for (const [gap, column] of [
    [0, 56.5],
    [5, 54],
    [8, 52.5],
    [73, 20],
  ] as const) {
    it(`AC-4: gap ${gap} mm is accepted: columns of ${column} mm`, () => {
      const result = resolvePageSetup({...A5, columnGap: gap} as typeof A5);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect((result.value as unknown as {columnGap: number}).columnGap).toBe(
        gap,
      );
    });
  }

  it('AC-4: no gap given → 5 mm in the geometry', () => {
    const result = resolvePageSetup(A5);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect((result.value as unknown as {columnGap: number}).columnGap).toBe(5);
  });

  it("D3: gap 74 mm leaves 19.5 mm columns: refused with field 'columnGap'", () => {
    const result = resolvePageSetup({...A5, columnGap: 74} as typeof A5);
    expect(result).toEqual({
      ok: false,
      errors: [
        {
          field: 'columnGap',
          message: 'Columns would be only 19.5 mm wide (minimum 20 mm)',
        },
      ],
    });
  });

  const preset = (gap: string) =>
    ok(
      [
        '---', // 1
        'schemaVersion: 1', // 2
        'page:', // 3
        '  trimSize: A5', // 4
        `  columnGap: ${gap}`, // 5
        '---', // 6
      ].join('\n'),
    );
  type Effective = {
    ok: boolean;
    settings?: {page: {columnGap?: number}};
    warnings?: {message: string; line: number | null}[];
  };
  const effective = (gap: string, defaults: Record<string, unknown> = {}) =>
    effectiveSettings(
      preset(gap),
      defaults,
      () => false,
    ) as unknown as Effective;

  it('D6: gap 74 → the preset stays valid, the built-in 5 mm is used, a warning names line 5', () => {
    const result = effective('74');
    expect(result.ok).toBe(true);
    expect(result.settings?.page.columnGap).toBe(5);
    expect(result.warnings).toEqual([
      {
        message:
          'Columns would be only 19.5 mm wide (minimum 20 mm); the default 5 mm is used',
        line: 5,
      },
    ]);
  });

  it("D6: gap -1 with a Defaults gap of 6 → the Defaults' 6 mm is used", () => {
    const result = effective('-1', {page: {columnGap: 6}});
    expect(result.ok).toBe(true);
    expect(result.settings?.page.columnGap).toBe(6);
    expect(result.warnings).toEqual([
      {
        message:
          'page.columnGap must be a number of at least 0; the default 6 mm is used',
        line: 5,
      },
    ]);
  });

  it("D6: text as the gap, the Defaults' gap 74 unusable too → 5 mm", () => {
    const result = effective('wide', {page: {columnGap: 74}});
    expect(result.ok).toBe(true);
    expect(result.settings?.page.columnGap).toBe(5);
    expect(result.warnings).toEqual([
      {
        message:
          'page.columnGap must be a number of at least 0; the default 5 mm is used',
        line: 5,
      },
    ]);
  });

  it('D6: a valid gap gives no warning', () => {
    const result = effective('8');
    expect(result.ok).toBe(true);
    expect(result.settings?.page.columnGap).toBe(8);
    expect(result.warnings ?? []).toEqual([]);
  });
});

describe('RPG Publisher US-018 AC-4 the Page settings row', () => {
  it("AC-4: a number row 'Column gap (mm)' for page.columnGap stands right after Gutter", () => {
    const paths = DEFAULT_ROWS.map((row) => row.path.join('.'));
    const gutter = paths.indexOf('page.gutter');
    expect(gutter).toBeGreaterThan(-1);
    expect(paths[gutter + 1]).toBe('page.columnGap');
    const row = DEFAULT_ROWS[gutter + 1];
    expect(row?.kind).toBe('number');
    expect(row?.label).toBe('Column gap (mm)');
    expect(
      (STRINGS.labels as unknown as Record<string, unknown>).columnGap,
    ).toBe('Column gap (mm)');
  });

  it("AC-4 (SCAR-016): the row shows the preset's value when the preset sets it, else the Defaults'", () => {
    const preset = {page: {columnGap: 8}};
    expect(
      shownValue(preset, {page: {columnGap: 6}}, ['page', 'columnGap']),
    ).toBe(8);
    expect(shownValue({}, {page: {columnGap: 6}}, ['page', 'columnGap'])).toBe(
      6,
    );
  });
});
