// RPG Publisher US-019 (#48) AC-13 — the preview of US-012 (one compile)
// shows the placement and counts the warnings the export does, for the AC-2
// example and the AC-11 column example. The preview request is compiled with
// the real compiler and read as the export's PDF is (rpgp-us-019-place-pdf
// .test.ts); the preview switches the export's column balancing off (US-018
// AC-8 amended), so the column example is checked for placement and words,
// not for the balanced columns of the export.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md
// (repo root). Red until the code (G2, 2026-12-15): today the pieces are
// caption text. Pattern: rpgp-us-018-columns-preview.test.ts.
// SCAR-030: 0.03 to 0.2 s per test on the red run (measured 2026-12-15); 60 s limit.
import {afterAll, describe, expect, it} from 'vitest';
import {DEFAULT_COVER} from '../../src/core/cover';
import {type PrepareDeps} from '../../src/plugin/prepare-note';
import {preparePreview} from '../../src/plugin/preview/request';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  bookCompiler,
  convertBook,
  disposeBookCompiler,
  filler,
} from '../support/book';
import {standIn} from '../support/convert';
import {FakeVault} from '../support/fake-vault';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {
  PAGE_H,
  PAGE_W,
  expectEveryParagraphOnce,
  isPicturePage,
  labels,
  picturePages,
} from '../support/rpgp-us-019-place';
import {exportBook} from '../support/rpgp-us-018';

afterAll(() => disposeBookCompiler());

const FOLDER = 'RPG Publisher/presets';
const PRESET = `${FOLDER}/Book.md`;
const NOTE = 'Sample/Rules.md';
const HEAVY = {timeout: 60_000};

/** The built-in "A5 print" page and the page furniture of the test book. */
const PRESET_TEXT = [
  '---',
  'schemaVersion: 1',
  'page:',
  '  trimSize: A5',
  '  margins:',
  '    top: 18',
  '    bottom: 22',
  '    inside: 15',
  '    outside: 15',
  '  gutter: 5',
  '  bleed: 3',
  '  slug: 0',
  '  facingPages: true',
  '  folios: true',
  '  runningHeader: true',
  '  runningHeaderLevel: 2',
  '---',
  '',
].join('\n');

async function rig(source: string) {
  const vault = new FakeVault({[PRESET]: PRESET_TEXT}, [FOLDER]);
  const data: PluginData = JSON.parse(
    JSON.stringify(DEFAULT_PLUGIN_DATA),
  ) as PluginData;
  data.activePreset = 'Book';
  const presets = createPresetStore({
    vault,
    folder: () => data.presetsFolder,
    defaults: () => data.defaults,
    notify: () => undefined,
  });
  await presets.load();
  const deps: PrepareDeps = {
    notes: {activePath: () => NOTE, read: async () => source},
    vault: {
      files: () => [NOTE, ...Object.keys(BOOK_IMAGES)],
      readHead: async (path, length = 16) =>
        (BOOK_IMAGES[path] ?? standIn(path)).subarray(0, length),
      readBytes: async (path) => BOOK_IMAGES[path] ?? standIn(path),
      readText: async () => null,
    },
    presets,
    settings: {
      get data() {
        return data;
      },
      setLastExportFolder: async () => undefined,
      update: async () => undefined,
    },
  };
  return deps;
}

/** The preview of `source`: one compile of its request, and its warning count. */
async function preview(source: string) {
  const deps = await rig(source);
  const prepared = await preparePreview(deps, NOTE, {
    downsample: async () => null,
    bundledFonts: BOOK_FONTS,
  });
  if (!prepared.ok) throw new Error(prepared.error);
  const compiled = await bookCompiler().compile(prepared.request);
  if (!compiled.ok) throw new Error(compiled.error);
  return {pages: readPdfPages(compiled.pdf), warnings: prepared.warnings};
}

const shape = (p: PdfPage) => ({
  size: [Math.round(p.width), Math.round(p.height)],
  text: p.text,
  footer: p.footer,
  header: p.header,
  images: p.images.map((i) => [Math.round(i.width), Math.round(i.height)]),
  clip: p.clip,
});

const before = (n: number) => `${filler(n, 'Bw')} BEFORE`;
const after = (n: number) => `AFTER ${filler(n, 'Aw')}`;
const AC2 = `# Harbour\n\n${before(6)}\n\n![[map.png|bleed]]\n\n${after(8)}`;
const COLUMNS = `# Harbour\n\n## Shoals %% columns %%\n\n${filler(6, 'Bw')}\n\n![[map.png|bleed]]\n\n${filler(10, 'Aw')}\n\n## Tides\n\n${filler(2, 'Tw')}`;

describe(
  'RPG Publisher US-019 AC-13 the preview places as the export',
  HEAVY,
  () => {
    it('AC-13 guard (green today): the rig is sound: a book without a placed picture has the same pages in the preview as in the export', async () => {
      const plain = `# Harbour\n\n${before(6)}\n\n![](assets/map.png)\n\n${after(8)}`;
      const shown = await preview(plain);
      const exported = await exportBook(plain, {});
      expect(shown.pages.length).toBeGreaterThan(1);
      expect(shown.pages.map(shape)).toEqual(exported.pages.map(shape));
    });

    it('AC-13: the AC-2 example in the preview: 2 pages, page 1 all text, page 2 the bleed picture alone (918 × 612 pt, clip = page, no folio); the same pages as the export', async () => {
      const shown = await preview(AC2);
      expect(shown.pages).toHaveLength(2);
      expect(isPicturePage(shown.pages[1])).toBe(true);
      const image = shown.pages[1]!.images[0]!;
      expect([image.width, image.height]).toEqual([
        expect.closeTo(918, 0),
        expect.closeTo(612, 0),
      ]);
      expect(shown.pages[1]!.clip!.width).toBeCloseTo(PAGE_W, 0);
      expect(shown.pages[1]!.clip!.height).toBeCloseTo(PAGE_H, 0);
      const exported = await exportBook(AC2, {});
      expect(shown.pages.map(shape)).toEqual(exported.pages.map(shape));
    });

    it('AC-13: the column example in the preview: 3 pages, the picture alone on page 2, every paragraph once, the picture page as the export', async () => {
      const shown = await preview(COLUMNS);
      expect(shown.pages).toHaveLength(3);
      expect(picturePages(shown.pages)).toEqual([2]);
      expect(isPicturePage(shown.pages[1])).toBe(true);
      expectEveryParagraphOnce(
        shown.pages,
        [...labels('Bw', 6), ...labels('Aw', 10), ...labels('Tw', 2)],
        ['Bw', 'Aw', 'Tw'],
      );
      const exported = await exportBook(COLUMNS, {});
      expect(picturePages(exported.pages)).toEqual(picturePages(shown.pages));
      expect(exported.pages).toHaveLength(shown.pages.length);
    });

    it('AC-13, AC-3: the preview counts the converter warnings the export has (IMAGE_BLEED_CROPPED for the 52.5 % crop)', async () => {
      // The plugin always passes cover settings (their crop threshold).
      const converted = await convertBook(AC2, {over: {cover: DEFAULT_COVER}});
      expect(converted.warnings.map((w) => w.code)).toContain(
        'IMAGE_BLEED_CROPPED',
      );
      const shown = await preview(AC2);
      expect(shown.warnings).toBe(converted.warnings.length);
      expect(shown.warnings).toBeGreaterThan(0);
    });
  },
);
