// RPG Publisher US-008 AC-6 (test-plan item 27): a creature card draws the
// Fen Witch's statblock from Book's REAL `statblockTypst` answer, with the
// parts in the preset's order; a card that is too full gives up the named
// blocks first, all together, then Signs, Instincts, the skills line; the six
// table values stay each on one line in the card's narrow columns. Book's
// answer is wired into Cards as `tests/integration/merge.test.ts` does; the
// sheet is compiled and read back with Cards' own test helper. Expected
// values come from the story. Cards' Typst helper reads the fonts relative to
// the working folder, so the folder is `parts/cards` while the file runs.
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11). Corrected at #23
// (G4): the band is looked for without its space, as the text it is found in.
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {parse} from 'yaml';
import {
  readCreature,
  type CreatureCard,
} from '../../parts/cards/src/core/creature/read';
import {DEFAULT_CREATURE} from '../../parts/cards/src/core/creature/settings';
import {
  STATBLOCK_LABEL,
  tooWideWarnings,
} from '../../parts/cards/src/core/creature/too-wide';
import {cardSheetTypst} from '../../parts/cards/src/core/card/sheet';
import {DEFAULT_SHEET} from '../../parts/cards/src/core/sheet/layout';
import {DEFAULT_SIZES} from '../../parts/cards/src/core/skill/settings';
import {compileWithFacts} from '../../parts/cards/tests/support/typst-node';
import type {Block} from '../../parts/cards/src/core/skill/read';
import {runBox, runText} from '../../parts/cards/tests/support/card-pdf';
import {makeSheet} from '../../parts/cards/tests/support/card-sheet';
import {inventedParagraphs} from '../../parts/cards/tests/support/skill-fixtures';
import {createStatblockTypstApi} from '../../parts/book/src/plugin/entries/typst-api';
import {
  FEN_WITCH_YAML,
  WITCH_ENTRIES,
  WITCH_ENTRIES_ORDERED,
  WITCH_TEXT,
} from '../../parts/book/tests/support/rpgp-us-008';

/** SCAR-030: a cold typst.ts compile takes seconds; scans of many cards more. */
const LIMIT = 180_000;

const CARDS_DIR = join(process.cwd(), 'parts', 'cards');
beforeAll(() => {
  vi.spyOn(process, 'cwd').mockReturnValue(CARDS_DIR);
});
afterAll(() => {
  vi.restoreAllMocks();
});

type Answer = Awaited<
  ReturnType<ReturnType<typeof createStatblockTypstApi>['statblockTypst']>
>;
type Ok = Extract<Answer, {ok: true}>;

/** Book's real answer for the Fen Witch under `entries`. */
async function witchAnswer(
  entries: unknown,
  over: Record<string, unknown> = {},
): Promise<Ok> {
  const api = createStatblockTypstApi({
    settings: async () => ({entries}),
    readIconBytes: async () => null,
    fonts: async () => [],
  });
  const answer = await api.statblockTypst(
    {
      ...(parse(FEN_WITCH_YAML.join('\n')) as Record<string, unknown>),
      ...over,
    },
    {heading: 'Fen Witch'},
  );
  expect(answer.ok, JSON.stringify(answer)).toBe(true);
  return answer as Ok;
}

const para = (text: string): Block => ({kind: 'paragraph', runs: [{text}]});
/** `n` invented words in paragraphs of 14 words (as the card tests). */
function section(n: number): Block[] {
  if (n === 0) return [];
  const all = inventedParagraphs(n).join(' ').split(' ');
  const out: string[] = [];
  for (let i = 0; i < all.length; i += 14)
    out.push(all.slice(i, i + 14).join(' ') + '.');
  return out.map(para);
}

function witchCard(
  answer: Ok,
  signs: number,
  instincts: number,
  actions: number,
  path = 'creatures/Fen Witch.md',
): CreatureCard {
  const {card} = readCreature(path, 'A witch of the fen.\n', DEFAULT_CREATURE);
  return {
    ...card,
    signs: section(signs),
    instincts: section(instincts),
    actions: section(actions),
    // the answer is Book's (typed as Cards' own answer shape)
    statblock: answer as unknown as CreatureCard['statblock'],
  };
}

type Fact = {i: number; size: number; fits: boolean; dropped: string[]};
const factsOf = (m: {facts: unknown[]}): Fact[] =>
  [...(m.facts as Fact[])].sort((a, b) => a.i - b.i);
/** Text without any white space, so a label and its value are found whatever the gap. */
const tight = (s: string): string => s.replace(/\s+/g, '');
const ORDER = ['Blocks', 'Signs', 'Instincts', 'Skills'];

/** The distinctive strings of the Fen Witch's parts (white space removed). */
const MARK = {
  abilities: tight('STR'),
  attributes: tight('AC 13'),
  defence: tight(WITCH_TEXT.saves),
  skills: tight('Special:'),
  spells: tight(WITCH_TEXT.blockLabel),
};

describe('US-008 AC-6: the card draws the same parts in the same order', () => {
  it(
    'US-008 AC-6: the built-in order on the card: attributes, the table, the saves row, the skills line, Spellcasting',
    async () => {
      const m = await makeSheet([
        witchCard(await witchAnswer(WITCH_ENTRIES), 0, 10, 15),
      ]);
      expect(m.diagnostics).toEqual([]);
      const text = tight(m.textOf(0));
      const at = [
        tight('Fen Witch'),
        MARK.attributes,
        MARK.abilities,
        MARK.defence,
        MARK.skills,
        MARK.spells,
      ].map((part) => text.indexOf(part));
      expect(
        at.every((i) => i >= 0),
        text,
      ).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    },
    LIMIT,
  );

  it(
    "US-008 AC-6: the story's order on the card: the table, the boxes, the attributes, the saves row, the skills line, Spellcasting",
    async () => {
      const m = await makeSheet([
        witchCard(await witchAnswer(WITCH_ENTRIES_ORDERED), 0, 10, 15),
      ]);
      expect(m.diagnostics).toEqual([]);
      const text = tight(m.textOf(0));
      const at = [
        tight('Fen Witch'),
        MARK.abilities,
        // the boxes row has the label HP alone: the first HP after the table
        text.indexOf('HP', text.indexOf('CHA')),
        MARK.attributes,
        MARK.defence,
        MARK.skills,
        MARK.spells,
      ].map((part) => (typeof part === 'number' ? part : text.indexOf(part)));
      expect(
        at.every((i) => i >= 0),
        text,
      ).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
      // the attributes line comes after the boxes row's HP, not instead of it
      expect(at[2]).toBeLessThan(at[3] as number);
    },
    LIMIT,
  );

  it(
    'US-008 AC-6: the six table values stand each on one line, together on one row, at the labels',
    async () => {
      const m = await makeSheet([
        witchCard(await witchAnswer(WITCH_ENTRIES), 0, 10, 15),
      ]);
      const runs = m.runsOf(0);
      const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
      const found = WITCH_TEXT.values.map((v) =>
        runs.find((r) => norm(runText(r)).includes(v)),
      );
      expect(
        found.map((r, k) =>
          r === undefined ? `missing ${WITCH_TEXT.values[k]}` : 'ok',
        ),
        m.textOf(0),
      ).toEqual(WITCH_TEXT.values.map(() => 'ok'));
      const ys = found.map((r) => runBox(r!).y);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.3);
      // the labels sit above the values, in the same order from the left
      const xs = found.map((r) => runBox(r!).x0);
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    },
    LIMIT,
  );
});

describe('US-008 AC-6: a card that is too full gives up the named blocks first', () => {
  it(
    'US-008 AC-6: a card that cannot fit drops Blocks, Signs, Instincts, Skills in that order; no Spellcasting, Actions stays',
    async () => {
      const m = await makeSheet([
        witchCard(
          await witchAnswer(WITCH_ENTRIES),
          40,
          60,
          300,
          'creatures/Huge.md',
        ),
      ]);
      const [fact] = factsOf(m);
      expect(fact?.dropped).toEqual(ORDER);
      const text = m.textOf(0);
      expect(text).not.toContain('Spellcasting');
      expect(text).toContain('Actions');
      expect(text).toContain('Fen Witch');
    },
    LIMIT,
  );

  it(
    'US-008 AC-6: scanning Actions from 0 to 240 words, what is dropped is always a prefix of Blocks, Signs, Instincts, Skills; Blocks alone is dropped for some card, with Signs kept',
    async () => {
      const answer = await witchAnswer(WITCH_ENTRIES);
      const counts = Array.from({length: 41}, (_, i) => i * 6);
      const cards = counts.map((n, i) =>
        witchCard(answer, 20, 25, n, `creatures/S${i}.md`),
      );
      const m = await makeSheet(cards);
      const facts = factsOf(m);
      expect(facts).toHaveLength(cards.length);
      facts.forEach((f, k) => {
        expect(f.dropped, `${counts[k]} words`).toEqual(
          ORDER.slice(0, f.dropped.length),
        );
        if (k > 0)
          expect(f.dropped.length).toBeGreaterThanOrEqual(
            facts[k - 1]!.dropped.length,
          );
      });
      // the first card shows the blocks; a card exists that gives up only the blocks
      expect(facts[0]!.dropped).toEqual([]);
      expect(m.textOf(0)).toContain('Spellcasting');
      const only = facts.findIndex((f) => f.dropped.length === 1);
      expect(
        only,
        JSON.stringify(facts.map((f) => f.dropped.length)),
      ).toBeGreaterThan(0);
      expect(facts[only]!.dropped).toEqual(['Blocks']);
      const text = m.textOf(only);
      expect(text).not.toContain('Spellcasting');
      expect(text).toContain('Signs');
      expect(text).toContain('Behaviour');
    },
    LIMIT,
  );
});

// Owner's decision 8 (2026-12-11, US-008 AC-3 "Book and cards"): Book's helper
// writes its `<o2t-statblock>` facts on the card too; Cards' reader turns a
// column too narrow even at 6 pt into STATBLOCK_VALUE_TOO_WIDE for that card.
describe('US-008 AC-3: STATBLOCK_VALUE_TOO_WIDE on a creature card', () => {
  /** The sheet's statblock facts and the warnings the run makes of them. */
  async function tooWide(card: CreatureCard) {
    const typst = cardSheetTypst(
      [card],
      DEFAULT_SHEET,
      DEFAULT_SIZES,
      DEFAULT_CREATURE,
    );
    if (!typst.ok) throw new Error(typst.message);
    const {facts, diagnostics} = await compileWithFacts(
      typst.source,
      STATBLOCK_LABEL,
      typst.files,
    );
    expect(diagnostics).toEqual([]);
    return {facts, warnings: tooWideWarnings(facts, [card])};
  }

  it(
    'a word wider than its 7.5 mm column even at 6 pt: one warning naming the creature and STR',
    async () => {
      const card = witchCard(
        await witchAnswer(WITCH_ENTRIES, {str: '18000000000'}),
        0,
        0,
        5,
      );
      const {facts, warnings} = await tooWide(card);
      expect(facts.length, JSON.stringify(facts)).toBeGreaterThanOrEqual(1);
      expect(warnings).toEqual([
        {
          code: 'STATBLOCK_VALUE_TOO_WIDE',
          path: 'creatures/Fen Witch.md',
          detail: '"Fen Witch": STR',
        },
      ]);
    },
    LIMIT,
  );

  it(
    'the story’s values fit the card’s columns: no warning',
    async () => {
      const card = witchCard(await witchAnswer(WITCH_ENTRIES), 0, 0, 5);
      const {facts, warnings} = await tooWide(card);
      expect(facts.length).toBeGreaterThanOrEqual(1);
      expect(warnings).toEqual([]);
    },
    LIMIT,
  );
});
