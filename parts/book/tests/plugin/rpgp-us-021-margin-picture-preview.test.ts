// RPG Publisher US-021 (#49, #99) AC-8 "Carried" — the margin picture in Book
// preview: the actual preview preparation and the bundled compiler, as
// rpgp-us-021-decoration-preview.test.ts runs them for a footer-only image.
// The picture is in the request's files under its destination, drawn at the
// height of its lines, level with the title; a missing picture gives the one
// warning and the box is drawn without it. The preview makes raster files
// smaller (`SHRINKABLE`); the real shrinking keeps the shape, which the test
// models, and the preview must decide as the export does.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {afterAll, describe, expect, it, vi} from 'vitest';
import {createPreviewController} from '../../src/plugin/preview/controller';
import {prepareNote, type PrepareDeps} from '../../src/plugin/prepare-note';
import {preparePreview} from '../../src/plugin/preview/request';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  TALL_PATH,
  WIDE_PATH,
  bookCompiler,
  compileBook,
  disposeBookCompiler,
} from '../support/book';
import {standIn} from '../support/convert';
import {FakeVault} from '../support/fake-vault';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';
import {
  HEIGHT_TOLERANCE_MM,
  PLACE_TOLERANCE,
  PT,
  capHeight,
  pictures,
} from '../support/rpgp-us-021-margin-picture';
afterAll(disposeBookCompiler);

const FOLDER = 'RPG Publisher/presets';
const PRESET = `${FOLDER}/Book.md`;
const NOTE = 'Sample/Rules.md';
const HEAVY = {timeout: 60_000};
const SOURCE =
  '# Harbour Watch\n\n> [!note] Tide watch\n> Keep the east lantern lit.';

/** The built-in "A5 print" page of the test book, and one `note` style. */
const presetText = (style: string[]): string =>
  [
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
    'callouts:',
    '  note:',
    ...style.map((line) => `    ${line}`),
    '---',
    '',
  ].join('\n');

/** What the preview's compile was given and what it drew. */
interface Shown {
  pdf: Uint8Array;
  files: Record<string, Uint8Array>;
  warnings: number;
  shrunk: number;
}

/**
 * The preview of `SOURCE` with `style` as the `note` style. `shrink` is the
 * preview's down-sampler: it keeps the picture's shape, as the real one does
 * (a PNG of half the pixels in each direction here).
 */
async function preview(style: string[], files: string[] = [TALL_PATH]) {
  const vault = new FakeVault({[PRESET]: presetText(style)}, [FOLDER]);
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
    notes: {activePath: () => NOTE, read: async () => SOURCE},
    vault: {
      files: () => [NOTE, ...files],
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
  let seen: Shown | undefined;
  let shrunk = 0;
  const controller = createPreviewController({
    setTimer: (fn, delay) => setTimeout(fn, delay),
    clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
    prepare: (path) =>
      preparePreview(deps, path, {
        downsample: async (bytes, extension) => {
          shrunk++;
          if (extension !== 'png') return null;
          return bytes === BOOK_IMAGES[TALL_PATH]
            ? png(100, 150)
            : png(400, 200);
        },
        bundledFonts: BOOK_FONTS,
      }),
    compile: (request) => ({
      cancel: () => undefined,
      result: bookCompiler()
        .compile(request)
        .then((compiled) => {
          if (!compiled.ok) return compiled;
          const pages = readPdfPages(compiled.pdf);
          seen = {
            pdf: compiled.pdf,
            files: request.files,
            warnings: 0,
            shrunk,
          };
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
    // 20 s: a compile in a full parallel run takes longer than the 1 s default.
    await vi.waitFor(
      () => {
        expect(controller.state.status).toBe('ready');
      },
      {timeout: 20_000},
    );
    const warnings = controller.state.warnings;
    if (warnings === null)
      throw new Error('Ready preview did not publish its warning count');
    return {
      pages: controller.state.pages!.document as ReturnType<
        typeof readPdfPages
      >,
      ...seen!,
      warnings,
      deps,
    };
  } finally {
    controller.dispose();
  }
}

describe('RPG Publisher US-021 AC-8 Preview', HEAVY, () => {
  const STYLE = [`marginIcon: "${TALL_PATH}"`, 'marginIconLines: 3'];

  it('shows the margin picture: in the request’s files under its destination, 3 lines high, level with the title, in the outer margin', async () => {
    const shown = await preview(STYLE);
    expect(shown.warnings).toBe(0);
    expect(Object.keys(shown.files)).toContain('assets/tall.png');
    const all = pictures(shown.pdf)[0]!;
    expect(all).toHaveLength(1);
    const pic = all[0]!;
    expect(Math.abs(pic.height / PT - 11.41)).toBeLessThan(HEIGHT_TOLERANCE_MM);
    const page = shown.pages[0]!;
    const title = page.runs.find((run) => run.text.includes('Tide watch'))!;
    expect(Math.abs(pic.top - (title.top - capHeight()))).toBeLessThan(
      PLACE_TOLERANCE,
    );
    // The outer side of the first page of a facing book: the right margin,
    // beyond the text area (15 mm margin and 3 mm bleed from the edge).
    expect(pic.left).toBeGreaterThan(page.width - 18 * PT);
    expect(page.text).toContain('Keep the east lantern lit.');
  });

  it('keeps the shape and the decision of the export when the preview makes the picture smaller', async () => {
    const shown = await preview(STYLE);
    // The file is a shrunk copy (100 × 150 px, not the 200 × 300 of the vault) …
    expect(shown.shrunk).toBeGreaterThan(0);
    expect(shown.files['assets/tall.png']).toEqual(png(100, 150));
    // … and the picture is drawn as in the export of the same note and style.
    const exported = await compileBook(SOURCE, {
      extra: {
        callouts: {note: {marginIcon: TALL_PATH, marginIconLines: 3}},
      },
    });
    const [fromPreview] = pictures(shown.pdf)[0]!;
    const [fromExport] = pictures(exported.pdf)[0]!;
    for (const key of [
      'left',
      'right',
      'top',
      'bottom',
      'width',
      'height',
    ] as const)
      expect(Math.abs(fromPreview![key] - fromExport![key]), key).toBeLessThan(
        0.1,
      );
  });

  it('puts a picture too wide for the margin before the title, as the export does', async () => {
    // 3 lines of a 2 : 1 picture are 22.8 mm wide: over the 11.1 mm of the margin.
    const shown = await preview(
      [`marginIcon: "${WIDE_PATH}"`, 'marginIconLines: 3'],
      [WIDE_PATH],
    );
    expect(pictures(shown.pdf)[0], 'one picture').toHaveLength(1);
    const pic = pictures(shown.pdf)[0]![0]!;
    const page = shown.pages[0]!;
    const title = page.runs.find((run) => run.text.includes('Tide watch'))!;
    // Before the title, which sits on the picture's foot.
    expect(Math.abs(pic.bottom - title.top)).toBeLessThan(PLACE_TOLERANCE);
    expect(pic.right).toBeLessThanOrEqual(title.x + PLACE_TOLERANCE);
    expect(pic.left).toBeLessThan(page.width - 18 * PT);
  });

  it('reports a missing picture once and draws the box without it', async () => {
    const shown = await preview(
      ['marginIcon: "Sample/assets/nope.png"', 'marginIconLines: 3'],
      [],
    );
    expect(shown.warnings).toBe(1);
    // The one warning is the missing picture (not a refused value), as in the export.
    const prepared = await prepareNote(shown.deps, NOTE);
    if (!prepared.ok) throw new Error(prepared.message);
    expect(prepared.warnings.map(({code, message}) => [code, message])).toEqual(
      [
        [
          'CALLOUT_MARGIN_ICON_MISSING',
          'Margin icon "Sample/assets/nope.png" of callout style "note" was not found; the box is drawn without it',
        ],
      ],
    );
    expect(pictures(shown.pdf)[0]).toEqual([]);
    expect(shown.pages[0]?.text).toContain('Tide watch');
    expect(shown.pages[0]?.text).toContain('Keep the east lantern lit.');
  });
});
