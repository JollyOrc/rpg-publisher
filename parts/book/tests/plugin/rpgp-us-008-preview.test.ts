// RPG Publisher US-008 AC-1 to AC-5, AC-7, AC-10 in the preview and the API:
// the `o2t-entry` processor and `renderStatblock` draw the skills label, the
// saves row, the ability table (a missing value shown as —), the named block
// and the parts in the preset's order; a preset without the new keys draws no
// new element; a preset without `stats` draws its statblock, and the API
// refuses with `no-statblock` only when nothing at all is set. Expected values
// come from the story and the support file, never from the code. The
// processor and the API are loaded at run time (as US-035 and US-039).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11).
import {describe, expect, it} from 'vitest';
import {parse} from 'yaml';
import {ENTRIES, FEN_HARE_YAML} from '../support/entries';
import {FakeEl} from '../support/fake-obsidian';
import {
  ABILITIES,
  FEN_WITCH_YAML,
  OLD_PREVIEW_CLASS,
  PREVIEW_CLASS,
  REED_HAG_YAML,
  WITCH_ENTRIES,
  WITCH_ENTRIES_ORDERED,
  WITCH_ORDER,
  WITCH_TEXT,
} from '../support/rpgp-us-008';

const PROCESSOR = '../../src/plugin/entries/processor';
const TYPST_API = '../../src/plugin/entries/typst-api';

interface PreviewDeps {
  settings(): Promise<{entries?: unknown; colorMode?: string} | null>;
  readIcon(path: string): Promise<string | null>;
  heading(ctx: unknown): string | null;
  fileName(ctx: unknown): string;
  inContainer(ctx: unknown): boolean;
}
interface ProcessorModule {
  createEntryProcessor(deps: PreviewDeps): {
    handler: (source: string, el: unknown, ctx: unknown) => Promise<void>;
  };
  createEntriesApi(deps: PreviewDeps): {
    renderStatblock(
      el: unknown,
      data: Record<string, unknown>,
      options?: {heading?: string},
    ): Promise<{boxes: unknown[]; cells: unknown[]}>;
  };
}
interface Answer {
  ok: true;
  data: string;
  warnings: {code: string; message: string}[];
}
interface Refusal {
  ok: false;
  reason: 'no-settings' | 'no-statblock';
  message: string;
}
interface TypstApi {
  statblockTypst(
    data: Record<string, unknown>,
    options?: {heading?: string},
  ): Promise<Answer | Refusal>;
}
const loadProcessor = async (): Promise<ProcessorModule> => {
  const path: string = PROCESSOR;
  return (await import(/* @vite-ignore */ path)) as ProcessorModule;
};
const loadApi = async (): Promise<{
  createStatblockTypstApi(deps: {
    settings(): Promise<{entries?: unknown; colorMode?: string} | null>;
    readIconBytes(path: string): Promise<Uint8Array | null>;
    fonts(): Promise<Uint8Array[]>;
  }): TypstApi;
}> => {
  const path: string = TYPST_API;
  return (await import(/* @vite-ignore */ path)) as never;
};

const deps = (entries: unknown): PreviewDeps => ({
  settings: async () => ({entries}),
  readIcon: async () => null,
  heading: () => 'Fen Witch',
  fileName: () => 'Rules',
  inContainer: () => false,
});
const api = async (entries: unknown): Promise<TypstApi> =>
  (await loadApi()).createStatblockTypstApi({
    settings: async () => ({entries}),
    readIconBytes: async () => null,
    fonts: async () => [],
  });

const WITCH = FEN_WITCH_YAML.join('\n') + '\n';
const HAG = REED_HAG_YAML.join('\n') + '\n';
const dataOf = (yaml: string): Record<string, unknown> =>
  parse(yaml) as Record<string, unknown>;

/** All text under an element, no separators (a line drawn from spans). */
const flat = (el: FakeEl): string =>
  [el.text, ...el.descendants().map((x) => x.text)].join('');
const withClass = (el: FakeEl, cls: string): FakeEl[] =>
  el.descendants().filter((x) => x.classes.has(cls));
const first = (el: FakeEl, cls: string): FakeEl => {
  const found = withClass(el, cls)[0];
  expect(found, `an element with class ${cls}`).toBeDefined();
  return found as FakeEl;
};
const rootOf = (el: FakeEl): FakeEl => first(el, 'o2t-sb');

/** Both ways the preview draws: the processor and the drawing API. */
const DRAWS: [string, (entries: unknown, yaml: string) => Promise<FakeEl>][] = [
  [
    'processor',
    async (entries, yaml) => {
      const el = new FakeEl();
      await (
        await loadProcessor()
      )
        .createEntryProcessor(deps(entries))
        .handler(yaml, el, {});
      return el;
    },
  ],
  [
    'renderStatblock',
    async (entries, yaml) => {
      const el = new FakeEl();
      await (
        await loadProcessor()
      )
        .createEntriesApi(deps(entries))
        .renderStatblock(el, dataOf(yaml), {heading: 'Fen Witch'});
      return el;
    },
  ],
];

/** The part names of the direct children of `.o2t-sb` after the band. */
function partsDrawn(el: FakeEl): string[] {
  return rootOf(el)
    .children.slice(1)
    .map((child) => {
      const named = child.attrs['data-part'];
      if (named !== undefined) return named;
      const old = Object.entries(OLD_PREVIEW_CLASS).find(([, cls]) =>
        child.classes.has(cls),
      );
      return old === undefined ? `?${[...child.classes].join('.')}` : old[0];
    });
}

describe.each(DRAWS)('US-008 the preview drawn by the %s', (_name, draw) => {
  it('US-008 AC-1: skillsLabel Special gives the skills line `Special: Herbalism +5, Stealth +4`', async () => {
    const el = await draw(WITCH_ENTRIES, WITCH);
    expect(flat(first(el, OLD_PREVIEW_CLASS['skills'] as string))).toBe(
      WITCH_TEXT.skills,
    );
  });

  it('US-008 AC-1: without skillsLabel the line reads `Skills: Herbalism +5, Stealth +4`', async () => {
    const plain = {
      ...WITCH_ENTRIES,
      statblock: {...WITCH_ENTRIES.statblock, skillsLabel: undefined},
    };
    const el = await draw(plain, WITCH);
    expect(flat(first(el, OLD_PREVIEW_CLASS['skills'] as string))).toBe(
      'Skills: Herbalism +5, Stealth +4',
    );
  });

  // Added at G4 of #22 (2026-12-11): a skill with emphasis takes the
  // preview's other path (label and items drawn one by one); a mutant that
  // kept `Skills: ` there survived the tests above.
  it('US-008 AC-1: with an emphasised skill the label is still the preset\u2019s, in em', async () => {
    const yaml = WITCH.replace('  - Herbalism +5', '  - "*Herbalism* +5"');
    const el = await draw(WITCH_ENTRIES, yaml);
    const line = first(el, OLD_PREVIEW_CLASS['skills'] as string);
    expect(flat(line)).toBe(WITCH_TEXT.skills);
    const em = line.descendants().filter((d) => d.tag === 'em');
    expect(flat(em[0] as FakeEl)).toBe('Special: ');
  });

  it('US-008 AC-2: the defence row is a line `Saves Wis +5, Con +3`', async () => {
    const el = await draw(WITCH_ENTRIES, WITCH);
    const rows = withClass(el, PREVIEW_CLASS.row);
    expect(rows).toHaveLength(1);
    expect(flat(rows[0] as FakeEl)).toBe(WITCH_TEXT.saves);
    expect(rows[0]?.attrs['data-part']).toBe('defence');
  });

  it('US-008 AC-3: the table has six columns, labels above, values exactly as written', async () => {
    const el = await draw(WITCH_ENTRIES, WITCH);
    const tables = withClass(el, PREVIEW_CLASS.table);
    expect(tables).toHaveLength(1);
    expect(tables[0]?.attrs['data-part']).toBe('abilities');
    const cols = withClass(tables[0] as FakeEl, PREVIEW_CLASS.col);
    expect(cols).toHaveLength(6);
    expect(cols.map((c) => flat(first(c, PREVIEW_CLASS.colLabel)))).toEqual([
      ...WITCH_TEXT.labels,
    ]);
    expect(cols.map((c) => flat(first(c, PREVIEW_CLASS.colValue)))).toEqual([
      ...WITCH_TEXT.values,
    ]);
  });

  it('US-008 AC-5: the Spellcasting block has its label and two items, the names in strong', async () => {
    const el = await draw(WITCH_ENTRIES, WITCH);
    const blocks = withClass(el, PREVIEW_CLASS.block);
    expect(blocks).toHaveLength(1);
    const block = blocks[0] as FakeEl;
    expect(block.attrs['data-part']).toBe('spells');
    expect(flat(first(block, PREVIEW_CLASS.blockLabel))).toBe(
      WITCH_TEXT.blockLabel,
    );
    const items = withClass(block, PREVIEW_CLASS.item);
    expect(items).toHaveLength(2);
    items.forEach((item, i) => {
      const want = WITCH_TEXT.items[i]!;
      const strong = item.descendants().filter((d) => d.tag === 'strong');
      expect(strong, want.name).toHaveLength(1);
      // The story: the name and its colon in bold (**At will:**), then the text.
      expect(flat(strong[0] as FakeEl)).toBe(`${want.name}:`);
      expect(flat(item)).toContain(want.text);
    });
  });

  it('US-008 AC-3: the Reed Hag has no CON value, its column stays and shows —', async () => {
    const el = await draw(WITCH_ENTRIES, HAG);
    const cols = withClass(el, PREVIEW_CLASS.col);
    expect(cols).toHaveLength(6);
    const con = cols.find(
      (c) => flat(first(c, PREVIEW_CLASS.colLabel)) === 'CON',
    );
    expect(con, 'the CON column').toBeDefined();
    expect(flat(first(con as FakeEl, PREVIEW_CLASS.colValue))).toBe('—');
  });

  it('US-008 AC-2: the Reed Hag has no saves, so the defence row is not drawn', async () => {
    const el = await draw(WITCH_ENTRIES, HAG);
    expect(withClass(el, PREVIEW_CLASS.table)).toHaveLength(1); // the new rows exist
    expect(withClass(el, PREVIEW_CLASS.row)).toHaveLength(0);
    expect(partsDrawn(el)).not.toContain('defence');
  });

  it('US-008 AC-5: the Reed Hag has one spell text without `: `: one item, printed whole, not bold', async () => {
    const el = await draw(WITCH_ENTRIES, HAG);
    const items = withClass(el, PREVIEW_CLASS.item);
    expect(items).toHaveLength(1);
    const item = items[0] as FakeEl;
    expect(flat(item)).toBe('Whispers to drowned things');
    expect(item.descendants().filter((d) => d.tag === 'strong')).toHaveLength(
      0,
    );
  });

  it('US-008 AC-4: the built-in order has rows after the attributes and the block after the skills', async () => {
    const el = await draw(WITCH_ENTRIES, WITCH);
    expect(partsDrawn(el)).toEqual([
      'boxes',
      'attributes',
      'abilities',
      'defence',
      'skills',
      'spells',
    ]);
  });

  it("US-008 AC-4: the story's order is drawn as listed after the band (empty attacks skipped)", async () => {
    const el = await draw(WITCH_ENTRIES_ORDERED, WITCH);
    expect(partsDrawn(el)).toEqual(WITCH_ORDER.filter((n) => n !== 'attacks'));
    expect(rootOf(el).children[0]?.classes.has('o2t-sb-band')).toBe(true);
  });

  it('US-008 AC-7: a preset without the new keys draws no new element and no data-part', async () => {
    const el = await draw(ENTRIES, FEN_HARE_YAML.join('\n') + '\n');
    expect(rootOf(el).children.length).toBeGreaterThan(1);
    for (const cls of Object.values(PREVIEW_CLASS))
      expect(withClass(el, cls), cls).toHaveLength(0);
    for (const x of el.descendants())
      expect(Object.keys(x.attrs), [...x.classes].join(' ')).not.toContain(
        'data-part',
      );
  });

  it('US-008 AC-10: a preset with only a table row (no stats) draws the statblock with its table', async () => {
    const entries = {
      statblock: {
        rows: [{name: 'abilities', table: true, fields: [...ABILITIES]}],
      },
    };
    const el = await draw(entries, WITCH);
    expect(withClass(el, 'o2t-sb-notice')).toHaveLength(0);
    expect(withClass(el, 'o2t-sb-raw')).toHaveLength(0);
    const root = rootOf(el);
    expect(flat(first(root, 'o2t-sb-band'))).toContain('Fen Witch');
    const cols = withClass(root, PREVIEW_CLASS.col);
    expect(cols.map((c) => flat(first(c, PREVIEW_CLASS.colValue)))).toEqual([
      ...WITCH_TEXT.values,
    ]);
  });
});

describe('US-008 AC-10: the typst answer without stats', () => {
  const ROWS_ONLY = {
    statblock: {
      rows: [{name: 'abilities', table: true, fields: [...ABILITIES]}],
      blocks: [{key: 'spells', label: 'Spellcasting'}],
    },
  };

  it('US-008 AC-10: a preset with only a table row and a block answers ok: true', async () => {
    const answer = await (
      await api(ROWS_ONLY)
    ).statblockTypst(dataOf(WITCH), {heading: 'Fen Witch'});
    expect(answer.ok, JSON.stringify(answer)).toBe(true);
  });

  it("US-008 AC-10: the answer's data mentions the row's values and the block's items", async () => {
    const answer = await (
      await api(ROWS_ONLY)
    ).statblockTypst(dataOf(WITCH), {heading: 'Fen Witch'});
    expect(answer.ok).toBe(true);
    // Typst text: escapes (a backslash before a sign) are not part of the value.
    const text = (answer as Answer).data.replace(/\\/g, '');
    for (const v of WITCH_TEXT.values) expect(text, v).toContain(v);
    for (const l of WITCH_TEXT.labels) expect(text, l).toContain(l);
    expect(text).toContain(WITCH_TEXT.blockLabel);
    for (const item of WITCH_TEXT.items) {
      expect(text, item.name).toContain(item.name);
      expect(text, item.text).toContain(item.text);
    }
  });

  it('US-008 AC-10: an attack alone is enough for ok: true without stats', async () => {
    const answer = await (
      await api(ROWS_ONLY)
    ).statblockTypst({attacks: ['Hex: 1d6']}, {heading: 'Fen Witch'});
    expect(answer.ok, JSON.stringify(answer)).toBe(true);
  });

  it('US-008 AC-10: with no stat, row value, attack or block item set it refuses with no-statblock', async () => {
    const answer = await (
      await api(ROWS_ONLY)
    ).statblockTypst({name: 'Nobody'}, {heading: 'Nobody'});
    expect(answer).toMatchObject({ok: false, reason: 'no-statblock'});
  });
});
