// US-024 (#122) AC-3: the composed synthetic vault Coast Watch → Signal Tower
// through both real Book routes (Export current note and the Book artefact of
// Publish Game), in both engines, with a single-page and a facing-page preset.
// The bundled engine is the plugin's own compile service over the real WASM
// compiler; the native engine is the pinned Typst 0.14.2 chosen through the
// plugin's own machine-local settings (`bookEnginePorts`). Each PDF is read
// with the independent readers of the other suites, and the written Typst is
// recompiled with its staged template, assets and fonts in the pinned CLI.
// All names are invented (SCAR-035). Native cases need Typst 0.14.2 on PATH.
import {execFile, spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import type {App} from 'obsidian';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {openPdf} from '../../src/core/pdf/reader';
import {
  createTypstCompiler,
  type TypstCompiler,
} from '../../src/plugin/compiler';
import {
  directBookRoute,
  publishBookRoute,
  type BookRouteDeps,
} from '../../src/plugin/book-routes';
import {createDiskWriter} from '../../src/plugin/disk-writer';
import {exportNoteAt} from '../../src/plugin/export-command';
import {createFontSet} from '../../src/plugin/fonts';
import {exportBookForPublish} from '../../src/plugin/publish-export';
import {bookEnginePorts} from '../../src/plugin/obsidian/book-engine';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  createExportLock,
  type RunExportHost,
} from '../../src/plugin/run-export';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {
  ASSETS,
  COLUMN_FIRST,
  COLUMN_LAST,
  FOOTNOTE,
  KEEP_HEADING,
  KEEP_LAST,
  MAP_CAPTION,
  NOTES,
  PRESETS_FOLDER as PRESETS,
  PRESET_NAMES,
  SENTENCE,
  SHEET_HEADING,
  compiledCoastWatch,
  presetNote,
} from '../support/coast-watch';
import {FakeVault} from '../support/fake-vault';
import {LoopbackWorker} from '../support/fake-worker';
import {ICONS} from '../support/entries-pdf';
import {bundledFontFile} from '../support/fonts';
import {readPdfBookmarks, readPdfPages, type PdfPage} from '../support/pdf';

const exec = promisify(execFile);
const probe = spawnSync('typst', ['--version'], {
  encoding: 'utf8',
  timeout: 5000,
});
const pinned =
  probe.status === 0 && /^typst 0\.14\.2(?:\s|$)/.test(probe.stdout.trim());
it.runIf(process.env.RPGP_REQUIRE_NATIVE_TYPST === '1')(
  'the native validation job has the pinned Typst on PATH',
  () => expect(pinned, probe.stderr || probe.stdout).toBe(true),
);

const wasm = new Uint8Array(
  readFileSync(
    join(
      process.cwd(),
      'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
    ),
  ),
);
const FONT_NAMES = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'LibertinusSerif-BoldItalic.otf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
];
const BUNDLED = FONT_NAMES.map(bundledFontFile);
const NOTE = 'Compiled/Coast Watch Book.md';
const BOOK = 'Coast Watch Book';

type Engine = 'bundled' | 'native';
type Route = 'direct' | 'publish';
type Layout = 'single' | 'facing';

interface Exported {
  status: string;
  pdf: Uint8Array;
  sheet: Uint8Array;
  typ: string;
  dir: string;
  report: string;
  pages: PdfPage[];
}

let root: string;
let compiler: TypstCompiler & ReturnType<typeof createTypstCompiler>;
let typstPath = '';
const cache = new Map<string, Promise<Exported>>();

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'rpgp-122 composed Élan & coast-'));
  compiler = createTypstCompiler({
    createWorker: () => new LoopbackWorker(),
    compilerWasm: async () => wasm,
  });
  if (pinned) {
    const which = process.platform === 'win32' ? 'where.exe' : 'which';
    typstPath = (await exec(which, ['typst'])).stdout.trim().split(/\r?\n/)[0]!;
  }
});
afterAll(async () => {
  compiler.dispose();
  await rm(root, {recursive: true, force: true});
});

/** One export of the composed note: route, engine and preset. */
function exportOnce(
  route: Route,
  engine: Engine,
  layout: Layout,
): Promise<Exported> {
  const key = `${route}/${engine}/${layout}`;
  let run = cache.get(key);
  if (run === undefined) {
    run = doExport(route, engine, layout, key.replace(/\//g, '-'));
    cache.set(key, run);
  }
  return run;
}

async function doExport(
  route: Route,
  engine: Engine,
  layout: Layout,
  name: string,
): Promise<Exported> {
  const {content, assets} = await compiledCoastWatch();
  const dir = join(root, name, 'export');
  const work = join(root, name, 'work');
  await mkdir(dir, {recursive: true});
  await mkdir(work, {recursive: true});
  const vaultFiles = new Map<string, Uint8Array>();
  for (const [asset, bytes] of assets)
    vaultFiles.set(`Compiled/${asset}`, bytes);
  for (const [path, svg] of Object.entries(ICONS))
    vaultFiles.set(path, new TextEncoder().encode(svg));
  const preset =
    layout === 'single' ? PRESET_NAMES.single : PRESET_NAMES.facing;
  const presetVault = new FakeVault(
    {
      [`${PRESETS}/${PRESET_NAMES.single}.md`]: presetNote(false),
      [`${PRESETS}/${PRESET_NAMES.facing}.md`]: presetNote(true),
    },
    [PRESETS],
  );
  const data = JSON.parse(JSON.stringify(DEFAULT_PLUGIN_DATA)) as PluginData;
  data.activePreset = preset;
  const store = createPresetStore({
    vault: presetVault,
    folder: () => data.presetsFolder,
    defaults: () => data.defaults,
    notify: () => undefined,
  });
  await store.load();
  const files = [NOTE, ...vaultFiles.keys()];
  const vault = {
    files: () => files,
    readHead: async (path: string, length = 16) =>
      (vaultFiles.get(path) as Uint8Array).subarray(0, length),
    readBytes: async (path: string) => vaultFiles.get(path) as Uint8Array,
    readText: async () => null,
  };
  const notes = {activePath: () => NOTE, read: async () => content};
  const settings = {
    get data() {
      return data;
    },
    setLastExportFolder: async () => undefined,
    update: async () => undefined,
  };
  const fonts = createFontSet({
    bundled: async () => BUNDLED,
    vault: {
      files: () => files,
      folderExists: async () => false,
      readBytes: async (path) => vault.readBytes(path),
    },
    compiler,
  });

  // The machine-local choice, made as the author does: select, Test, Native.
  const storage = new Map<string, unknown>();
  const app = {
    loadLocalStorage: (key: string) => storage.get(key) ?? null,
    saveLocalStorage: (key: string, value: unknown) =>
      void storage.set(key, value),
  } as unknown as App;
  const lifetime = new AbortController();
  const ports = bookEnginePorts(app, compiler, lifetime.signal, {
    available: true,
    workRoot: work,
  });
  if (engine === 'native') {
    ports.settings.select(typstPath);
    expect(await ports.settings.test()).toEqual({ok: true, version: '0.14.2'});
    ports.settings.setMode('native');
  }
  const deps: BookRouteDeps = {
    compiler,
    lock: createExportLock(),
    prepareEngine: ports.prepare,
    lifetime: lifetime.signal,
    preview: {exportStarted: () => undefined, exportFinished: () => undefined},
    bundledFonts: async () => BUNDLED,
  };
  const notices: string[] = [];
  let status: string;
  if (route === 'direct') {
    const disk = createDiskWriter(dir);
    const host: RunExportHost = {
      notice: (text) => void notices.push(text),
      writeExportFile: (path, text) => disk.writeText(path, text),
      writeExportBytes: (path, bytes) => disk.writeBytes(path, bytes),
      writeVaultFile: (path, text) =>
        disk.writeText(`${dir}/${path.slice(path.lastIndexOf('/') + 1)}`, text),
    };
    const result = await exportNoteAt(
      {
        notes,
        vault,
        presets: store,
        fonts,
        settings,
        exportDialog: async (request) => ({
          preset: request.preset,
          folder: dir,
        }),
        notice: (text) => void notices.push(text),
        run: directBookRoute(deps, () => host),
      },
      NOTE,
    );
    status = result.status;
  } else {
    const result = await exportBookForPublish(
      {
        notes,
        vault,
        presets: store,
        fonts,
        settings,
        run: publishBookRoute(deps),
      },
      {notePath: NOTE, preset, folder: dir},
    );
    status = result.ok ? 'exported' : result.reason;
  }
  lifetime.abort();
  expect(notices.join('\n')).not.toMatch(/failed|error/i);
  const listing = (await readdir(dir)).join(' | ');
  expect(listing, notices.join('\n')).toContain(
    `${BOOK} - Encounter Sheet.pdf`,
  );
  const pdf = new Uint8Array(await readFile(join(dir, `${BOOK}.pdf`)));
  return {
    status,
    pdf,
    sheet: new Uint8Array(
      await readFile(join(dir, `${BOOK} - Encounter Sheet.pdf`)),
    ),
    typ: await readFile(join(dir, `${BOOK}.typ`), 'utf8'),
    dir,
    report: await readFile(join(dir, 'export-warnings.md'), 'utf8').catch(
      () => '',
    ),
    pages: readPdfPages(pdf),
  };
}

const flat = (text: string): string => text.replace(/\s+/g, '');
const pageOf = (pages: readonly PdfPage[], needle: string): number =>
  pages.findIndex((page) => flat(page.text).includes(flat(needle)));

/** The checks of AC-3, read from the PDF with the suite's independent readers. */
function verify(result: Exported, layout: Layout): void {
  const {pages} = result;
  expect(result.status).toBe('exported');
  // The embedded chapter's sentence and the captioned map.
  const sentence = pageOf(pages, SENTENCE);
  expect(sentence, 'the embedded chapter sentence').toBeGreaterThanOrEqual(0);
  const caption = pageOf(pages, MAP_CAPTION);
  expect(caption, 'the map caption').toBeGreaterThanOrEqual(0);
  expect(pages[caption]!.images.length, 'the map is drawn').toBeGreaterThan(0);
  expect(pages[caption]!.images[0]!.width).toBeGreaterThan(50);
  // Two-level bookmarks with their destinations on the right pages.
  const marks = readPdfBookmarks(result.pdf);
  const mark = (title: string) => marks.find((m) => m.title.includes(title));
  const coast = mark('Coast Watch');
  const tower = mark('Signal Tower');
  const ledger = mark('Harbour ledger');
  expect([coast?.depth, tower?.depth, ledger?.depth]).toEqual([1, 2, 1]);
  expect(marks.indexOf(tower!)).toBeGreaterThan(marks.indexOf(coast!));
  for (const [bookmark, title] of [
    [coast, 'Coast Watch'],
    [tower, 'Signal Tower'],
    [ledger, 'Harbour ledger'],
  ] as const) {
    expect(bookmark?.page, `${title} destination`).not.toBeNull();
    expect(flat(pages[bookmark!.page!]!.text), `${title} page`).toContain(
      flat(title),
    );
  }
  expect(tower!.page!).toBeGreaterThanOrEqual(coast!.page!);
  expect(ledger!.page!).toBeGreaterThan(tower!.page!);
  // The footnote mark's text, then the note on the same or a later page.
  const mark1 = pageOf(pages, 'The harbour keeps its watch at dusk.');
  const note = pageOf(pages, FOOTNOTE);
  expect(mark1).toBeGreaterThanOrEqual(0);
  expect(note, 'the footnote text').toBeGreaterThanOrEqual(mark1);
  // The kept block stays together.
  const keptTop = pageOf(pages, KEEP_HEADING);
  expect(keptTop).toBeGreaterThanOrEqual(0);
  expect(pageOf(pages, KEEP_LAST), 'the kept block is on one page').toBe(
    keptTop,
  );
  // The two-column section: balanced columns that do not overlap.
  const first = pageOf(pages, COLUMN_FIRST);
  const last = pageOf(pages, COLUMN_LAST);
  expect(first).toBeGreaterThanOrEqual(0);
  expect(last).toBeGreaterThanOrEqual(first);
  const page = pages[last]!;
  const left = Math.min(...page.runs.map((run) => run.x));
  const gallery = page.runs.filter((run) => /Gallery|COL/.test(run.text));
  const col2 = gallery.filter((run) => run.x > left + 80);
  const col1 = gallery.filter((run) => run.x <= left + 80);
  expect(col1.length, 'left column').toBeGreaterThan(0);
  expect(col2.length, 'right column').toBeGreaterThan(0);
  const lines = (runs: typeof gallery) =>
    new Set(runs.map((run) => Math.round(run.top))).size;
  expect(Math.abs(lines(col1) - lines(col2))).toBeLessThanOrEqual(3);
  const positions = gallery.map(
    (run) => `${Math.round(run.top)}:${Math.round(run.x)}`,
  );
  expect(new Set(positions).size, 'no two runs at one point').toBe(
    positions.length,
  );
  // The viewer preference.
  const text = openPdf(result.pdf).text;
  if (layout === 'facing')
    expect(text).toMatch(/\/PageLayout\s*\/TwoPageRight/);
  else expect(text).not.toMatch(/\/PageLayout\s*\/TwoPage/);
  // The encounter sheet opens and has its headings.
  const sheet = readPdfPages(result.sheet);
  expect(sheet.length).toBeGreaterThan(0);
  const sheetText = flat(sheet.map((p) => p.text).join(' '));
  expect(sheetText).toContain(flat(SHEET_HEADING));
  for (const label of ['Fine', 'Hurt', 'Gone', 'NAME', 'MIGHT'])
    expect(sheetText).toContain(label);
}

/** The written Typst, recompiled with its template, assets and fonts in the pinned CLI. */
async function recompile(result: Exported): Promise<PdfPage[]> {
  const fontDir = join(result.dir, '..', 'fonts');
  await mkdir(fontDir, {recursive: true});
  for (const [index, bytes] of BUNDLED.entries())
    await writeFile(join(fontDir, FONT_NAMES[index]!), bytes);
  const out = join(result.dir, '..', 'recompiled.pdf');
  await exec(
    'typst',
    [
      'compile',
      '--root',
      result.dir,
      '--font-path',
      fontDir,
      '--ignore-system-fonts',
      '--ignore-embedded-fonts',
      join(result.dir, `${BOOK}.typ`),
      out,
    ],
    {timeout: 120_000},
  );
  return readPdfPages(new Uint8Array(await readFile(out)));
}

const LAYOUTS: Layout[] = ['single', 'facing'];
const ROUTES: Route[] = ['direct', 'publish'];

describe.each(ROUTES)(
  'US-024 AC-3 · composed Coast Watch via the %s route',
  (route) => {
    describe.each(LAYOUTS)('%s pages', (layout) => {
      it('bundled Typst: content, bookmarks, footnote, keep, columns, sheet', async () => {
        const result = await exportOnce(route, 'bundled', layout);
        verify(result, layout);
        expect(result.report).toMatch(/Bundled Typst 0\.14\.2/);
      }, 180_000);

      it.skipIf(!pinned)(
        'native Typst: the same checks, the report names Native 0.14.2, nothing is left behind',
        async () => {
          const result = await exportOnce(route, 'native', layout);
          verify(result, layout);
          expect(result.report).toMatch(/Native Typst 0\.14\.2/);
          expect(await readdir(join(result.dir, '..', 'work'))).toEqual([]);
        },
        180_000,
      );

      it.skipIf(!pinned)(
        'the written Typst of each engine recompiles in pinned Typst to the same page texts',
        async () => {
          for (const engine of ['bundled', 'native'] as const) {
            const result = await exportOnce(route, engine, layout);
            const again = await recompile(result);
            expect(
              again.map((p) => flat(p.text)),
              `${engine} recompiled`,
            ).toEqual(result.pages.map((p) => flat(p.text)));
          }
        },
        240_000,
      );

      it.skipIf(!pinned)(
        'native and bundled give the same page count and page texts',
        async () => {
          const bundled = await exportOnce(route, 'bundled', layout);
          const native = await exportOnce(route, 'native', layout);
          expect(native.pages.length, 'page count').toBe(bundled.pages.length);
          expect(native.pages.map((p) => flat(p.text))).toEqual(
            bundled.pages.map((p) => flat(p.text)),
          );
          expect(native.typ).toBe(bundled.typ);
        },
        240_000,
      );
    });
  },
);

void NOTES;
void ASSETS;
