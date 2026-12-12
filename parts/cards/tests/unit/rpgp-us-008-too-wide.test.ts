// RPG Publisher US-008 AC-3 (owner's decision 8, 2026-12-11): the cards' run
// reads the `<o2t-statblock>` facts of its compile (Book's helper writes them
// on a card) and reports `STATBLOCK_VALUE_TOO_WIDE` for a card whose table row
// has a column too narrow even at 6 pt: the code as Book's, the card's path,
// the detail `"<band>": <labels>` (as Book's message). Pure reader + the run
// with a stand-in compiler. Source of truth:
// docs/user-stories/US-008-statblock-layouts.md (repo root).
import {describe, expect, it} from 'vitest';
import {
  STATBLOCK_LABEL,
  tooWideWarnings,
} from '../../src/core/creature/too-wide';
import type {CreatureCard} from '../../src/core/creature/read';
import type {StatblockApi} from '../../src/core/creature/statblock';
import {runCards, type RunDeps} from '../../src/core/run/run';
import {DEFAULT_CARDS, type CardsSettings} from '../../src/core/run/settings';
import type {SkillCard} from '../../src/core/skill/read';
import {
  EXAMPLE_CREATURE_NOTE,
  FEN_HARE_ANSWER,
} from '../support/creature-fixtures';

const creature = (
  name: string,
  path = `creatures/${name}.md`,
  statblock: CreatureCard['statblock'] = FEN_HARE_ANSWER,
): CreatureCard => ({
  kind: 'creature',
  path,
  name,
  properties: {},
  instincts: [],
  actions: [],
  signs: [],
  statblock,
});
const skill = {kind: 'skill', path: 'skills/Witch.md', name: 'Fen Witch'} as
  unknown as SkillCard;

const fact = (band: unknown, ...tables: {name: string; wide: string[]}[]) => ({
  band,
  parts: ['abilities'],
  tables: tables.map((t) => ({size: 6, ...t})),
});

describe('US-008 AC-3: tooWideWarnings reads the statblock facts of a card sheet', () => {
  it('reads the label Book writes', () => {
    expect(STATBLOCK_LABEL).toBe('o2t-statblock');
  });

  it('a card whose table names a wide column: one warning, the card’s path, `"<band>": <labels>`', () => {
    expect(
      tooWideWarnings(
        [fact('Fen Witch', {name: 'abilities', wide: ['STR']})],
        [creature('Fen Witch')],
      ),
    ).toEqual([
      {
        code: 'STATBLOCK_VALUE_TOO_WIDE',
        path: 'creatures/Fen Witch.md',
        detail: '"Fen Witch": STR',
      },
    ]);
  });

  it('several wide columns and rows: the labels in row order, joined with ", "', () => {
    const [w] = tooWideWarnings(
      [
        fact(
          'Fen Witch',
          {name: 'abilities', wide: ['STR', 'CHA']},
          {name: 'more', wide: ['LCK']},
        ),
      ],
      [creature('Fen Witch')],
    );
    expect(w?.detail).toBe('"Fen Witch": STR, CHA, LCK');
  });

  it('no wide column, no table, or a fact of the wrong shape: no warning', () => {
    expect(
      tooWideWarnings(
        [
          fact('Fen Witch', {name: 'abilities', wide: []}),
          {band: 'Fen Witch', parts: []},
          {band: 'Fen Witch', tables: 'STR'},
          {band: 3, tables: [{name: 'a', size: 6, wide: ['STR']}]},
          null,
          'STR',
        ],
        [creature('Fen Witch')],
      ),
    ).toEqual([]);
  });

  it('the same statblock drawn twice (a repeated fact) warns once; cards in card order', () => {
    const wide = fact('Fen Witch', {name: 'abilities', wide: ['STR']});
    const other = fact('Reed Hag', {name: 'abilities', wide: ['DEX']});
    expect(
      tooWideWarnings(
        [wide, other, wide],
        [creature('Reed Hag'), creature('Fen Witch')],
      ).map((w) => `${w.path} ${w.detail}`),
    ).toEqual([
      'creatures/Reed Hag.md "Reed Hag": DEX',
      'creatures/Fen Witch.md "Fen Witch": STR',
    ]);
  });

  it('only creature cards with a statblock, matched by their name', () => {
    expect(
      tooWideWarnings(
        [fact('Fen Witch', {name: 'abilities', wide: ['STR']})],
        [
          skill,
          creature('Fen Witch', 'creatures/No SB.md', null),
          creature('Marsh Owl'),
        ],
      ),
    ).toEqual([]);
  });
});

describe('US-008 AC-3: the run reports it after the fit warnings', () => {
  const settings: CardsSettings = {
    ...DEFAULT_CARDS,
    kindRules: [{folder: 'creatures', kind: 'creature'}],
    outputFolder: '/tmp/out',
  };
  const api: StatblockApi = {
    version: 1,
    statblockTypst: async () => FEN_HARE_ANSWER,
    compileFonts: async () => [],
  };
  const deps = (statblocks?: unknown[]): RunDeps => ({
    read: async () => EXAMPLE_CREATURE_NOTE,
    statblockApi: () => api,
    compile: async () => ({
      pdf: new Uint8Array([37, 80, 68, 70]),
      facts: [{i: 0, size: 5.5, fits: false, dropped: []}],
      ...(statblocks === undefined ? {} : {statblocks}),
    }),
  });

  it('the compile’s statblock facts give the warning, after the overflow warning', async () => {
    const r = await runCards(
      ['creatures/Fen Hare.md'],
      settings,
      deps([fact('Fen Hare', {name: 'abilities', wide: ['STR']})]),
    );
    if (!r.ok) throw new Error(r.message);
    const codes = r.warnings.map((w) => w.code);
    expect(codes.slice(-2)).toEqual([
      'CREATURE_TEXT_OVERFLOW',
      'STATBLOCK_VALUE_TOO_WIDE',
    ]);
    expect(r.warnings.at(-1)).toEqual({
      code: 'STATBLOCK_VALUE_TOO_WIDE',
      path: 'creatures/Fen Hare.md',
      detail: '"Fen Hare": STR',
    });
  });

  it('a compile without statblock facts (an older compile service): no warning', async () => {
    const r = await runCards(['creatures/Fen Hare.md'], settings, deps());
    if (!r.ok) throw new Error(r.message);
    expect(r.warnings.map((w) => w.code)).not.toContain(
      'STATBLOCK_VALUE_TOO_WIDE',
    );
  });
});
