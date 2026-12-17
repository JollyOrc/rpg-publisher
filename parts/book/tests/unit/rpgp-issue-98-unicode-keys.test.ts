// RPG Publisher #98, Book side: the keys and names that two authors' texts
// share compare in Unicode NFC, so `é` typed precomposed (c3 a9) and `e` +
// U+0301 (65 cc 81) are one key. The places: the property keys of an entry,
// a detail row and an encounter row against the preset's keys (US-030,
// US-038, US-043, US-008), the values that name a track cell, a tag or a
// detail value, the preset's own part names and the font family names (US-010).
// Callout style names and image kind names are ASCII-only in a preset, so no
// form can differ (guarded below). Case is still
// ignored where it was ignored. Output keeps the author's spelling. Source
// of truth: US-017 AC-2 and the "Unicode forms" rule of Compile US-3.1.
// Synthetic names only (SCAR-035); the bytes of both forms are asserted.
import {describe, expect, it} from 'vitest';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {detailsModel} from '../../src/core/details/model';
import {encounterModel} from '../../src/core/encounter/model';
import {boxColumnLabel, statblockModel} from '../../src/core/entries/model';
import {sheetData} from '../../src/core/entries/sheet';
import {
  createFontCatalog,
  familyOptions,
  resolveFonts,
  DEFAULT_FONTS,
  type FontsSettings,
} from '../../src/core/fonts';
import {lowerKeys} from '../../src/core/markers';
import {parsePreset, formatPresetError} from '../../src/core/presets';

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

/** [label, the preset's form, the note's form]. */
const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['preset NFC, note NFD', NFC, NFD],
  ['preset NFD, note NFC', NFD, NFC],
];

const CONTEXT = {heading: 'Hare', fileName: 'Hare', missing: 'omit'} as const;

describe('RPG Publisher #98: the test names are in two forms', () => {
  it('NFC and NFD of the same letter differ in bytes', () => {
    expect(hex(NFC('é'))).toBe('c3a9');
    expect(hex(NFD('é'))).toBe('65cc81');
  });
});

for (const [label, preset, note] of PAIRS) {
  describe(`RPG Publisher #98 (US-030): the statblock, ${label}`, () => {
    const entries = {
      statblock: {
        stats: [{key: preset('énergie'), label: 'Energy'}],
        traits: [{key: preset('allûre'), label: 'Pace'}],
        boxes: preset('vigueur'),
        rows: [
          {name: 'Saves', fields: [{key: preset('réflexe'), label: 'Ref'}]},
        ],
        blocks: [{key: preset('rituels'), label: 'Rites'}],
        track: [
          {label: preset('Épuisé'), icon: 'Icons/a.svg'},
          {label: 'Fine', icon: 'Icons/b.svg'},
        ],
        trackKey: preset('états'),
        trackDefault: ['Fine'],
        sum: {total: preset('total'), of: [preset('énergie')]},
      },
      tagLabels: {[preset('bête')]: 'Beast'},
    };
    const model = (data: Record<string, unknown>) =>
      statblockModel(data, entries, CONTEXT);

    it('the forms differ in bytes', () => {
      expect(hex(preset('énergie'))).not.toBe(hex(note('énergie')));
    });

    it('a stat key in the other form is read', () => {
      expect(model({[note('énergie')]: 7})?.attributes).toBe('Energy 7');
    });

    it('a trait key in the other form is read', () => {
      const m = model({[note('énergie')]: 7, [note('allûre')]: 'brisk'});
      expect(m?.traits).toBe('Pace brisk');
    });

    it('the box key in the other form gives the boxes', () => {
      const m = model({[note('vigueur')]: 11, [note('énergie')]: 1});
      expect(m?.boxes).toBe(11);
      expect(m?.boxValue).toBe('11');
    });

    it('a row key and a block key in the other form are read', () => {
      const m = model({
        [note('réflexe')]: 5,
        [note('rituels')]: ['Rite: wait'],
      });
      expect(m?.extraRows.map((r) => r.text)).toEqual(['Ref 5']);
      expect(m?.blocks.map((b) => b.key)).toEqual([preset('rituels')]);
    });

    it('the track key and a track label in the other form pick the cell', () => {
      const m = model({
        [note('énergie')]: 1,
        [note('états')]: [note('Épuisé')],
      });
      expect(m?.cells.map((c) => c.label)).toEqual([preset('Épuisé')]);
      expect(m?.checks.map((c) => c.code)).not.toContain('ENTRY_TRACK_UNKNOWN');
    });

    it('a tag in the other form finds its label', () => {
      const m = model({[note('énergie')]: 1, tags: [note('bête')]});
      expect(m?.tagLabels).toEqual(['Beast']);
      expect(m?.checks.map((c) => c.code)).not.toContain('TAG_UNMAPPED');
    });

    it('the sum rule reads keys in the other form', () => {
      const m = model({[note('total')]: 9, [note('énergie')]: 7});
      expect(m?.checks.map((c) => c.code)).toContain('STAT_SUM_MISMATCH');
    });

    it('the box column label finds its stat in the other form', () => {
      expect(
        boxColumnLabel(note('énergie'), [
          {key: preset('énergie'), label: 'Energy'},
        ]),
      ).toBe('Energy');
    });

    it('the sheet leaves the box key out of the stats in the other form', () => {
      const text = sheetData(
        {
          statblock: {
            stats: [
              {key: preset('énergie'), label: 'Energy'},
              {key: 'might', label: 'Might'},
            ],
            boxes: note('énergie'),
          },
        } as never,
        undefined,
        () => null,
      );
      expect(text ?? '').not.toContain('ENERGY');
    });
  });

  describe(`RPG Publisher #98 (US-038): details, ${label}`, () => {
    const settings = {
      items: [
        {
          key: preset('allûre'),
          labels: {[preset('rapidé')]: 'Fast'},
          icons: {[preset('rapidé')]: 'Icons/fast.svg'},
        },
      ],
    };

    it('an item key in the other form is read, a value in the other form is mapped', () => {
      const m = detailsModel({[note('allûre')]: note('rapidé')}, settings);
      expect(m?.badges.map((b) => b.label)).toEqual(['Fast']);
      expect(m?.badges.map((b) => b.icon)).toEqual(['Icons/fast.svg']);
      expect(m?.checks).toEqual([]);
    });
  });

  describe(`RPG Publisher #98 (US-043): an encounter row, ${label}`, () => {
    it('stat, trait and box keys in the other form are read', () => {
      const entries = {
        statblock: {
          stats: [{key: preset('énergie'), label: 'Energy'}],
          traits: [{key: preset('allûre'), label: 'Pace'}],
          boxes: preset('vigueur'),
        },
      };
      const m = encounterModel(
        {
          warnings: [],
          lines: [
            {
              name: 'Fen Hare',
              count: '1',
              line: 1,
              data: {
                [note('énergie')]: 6,
                [note('allûre')]: 'brisk',
                [note('vigueur')]: 4,
              },
            },
          ],
        } as never,
        entries,
        {blankBoxes: 30},
      );
      const row = m.rows[0];
      expect(row?.stats).toEqual(['6']);
      expect(row?.traits).toEqual(['Pace brisk']);
      expect(row?.boxes).toBe(4);
    });
  });

  describe(`RPG Publisher #98 (US-010): font family names, ${label}`, () => {
    // The catalog's name is the family the font file reports.
    const catalog = createFontCatalog([
      {family: note('Écrit Serif'), coverage: [32, 95]},
    ]);

    it('a family in the other form is found, with the font file spelling', () => {
      expect(catalog.resolve(preset('Écrit Serif'))).toBe(note('Écrit Serif'));
      expect(catalog.hasGlyph(preset('Écrit Serif'), 65)).toBe(true);
    });

    it('two faces whose family differs only in form are one family', () => {
      const both = createFontCatalog([
        {family: NFC('Écrit Serif'), coverage: [32, 95]},
        {family: NFD('Écrit Serif'), coverage: [32, 95]},
      ]);
      expect(both.families().length).toBe(1);
    });

    it('a role family in the other form is not missing; the font file spelling is written', () => {
      const fonts: FontsSettings = {
        ...structuredClone(DEFAULT_FONTS),
        body: {family: preset('Écrit Serif'), size: null},
      };
      const {fonts: resolved, warnings} = resolveFonts(fonts, catalog);
      expect(warnings.filter((w) => w.message.includes('for body'))).toEqual(
        [],
      );
      expect(resolved.body.family).toBe(note('Écrit Serif'));
    });

    it('the picker does not add "(not found)" for a family in the other form', () => {
      const options = familyOptions(
        [note('Écrit Serif')],
        preset('Écrit Serif'),
      );
      expect(options.map((o) => o.label)).toEqual([note('Écrit Serif')]);
    });
  });
}

describe('RPG Publisher #98 (US-016, US-048): names that a preset restricts to ASCII are not affected', () => {
  const note = (...lines: string[]): string =>
    ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');
  it('a callout style name and an image kind name with an accent are refused, so no form can differ', () => {
    for (const lines of [
      ['callouts:', `  ${NFC('épée')}:`, '    fill: "#112233"'],
      ['images:', '  kinds:', `    ${NFC('plaquée')}: 80`],
    ]) {
      const result = parsePreset(note(...lines));
      expect(result.ok).toBe(false);
    }
  });
});

describe('RPG Publisher #98 (US-030): two keys of one block that differ only in form', () => {
  it('are one key: the first wins, as for a case pair', () => {
    const fields = lowerKeys({[NFC('énergie')]: 1, [NFD('énergie')]: 2});
    expect(fields.size).toBe(1);
    expect([...fields.values()]).toEqual([1]);
  });
});

describe('RPG Publisher #98 (US-008, US-030): the preset names its own parts twice in two forms', () => {
  const note = (...lines: string[]): string =>
    ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');
  const errorOf = (...lines: string[]): string | null => {
    const r = parsePreset(note(...lines));
    return r.ok ? null : formatPresetError(r.error);
  };

  it('a block key that repeats a stat key in the other form is "used twice"', () => {
    const error = errorOf(
      'entries:',
      '  statblock:',
      `    stats: [{key: ${NFC('énergie')}, label: S}]`,
      `    blocks: [{key: ${NFD('énergie')}, label: B}]`,
    );
    expect(error).toMatch(/twice/);
  });

  it('an order name in the other form names the part', () => {
    const error = errorOf(
      'entries:',
      '  statblock:',
      `    stats: [{key: might, label: S}]`,
      `    blocks: [{key: ${NFC('rituels')}, label: B}]`,
      `    order: [${NFD('rituels')}]`,
    );
    expect(error).toBeNull();
  });

  it('a trackDefault label in the other form is a label of the track', () => {
    const error = errorOf(
      'entries:',
      '  statblock:',
      '    stats: [{key: might, label: S}]',
      `    track: [{label: ${NFC('Épuisé')}, icon: Icons/a.svg}]`,
      `    trackDefault: [${NFD('Épuisé')}]`,
    );
    expect(error).toBeNull();
  });

  it('two detail items whose key differs only in form are listed twice', () => {
    const error = errorOf(
      'details:',
      '  items:',
      `    - {key: ${NFC('allûre')}}`,
      `    - {key: ${NFD('allûre')}}`,
    );
    expect(error).toMatch(/listed twice/);
  });
});

describe('RPG Publisher #98 AC-3 (SCAR-017): no name is normalised or case-folded on its own', () => {
  const root = fileURLToPath(new URL('../../src', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? files(path)
        : path.endsWith('.ts')
          ? [path]
          : [];
    });
  const code = (path: string): string[] =>
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));

  it('`normalize(` is not called anywhere in Book', () => {
    for (const path of files(root)) {
      expect(
        code(path).filter((line) => line.includes('.normalize(')),
        path,
      ).toEqual([]);
    }
  });

  it('the files that match names call `toLowerCase` nowhere: they fold through `nameFold`', () => {
    const checked = [
      'core/entries/sheet.ts',
      'core/entries/model.ts',
      'core/markers/entries.ts',
      'core/details/model.ts',
      'core/encounter/model.ts',
      'core/presets/parse.ts',
      'core/presets/statblock.ts',
      'core/convert/index.ts',
      'core/fonts/catalog.ts',
      'core/fonts/picker.ts',
      'plugin/note-preset-chooser.ts',
    ];
    for (const name of checked) {
      expect(
        code(join(root, name)).filter((line) => line.includes('toLowerCase')),
        name,
      ).toEqual([]);
    }
  });
});
