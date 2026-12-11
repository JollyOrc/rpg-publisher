// US-008 AC-1, AC-4, AC-8 — the new keys of `entries.statblock` in a preset
// note: `skillsLabel`, `rows`, `blocks`, `order`; the fields read back and
// every message of the story's table, each at its line (SCAR-019: the valid
// ends, and a preset without the new keys unchanged).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11).
import {describe, expect, it} from 'vitest';
import {formatPresetError, parsePreset} from '../../src/core/presets';
import {MESSAGES, WITCH_PRESET_LINES} from '../support/rpgp-us-008';

/** A preset note: `schemaVersion: 1` on line 2, `lines` from line 3. */
const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

/** The first error of a preset note, formatted; null when it is valid. */
function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}

/** The statblock lines under `entries:` / `statblock:` (lines 3 and 4). */
const sb = (...lines: string[]): string[] => [
  'entries:',
  '  statblock:',
  ...lines.map((l) => `    ${l}`),
];

/** The line in the note of the first of `lines` that starts with `start`. */
function lineOf(lines: readonly string[], start: string): number {
  const i = lines.findIndex((l) => l.trimStart().startsWith(start));
  if (i < 0) throw new Error(`no line starts with ${start}`);
  return 3 + i;
}

const STATS = 'stats: [{key: ac, label: AC}, {key: hp, label: HP}]';
const ROW_OK = ['rows:', '  - name: abilities', '    fields: [{key: str, label: STR}]'];

describe('US-008 AC-1 to AC-5 the new keys are read', () => {
  it('US-008 AC-5: the story preset is valid and its fields come back', () => {
    const result = parsePreset(note(...WITCH_PRESET_LINES));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const entries = (result.fields as Record<string, unknown>)['entries'] as {
      statblock: Record<string, unknown>;
    };
    const s = entries.statblock as unknown as {
      skillsLabel: string;
      rows: {name: string; table?: boolean; fields: {key: string; label: string}[]}[];
      blocks: {key: string; label: string}[];
      order?: string[];
    };
    expect(s.skillsLabel).toBe('Special');
    expect(s.rows.map((r) => r.name)).toEqual(['abilities', 'defence']);
    expect(s.rows[0]?.table).toBe(true);
    expect(s.rows[0]?.fields.map((f) => `${f.key}=${f.label}`)).toEqual([
      'str=STR',
      'dex=DEX',
      'con=CON',
      'int=INT',
      'wis=WIS',
      'cha=CHA',
    ]);
    expect(s.rows[1]?.table ?? false).toBe(false);
    expect(s.rows[1]?.fields).toEqual([{key: 'saves', label: 'Saves'}]);
    expect(s.blocks).toEqual([{key: 'spells', label: 'Spellcasting'}]);
    expect(s.order).toBeUndefined();
  });

  it('US-008 AC-4: the story preset with the story order is valid and the order comes back', () => {
    const lines = [
      ...WITCH_PRESET_LINES,
      '    order: [abilities, boxes, attributes, defence, attacks, skills, spells]',
    ];
    const result = parsePreset(note(...lines));
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const entries = (result.fields as Record<string, unknown>)['entries'] as {
      statblock: {order?: string[]};
    };
    expect(entries.statblock.order).toEqual([
      'abilities',
      'boxes',
      'attributes',
      'defence',
      'attacks',
      'skills',
      'spells',
    ]);
  });

  it('US-008 AC-4 (SCAR-019): a valid partial order, a full order, and a preset without the new keys', () => {
    const base = [...sb(STATS, 'boxes: hp', ...ROW_OK)];
    expect(errorOf(...base, '    order: [abilities]')).toBeNull();
    expect(errorOf(...base, '    order: [abilities, boxes, attributes]')).toBeNull();
    expect(
      errorOf(
        ...base,
        '    order: [boxes, track, attributes, traits, abilities, attacks, skills, tags]',
      ),
    ).toBeNull();
    // Names are not case-sensitive elsewhere in the group; the story names
    // the parts in lower case, so only those are pinned.
    const old = parsePreset(note(...sb(STATS, 'boxes: hp')));
    expect(old.ok, JSON.stringify(old)).toBe(true);
    if (!old.ok) return;
    const s = (
      (old.fields as Record<string, unknown>)['entries'] as {
        statblock: Record<string, unknown>;
      }
    ).statblock;
    expect(s).toEqual({
      stats: [
        {key: 'ac', label: 'AC'},
        {key: 'hp', label: 'HP'},
      ],
      boxes: 'hp',
    });
  });
});

describe('US-008 AC-8 the messages of the story', () => {
  it('US-008 AC-1: skillsLabel 3, empty and blank are refused at its line', () => {
    for (const value of ['3', '""', '"   "']) {
      const lines = sb(STATS, `skillsLabel: ${value}`);
      expect(errorOf(...lines), value).toBe(
        `${MESSAGES.skillsLabel} (line ${lineOf(lines, 'skillsLabel')})`,
      );
    }
    expect(errorOf(...sb(STATS, 'skillsLabel: Special'))).toBeNull();
  });

  it('US-008 AC-8: rows not a list', () => {
    const lines = sb(STATS, 'rows: abilities');
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.rowsList} (line ${lineOf(lines, 'rows')})`,
    );
  });

  it('US-008 AC-8: a row without a name or without fields is refused', () => {
    expect(
      errorOf(...sb(STATS, 'rows:', '  - fields: [{key: str, label: STR}]')),
    ).not.toBeNull();
    expect(errorOf(...sb(STATS, 'rows:', '  - name: abilities'))).not.toBeNull();
  });

  it("US-008 AC-8: a row's fields not a list of {key, label}", () => {
    for (const fields of ['fields: STR', 'fields: [{key: str}]', 'fields: [STR]']) {
      const lines = sb(STATS, 'rows:', '  - name: abilities', `    ${fields}`);
      expect(errorOf(...lines), fields).toBe(
        `${MESSAGES.rowFields('abilities')} (line ${lineOf(lines, 'fields')})`,
      );
    }
  });

  it('US-008 AC-8: table not true or false', () => {
    const lines = sb(
      STATS,
      'rows:',
      '  - name: abilities',
      '    table: yes please',
      '    fields: [{key: str, label: STR}]',
    );
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.rowTable('abilities')} (line ${lineOf(lines, 'table')})`,
    );
    for (const ok of ['true', 'false']) {
      expect(
        errorOf(
          ...sb(
            STATS,
            'rows:',
            '  - name: abilities',
            `    table: ${ok}`,
            '    fields: [{key: str, label: STR}]',
          ),
        ),
        ok,
      ).toBeNull();
    }
  });

  it('US-008 AC-8: blocks not a list of {key, label}', () => {
    for (const blocks of ['blocks: spells', 'blocks: [{key: spells}]']) {
      const lines = sb(STATS, blocks);
      expect(errorOf(...lines), blocks).toBe(
        `${MESSAGES.blocksList} (line ${lineOf(lines, 'blocks')})`,
      );
    }
  });

  it('US-008 AC-8: a row named skills (or another built-in part) is taken', () => {
    for (const name of ['skills', 'band', 'boxes', 'track', 'attributes', 'traits', 'attacks', 'tags']) {
      const lines = sb(
        STATS,
        'rows:',
        `  - name: ${name}`,
        '    fields: [{key: str, label: STR}]',
      );
      expect(errorOf(...lines), name).toBe(
        `${MESSAGES.taken('rows', name)} (line ${lineOf(lines, 'rows')})`,
      );
    }
  });

  it('US-008 AC-8: a block keyed attacks is taken', () => {
    const lines = sb(STATS, 'blocks:', '  - {key: attacks, label: Attacks}');
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.taken('blocks', 'attacks')} (line ${lineOf(lines, 'blocks')})`,
    );
  });

  it('US-008 AC-8 (SCAR-011): two rows with one name are taken', () => {
    const lines = sb(
      STATS,
      'rows:',
      '  - name: defence',
      '    fields: [{key: saves, label: Saves}]',
      '  - name: defence',
      '    fields: [{key: armour, label: Armour}]',
    );
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.taken('rows', 'defence')} (line ${lineOf(lines, 'rows')})`,
    );
  });

  it('US-008 AC-8: a key used twice (a row and traits; a row and stats; a block and stats; two rows; boxes)', () => {
    const cases: {lines: string[]; key: string}[] = [
      {
        lines: sb(
          STATS,
          'traits: [{key: saves, label: Saves}]',
          'rows:',
          '  - name: defence',
          '    fields: [{key: saves, label: Saves}]',
        ),
        key: 'saves',
      },
      {
        lines: sb(
          STATS,
          'rows:',
          '  - name: defence',
          '    fields: [{key: ac, label: Armour}]',
        ),
        key: 'ac',
      },
      {lines: sb(STATS, 'blocks:', '  - {key: ac, label: Armour}'), key: 'ac'},
      {
        lines: sb(
          STATS,
          'rows:',
          '  - name: one',
          '    fields: [{key: saves, label: Saves}]',
          '  - name: two',
          '    fields: [{key: saves, label: Saves}]',
        ),
        key: 'saves',
      },
      {
        lines: sb(
          STATS,
          'boxes: vigour',
          'rows:',
          '  - name: defence',
          '    fields: [{key: vigour, label: Vigour}]',
        ),
        key: 'vigour',
      },
      {
        lines: sb(
          STATS,
          'trackKey: states',
          'blocks:',
          '  - {key: states, label: States}',
        ),
        key: 'states',
      },
      {
        lines: sb(
          STATS,
          'rows:',
          '  - name: defence',
          '    fields: [{key: tags, label: Tags}]',
        ),
        key: 'tags',
      },
    ];
    for (const {lines, key} of cases) {
      const error = errorOf(...lines);
      expect(error ?? '(valid)', lines.join('|')).toMatch(
        new RegExp(`^${MESSAGES.keyUsed(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(line \\d+\\)$`),
      );
    }
  });

  it('US-008 AC-8: the key-used message is at the line of the later part (its rows or blocks key)', () => {
    const lines = sb(
      STATS,
      'traits: [{key: saves, label: Saves}]',
      'rows:',
      '  - name: defence',
      '    fields: [{key: saves, label: Saves}]',
    );
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.keyUsed('saves')} (line ${lineOf(lines, 'rows')})`,
    );
    const blockLines = sb(STATS, 'blocks:', '  - {key: ac, label: Armour}');
    expect(errorOf(...blockLines)).toBe(
      `${MESSAGES.keyUsed('ac')} (line ${lineOf(blockLines, 'blocks')})`,
    );
  });

  it('US-008 AC-8: an order naming something that is not a part', () => {
    const lines = sb(STATS, 'order: [lair]');
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.orderUnknown('lair')} (line ${lineOf(lines, 'order')})`,
    );
  });

  it('US-008 AC-8: an order naming band', () => {
    const lines = sb(STATS, 'order: [band]');
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.orderBand} (line ${lineOf(lines, 'order')})`,
    );
  });

  it('US-008 AC-8: an order with a repeat', () => {
    const lines = sb(STATS, 'order: [skills, skills]');
    expect(errorOf(...lines)).toBe(
      `${MESSAGES.orderTwice('skills')} (line ${lineOf(lines, 'order')})`,
    );
  });

  it('US-008 AC-8: an order may name a row and a block by name and key', () => {
    expect(
      errorOf(
        ...sb(
          STATS,
          ...ROW_OK,
          'blocks:',
          '  - {key: spells, label: Spellcasting}',
          'order: [spells, abilities]',
        ),
      ),
    ).toBeNull();
  });
});
