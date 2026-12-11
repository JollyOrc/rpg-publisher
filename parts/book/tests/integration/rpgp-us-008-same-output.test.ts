// RPG Publisher US-008 AC-7 (test plan item 21): a preset without any of the
// new statblock keys gives the same output as before US-008. The Book part's
// four forms of a statblock are hashed — the Typst and the PDF of an entries
// note, the answer of `api.statblockTypst` (what Cards draws) and the
// preview's drawn elements (`o2t-entry` and `renderStatblock`) — and compared
// with the list taken from the code before US-008 (`RPG_SNAPSHOT=1` writes the
// list; SCAR-018: taken once, before the first change, and only read after).
// The preset is US-030's example (the statblock of the RoA-style sample preset
// `tests/fixtures/sample/presets/Entries.md`), with and without a coloured
// look; every creature is invented (SCAR-035).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {parse} from 'yaml';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createEntryProcessor} from '../../src/plugin/entries/processor';
import {createStatblockTypstApi} from '../../src/plugin/entries/typst-api';
import {ENTRIES, FEN_HARE, FEN_HARE_YAML, entry} from '../support/entries';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';
import {FakeEl} from '../support/fake-obsidian';

const HEAVY = 240_000;
const LIST = join(__dirname, '..', 'fixtures', 'rpgp-us-008-same-output.sha256');

/** US-044's filled band and a coloured frame: the look keys of the sample. */
const COLOUR = {
  ...ENTRIES,
  statblock: {
    ...ENTRIES.statblock,
    fill: '#fbe2c5',
    frame: {color: '#7a4a2e', width: 0.75},
    rules: {color: '#7a4a2e', width: 0.4},
    bandFill: '#7a4a2e',
    bandColor: '#fbe2c5',
  },
};

/** A second creature: no skills, no track, a trait set, one value missing. */
const MARSH_LANTERN = entry(
  '### Marsh Lantern',
  [
    'vigour: 4',
    'might: 1',
    'speed: 7',
    'move: Glide',
    'attacks:',
    '  - "Glare: 1d4"',
    'tags:',
    '  - magical',
  ],
  ['A pale light over the reeds that leads walkers astray.'],
);
const NOTE = ['# Menagerie', '', FEN_HARE, '', MARSH_LANTERN, ''].join('\n');

const sha = (bytes: Uint8Array | string): string =>
  createHash('sha256').update(bytes).digest('hex');

/**
 * The PDF with its compile time blanked: Typst writes the time of the compile
 * (`/CreationDate`, `/ModDate`, the XMP dates) and an ID that may follow it;
 * every other byte is compared (measured 2026-12-11: two compiles in one
 * second are byte-equal, compiles in different seconds differ only there).
 */
function stable(pdf: Uint8Array): string {
  return Buffer.from(pdf)
    .toString('latin1')
    .replace(/D:\d{14}Z/g, 'D:00000000000000Z')
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+00:00/g, '0000-00-00T00:00:00+00:00')
    .replace(/\/ID \[\([^)]*\) \([^)]*\)\]/g, '/ID [() ()]')
    .replace(/(<xmpMM:(?:Document|Instance)ID>)[^<]*/g, '$1');
}

/** The drawn element tree as text: tag, classes, attributes, text, children. */
function tree(el: FakeEl, depth = 0): string {
  const self = [
    '  '.repeat(depth) + el.tag,
    [...el.classes].sort().join('.'),
    JSON.stringify(el.attrs),
    JSON.stringify(el.text),
  ].join(' ');
  return [self, ...el.children.map((c) => tree(c, depth + 1))].join('\n');
}

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10H0z" fill="#000"/></svg>';

/** The answer as Book's kept file writes it (bytes as base64). */
const kept = (answer: unknown): string =>
  JSON.stringify(
    answer,
    (_k, v: unknown) =>
      v instanceof Uint8Array ? {base64: Buffer.from(v).toString('base64')} : v,
    2,
  );

describe('US-008 AC-7: the same statblock output as before US-008', () => {
  const hashes: string[] = [];
  beforeAll(async () => {
    for (const [name, entries] of [
      ['plain', ENTRIES],
      ['colour', COLOUR],
    ] as const) {
      const c = await compileEntries(NOTE, {over: {entries}});
      hashes.push(`${sha(c.result.typ)}  book/${name}.typ`);
      hashes.push(`${sha(stable(c.pdf))}  book/${name}.pdf`);

      const api = createStatblockTypstApi({
        settings: async () => ({entries}),
        readIconBytes: async (path) =>
          new TextEncoder().encode(
            `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${path} --></svg>`,
          ),
        fonts: async () => [],
      });
      const data = parse(FEN_HARE_YAML.join('\n')) as Record<string, unknown>;
      const answer = await api.statblockTypst(data, {heading: 'Fen Hare'});
      hashes.push(`${sha(kept(answer))}  api/${name}.json`);

      const processor = createEntryProcessor({
        settings: async () => ({entries}),
        readIcon: async () => ICON,
        heading: () => 'Fen Hare',
        fileName: () => 'Rules',
        inContainer: () => false,
      } as never);
      const el = new FakeEl();
      await processor.handler(FEN_HARE_YAML.join('\n') + '\n', el, {});
      hashes.push(`${sha(tree(el))}  preview/${name}.txt`);
    }
    if (process.env.RPG_SNAPSHOT === '1') {
      writeFileSync(LIST, `${hashes.join('\n')}\n`);
    }
  }, HEAVY);
  afterAll(disposeEntriesCompiler);

  it('US-008 AC-7: every form equals the list taken before the change', () => {
    expect(existsSync(LIST)).toBe(true);
    const before = readFileSync(LIST, 'utf8').trim().split('\n');
    expect(hashes).toHaveLength(8);
    expect(hashes).toEqual(before);
  });
});
