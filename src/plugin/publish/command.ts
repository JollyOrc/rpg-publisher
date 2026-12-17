// US-005 AC-3, US-006 (#6): Publish Game in Obsidian — the command
// "Publish game…", the file-menu item "Publish this game…" on game notes,
// and the flow's I/O bound to the vault, the index and the three parts.
// Decisions live in `src/core/publish` and `flow.ts`; this file only reads
// and writes (SCAR-031).
import {statSync} from 'node:fs';
import {
  FileSystemAdapter,
  Notice,
  TFile,
  TFolder,
  normalizePath,
  type App,
  type Plugin,
} from 'obsidian';
import type VaultCompilerPlugin from '../../../parts/compile/plugin/src/main';
import type Obsidian2TypstPlugin from '../../../parts/book/src/plugin/main';
import type GameCardCreatorPlugin from '../../../parts/cards/src/plugin/main';
import {MENU_SECTION} from '../../core/merge/commands';
import {nameKey} from '../../core/merge/name-key';
import type {PathKind, Platform} from '../../core/publish/paths';
import {findByName} from '../../core/publish/vault-link';
import {gameNoteChoices, isGameFrontmatter} from '../../core/publish/wiring';
import type {PartStore} from '../part-store';
import {existingOf, publishDisk, type VaultWrites} from './disk';
import {createPublisher} from './flow';
import {askReplace, chooseGameNote} from './modals';
import {publishParts} from './parts';

/** The parts as the shell created them. */
export interface PublishHosts {
  compile: VaultCompilerPlugin;
  book: Obsidian2TypstPlugin;
  cards: GameCardCreatorPlugin;
  store: PartStore;
}

const platform = (): Platform =>
  process.platform === 'win32'
    ? 'win32'
    : process.platform === 'darwin'
      ? 'darwin'
      : 'linux';

/** The vault's folder on disk (desktop only; the plugin is desktop-only). */
function vaultRoot(app: App): string {
  const adapter = app.vault.adapter;
  if (!(adapter instanceof FileSystemAdapter))
    throw new Error('This vault has no folder on disk: desktop only');
  return adapter.getBasePath();
}

/** Folders of `path` created one by one, as Book's export host does. */
async function ensureFolders(app: App, path: string): Promise<void> {
  const slash = path.lastIndexOf('/');
  let built = '';
  for (const part of slash < 0 ? [] : path.slice(0, slash).split('/')) {
    built = built === '' ? part : `${built}/${part}`;
    if (app.vault.getFolderByPath(built) === null)
      await app.vault.createFolder(built);
  }
}

/** US-006 AC-7, AC-8: vault writes through Obsidian's API (the index follows). */
function vaultWrites(app: App): VaultWrites {
  return {
    async readBinary(path) {
      const file = app.vault.getFileByPath(normalizePath(path));
      if (file === null) throw new Error(`no file "${path}"`);
      return new Uint8Array(await app.vault.readBinary(file));
    },
    async writeBinary(path, data) {
      const at = normalizePath(path);
      await ensureFolders(app, at);
      const existing = app.vault.getFileByPath(at);
      const buffer = data.slice().buffer;
      if (existing === null) await app.vault.createBinary(at, buffer);
      else await app.vault.modifyBinary(existing, buffer);
    },
    async writeText(path, text) {
      const at = normalizePath(path);
      await ensureFolders(app, at);
      const existing = app.vault.getFileByPath(at);
      if (existing === null) await app.vault.create(at, text);
      else await app.vault.modify(existing, text);
    },
  };
}

/** The kind of an absolute path on disk. */
function absKindOf(path: string): PathKind {
  try {
    return statSync(path).isDirectory() ? 'dir' : 'file';
  } catch {
    return 'none';
  }
}

/**
 * US-005 AC-3, US-006: registers the command and the file-menu item on
 * `plugin` and builds the publisher over the parts.
 */
export function registerPublish(plugin: Plugin, hosts: PublishHosts): void {
  const {app} = plugin;
  const {compile, book, cards, store} = hosts;

  const publisher = createPublisher({
    activity: () => ({
      bookExporting: book.isExporting(),
      cardsRunning: cards.runner?.isRunning() ?? false,
    }),
    readText: async (path) => {
      const file = app.vault.getFileByPath(path);
      if (file === null) throw new Error(`no note "${path}"`);
      return app.vault.read(file);
    },
    env: (notePath, settings) => ({
      notePath,
      // RPG Publisher #98: names compare in Unicode NFC (Compile US-3.1).
      presetExists: (name) =>
        book.presets.entries().some((e) => nameKey(e.name) === nameKey(name)),
      resolveLink: (link) =>
        app.metadataCache.getFirstLinkpathDest(link, notePath)?.path ??
        app.vault.getAbstractFileByPath(normalizePath(link))?.path ??
        findByName(
          link,
          app.vault.getFiles().map((file) => file.path),
        ),
      vaultKindOf: (path) => {
        const found = app.vault.getAbstractFileByPath(normalizePath(path));
        return found instanceof TFolder
          ? 'dir'
          : found instanceof TFile
            ? 'file'
            : 'none';
      },
      absKindOf,
      vaultPath: vaultRoot(app),
      platform: platform(),
      configDir: app.vault.configDir,
      compileOutputFolder: compile.settings.outputFolder,
      settings: {
        startingFile: compile.settings.startingFile,
        activePreset: book.pluginSettings.data.activePreset,
        publishFolder: settings.publishFolder,
        vaultFolder: settings.vaultFolder,
      },
    }),
    loadPublish: () => store.load('publish'),
    savePublish: (value) => store.save('publish', value),
    existing: (plan) =>
      existingOf(
        plan,
        (p) => app.vault.getFileByPath(normalizePath(p)) !== null,
      ),
    ask: (question) => askReplace(app, question),
    parts: publishParts({
      compile: async (start) => {
        const r = await compile.compileForPublish(start);
        return r.ok ? {ok: true, notePath: r.notePath} : r;
      },
      exportBook: (request) => book.exportForPublish(request),
      runCards: async (request) => {
        const runner = cards.runner;
        if (runner === null) return {ok: false, reason: 'Cards did not start'};
        return runner.runForPublish(request);
      },
      indexStamp: (path) => {
        const file = app.vault.getFileByPath(normalizePath(path));
        if (file === null || app.metadataCache.getFileCache(file) === null)
          return null;
        return {mtime: file.stat.mtime, size: file.stat.size};
      },
      diskStamp: async (path) => {
        const s = await app.vault.adapter.stat(normalizePath(path));
        return s === null ? null : {mtime: s.mtime, size: s.size};
      },
      absolute: (path) => `${vaultRoot(app)}/${normalizePath(path)}`,
      platform: platform(),
      clock: {
        now: () => Date.now(),
        sleep: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
      },
    }),
    disk: (plan) => publishDisk(plan, vaultWrites(app)),
    progress: (cancel) => {
      const tab = book.openPublishProgress(cancel);
      return {
        show: (view, running) =>
          tab.show({
            title: view.title,
            heading: view.heading,
            // Book's tab lists rows as warnings: code, text, no line.
            warnings: view.rows,
            running,
          }),
      };
    },
    notice: (text) => void new Notice(text, 10_000),
  });

  /** Publishes the note at `path`; an unexpected error is a notice (rule 8). */
  const run = (path: string): void =>
    void publisher.publish(path).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      new Notice(`❌ Publish failed: ${message}`, 10_000);
    });

  const frontmatterOf = (file: TFile): unknown =>
    app.metadataCache.getFileCache(file)?.frontmatter;

  // US-005 AC-3: the active note if it is a game note, else the chooser.
  plugin.addCommand({
    id: 'publish-game',
    name: 'Publish game…',
    callback: () => {
      const active = app.workspace.getActiveFile();
      if (active !== null && isGameFrontmatter(frontmatterOf(active))) {
        run(active.path);
        return;
      }
      const choices = gameNoteChoices(
        app.vault
          .getMarkdownFiles()
          .map((f) => ({path: f.path, frontmatter: frontmatterOf(f)})),
      );
      if (choices.length === 0) {
        new Notice(
          'No game notes in this vault (frontmatter `rpg-publisher: game`).',
        );
        return;
      }
      void chooseGameNote(app, choices).then((path) => {
        if (path !== null) run(path);
      });
    },
  });

  // US-005 AC-3: "Publish this game…" in the file menu of a game note.
  plugin.registerEvent(
    app.workspace.on('file-menu', (menu, file) => {
      if (!(file instanceof TFile) || !isGameFrontmatter(frontmatterOf(file)))
        return;
      menu.addItem((item) =>
        item
          .setTitle('Publish this game…')
          .setIcon('package')
          .setSection(MENU_SECTION)
          .onClick(() => run(file.path)),
      );
    }),
  );
}
