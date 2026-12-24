// US-036 AC-5 (amendment for #124) — the icons are in the finished A4 sheet
// PDF, compiled by the plugin's compiler, whether or not the note has an entry
// or an encounter block: the key line draws one picture per track icon. The
// pictures are counted in the page's content stream (`Do`), SCAR-028: the
// reader is first shown on a sheet known to have its icons and on one made
// without. One missing icon leaves four; the others are still printed.
// Source of truth: docs/user-stories/US-036-encounter-sheet.md.
// Written red at G2 of #124 (2026-12-24); the invented Lantern Coast notes.
import {afterAll, describe, expect, it} from 'vitest';
import {convert, type ConvertSettings} from '../../src/core/convert';
import {encounterSheetTyp} from '../../src/core/entries/sheet';
import {disposeBookCompiler, compileSource} from '../support/book';
import {FakeIndex, NOTE_PATH, SETTINGS} from '../support/convert';
import {ENTRIES} from '../support/entries';
import {ICONS} from '../support/entries-pdf';
import {readPdfPictureCount as pictures} from '../support/pdf';

afterAll(disposeBookCompiler);

/**
 * The key line draws each of the five icons once and each of the 14 rows of
 * the A4 sheet (US-036 AC-5, as measured in us-036-sheet-compile) draws all
 * five in its track cells: 5 × (1 + 14) pictures; with one icon missing,
 * 4 × 15.
 */
const DRAWN = 75;
const DRAWN_WITHOUT_ONE = 60;
const bytes = (svg: string) => new TextEncoder().encode(svg);
const FILL = '# Lantern Coast\n\nThe lamp keepers watch the tide.\n';
const ENCOUNTER = `${FILL}\n\`\`\`o2t-encounter\ntitle: Coast Watch\nrows:\n  - name: Gull\n\`\`\`\n`;
const IN_QUOTE = `${FILL}\n> \`\`\`o2t-entry\n> might: 4\n> \`\`\`\n`;

/** The sheet PDF of the whole export: convert, copy the used files, compile the sheet. */
async function sheetOf(source: string, files: Record<string, string> = ICONS) {
  const index = new FakeIndex([NOTE_PATH, ...Object.keys(files)]);
  for (const [path, svg] of Object.entries(files))
    index.images.set(path, bytes(svg));
  const settings = {
    ...SETTINGS,
    entries: {...ENTRIES, encounterSheetFile: true},
  } as unknown as ConvertSettings;
  const result = await convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings,
    assets: index,
  });
  if (result.sheetTyp === undefined) throw new Error('no sheet source');
  const staged: Record<string, Uint8Array> = {};
  for (const use of result.assets)
    staged[use.to] = bytes(files[use.from] as string);
  const pdf = await compileSource(result.sheetTyp, staged);
  return {
    pdf,
    pictures: pictures(pdf),
    codes: result.warnings.map((w) => w.code),
  };
}

describe('US-036 AC-5 (#124) the icons are in the finished A4 sheet', () => {
  it('US-036 AC-5: the reader sees the icons of a known sheet and none on one made without', async () => {
    const files = Object.fromEntries(
      Object.entries(ICONS).map(([p, s]) => [p, bytes(s)]),
    );
    const known = encounterSheetTyp(
      {...ENTRIES, encounterSheetFile: true},
      {icon: (path) => path},
    ).typ;
    const without = encounterSheetTyp(
      {...ENTRIES, encounterSheetFile: true},
      {icon: () => null},
    ).typ;
    expect(pictures(await compileSource(known as string, files))).toBe(DRAWN);
    expect(pictures(await compileSource(without as string, files))).toBe(0);
  });

  it.each([
    ['a plain note', FILL],
    ['a note with an entry block only inside a quote', IN_QUOTE],
    ['a note with an encounter block (unchanged)', ENCOUNTER],
  ])(
    'US-036 AC-5: %s: every icon in the sheet PDF, no warning',
    async (_n, source) => {
      const out = await sheetOf(source);
      expect(out.pictures).toBe(DRAWN);
      expect(out.codes.filter((c) => c.startsWith('ASSET_'))).toEqual([]);
    },
  );

  it('US-036 AC-5: one icon missing in a plain note: one ASSET_MISSING, the other four drawn', async () => {
    const files = {...ICONS};
    delete files['Icons/hurt.svg'];
    const out = await sheetOf(FILL, files);
    expect(out.pictures).toBe(DRAWN_WITHOUT_ONE);
    expect(out.codes.filter((c) => c.startsWith('ASSET_'))).toEqual([
      'ASSET_MISSING',
    ]);
  });
});
