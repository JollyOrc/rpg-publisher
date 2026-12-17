// US-006 (#6): Publish Game in Node over the parts' real logic — Book's
// publish export (`exportBookForPublish` + `publishExportRun`, the real
// Typst compiler through Book's loopback worker), Cards' runner
// (`runForPublish`, real Typst), Compile's compiler (`InMemoryVaultCompiler`)
// — on the generated vault *Lantern Coast* in a private temporary folder
// (SCAR-018, SCAR-047). The flow (`createPublisher`), the ports
// (`publishParts`, `publishDisk`, `existingOf`) and the data.json store
// (`partStore`) are the plugin's own; only Obsidian (vault, index, dialogs,
// progress tab) is stood in for here. Compile's Obsidian glue
// (`compileForPublish`) is covered by M2.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, relative, sep} from 'node:path';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {createExportLock} from '../../parts/book/src/plugin/run-export';
import {
  exportBookForPublish,
  publishExportRun,
} from '../../parts/book/src/plugin/publish-export';
import {createPresetStore} from '../../parts/book/src/plugin/presets/store';
import {createSettingsStore} from '../../parts/book/src/plugin/settings/data';
import {FakeVault} from '../../parts/book/tests/support/fake-vault';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {createCardsRunner} from '../../parts/cards/src/plugin/runner';
import {createDiskWriter as cardsDiskWriter} from '../../parts/cards/src/plugin/disk-writer';
import {readSettingsFile} from '../../parts/cards/src/plugin/settings-file';
import {createCompiler as createCardsCompiler} from '../../parts/cards/src/plugin/compiler';
import {gzipBase64} from '../../parts/book/build/embed.mjs';
import {fontSet} from '../../build/build-plugin.mjs';
import {
  createWorkerCore,
  type Post,
} from '../../src/plugin/compiler/worker-core';
import type {PathKind} from '../../src/core/publish/paths';
import type {Question} from '../../src/core/publish/run';
import {partStore} from '../../src/plugin/part-store';
import {
  existingOf,
  publishDisk,
  type VaultWrites,
} from '../../src/plugin/publish/disk';
import {createPublisher} from '../../src/plugin/publish/flow';
import type {Answer} from '../../src/plugin/publish/modals';
import {publishParts} from '../../src/plugin/publish/parts';
import {
  COMPILED_NOTE,
  PRESETS_FOLDER,
  lanternCoast,
  writeVault,
} from '../fixtures/lantern-coast/generate';

const WASM = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);

/** A worker running the one worker core in this process (as merge.test). */
function loop(): {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: {data: unknown}) => void) | null;
  onerror: ((event: {message?: string}) => void) | null;
} {
  let ended = false;
  const w = {
    onmessage: null as ((event: {data: unknown}) => void) | null,
    onerror: null as ((event: {message?: string}) => void) | null,
    postMessage: (m: unknown) =>
      void core
        .handle(m)
        .catch((e: unknown) => w.onerror?.({message: String(e)})),
    terminate: () => void (ended = true),
  };
  const post: Post = (m) =>
    queueMicrotask(() => {
      if (!ended) w.onmessage?.({data: m});
    });
  const core = createWorkerCore(post);
  return w;
}

/**
 * Compile's compiler, loaded at run time: the part type-checks under its own
 * tsconfig (`npm run typecheck:parts`), not under the root's stricter one.
 */
interface VaultCompiler {
  compile(start: string): {content: string};
  /** Vault file → its path below the output folder. */
  readonly sourceToAssetMap: ReadonlyMap<string, string>;
}
const VC_COMPILER = '../../parts/compile/plugin/src/compiler';
async function vaultCompiler(
  files: Record<string, string>,
  options: Record<string, unknown>,
): Promise<VaultCompiler> {
  const module = (await import(/* @vite-ignore */ VC_COMPILER)) as {
    InMemoryVaultCompiler: new (
      files: Record<string, string>,
      options: Record<string, unknown>,
    ) => VaultCompiler;
  };
  return new module.InMemoryVaultCompiler(files, options);
}

/** Book's bundled fonts, in its build's order. */
const BOOK_FONTS = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'LibertinusSerif-BoldItalic.otf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
].map((n) => new Uint8Array(readFileSync(join('parts/book/assets/fonts', n))));

/** Invented settings of all parts (US-006 AC-10 compares their bytes). */
export const DATA = {
  compile: {
    startingFile: 'Lantern Coast Book.md',
    outputFolder: 'Compiled',
    outputFile: 'Lantern Coast Book.md',
  },
  book: {
    activePreset: 'A4 Lantern Screen',
    lastExportFolders: {'A4 Lantern Screen': '/tmp/lantern-elsewhere'},
    presetsFolder: PRESETS_FOLDER,
  },
  cards: {
    kindRules: [
      {folder: 'Cards/Skills', kind: 'skill'},
      {folder: 'Cards/Spells', kind: 'spell'},
    ],
    outputFolder: '/tmp/lantern-cards-elsewhere',
    selection: [{path: 'Cards/Skills', isFolder: true}],
  },
  publish: {confirmReplace: true},
};

export interface RigOptions {
  /** Adds synthetic notes and assets before the preset store reads them. */
  prepareVault?: (root: string) => void;
  /** Replace Book compiler input for a synthetic diagnostic test. */
  editBookSource?: (source: string) => string;
  /** Injects synthetic variable-font warnings into successful Book results. */
  bookFontWarnings?: () => readonly string[];
  /** false: the index never shows the compiled note (step 3 times out). */
  indexed?: boolean;
  /** Clock for the index wait: real by default. */
  clock?: {now(): number; sleep(ms: number): Promise<void>};
  /**
   * Book reads the starting note as written, as in a direct export: the
   * compile step only copies it (US-021 AC-4).
   */
  withoutCompile?: boolean;
  /** Compile's options added to the rig's own (e.g. `normaliseHeadings`). */
  compileOptions?: Record<string, unknown>;
  /** Called once before the run's compile (to change a source note). */
  beforeCompile?: (root: string) => void;
}

/** One vault, one publish folder, one data.json, one publisher. */
export async function publishRig(options: RigOptions = {}) {
  const base = mkdtempSync(join(tmpdir(), 'rpgp-publish-'));
  const root = join(base, 'Lantern Coast Vault');
  const releases = join(base, 'Releases');
  mkdirSync(releases, {recursive: true});
  writeVault(root, lanternCoast(releases));
  options.prepareVault?.(root);
  const dataPath = join(base, 'data.json');
  // Obsidian's saveData writes JSON with two spaces.
  const writeData = (d: unknown) =>
    writeFileSync(dataPath, JSON.stringify(d, null, 2));
  writeData(DATA);
  const store = partStore(
    async () => JSON.parse(readFileSync(dataPath, 'utf8')) as unknown,
    async (d) => writeData(d),
  );

  const at = (path: string) => join(root, ...path.split('/'));
  const files = (): string[] => {
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, {withFileTypes: true})) {
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else out.push(relative(root, full).split(sep).join('/'));
      }
    };
    walk(root);
    return out.sort();
  };
  const nameOf = (p: string) => (p.split('/').pop() ?? p).replace(/\.md$/i, '');
  const resolveLink = (link: string): string | null => {
    const all = files();
    if (all.includes(link)) return link;
    if (all.includes(`${link}.md`)) return `${link}.md`;
    return (
      all.find((f) => f.split('/').pop() === link) ??
      all.find((f) => f.endsWith('.md') && nameOf(f) === link) ??
      null
    );
  };
  const kindOf = (full: string): PathKind => {
    try {
      return statSync(full).isDirectory() ? 'dir' : 'file';
    } catch {
      return 'none';
    }
  };
  const stampOf = (path: string) => {
    try {
      const s = statSync(at(path));
      return {mtime: Math.floor(s.mtimeMs), size: s.size};
    } catch {
      return null;
    }
  };

  const vaultWrites: VaultWrites = {
    readBinary: async (p) => new Uint8Array(readFileSync(at(p))),
    async writeBinary(p, data) {
      mkdirSync(dirname(at(p)), {recursive: true});
      writeFileSync(at(p), data);
    },
    async writeText(p, text) {
      mkdirSync(dirname(at(p)), {recursive: true});
      writeFileSync(at(p), text);
    },
  };

  // Book: its settings over the one data.json, its presets from the notes.
  const bookSettings = createSettingsStore({
    load: () => store.load('book'),
    save: (d) => store.save('book', d),
  });
  await bookSettings.load();
  const presetFiles = Object.fromEntries(
    files()
      .filter((f) => f.startsWith(`${PRESETS_FOLDER}/`))
      .map((f) => [f, readFileSync(at(f), 'utf8')]),
  );
  const presets = createPresetStore({
    vault: new FakeVault(presetFiles, [PRESETS_FOLDER]),
    folder: () => bookSettings.data.presetsFolder,
    defaults: () => bookSettings.data.defaults,
    notify: () => undefined,
  });
  await presets.load();
  const bookLock = createExportLock();
  const bookCompiler = createTypstCompiler({
    createWorker: () =>
      new LoopbackWorker(options.editBookSource, (answer) => {
        const message = answer as {type?: string};
        return options.bookFontWarnings !== undefined &&
          message.type === 'compiled'
          ? {...message, fontWarnings: options.bookFontWarnings()}
          : answer;
      }),
    compilerWasm: async () => WASM,
  });
  const bookRun = publishExportRun({
    compiler: bookCompiler,
    bundledFonts: async () => BOOK_FONTS,
    lock: bookLock,
  });

  // Cards: its runner over the vault, settings read from data.json; its
  // compiler service through the one worker core with the build's fonts.
  const compilerText = gzipBase64(WASM);
  const fontTexts = fontSet('cards').map((f: {bytes: Uint8Array}) =>
    gzipBase64(f.bytes),
  );
  const cardsCompiler = createCardsCompiler({
    startWorker: loop,
    compilerText: () => compilerText,
    fontTexts: () => fontTexts,
  });
  const runner = createCardsRunner({
    settings: async () => readSettingsFile(await store.load('cards')).settings,
    vaultRoot: () => root,
    configDir: () => '.obsidian',
    readNote: async (p) => readFileSync(at(p), 'utf8'),
    resolve: (target) => {
      const p = resolveLink(target);
      return p === null ? null : {path: p, isNote: /\.md$/i.test(p)};
    },
    notesNamed: (n) =>
      files().filter((f) => /\.md$/i.test(f) && nameOf(f) === n),
    notesBelow: (folder) => files().filter((f) => f.startsWith(`${folder}/`)),
    compile: (source, extra) => cardsCompiler.compile(source, extra),
    coverage: (fonts) => cardsCompiler.coverage(fonts),
    isFile: async (p) => kindOf(p) === 'file',
    writerFor: cardsDiskWriter,
    confirmReplace: async () => true,
    notice: () => undefined,
  });

  const notices: string[] = [];
  const questions: Question[] = [];
  const answers: Answer[] = [];
  const shown: {heading: string; rows: string[]; running: boolean}[] = [];
  let cancelAt: string | null = null;
  let cancel: (() => void) | null = null;

  const publisher = createPublisher({
    activity: () => {
      const release = bookLock.tryAcquire();
      if (release !== null) release();
      return {
        bookExporting: release === null,
        cardsRunning: runner.isRunning(),
      };
    },
    readText: async (p) => readFileSync(at(p), 'utf8'),
    env: (notePath, settings) => ({
      notePath,
      presetExists: (name) => presets.entries().some((e) => e.name === name),
      resolveLink,
      vaultKindOf: (p) => kindOf(at(p)),
      absKindOf: kindOf,
      vaultPath: root,
      platform:
        process.platform === 'win32'
          ? 'win32'
          : process.platform === 'darwin'
            ? 'darwin'
            : 'linux',
      configDir: '.obsidian',
      compileOutputFolder: DATA.compile.outputFolder,
      settings: {
        startingFile: DATA.compile.startingFile,
        activePreset: bookSettings.data.activePreset,
        publishFolder: settings.publishFolder,
        vaultFolder: settings.vaultFolder,
      },
    }),
    loadPublish: () => store.load('publish'),
    savePublish: (v) => store.save('publish', v),
    existing: (plan) => existingOf(plan, (p) => existsSync(at(p))),
    ask: async (q) => {
      questions.push(q);
      return answers.shift() ?? 'publish';
    },
    parts: publishParts({
      compile: async (start) => {
        options.beforeCompile?.(root);
        if (options.withoutCompile === true) {
          await vaultWrites.writeText(
            COMPILED_NOTE,
            readFileSync(at(start), 'utf8'),
          );
          return {ok: true, notePath: COMPILED_NOTE};
        }
        const sources: Record<string, string> = {};
        for (const f of files())
          sources[f] = /\.md$/i.test(f) ? readFileSync(at(f), 'utf8') : '';
        const compiler = await vaultCompiler(sources, {
          enableTextMapper: false,
          assetFolder: 'assets',
          ignoredFolders: ['Compiled'],
          ...options.compileOptions,
        });
        const result = compiler.compile(start);
        // As Compile's asset write: each registered file, an existing copy
        // kept (the write itself: rpgp-us-021-marginalia-assets.test.ts).
        for (const [source, asset] of compiler.sourceToAssetMap) {
          const copy = `${dirname(COMPILED_NOTE)}/${asset}`;
          if (!existsSync(at(copy)))
            await vaultWrites.writeBinary(
              copy,
              new Uint8Array(readFileSync(at(source))),
            );
        }
        await vaultWrites.writeText(COMPILED_NOTE, result.content);
        return {ok: true, notePath: COMPILED_NOTE};
      },
      exportBook: (request) =>
        exportBookForPublish(
          {
            notes: {
              activePath: () => null,
              read: async (p) => readFileSync(at(p), 'utf8'),
            },
            vault: {
              files,
              readHead: async (p, length = 16) =>
                new Uint8Array(readFileSync(at(p))).subarray(0, length),
              readBytes: async (p) => new Uint8Array(readFileSync(at(p))),
              readText: async (p) =>
                existsSync(at(p)) ? readFileSync(at(p), 'utf8') : null,
            },
            presets,
            settings: bookSettings,
            run: bookRun,
          },
          request,
        ),
      runCards: (request) => runner.runForPublish(request),
      indexStamp: (p) => (options.indexed === false ? null : stampOf(p)),
      diskStamp: async (p) => stampOf(p),
      absolute: at,
      platform: process.platform === 'win32' ? 'win32' : 'darwin',
      clock: options.clock ?? {
        now: () => Date.now(),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      },
    }),
    disk: (plan) => publishDisk(plan, vaultWrites),
    progress: (c) => {
      cancel = c;
      return {
        show: (view, running) => {
          shown.push({
            heading: view.heading,
            rows: view.rows.map((r) => r.message),
            running,
          });
          const last = view.rows[view.rows.length - 1]?.message;
          if (
            cancelAt !== null &&
            last !== undefined &&
            last.startsWith(cancelAt)
          )
            cancel?.();
        },
      };
    },
    notice: (text) => void notices.push(text),
  });

  return {
    base,
    root,
    releases,
    release: join(releases, 'Lantern Coast 1.2.0'),
    zip: join(releases, 'Lantern Coast 1.2.0.zip'),
    dataPath,
    at,
    files,
    publisher,
    notices,
    questions,
    answers,
    shown,
    bookLock,
    runner,
    /** Presses Cancel when the progress shows a line starting with `line`. */
    cancelWhen: (line: string) => void (cancelAt = line),
    publish: () => publisher.publish('Lantern Coast.md'),
    dispose: () => {
      bookCompiler.dispose();
      cardsCompiler.dispose();
      rmSync(base, {recursive: true, force: true});
    },
  };
}
