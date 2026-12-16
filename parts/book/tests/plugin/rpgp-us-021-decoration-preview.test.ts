// US-021 (#49): run the actual preview preparation and bundled compiler.
import {afterAll, describe, expect, it, vi} from 'vitest';
import {parsePreset} from '../../src/core/presets/parse';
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

describe('RPG Publisher US-021 AC-4 Preview', HEAVY, () => {
  it('shows a footer-only image beside its chapter label and the folio', async () => {
    const shown = await preview(
      '# Harbour Watch\n\n%% chapter-marginalia: WatchMark ◆ ![[map.png]] %%\n\nThe lantern stays lit.',
    );
    expect(shown.pages).toHaveLength(1);
    expect(shown.pages[0]?.text).toContain('The lantern stays lit.');
    expect(shown.pages[0]?.text).not.toContain('WatchMark');
    expect(shown.pages[0]?.footer).toContain('WatchMark');
    expect(shown.pages[0]?.images).toHaveLength(1);
  });

  it('reports a missing footer asset while retaining the other text', async () => {
    const shown = await preview(
      '# Harbour Watch\n\n%% chapter-marginalia: WatchMark ![[no-footer-image.png]] %%\n\nThe lantern stays lit.',
    );
    expect(shown.pages[0]?.footer).toContain('WatchMark');
    expect(shown.warnings).toBe(1);
  });

  it.each([
    [2, 0],
    [30, 1],
  ])('AC-3 counts a row too small to read: %s words, %s', async (n, count) => {
    const shown = await preview(
      `# Harbour Watch\n\n%% chapter-marginalia: ${'harbour '.repeat(n)} %%\n\nText.`,
    );
    expect(shown.warnings).toBe(count);
  });
});

it('AC-7: a malformed decoration field leaves the preset usable and reports the field', () => {
  const result = parsePreset(
    '---\nschemaVersion: 1\ndecoration:\n  dropCaps:\n    levels: [0]\n---\n',
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  expect(result.notices.join(' ')).toMatch(/drop.?cap|decoration/i);
});
