// US-008 AC-1 to AC-5, AC-10 — the statblock model with the new settings:
// the skills label, rows (line and table), named blocks, the order of the
// parts, a statblock without `stats`, and the entry keys the reader takes.
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11).
import {describe, expect, it} from 'vitest';
import {parse as parseYaml} from 'yaml';
import {statblockModel} from '../../src/core/entries/model';
import {
  entryKeys,
  readEntryBlock,
  scanEntryBlocks,
} from '../../src/core/markers/entries';
import {parse} from '../../src/core/parse';
import {
  ENTRIES,
  FEN_WITCH_YAML,
  REED_HAG_YAML,
  WITCH_ENTRIES,
  WITCH_ORDER,
  WITCH_TEXT,
  type Us008Model,
} from '../support/rpgp-us-008';

const FEN = parseYaml(FEN_WITCH_YAML.join('\n')) as Record<string, unknown>;
const HAG = parseYaml(REED_HAG_YAML.join('\n')) as Record<string, unknown>;
const CTX = {heading: 'Fen Witch', fileName: 'Rules', missing: 'dash'} as const;

const model = (
  data: Record<string, unknown>,
  entries: unknown,
  missing: 'dash' | 'omit' = 'dash',
  heading = 'Fen Witch',
): Us008Model | null =>
  statblockModel(data, entries, {
    ...CTX,
    heading,
    missing,
  }) as unknown as Us008Model | null;

/** `data` without `keys` (an entry with those values not set). */
const omit = (
  data: Record<string, unknown>,
  ...keys: string[]
): Record<string, unknown> =>
  Object.fromEntries(Object.entries(data).filter(([k]) => !keys.includes(k)));

/**
 * The model's preset rows (`extraRows`; `rows` stays the box rows' count).
 * Today the field is missing, so it reads as no rows and the assertion fails
 * on its value, not on a TypeError.
 */
const rowsOf = (m: Us008Model | null): Us008Model['extraRows'] =>
  Array.isArray(m?.extraRows) ? m.extraRows : [];

describe('US-008 AC-1 the skills label', () => {
  it('US-008 AC-1: skillsLabel Special gives `Special: Herbalism +5, Stealth +4`', () => {
    const m = model(FEN, WITCH_ENTRIES);
    expect(m?.skills).toBe(WITCH_TEXT.skills);
    expect(m?.skillsLabel).toBe('Special');
  });

  // Green today: without the key the label is `Skills` as before (AC-7).
  it('US-008 AC-1: without skillsLabel the line reads `Skills: …` as before', () => {
    const entries = {
      ...WITCH_ENTRIES,
      statblock: {...WITCH_ENTRIES.statblock, skillsLabel: undefined},
    };
    const m = model(FEN, entries);
    expect(m?.skills).toBe('Skills: Herbalism +5, Stealth +4');
  });

  it('US-008 AC-1: without skillsLabel the model names the label Skills', () => {
    const entries = {
      ...WITCH_ENTRIES,
      statblock: {...WITCH_ENTRIES.statblock, skillsLabel: undefined},
    };
    expect(model(FEN, entries)?.skillsLabel).toBe('Skills');
  });
});

describe('US-008 AC-2, AC-3 rows', () => {
  it('US-008 AC-2: the defence row is the line `Saves Wis +5, Con +3`', () => {
    const row = rowsOf(model(FEN, WITCH_ENTRIES)).find(
      (r) => r.name === 'defence',
    );
    expect(row?.text).toBe(WITCH_TEXT.saves);
    expect(row?.table).toBe(false);
    expect(row?.values).toEqual([{label: 'Saves', value: 'Wis +5, Con +3'}]);
  });

  it('US-008 AC-3: the abilities row is a table with the values as written', () => {
    const row = rowsOf(model(FEN, WITCH_ENTRIES)).find(
      (r) => r.name === 'abilities',
    );
    expect(row?.table).toBe(true);
    expect(row?.values.map((v) => v.label)).toEqual([...WITCH_TEXT.labels]);
    expect(row?.values.map((v) => v.value)).toEqual([...WITCH_TEXT.values]);
  });

  it('US-008 AC-2: the rows come in preset order', () => {
    expect(rowsOf(model(FEN, WITCH_ENTRIES)).map((r) => r.name)).toEqual([
      'abilities',
      'defence',
    ]);
  });

  it('US-008 AC-3: a missing value is left out in the PDF form', () => {
    const row = rowsOf(model(HAG, WITCH_ENTRIES, 'omit', 'Reed Hag')).find(
      (r) => r.name === 'abilities',
    );
    expect(row?.values.map((v) => v.label)).toEqual([
      'STR',
      'DEX',
      'INT',
      'WIS',
      'CHA',
    ]);
    expect(row?.values.map((v) => v.value)).toEqual([
      '10 (+0)',
      '12 (+1)',
      '9 (−1)',
      '14 (+2)',
      '8 (−1)',
    ]);
  });

  it('US-008 AC-3: a missing value is kept as null in the preview form (shown as —)', () => {
    const row = rowsOf(model(HAG, WITCH_ENTRIES, 'dash', 'Reed Hag')).find(
      (r) => r.name === 'abilities',
    );
    expect(row?.values.map((v) => v.label)).toEqual([...WITCH_TEXT.labels]);
    expect(row?.values.map((v) => v.value)).toEqual([
      '10 (+0)',
      '12 (+1)',
      null,
      '9 (−1)',
      '14 (+2)',
      '8 (−1)',
    ]);
  });

  it('US-008 AC-2: a row with none of its values set is not drawn (both forms)', () => {
    for (const missing of ['omit', 'dash'] as const) {
      const m = model(HAG, WITCH_ENTRIES, missing, 'Reed Hag');
      expect(
        rowsOf(m).map((r) => r.name),
        missing,
      ).toEqual(['abilities']);
      expect(m?.parts, missing).not.toContain('defence');
    }
  });
});

describe('US-008 AC-5 named blocks', () => {
  it('US-008 AC-5: items are split at the first `: `', () => {
    const m = model(FEN, WITCH_ENTRIES);
    expect(m?.blocks).toEqual([
      {
        key: 'spells',
        label: WITCH_TEXT.blockLabel,
        items: [...WITCH_TEXT.items],
      },
    ]);
  });

  it('US-008 AC-5: only the first `: ` splits', () => {
    const m = model(
      {...FEN, spells: ['Rite: ask: wait', '1/day: sleep']},
      WITCH_ENTRIES,
    );
    expect(m?.blocks?.[0]?.items).toEqual([
      {name: 'Rite', text: 'ask: wait'},
      {name: '1/day', text: 'sleep'},
    ]);
  });

  it('US-008 AC-5: a single text counts as one item, printed whole (name null)', () => {
    const m = model(HAG, WITCH_ENTRIES, 'omit', 'Reed Hag');
    expect(m?.blocks).toEqual([
      {
        key: 'spells',
        label: 'Spellcasting',
        items: [{name: null, text: 'Whispers to drowned things'}],
      },
    ]);
  });

  it('US-008 AC-5: no items → no block', () => {
    const without = omit(FEN, 'spells');
    const m = model(without, WITCH_ENTRIES);
    expect(m).not.toBeNull();
    expect(m?.blocks).toEqual([]);
    expect(m?.parts).not.toContain('spells');
  });
});

/** US-030's example data (Fen Hare) with every old part, plus row and block. */
const HARE = {
  vigour: 11,
  might: 4,
  wits: 2,
  speed: 5,
  move: 'Hop',
  states: ['Fine', 'Hurt'],
  attacks: ['Kick: 2d6'],
  skills: ['Quick Step'],
  tags: ['beast'],
  saves: 'Wis +5',
  spells: ['At will: mend'],
};
const HARE_ENTRIES = {
  ...ENTRIES,
  statblock: {
    ...ENTRIES.statblock,
    rows: [{name: 'defence', fields: [{key: 'saves', label: 'Saves'}]}],
    blocks: [{key: 'spells', label: 'Spellcasting'}],
  },
};

describe('US-008 AC-4 the order of the parts', () => {
  it('US-008 AC-4: without `order` the built-in order, rows after traits, blocks after skills', () => {
    const data = {...FEN, attacks: ['Claw: 1d4'], tags: ['beast']};
    expect(model(data, WITCH_ENTRIES)?.parts).toEqual([
      'band',
      'boxes',
      'attributes',
      'abilities',
      'defence',
      'attacks',
      'skills',
      'spells',
      'tags',
    ]);
  });

  it('US-008 AC-4: the built-in order with every old part, a row and a block', () => {
    expect(model(HARE, HARE_ENTRIES)?.parts).toEqual([
      'band',
      'boxes',
      'track',
      'attributes',
      'traits',
      'defence',
      'attacks',
      'skills',
      'spells',
      'tags',
    ]);
  });

  it('US-008 AC-4: the story order is drawn as listed; a part with no content is skipped; left-out parts follow', () => {
    const entries = {
      ...WITCH_ENTRIES,
      statblock: {...WITCH_ENTRIES.statblock, order: [...WITCH_ORDER]},
    };
    // The Fen Witch has no attacks (skipped where placed) and no tags.
    expect(model(FEN, entries)?.parts).toEqual([
      'band',
      'abilities',
      'boxes',
      'attributes',
      'defence',
      'skills',
      'spells',
    ]);
    const full = {...FEN, attacks: ['Claw: 1d4'], tags: ['beast']};
    expect(model(full, entries)?.parts).toEqual([
      'band',
      'abilities',
      'boxes',
      'attributes',
      'defence',
      'attacks',
      'skills',
      'spells',
      'tags',
    ]);
  });

  it('US-008 AC-4 (decision 6): a partial order; left-out parts follow after it in the built-in order', () => {
    const entries = {
      ...HARE_ENTRIES,
      statblock: {
        ...HARE_ENTRIES.statblock,
        order: [
          'attributes',
          'boxes',
          'attacks',
          'defence',
          'skills',
          'spells',
        ],
      },
    };
    // Left out: track, traits, tags — they follow `spells` in built-in order.
    expect(model(HARE, entries)?.parts).toEqual([
      'band',
      'attributes',
      'boxes',
      'attacks',
      'defence',
      'skills',
      'spells',
      'track',
      'traits',
      'tags',
    ]);
  });

  it('US-008 AC-4: a part with no content is skipped wherever the order places it', () => {
    const entries = {
      ...HARE_ENTRIES,
      statblock: {
        ...HARE_ENTRIES.statblock,
        order: ['spells', 'defence', 'tags', 'skills'],
      },
    };
    const data = omit(HARE, 'spells', 'saves', 'tags');
    expect(model(data, entries)?.parts).toEqual([
      'band',
      'skills',
      'boxes',
      'track',
      'attributes',
      'traits',
      'attacks',
    ]);
  });
});

describe('US-008 AC-10 a statblock without stats', () => {
  const entries = {
    statblock: {
      rows: [{name: 'defence', fields: [{key: 'saves', label: 'Saves'}]}],
      blocks: [{key: 'spells', label: 'Spellcasting'}],
    },
  };

  it('US-008 AC-10: rows and blocks alone give a model that draws them', () => {
    const m = model(
      {saves: 'Wis +5, Con +3', spells: ['At will: mend']},
      entries,
    );
    expect(m).not.toBeNull();
    expect(m?.parts).toEqual(['band', 'defence', 'spells']);
    expect(rowsOf(m)[0]?.text).toBe('Saves Wis +5, Con +3');
    expect(m?.blocks?.[0]?.items).toEqual([{name: 'At will', text: 'mend'}]);
  });

  it('US-008 AC-10: with only unrelated data there is still no statblock', () => {
    expect(model({lair: 'reeds'}, entries)).toBeNull();
  });
});

describe('US-008 AC-2, AC-5 the entry keys are read', () => {
  it('US-008 AC-2: the row fields are single keys, the block key a list key', () => {
    const keys = entryKeys(WITCH_ENTRIES as never);
    for (const k of [
      'ac',
      'hp',
      'str',
      'dex',
      'con',
      'int',
      'wis',
      'cha',
      'saves',
    ]) {
      expect(keys.single, k).toContain(k);
    }
    expect(keys.lists).toContain('spells');
    expect(keys.single).not.toContain('spells');
    for (const k of ['attacks', 'skills', 'tags'])
      expect(keys.lists).toContain(k);
  });

  const blockOf = (yaml: readonly string[]) => {
    const source = ['## Fen Witch', '```o2t-entry', ...yaml, '```', ''].join(
      '\n',
    );
    const found = scanEntryBlocks(parse(source).root).found;
    expect(found).toHaveLength(1);
    return readEntryBlock(found[0]!, WITCH_ENTRIES as never);
  };

  it('US-008 AC-2: the Fen Witch block reads saves, the abilities and spells', () => {
    const read = blockOf(FEN_WITCH_YAML);
    expect(read.warnings).toEqual([]);
    expect(read.data?.single.get('saves')).toBe('Wis +5, Con +3');
    expect(read.data?.single.get('str')).toBe('8 (−1)');
    expect(read.data?.single.get('cha')).toBe('11 (+0)');
    expect(read.data?.lists.get('spells')).toEqual([
      'At will: mend, minor light',
      '1/day each: fog cloud, sleep',
    ]);
  });

  it('US-008 AC-5: the Reed Hag single spells text is a one-item list', () => {
    expect(blockOf(REED_HAG_YAML).data?.lists.get('spells')).toEqual([
      'Whispers to drowned things',
    ]);
  });

  it('US-008 AC-2: a key no setting names is still not read', () => {
    const read = blockOf([...FEN_WITCH_YAML, 'lair: reeds']);
    expect(read.data?.single.has('lair')).toBe(false);
    expect(read.data?.lists.has('lair')).toBe(false);
    // The rest is read, so the test does not pass on an empty read.
    expect(read.data?.single.get('saves')).toBe('Wis +5, Con +3');
  });
});
