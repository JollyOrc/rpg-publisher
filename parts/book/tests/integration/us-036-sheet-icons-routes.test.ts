// US-036 AC-5 (amendment for #124) — the A4 sheet's icons through the two real
// Book routes (Export current note and the Book artefact of Publish Game; the
// bundled engine, the plugin's own compile service over the real WASM
// compiler): a note without an entry or an encounter block, with the A4 sheet
// on, exports with no false ASSET_INVALID, the sheet PDF has its icons, and in
// strict mode the export is written instead of stopping. A note with an
// encounter block is the control. The ports are those of
// US-024-composed-routes; invented names (Lantern Coast), temporary folders.
// Source of truth: docs/user-stories/US-036-encounter-sheet.md.
// Written red at G2 of #124 (2026-12-24).
import {readFileSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {App} from 'obsidian';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {
  directBookRoute,
  publishBookRoute,
  type BookRouteDeps,
} from '../../src/plugin/book-routes';
import {
  createTypstCompiler,
  type TypstCompiler,
} from '../../src/plugin/compiler';
import {createDiskWriter} from '../../src/plugin/disk-writer';
import {exportNoteAt} from '../../src/plugin/export-command';
import {createFontSet} from '../../src/plugin/fonts';
import {bookEnginePorts} from '../../src/plugin/obsidian/book-engine';
import {createPresetStore} from '../../src/plugin/presets/store';
import {exportBookForPublish} from '../../src/plugin/publish-export';
import {
  createExportLock,
  type RunExportHost,
} from '../../src/plugin/run-export';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {
  PRESETS_FOLDER as PRESETS,
  PRESET_NAMES,
  presetNote,
} from '../support/coast-watch';
import {ICONS} from '../support/entries-pdf';
import {FakeVault} from '../support/fake-vault';
import {LoopbackWorker} from '../support/fake-worker';
import {bundledFontFile} from '../support/fonts';
import {readPdfPictureCount} from '../support/pdf';

const wasm = new Uint8Array(
  readFileSync(
    join(
      process.cwd(),
      'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
    ),
  ),
);
const BUNDLED = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'LibertinusSerif-BoldItalic.otf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
].map(bundledFontFile);

const NOTE = 'Lantern Coast Rules.md';
const BOOK = 'Lantern Coast Rules';
const PLAIN = '# Lantern Coast\n\nThe lamp keepers watch the tide.\n';
const WITH_ENCOUNTER = `${PLAIN}\n\`\`\`o2t-encounter\ntitle: Coast Watch\nrows:\n  - name: Gull\n\`\`\`\n`;

type Route = 'direct' | 'publish';
interface Exported {
  status: string;
  notices: string;
  listing: string[];
  report: string;
  sheet: Uint8Array | null;
}

let root: string;
let compiler: TypstCompiler & ReturnType<typeof createTypstCompiler>;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'rpgp-124 icons-'));
  compiler = createTypstCompiler({
    createWorker: () => new LoopbackWorker(),
    compilerWasm: async () => wasm,
  });
});
afterAll(async () => {
  compiler.dispose();
  await rm(root, {recursive: true, force: true});
});

let count = 0;
/** One export of `content` by `route`, with strict mode `strict`. */
async function exportOnce(
  route: Route,
  content: string,
  strict: boolean,
): Promise<Exported> {
  const dir = join(root, `run-${count++}`, 'export');
  await mkdir(dir, {recursive: true});
  const vaultFiles = new Map<string, Uint8Array>();
  for (const [path, svg] of Object.entries(ICONS))
    vaultFiles.set(path, new TextEncoder().encode(svg));
  const presetVault = new FakeVault(
    {[`${PRESETS}/${PRESET_NAMES.single}.md`]: presetNote(false)},
    [PRESETS],
  );
  const data = JSON.parse(JSON.stringify(DEFAULT_PLUGIN_DATA)) as PluginData;
  data.activePreset = PRESET_NAMES.single;
  data.strictMode = strict;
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
  const storage = new Map<string, unknown>();
  const app = {
    loadLocalStorage: (key: string) => storage.get(key) ?? null,
    saveLocalStorage: (key: string, value: unknown) =>
      void storage.set(key, value),
  } as unknown as App;
  const lifetime = new AbortController();
  const ports = bookEnginePorts(app, compiler, lifetime.signal, {
    available: true,
    workRoot: join(root, `work-${count}`),
  });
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
      {notePath: NOTE, preset: PRESET_NAMES.single, folder: dir},
    );
    status = result.ok ? 'exported' : `stopped: ${result.reason}`;
  }
  lifetime.abort();
  const listing = await readdir(dir);
  const read = (name: string) => readFile(join(dir, name));
  return {
    status,
    notices: notices.join('\n'),
    listing,
    report: await read('export-warnings.md').then(
      (b) => b.toString('utf8'),
      () => '',
    ),
    sheet: await read(`${BOOK} - Encounter Sheet.pdf`).then(
      (b) => new Uint8Array(b),
      () => null,
    ),
  };
}

describe.each<Route>(['direct', 'publish'])(
  'US-036 AC-5 (#124) the A4 sheet icons, %s route',
  (route) => {
    it('US-036 AC-5: a note without a block, A4 sheet on: exported, no ASSET warning, the sheet has its icons', async () => {
      const control = await exportOnce(route, WITH_ENCOUNTER, false);
      expect(control.status).toBe('exported');
      expect(control.sheet).not.toBeNull();
      const drawn = readPdfPictureCount(control.sheet as Uint8Array);
      expect(drawn).toBeGreaterThan(0);

      const plain = await exportOnce(route, PLAIN, false);
      expect(plain.status).toBe('exported');
      expect(plain.sheet, plain.listing.join(', ')).not.toBeNull();
      expect(readPdfPictureCount(plain.sheet as Uint8Array)).toBe(drawn);
      expect(plain.report).not.toMatch(/ASSET_/);
      expect(plain.notices).not.toMatch(/warning/i);
    });

    it('US-036 AC-5: strict mode on, a note without a block: the export is written, not stopped', async () => {
      const plain = await exportOnce(route, PLAIN, true);
      expect(plain.status).toBe('exported');
      expect(plain.listing).toContain(`${BOOK}.pdf`);
      expect(plain.listing).toContain(`${BOOK} - Encounter Sheet.pdf`);
      expect(plain.notices).not.toMatch(/strict/i);
    });
  },
);
