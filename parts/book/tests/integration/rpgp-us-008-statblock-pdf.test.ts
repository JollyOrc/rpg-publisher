// RPG Publisher US-008 AC-1 to AC-5, AC-9, AC-10 (test plan items 22 to 26,
// 29, 30, the PDF level) — the statblock of other game systems in the Book
// PDF: the skills label, the saves row, the ability table with its size
// rule, the order of the parts, the named blocks, a statblock taller than the
// page, and a preset without `stats`. Text and positions are read back from
// the PDF (`pageRuns`), the helper's own record is the `<o2t-statblock>` fact
// (`Us008Fact`, tests/support/rpgp-us-008.ts); expected values come from the
// story, never from the code.
//
// Page: the book helper's A5 print preset (text width 113 mm). Measured with
// the bundled compiler (Typst 0.14.2, Libertinus Serif, 2026-12-11, SCAR-024):
// six columns of 8.86 mm (statblock 55 % = 62.15 mm, 2 mm inset + 0.075 mm
// frame each side, five 1 mm gutters). Widths in mm:
//   `14 (+2)` (every Fen Witch value but `8 (−1)`): 5.83 at 6 pt, 7.77 at 8 pt,
//     8.74 at 9 pt, 9.23 at 9.5 pt, 10.69 at 11 pt -> 9 pt is the largest
//     0.5 pt step that fits 8.86 (AC-3); with `sizes.value: 8` the start is 8.
//   `18/00 (+3) (+1)`: 12.34 at 6 pt (fits no column on one line); its parts
//     `18/00` 4.62, `(+3)` 3.33, `(+1)` 3.33 each fit a column, `18/00 (+3)`
//     8.48 fits too -> size 6, wraps at a space: `(+1)` on a second line.
//   `1234567890123456` (no space): 15.75 at 6 pt -> wider than a column even
//     then: drawn as written, `wide: ['STR']`.
//
// The post-compile warning path (assumed, named here as the code tickets must
// build it, as `unsettledFitWarnings` of US-028 AC-20): `statblockWarnings`
// in `src/core/entries/report.ts` takes the `<o2t-statblock>` facts of the
// compile and returns `Warning`s `{code, message, line?}`:
//   STATBLOCK_TOO_TALL `"<band>"` for a fact with `height > room`;
//   STATBLOCK_VALUE_TOO_WIDE `"<band>": <labels joined by ", ">` for a fact
//   whose table has `wide` labels. The export and publish reports add them
//   from the compile's facts (worker `readLayoutFacts`, `run-export.ts`) as
//   they do `entryLayoutWarnings`.
// Bold is read from the font of each show operator (`boldRuns` below,
// checked on a known page first, SCAR-028).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11).
import {afterAll, describe, expect, it} from 'vitest';
import {contentTokens, openPdf, type PdfFile} from '../../src/core/pdf/reader';
import {pageObjects, pageRuns, type TextRun} from '../../src/core/pdf/text';
import {compileSource} from '../support/book';
import {entry} from '../support/entries';
import {
  compileEntries,
  disposeEntriesCompiler,
  inOrder,
} from '../support/entries-pdf';
import {
  ABILITIES,
  FEN_WITCH_YAML,
  REED_HAG_YAML,
  US008_CODES,
  WITCH_ENTRIES,
  WITCH_ENTRIES_ORDERED,
  WITCH_ORDER,
  WITCH_TEXT,
  type Us008Fact,
} from '../support/rpgp-us-008';

const LIMIT = 120_000;
afterAll(disposeEntriesCompiler);

const FEN_WITCH = entry('### Fen Witch', FEN_WITCH_YAML);
const REED_HAG = entry('### Reed Hag', REED_HAG_YAML);

/** Compiles `source` with `entries`; the facts typed as US-008's. */
async function compile(source: string, entries: unknown = WITCH_ENTRIES) {
  const c = await compileEntries(source, {over: {entries}});
  return {
    ...c,
    facts: c.statblocks as unknown as Us008Fact[],
    text: c.pages.map((p) => p.text).join(' '),
  };
}
const withStatblock = (extra: Record<string, unknown>) => ({
  ...WITCH_ENTRIES,
  statblock: {...WITCH_ENTRIES.statblock, ...extra},
});
const runText = (r: TextRun): string =>
  r.items.map((i) => ('ch' in i ? i.ch : '')).join('');

/** The Fen Witch's yaml with the `str` line replaced. */
const witchWithStr = (value: string): string =>
  entry(
    '### Fen Witch',
    FEN_WITCH_YAML.map((l) => (l.startsWith('str:') ? `str: "${value}"` : l)),
  );

/**
 * Per page, the runs (`pageRuns`) with whether their show operator's font is
 * a bold face (base font name ends in Bold). Matches the shows of the content
 * stream to the runs by index (one run per show operator, text.ts).
 */
function boldRuns(
  pdf: Uint8Array,
): {run: TextRun; text: string; bold: boolean}[][] {
  const file: PdfFile = openPdf(pdf);
  const all = pageRuns(file);
  return pageObjects(file).map((id, p) => {
    const page = file.object(id);
    const res = /\/Resources\s+(\d+)\s+0\s+R/.exec(page);
    const resources = res === null ? page : file.object(Number(res[1]));
    const ref = /\/Font\s+(\d+)\s+0\s+R/.exec(resources);
    const block =
      ref !== null
        ? file.object(Number(ref[1]))
        : (/\/Font\s*<<([^>]*)>>/.exec(resources)?.[1] ?? '');
    const base = new Map<string, string>();
    for (const m of block.matchAll(/\/([^\s/<>[\]()]+)\s+(\d+)\s+0\s+R/g)) {
      const name = /\/BaseFont\s*\/(?:[A-Z]{6}\+)?([^\s/>]+)/.exec(
        file.object(Number(m[2])),
      );
      base.set(m[1] as string, name?.[1] ?? '');
    }
    const one = /\/Contents\s+(\d+)\s+0\s+R/.exec(page);
    const list = /\/Contents\s*\[([^\]]*)\]/.exec(page);
    const content =
      list !== null
        ? [...(list[1] ?? '').matchAll(/(\d+)\s+0\s+R/g)]
            .map((m) => file.stream(Number(m[1])))
            .join('\n')
        : one === null
          ? ''
          : file.stream(Number(one[1]));
    const fontPerShow: string[] = [];
    let name = '';
    for (const t of contentTokens(content)) {
      if (t.t === 'name') name = t.v;
      if (t.t === 'op' && (t.v === 'TJ' || t.v === 'Tj'))
        fontPerShow.push(base.get(name) ?? '');
    }
    const runs = all[p] ?? [];
    if (runs.length !== fontPerShow.length)
      throw new Error(
        `bold reader: ${runs.length} runs, ${fontPerShow.length} shows`,
      );
    return runs.map((run, i) => ({
      run,
      text: runText(run),
      bold: /Bold/.test(fontPerShow[i] ?? ''),
    }));
  });
}

describe('US-008 the readers used below, checked on a known page', () => {
  it(
    'US-008 AC-5 (reader): boldRuns tells a bold run from a plain one',
    async () => {
      const pdf = await compileSource(
        '#set text(font: "Libertinus Serif", size: 10pt)\n*Heavy* light',
      );
      const runs = boldRuns(pdf).flat();
      expect(runs.find((r) => r.text.includes('Heavy'))?.bold).toBe(true);
      expect(runs.find((r) => r.text.includes('light'))?.bold).toBe(false);
    },
    LIMIT,
  );
});

describe('US-008 AC-1 the skills label', () => {
  it(
    'US-008 AC-1: skillsLabel Special prints `Special: Herbalism +5, Stealth +4`',
    async () => {
      const {text} = await compile(FEN_WITCH);
      expect(text).toContain(WITCH_TEXT.skills);
      expect(text).not.toContain('Skills:');
    },
    LIMIT,
  );

  it(
    'US-008 AC-1: without skillsLabel the line reads `Skills: Herbalism +5, Stealth +4` as before',
    async () => {
      const {skillsLabel: _unused, ...rest} = WITCH_ENTRIES.statblock;
      void _unused;
      const {text} = await compile(FEN_WITCH, {
        ...WITCH_ENTRIES,
        statblock: rest,
      });
      expect(text).toContain('Skills: Herbalism +5, Stealth +4');
    },
    LIMIT,
  );
});

describe('US-008 AC-2 more rows', () => {
  it(
    'US-008 AC-2: the Fen Witch prints `Saves Wis +5, Con +3`; the Reed Hag, with no value, no Saves',
    async () => {
      const witch = await compile(FEN_WITCH);
      expect(witch.text).toContain(WITCH_TEXT.saves);
      expect(witch.facts[0]?.parts).toContain('defence');
      const hag = await compile(REED_HAG);
      expect(hag.text).not.toContain('Saves');
      expect(hag.facts[0]?.parts).not.toContain('defence');
    },
    LIMIT,
  );
});

describe('US-008 AC-3 the table row', () => {
  it(
    'US-008 AC-3: six labels above six values, as written, in preset order',
    async () => {
      const {text, facts} = await compile(FEN_WITCH);
      expect(inOrder(text, WITCH_TEXT.labels)).toBe(true);
      for (const v of WITCH_TEXT.values) expect(text, v).toContain(v);
      expect(facts[0]?.parts).toContain('abilities');
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: the Fen Witch row is set at 9 pt on A5 (value size 11 by default)',
    async () => {
      const {facts, pdf} = await compileWithPdf(FEN_WITCH);
      expect(facts[0]?.tables).toEqual([
        {name: 'abilities', size: 9, wide: []},
      ]);
      // the drawn size agrees with the record (read from the PDF)
      const run = pageRuns(openPdf(pdf))
        .flat()
        .find((r) => runText(r).includes('14 (+2)'));
      expect(run?.size).toBeCloseTo(9, 1);
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: columns run left to right and each value sits under its label',
    async () => {
      const {pdf} = await compileWithPdf(FEN_WITCH);
      const runs = pageRuns(openPdf(pdf)).flat();
      const at = (t: string) => runs.find((r) => runText(r) === t);
      const pairs = WITCH_TEXT.labels.map((l, i) => [
        at(l),
        at(WITCH_TEXT.values[i] as string),
      ]);
      for (const [label, value] of pairs) {
        expect(label).toBeDefined();
        expect(value).toBeDefined();
        expect(label!.y).toBeGreaterThan(value!.y);
        expect(
          Math.abs((label!.x0 + label!.x1) / 2 - (value!.x0 + value!.x1) / 2),
        ).toBeLessThan(2);
      }
      const xs = pairs.map(([l]) => l!.x0);
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: sizes.value 8 starts from 8 pt (the preset’s size, SCAR-019)',
    async () => {
      const {facts} = await compile(
        FEN_WITCH,
        withStatblock({sizes: {value: 8}}),
      );
      expect(facts[0]?.tables).toEqual([
        {name: 'abilities', size: 8, wide: []},
      ]);
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: a value too long for a column at any size above 6 pt takes the row to 6 pt and wraps at its space',
    async () => {
      const {facts, pdf} = await compileWithPdf(
        witchWithStr('18/00 (+3) (+1)'),
      );
      expect(facts[0]?.tables).toEqual([
        {name: 'abilities', size: 6, wide: []},
      ]);
      const runs = pageRuns(openPdf(pdf)).flat();
      const first = runs.find((r) => runText(r).includes('18/00'));
      const last = runs.find((r) => runText(r) === '(+1)');
      expect(first).toBeDefined();
      expect(last).toBeDefined();
      expect(runText(first!)).not.toContain('(+1)');
      expect(first!.y).toBeGreaterThan(last!.y);
      expect(first!.size).toBeCloseTo(6, 1);
      // the other values of the row are at 6 pt too
      const dex = runs.find((r) => runText(r).includes('14 (+2)'));
      expect(dex?.size).toBeCloseTo(6, 1);
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: a part wider than a column at 6 pt is drawn as written and recorded as wide, with the warning',
    async () => {
      const {facts, text} = await compile(witchWithStr('1234567890123456'));
      expect(facts[0]?.tables).toEqual([
        {name: 'abilities', size: 6, wide: ['STR']},
      ]);
      expect(text).toContain('1234567890123456');
      const {statblockWarnings} = await loadReport();
      const warnings = statblockWarnings(facts);
      expect(
        warnings
          .filter((w) => w.code === 'STATBLOCK_VALUE_TOO_WIDE')
          .map((w) => w.message),
      ).toEqual(['"Fen Witch": STR']);
    },
    LIMIT,
  );

  it(
    'US-008 AC-3: a creature with no CON leaves the column out; the other labels stay',
    async () => {
      const {text} = await compile(REED_HAG);
      expect(text).not.toContain('CON');
      expect(inOrder(text, ['STR', 'DEX', 'INT', 'WIS', 'CHA'])).toBe(true);
    },
    LIMIT,
  );
});

describe('US-008 AC-4 the order of the parts', () => {
  // The story's order names `attacks`; the Fen Witch has none, and a part
  // with no content is not drawn, so it is not in the record.
  const DRAWN = WITCH_ORDER.filter((p) => p !== 'attacks');

  it(
    'US-008 AC-4: a full order is drawn as listed; the fact lists the parts after the band',
    async () => {
      const {facts, text} = await compile(FEN_WITCH, WITCH_ENTRIES_ORDERED);
      expect(facts[0]?.parts).toEqual(['band', ...DRAWN]);
      expect(
        inOrder(text, [
          'Fen Witch',
          'STR',
          'HP',
          'AC 13',
          WITCH_TEXT.saves,
          WITCH_TEXT.skills,
          WITCH_TEXT.blockLabel,
        ]),
        text,
      ).toBe(true);
    },
    LIMIT,
  );

  it(
    'US-008 AC-4: without `order` the built-in order holds: rows after traits, blocks after skills',
    async () => {
      const {facts, text} = await compile(FEN_WITCH);
      expect(facts[0]?.parts).toEqual([
        'band',
        'boxes',
        'attributes',
        'abilities',
        'defence',
        'skills',
        'spells',
      ]);
      expect(
        inOrder(text, [
          'HP',
          'AC 13',
          'STR',
          WITCH_TEXT.saves,
          WITCH_TEXT.skills,
          WITCH_TEXT.blockLabel,
        ]),
        text,
      ).toBe(true);
    },
    LIMIT,
  );

  it(
    'US-008 AC-4: a partial order puts the parts it leaves out at the end, in the built-in order',
    async () => {
      const {facts, text} = await compile(
        FEN_WITCH,
        withStatblock({order: ['spells', 'defence']}),
      );
      expect(facts[0]?.parts).toEqual([
        'band',
        'spells',
        'defence',
        'boxes',
        'attributes',
        'abilities',
        'skills',
      ]);
      expect(
        inOrder(text, [
          WITCH_TEXT.blockLabel,
          WITCH_TEXT.saves,
          'HP',
          'AC 13',
          'STR',
          WITCH_TEXT.skills,
        ]),
        text,
      ).toBe(true);
    },
    LIMIT,
  );
});

describe('US-008 AC-5 named blocks', () => {
  it(
    'US-008 AC-5: Spellcasting, bold item names, then their texts',
    async () => {
      const {pdf, text} = await compileWithPdf(FEN_WITCH);
      expect(
        inOrder(text, [
          WITCH_TEXT.blockLabel,
          'At will',
          'mend, minor light',
          '1/day each',
          'fog cloud, sleep',
        ]),
        text,
      ).toBe(true);
      const runs = boldRuns(pdf).flat();
      const bold = (needle: string) =>
        runs.find((r) => r.text.includes(needle))?.bold;
      expect(bold(WITCH_TEXT.blockLabel)).toBe(true);
      for (const item of WITCH_TEXT.items) {
        expect(bold(item.name), item.name).toBe(true);
        expect(bold(item.text), item.text).toBe(false);
      }
      // the story (fixed at G2): the name and its colon in bold, the text not
      for (const item of WITCH_TEXT.items) {
        const run = runs.find((r) => r.bold && r.text.includes(item.name));
        expect(run?.text.trim(), item.name).toMatch(/:$/);
        expect(run?.text, item.name).not.toContain(item.text);
      }
    },
    LIMIT,
  );

  it(
    'US-008 AC-5: a single text without `: ` is one item, printed whole and not bold',
    async () => {
      const {pdf, text} = await compileWithPdf(REED_HAG);
      expect(text).toContain('Spellcasting');
      expect(text).toContain('Whispers to drowned things');
      const run = boldRuns(pdf)
        .flat()
        .find((r) => r.text.includes('Whispers'));
      expect(run?.text).toContain('Whispers to drowned things');
      expect(run?.bold).toBe(false);
    },
    LIMIT,
  );
});

describe('US-008 AC-9 taller than a page', () => {
  const SPELLS = Array.from(
    {length: 45},
    (_, i) =>
      `  - "Charm ${i + 1}: a drifting wisp of grey fen light that draws the unwary toward black water and keeps them there until dawn"`,
  );
  const TALL = entry(
    '### Fen Witch',
    FEN_WITCH_YAML.filter(
      (l) =>
        !l.startsWith('spells:') &&
        !l.startsWith('  - "At') &&
        !l.startsWith('  - "1/'),
    ).concat('spells:', SPELLS),
  );

  it(
    'US-008 AC-9: a statblock taller than the text height is drawn unbroken and reported once',
    async () => {
      const {facts, pages} = await compile(TALL);
      expect(facts).toHaveLength(1);
      const fact = facts[0] as Us008Fact;
      expect(fact.room).toBeGreaterThan(80);
      expect(fact.height).toBeGreaterThan(fact.room);
      // one block: the first and the last item are on the same page
      const pageOf = (needle: string) =>
        pages.findIndex((p) => p.text.includes(needle));
      expect(pageOf('Charm 1')).toBeGreaterThanOrEqual(0);
      expect(pageOf('Charm 45')).toBe(pageOf('Charm 1'));
      const {statblockWarnings} = await loadReport();
      expect(
        statblockWarnings(facts)
          .filter((w) => US008_CODES.includes(w.code as never))
          .map((w) => `${w.code} ${w.message}`),
      ).toEqual(['STATBLOCK_TOO_TALL "Fen Witch"']);
    },
    LIMIT,
  );

  it(
    'US-008 AC-9: the normal Fen Witch fits its page and gives no warning',
    async () => {
      const {facts} = await compile(FEN_WITCH);
      const fact = facts[0] as Us008Fact;
      expect(fact.room).toBeGreaterThan(80);
      expect(fact.height).toBeGreaterThan(0);
      expect(fact.height).toBeLessThanOrEqual(fact.room);
      const {statblockWarnings} = await loadReport();
      expect(statblockWarnings(facts)).toEqual([]);
    },
    LIMIT,
  );
});

describe('US-008 AC-10 a statblock without stats', () => {
  it(
    'US-008 AC-10: a preset with only a table row draws its statblock',
    async () => {
      const entries = {
        statblock: {
          rows: [{name: 'abilities', table: true, fields: [...ABILITIES]}],
        },
      };
      const {facts, text} = await compile(FEN_WITCH, entries);
      // Corrected at #21 (G4): the Fen Witch has `skills`, a built-in part
      // drawn whenever the entry has items (AC-4), so it follows the table.
      expect(facts.map((f) => f.parts)).toEqual([
        ['band', 'abilities', 'skills'],
      ]);
      expect(inOrder(text, WITCH_TEXT.labels)).toBe(true);
      for (const v of WITCH_TEXT.values) expect(text).toContain(v);
    },
    LIMIT,
  );
});

// --- helpers that need the compiled PDF -------------------------------------

/** `compile` plus the PDF bytes. */
async function compileWithPdf(
  source: string,
  entries: unknown = WITCH_ENTRIES,
) {
  const c = await compile(source, entries);
  return {...c, pdf: c.pdf};
}

interface ReportModule {
  statblockWarnings(
    facts: readonly Us008Fact[],
  ): {code: string; message: string; line?: number}[];
}
const REPORT = '../../src/core/entries/report';
/** Loaded at run time: the function does not exist yet. */
async function loadReport(): Promise<ReportModule> {
  const path: string = REPORT;
  const mod = (await import(/* @vite-ignore */ path)) as Partial<ReportModule>;
  expect(typeof mod.statblockWarnings, 'statblockWarnings is exported').toBe(
    'function',
  );
  return mod as ReportModule;
}
