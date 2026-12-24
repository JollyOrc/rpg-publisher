// US-036 AC-5 (amendment for #124) — the A4 sheet's state icons are read in
// every export with `entries.encounterSheetFile: true`, whether or not the
// note has a statblock entry or an encounter block. Unread, the sheet's
// icons counted as invalid: one false ASSET_INVALID per icon and a sheet
// without icons. A missing or really invalid icon still warns once; without
// the A4 file the icons stay unread.
// Source of truth: docs/user-stories/US-036-encounter-sheet.md.
// Written red at G2 of #124 (2026-12-24); the invented Lantern Coast notes.
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {convert} from '../../src/core/convert';
import {FakeIndex, NOTE_PATH, SETTINGS} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {ICONS} from '../support/entries-pdf';

const ENCOUNTER = [
  '```o2t-encounter',
  'title: Coast Watch',
  'rows:',
  '  - name: Gull',
  '```',
];
const quote = (lines: readonly string[]): string =>
  lines.map((line) => `> ${line}`).join('\n');
const FILL = '# Lantern Coast\n\nThe lamp keepers watch the tide.\n';

/** The notes of the story's examples: with and without a usable block. */
const NOTES = {
  plain: FILL,
  'entry in a quote': `${FILL}\n${quote(['```o2t-entry', 'might: 4', '```'])}\n`,
  'encounter in a quote': `${FILL}\n${quote(ENCOUNTER)}\n`,
  'empty chapter': `${FILL}\n## Beasts\n\nNo beast yet.\n`,
};
const WITH_BLOCK = {
  entry: `${FILL}\n${entry('### Marsh Hare', ['might: 4', 'vigour: 3'])}\n`,
  encounter: `${FILL}\n${ENCOUNTER.join('\n')}\n`,
};

const bytes = (svg: string) => new TextEncoder().encode(svg);

interface Out {
  assets: string[];
  icons: number;
  noIcon: number;
  sheet: string | undefined;
  reads: Set<string>;
  readCount: number;
}

/** Converts `source` with the sheet switches `over`; `files` may break or drop icons. */
async function exportOf(
  source: string,
  over: Record<string, unknown>,
  files: Record<string, string> = ICONS,
  chapters?: string[],
): Promise<Out> {
  const index = new FakeIndex([NOTE_PATH, ...Object.keys(files)]);
  for (const [path, svg] of Object.entries(files))
    index.images.set(path, bytes(svg));
  const settings = {
    ...SETTINGS,
    entries: {...ENTRIES, ...over, ...(chapters ? {chapters} : {})},
  } as unknown as ConvertSettings;
  const result = await convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings,
    assets: index,
  });
  const sheet = result.sheetTyp;
  return {
    assets: result.warnings
      .filter((w) => w.code.startsWith('ASSET_'))
      .map((w) => `${w.code} ${w.message.split('/').pop()}`),
    icons: (sheet?.match(/icon: "[^#]/g) ?? []).length,
    noIcon: (sheet?.match(/icon: none/g) ?? []).length,
    sheet,
    reads: new Set(index.reads.filter((p) => p.startsWith('Icons/'))),
    readCount: index.reads.filter((p) => p.startsWith('Icons/')).length,
  };
}
const A4 = {encounterSheetFile: true};
const chaptersOf = (name: string) =>
  name === 'empty chapter' ? ['Beasts'] : undefined;

describe('US-036 AC-5 (#124) the A4 sheet reads its icons in every export', () => {
  it.each(Object.entries(NOTES))(
    'US-036 AC-5: %s with the A4 file on: no warning, all five icons on the sheet',
    async (name, source) => {
      const out = await exportOf(source, A4, ICONS, chaptersOf(name));
      expect(out.assets).toEqual([]);
      expect(out.icons).toBe(5);
      expect(out.noIcon).toBe(0);
      expect(out.reads.size).toBe(5);
    },
  );

  it.each(Object.entries(WITH_BLOCK))(
    'US-036 AC-5: a note with an %s block is unchanged: no warning, five icons',
    async (_name, source) => {
      const out = await exportOf(source, A4);
      expect(out.assets).toEqual([]);
      expect(out.icons).toBe(5);
      expect(out.noIcon).toBe(0);
    },
  );

  it('US-036 AC-5: both sheets on, no block: no warning, five icons on the A4 file', async () => {
    const out = await exportOf(FILL, {...A4, encounterSheet: true});
    expect(out.assets).toEqual([]);
    expect(out.icons).toBe(5);
  });

  it.each([
    ['plain', FILL],
    ['encounter', WITH_BLOCK.encounter],
  ])(
    'US-036 AC-5: one icon missing (%s note): one ASSET_MISSING, the other four printed',
    async (_name, source) => {
      const files = {...ICONS};
      delete files['Icons/hurt.svg'];
      const out = await exportOf(source, A4, files);
      expect(out.assets).toEqual(['ASSET_MISSING hurt.svg']);
      expect(out.icons).toBe(4);
      expect(out.noIcon).toBe(1);
    },
  );

  it.each([
    ['plain', FILL],
    ['encounter', WITH_BLOCK.encounter],
  ])(
    'US-036 AC-5: one icon broken (%s note): one ASSET_INVALID, the other four printed',
    async (_name, source) => {
      const files = {...ICONS, 'Icons/hurt.svg': 'not an image'};
      const out = await exportOf(source, A4, files);
      expect(out.assets).toEqual(['ASSET_INVALID hurt.svg']);
      expect(out.icons).toBe(4);
      expect(out.noIcon).toBe(1);
    },
  );

  it.each([
    ['no sheet', {}],
    ['only the page in the book', {encounterSheet: true}],
  ])(
    'US-036 AC-5: %s and no block: no warning, no sheet file, the icons are not read',
    async (_name, over) => {
      const out = await exportOf(FILL, over);
      expect(out.assets).toEqual([]);
      expect(out.sheet).toBeUndefined();
      expect(out.reads.size).toBe(0);
    },
  );

  it('US-036 AC-5: each icon is read once, not once per use', async () => {
    const out = await exportOf(FILL, A4);
    expect(out.readCount).toBe(5);
  });
});
