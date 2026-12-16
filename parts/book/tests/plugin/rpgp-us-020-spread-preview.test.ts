// US-020 (#41): run the actual preview preparation and bundled compiler.
import {afterAll, describe, expect, it, vi} from 'vitest';
import {createPreviewController} from '../../src/plugin/preview/controller';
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
  disposeBookCompiler,
} from '../support/book';
import {standIn} from '../support/convert';
import {FakeVault} from '../support/fake-vault';
import {readPdfPages} from '../support/pdf';
import {
  expectPair,
  harbourBook,
  harbourTable,
} from '../support/rpgp-us-020-spread';

afterAll(disposeBookCompiler);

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

async function rig(source: string, facingPages: boolean) {
  const preset = PRESET_TEXT.replace(
    'facingPages: true',
    'facingPages: ' + facingPages,
  );
  const vault = new FakeVault({[PRESET]: preset}, [FOLDER]);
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
async function preview(source: string, facingPages = true) {
  const deps = await rig(source, facingPages);
  const controller = createPreviewController({
    setTimer: (fn, delay) => setTimeout(fn, delay),
    clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
    prepare: (path) =>
      preparePreview(deps, path, {
        downsample: async () => null,
        bundledFonts: BOOK_FONTS,
      }),
    compile: (request) => ({
      cancel: () => undefined,
      result: bookCompiler()
        .compile(request)
        .then((compiled) => {
          if (!compiled.ok) return compiled;
          const pages = readPdfPages(compiled.pdf);
          return {
            ...compiled,
            pageCount: pages.length,
            pageSize: {width: pages[0]!.width, height: pages[0]!.height},
            document: pages,
          };
        }),
    }),
    onState: () => undefined,
  });
  try {
    controller.setNote(NOTE);
    await vi.waitFor(() => {
      expect(controller.state.status).toBe('ready');
    });
    const warnings = controller.state.warnings;
    if (warnings === null)
      throw new Error('Ready preview did not publish its warning count');
    return {
      pages: controller.state.pages!.document as ReturnType<
        typeof readPdfPages
      >,
      warnings,
    };
  } finally {
    controller.dispose();
  }
}

describe('RPG Publisher US-020 AC-7 Preview', HEAVY, () => {
  it('shows the left and right table halves on facing pages', async () => {
    const shown = await preview(harbourBook());
    expectPair(shown.pages, 2);
    expect(shown.warnings).toBe(0);
  });

  it('keeps the ordinary table and counts one warning for a single-page preset (baseline counts a dropped comment)', async () => {
    const source = harbourBook();
    const shown = await preview(source, false);
    const ordinary = await preview(harbourBook(undefined, ''), false);
    expect(shown.pages.map((p) => p.text)).toEqual(
      ordinary.pages.map((p) => p.text),
    );
    expect(shown.warnings).toBe(ordinary.warnings + 1);
  });

  it('counts an overheight warning measured by the facing-page preview compiler', async () => {
    const table = harbourTable(5, 45);
    const shown = await preview(harbourBook(table));
    const ordinary = await preview(harbourBook(table, ''));
    expect(shown.pages.map((page) => page.runs)).toEqual(
      ordinary.pages.map((page) => page.runs),
    );
    expect(shown.warnings).toBe(ordinary.warnings + 1);
  });
});
