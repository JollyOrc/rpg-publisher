// US-046 — contract samples shared with the sibling plugins (G2, 2026-12-02).
// AC-1: the Vault Compiler's sample (a byte-identical copy of its file) is
// read with no warnings. AC-2: the statblock answer for US-039's Fen Hare
// example equals the kept file, which Game Card Creator copies. AC-4: the
// block names come from the constants. AC-3 (the copies compared) is the
// control project's check, not a test here.
// Source of truth: docs/user-stories/US-046-contract-samples.md.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';
import {createStatblockTypstApi} from '../../src/plugin/entries/typst-api';
import {detailsCalls} from '../support/details';
import {encounterCalls} from '../support/encounter';
import {COMPOSED_FILES, SETTINGS, run} from '../support/convert';
import {ENTRIES, statblockCalls} from '../support/entries';
import type {ConvertResult, ConvertSettings} from '../../src/core/convert';

const CONTRACT = 'tests/fixtures/contract';

/** US-046 AC-1: the `details` group of the sample's settings. */
const DETAILS = {
  items: [
    {key: 'pace', labels: {brisk: 'Brisk'}},
    {key: 'kind', labels: {craft: 'Craft'}},
  ],
};

/** The state icons of US-030's example `entries` (the preset's files). */
const ICONS = ENTRIES.statblock.track.map((c) => c.icon);

/**
 * US-046 AC-1: the sample converted as the book is: US-030's example
 * `entries`, the details group above, `Creatures` an entries chapter
 * (US-031) and the preset's icon files present.
 */
const convertSample = (sample: string): Promise<ConvertResult> =>
  run(
    sample,
    {
      settings: {
        ...SETTINGS,
        entries: ENTRIES,
        details: DETAILS,
        headingRules: {Creatures: 'entries'},
      } as unknown as ConvertSettings,
    },
    [...COMPOSED_FILES, ...ICONS],
  );

describe('US-046 AC-1: the Vault Compiler sample', () => {
  const sample = readFileSync(join(CONTRACT, 'vc-o2t-sample.md'), 'utf8');

  it('converts with no warnings', async () => {
    const {warnings} = await convertSample(sample);
    expect(warnings.map((w) => `${w.code} ${w.message}`)).toEqual([]);
  });

  it('draws one statblock, one details row and one encounter list', async () => {
    const {typ} = await convertSample(sample);
    expect(statblockCalls(typ)).toBe(1);
    expect(detailsCalls(typ)).toHaveLength(1);
    expect(detailsCalls(typ)[0]).toContain('Brisk');
    expect(detailsCalls(typ)[0]).toContain('Craft');
    expect(encounterCalls(typ)).toBe(1);
    const list = typ.slice(typ.indexOf('#o2t-encounter('));
    expect(list).toContain('Fen Hare');
    expect(list).toContain('Lost Pilgrim');
    expect(list.indexOf('Fen Hare')).toBeLessThan(list.indexOf('Lost Pilgrim'));
  });

  // US-053 AC-9 (#233): the sample's `o2t-keep` block (Vault Compiler US-9.9)
  // keeps the next heading's section, heading included, and is not printed.
  it('keeps the Skill Card section of its o2t-keep block', async () => {
    const {typ} = await convertSample(sample);
    expect(typ.split('<o2t-keep-start>').length - 1).toBe(1);
    const start = typ.indexOf('<o2t-keep-start>');
    const region = typ.slice(start, typ.indexOf('<o2t-keep-end>', start));
    expect(region).toContain('Skill Card');
    expect(region).toContain('Practice makes a steady hand.');
    expect(typ).not.toContain('o2t-keep\n');
  });
});

/** US-046 AC-2: the answer as the kept file writes it. */
async function answerText(): Promise<string> {
  const api = createStatblockTypstApi({
    settings: async () => ({entries: ENTRIES}),
    readIconBytes: async (path) =>
      new TextEncoder().encode(
        `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${path} --></svg>`,
      ),
    fonts: async () => [],
  });
  const answer = await api.statblockTypst(
    {
      vigour: 11,
      might: 4,
      wits: 2,
      speed: 5,
      attacks: ['Kick: 2d6', '**Bite**: 1d6'],
      skills: ['Quick Step', 'Keen Nose'],
      tags: ['beast'],
    },
    {heading: 'Fen Hare'},
  );
  return (
    JSON.stringify(
      answer,
      (_k, v: unknown) =>
        v instanceof Uint8Array
          ? {base64: Buffer.from(v).toString('base64')}
          : v,
      2,
    ) + '\n'
  );
}

describe('US-046 AC-2: the statblock answer for Game Card Creator', () => {
  it('equals the kept file, byte for byte', async () => {
    const kept = readFileSync(
      join(CONTRACT, 'o2t-statblock-answer.json'),
      'utf8',
    );
    expect(await answerText()).toBe(kept);
  });

  it('is the same input as the US-039 command-line answer (guard)', () => {
    const cli = readFileSync('tests/support/us-039-answer-cli.ts', 'utf8');
    for (const part of [
      'vigour: 11',
      'might: 4',
      'wits: 2',
      'speed: 5',
      "attacks: ['Kick: 2d6', '**Bite**: 1d6']",
      "skills: ['Quick Step', 'Keen Nose']",
      "tags: ['beast']",
      "{heading: 'Fen Hare'}",
    ]) {
      expect(cli).toContain(part);
    }
  });
});

describe('US-046 AC-4: one name per block', () => {
  // The TypeScript parser reads the code, so comments never count
  // (SCAR-023). Block names only: the first argument of a code-block
  // processor, and a string holding a fence. The Typst labels `<o2t-entry>`
  // the compile reads back are another name (amended at G4 #198).
  it('src/plugin names the blocks only by the constants', () => {
    const NAME = /^o2t-(?:entry|details)$/;
    const FENCE = /```o2t-(?:entry|details)(?![\w-])/;
    const offenders: string[] = [];
    let processors = 0;
    const walk = (dir: string): void => {
      for (const e of readdirSync(dir, {withFileTypes: true})) {
        const path = join(dir, e.name);
        if (e.isDirectory()) walk(path);
        else if (path.endsWith('.ts')) {
          const source = ts.createSourceFile(
            path,
            readFileSync(path, 'utf8'),
            ts.ScriptTarget.Latest,
            true,
          );
          const at = (node: ts.Node): string =>
            `${path}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
          const visit = (node: ts.Node): void => {
            if (
              ts.isCallExpression(node) &&
              ts.isPropertyAccessExpression(node.expression) &&
              node.expression.name.text === 'registerMarkdownCodeBlockProcessor'
            ) {
              processors++;
              const first = node.arguments[0];
              if (
                first !== undefined &&
                ts.isStringLiteralLike(first) &&
                NAME.test(first.text)
              )
                offenders.push(at(first));
            }
            if (ts.isStringLiteralLike(node) && FENCE.test(node.text))
              offenders.push(at(node));
            ts.forEachChild(node, visit);
          };
          visit(source);
        }
      }
    };
    walk('src/plugin');
    // Guard: the check reaches the processors it is about.
    expect(processors).toBeGreaterThanOrEqual(2);
    expect(offenders).toEqual([]);
  });
});
