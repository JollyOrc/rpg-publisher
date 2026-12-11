// Test support for RPG Publisher US-008 (statblocks for other game systems):
// the Fen Witch preset and note of the story, a second creature with gaps, and
// the shapes the tests read before the code exists (they are typed here so the
// tests typecheck against today's code; red until the US-008 code tickets).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Every creature is invented (SCAR-035); labels are generic (decision 3).
import {ENTRIES} from './entries';

/** The six ability fields of the story's table row (AC-3). */
export const ABILITIES = [
  {key: 'str', label: 'STR'},
  {key: 'dex', label: 'DEX'},
  {key: 'con', label: 'CON'},
  {key: 'int', label: 'INT'},
  {key: 'wis', label: 'WIS'},
  {key: 'cha', label: 'CHA'},
] as const;

/**
 * The story's `entries` group: AC-1 label, AC-2 row `defence`, AC-3 table
 * `abilities`, AC-5 block `spells`, no order (the built-in one). `stats` has
 * AC and HP (boxes: hp).
 */
export const WITCH_ENTRIES = {
  statblock: {
    stats: [
      {key: 'ac', label: 'AC'},
      {key: 'hp', label: 'HP'},
    ],
    boxes: 'hp',
    skillsLabel: 'Special',
    rows: [
      {name: 'abilities', table: true, fields: [...ABILITIES]},
      {name: 'defence', fields: [{key: 'saves', label: 'Saves'}]},
    ],
    blocks: [{key: 'spells', label: 'Spellcasting'}],
  },
  tagLabels: {beast: 'Beast'},
};

/** AC-4: the story's order. */
export const WITCH_ORDER = [
  'abilities',
  'boxes',
  'attributes',
  'defence',
  'attacks',
  'skills',
  'spells',
] as const;

/** The same preset with the story's order (AC-4). */
export const WITCH_ENTRIES_ORDERED = {
  ...WITCH_ENTRIES,
  statblock: {...WITCH_ENTRIES.statblock, order: [...WITCH_ORDER]},
};

/** The story's example block (`## Fen Witch`). */
export const FEN_WITCH_YAML = [
  'ac: 13',
  'hp: 27',
  'str: "8 (−1)"',
  'dex: "14 (+2)"',
  'con: "12 (+1)"',
  'int: "13 (+1)"',
  'wis: "16 (+3)"',
  'cha: "11 (+0)"',
  'saves: "Wis +5, Con +3"',
  'skills:',
  '  - Herbalism +5',
  '  - Stealth +4',
  'spells:',
  '  - "At will: mend, minor light"',
  '  - "1/day each: fog cloud, sleep"',
];

/** The story's printed texts (SCAR-007). */
export const WITCH_TEXT = {
  skills: 'Special: Herbalism +5, Stealth +4',
  saves: 'Saves Wis +5, Con +3',
  values: ['8 (−1)', '14 (+2)', '12 (+1)', '13 (+1)', '16 (+3)', '11 (+0)'],
  labels: ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'],
  blockLabel: 'Spellcasting',
  items: [
    {name: 'At will', text: 'mend, minor light'},
    {name: '1/day each', text: 'fog cloud, sleep'},
  ],
} as const;

/**
 * A second invented creature with gaps: no `con`, no `saves` (the `defence`
 * row is not drawn), no skills; one spell item without `: `, given as a
 * single text, not a list.
 */
export const REED_HAG_YAML = [
  'ac: 11',
  'hp: 9',
  'str: "10 (+0)"',
  'dex: "12 (+1)"',
  'int: "9 (−1)"',
  'wis: "14 (+2)"',
  'cha: "8 (−1)"',
  'spells: Whispers to drowned things',
];

/** The story's preset note lines for `entries` (for parsePreset tests). */
export const WITCH_PRESET_LINES = [
  'entries:',
  '  statblock:',
  '    stats: [{key: ac, label: AC}, {key: hp, label: HP}]',
  '    boxes: hp',
  '    skillsLabel: Special',
  '    rows:',
  '      - name: abilities',
  '        table: true',
  '        fields:',
  ...ABILITIES.map((f) => `          - {key: ${f.key}, label: ${f.label}}`),
  '      - name: defence',
  '        fields:',
  '          - {key: saves, label: Saves}',
  '    blocks:',
  '      - {key: spells, label: Spellcasting}',
];

/** US-030's example, unchanged: the built-in order with every old part. */
export {ENTRIES};

/**
 * The model's new fields (US-008), as the tests read them from
 * `statblockModel`'s result (cast; the type gains them in the code ticket):
 * - `skillsLabel`: the label in use (`Skills` without the key);
 *   `skills` becomes `${skillsLabel}: a, b` ('' without items).
 * - `extraRows`: every preset row with at least one value set, in preset
 *   order (named so because the model's `rows` is the box rows' count);
 *   `values` as the stats line's (missing: `omit` drops the value, `dash`
 *   keeps it as null), `text` the drawn line (`Saves Wis +5, Con +3`).
 * - `blocks`: every block with at least one item; an item is split at its
 *   first `: ` (`splitAttack`'s rule): `name` null when there is none.
 * - `parts`: the drawn parts in their drawn order, by name (`attributes` is
 *   the stats line, as today); rows by `name`, blocks by `key`.
 */
export interface Us008Model {
  skillsLabel: string;
  skills: string;
  extraRows: {
    name: string;
    table: boolean;
    values: {label: string; value: string | null}[];
    text: string;
  }[];
  blocks: {
    key: string;
    label: string;
    items: {name: string | null; text: string}[];
  }[];
  parts: string[];
  notices: string[];
}

/**
 * The `<o2t-statblock>` fact with US-008's additions (read by the PDF tests):
 * - `parts`: as today, now also row names and block keys, in drawn order.
 * - `tables`: one per drawn table row, the size its values are set at (pt,
 *   AC-3) and the labels of the columns whose value is wider than its column
 *   at 6 pt (`wide`, for `STATBLOCK_VALUE_TOO_WIDE`).
 * - `height`: the statblock's drawn height in mm; `room`: the page's text
 *   height in mm (AC-9: `height > room` → `STATBLOCK_TOO_TALL`).
 */
export interface Us008Fact {
  band: string;
  parts: string[];
  tables: {name: string; size: number; wide: string[]}[];
  height: number;
  room: number;
}

/**
 * The preview's new elements (US-008, AC-2, AC-3, AC-5), each the direct
 * child of `.o2t-sb` in drawn order, with `data-part` = the row's name or the
 * block's key (new elements only; old parts keep their classes, so a preset
 * without new keys draws the same elements, AC-7):
 * - a line row: `div.o2t-sb-row` holding one `span` with the line's text
 *   (unset values as `—`, AC-2);
 * - a table row: `div.o2t-sb-table` > `div.o2t-sb-col` (one per field, in
 *   preset order) > `span.o2t-sb-collabel` + `span.o2t-sb-colvalue`;
 * - a block: `div.o2t-sb-block` > `div.o2t-sb-blocklabel` (the label) and
 *   one `div.o2t-sb-item` per item (`strong` with the name when there is
 *   one, then a `span` with the text).
 */
export const PREVIEW_CLASS = {
  row: 'o2t-sb-row',
  table: 'o2t-sb-table',
  col: 'o2t-sb-col',
  colLabel: 'o2t-sb-collabel',
  colValue: 'o2t-sb-colvalue',
  block: 'o2t-sb-block',
  blockLabel: 'o2t-sb-blocklabel',
  item: 'o2t-sb-item',
} as const;

/** The old parts' preview classes, by part name (as drawn today). */
export const OLD_PREVIEW_CLASS: Record<string, string> = {
  boxes: 'o2t-sb-boxrow',
  track: 'o2t-sb-track',
  attributes: 'o2t-sb-attributes',
  traits: 'o2t-sb-traits',
  attacks: 'o2t-sb-attacks',
  skills: 'o2t-sb-skills',
  tags: 'o2t-sb-tags',
};

/** The warning codes of US-008 (AC-3, AC-9). */
export const US008_CODES = [
  'STATBLOCK_VALUE_TOO_WIDE',
  'STATBLOCK_TOO_TALL',
] as const;

/**
 * The preset messages the tests pin (AC-1, AC-4, AC-8), with `(line N)`
 * appended by `formatPresetError` as for every key.
 */
export const MESSAGES = {
  skillsLabel: 'entries.statblock.skillsLabel must be text',
  rowsList: 'entries.statblock.rows must be a list of {name, fields}',
  rowFields: (name: string) =>
    `entries.statblock.rows.${name}.fields must be a list of {key, label}`,
  rowTable: (name: string) =>
    `entries.statblock.rows.${name}.table must be true or false`,
  blocksList: 'entries.statblock.blocks must be a list of {key, label}',
  taken: (where: 'rows' | 'blocks', name: string) =>
    `entries.statblock.${where} names "${name}", which is taken`,
  keyUsed: (key: string) =>
    `entries.statblock uses the key "${key}" twice`,
  orderUnknown: (name: string) =>
    `entries.statblock.order names "${name}", which is not a part`,
  orderBand: 'entries.statblock.order cannot name band (it is always first)',
  orderTwice: (name: string) =>
    `entries.statblock.order names "${name}" twice`,
} as const;
