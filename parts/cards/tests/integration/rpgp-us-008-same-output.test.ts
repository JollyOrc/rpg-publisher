// RPG Publisher US-008 AC-7 (test plan item 21): creature cards are drawn as
// before US-008. Two sheets from the recorded statblock answer (the example
// Fen Hare, invented): one card that fits, one so full that it gives up
// parts (Signs, Instincts, Skills). The sheet's Typst, its PDF (compile time
// blanked) and the fit facts are hashed and compared with the list taken from
// the code before US-008 (`RPG_SNAPSHOT=1` writes it; SCAR-018: taken once,
// before the first change, and only read after).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {beforeAll, describe, expect, it} from 'vitest';
import {cardSheetTypst} from '../../src/core/card/sheet';
import {readCreature, type CreatureCard} from '../../src/core/creature/read';
import {DEFAULT_CREATURE} from '../../src/core/creature/settings';
import {DEFAULT_SHEET} from '../../src/core/sheet/layout';
import type {Block} from '../../src/core/skill/read';
import {DEFAULT_SIZES} from '../../src/core/skill/settings';
import {makeSheet} from '../support/card-sheet';
import {
  EXAMPLE_CREATURE_NOTE,
  FEN_HARE_ANSWER,
  words14,
} from '../support/creature-fixtures';

const HEAVY = 240_000;
const LIST = join(__dirname, '..', 'fixtures', 'rpgp-us-008-same-output.sha256');

const para = (text: string): Block => ({kind: 'paragraph', runs: [{text}]});
const section = (n: number): Block[] => (n === 0 ? [] : words14(n).map(para));
function creature(over: Partial<CreatureCard> = {}): CreatureCard {
  const {card} = readCreature(
    'creatures/Fen Hare.md',
    EXAMPLE_CREATURE_NOTE,
    DEFAULT_CREATURE,
  );
  return {...card, statblock: FEN_HARE_ANSWER.ok ? FEN_HARE_ANSWER : null, ...over};
}

const sha = (bytes: Uint8Array | string): string =>
  createHash('sha256').update(bytes).digest('hex');
/** The PDF with its compile time blanked (as Book's same-output test). */
const stable = (pdf: Uint8Array): string =>
  Buffer.from(pdf)
    .toString('latin1')
    .replace(/D:\d{14}Z/g, 'D:00000000000000Z')
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+00:00/g, '0000-00-00T00:00:00+00:00')
    .replace(/\/ID \[\([^)]*\) \([^)]*\)\]/g, '/ID [() ()]')
    .replace(/(<xmpMM:(?:Document|Instance)ID>)[^<]*/g, '$1');

describe('US-008 AC-7: creature cards as before US-008', () => {
  const hashes: string[] = [];
  let full: unknown[] = [];
  beforeAll(async () => {
    const sheets = {
      fits: [creature()],
      full: [creature({signs: section(40), instincts: section(60), actions: section(300)})],
    };
    for (const [name, cards] of Object.entries(sheets)) {
      const typst = cardSheetTypst(cards, DEFAULT_SHEET, DEFAULT_SIZES);
      if (!typst.ok) throw new Error(typst.message);
      const m = await makeSheet(cards);
      hashes.push(`${sha(typst.source)}  cards/${name}.typ`);
      hashes.push(`${sha(stable(m.pdf))}  cards/${name}.pdf`);
      hashes.push(`${sha(JSON.stringify(m.facts))}  cards/${name}.facts.json`);
      if (name === 'full') full = m.facts;
    }
    if (process.env.RPG_SNAPSHOT === '1') {
      writeFileSync(LIST, `${hashes.join('\n')}\n`);
    }
  }, HEAVY);

  it('US-008 AC-7: the full card really gives up parts (the drop rule is covered)', () => {
    const dropped = (full as {dropped: string[]}[]).flatMap((f) => f.dropped);
    expect(dropped.length).toBeGreaterThan(0);
  });

  it('US-008 AC-7: every sheet equals the list taken before the change', () => {
    expect(existsSync(LIST)).toBe(true);
    const before = readFileSync(LIST, 'utf8').trim().split('\n');
    expect(hashes).toHaveLength(6);
    expect(hashes).toEqual(before);
  });
});
