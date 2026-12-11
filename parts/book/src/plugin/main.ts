// Plugin entry point: the compiler (US-007), the plugin data and the presets
// (US-008). The export command and the settings tab come with TICKET-023 and
// TICKET-024.
import {
  MarkdownView,
  Menu,
  Notice,
  Plugin,
  TFolder,
  apiVersion,
  normalizePath,
  type MarkdownPostProcessorContext,
  type WorkspaceLeaf,
} from 'obsidian';
import {registerGoto} from './goto';
import {
  createActions,
  panelOpener,
  type ActionDeps,
  type Actions,
} from './actions';
import {
  activePresetView,
  imageFileEntries,
  menuItemTitle,
  noteMenuEntries,
  presetEditEntries,
  presetMenuEntries,
  ribbonMenuEntries,
  type MenuEntry,
} from './menus';
import {lineContext} from '../core/convert';
import {mergeFonts} from '../core/fonts';
import {isPresetNote} from '../core/presets';
import {
  BREAK_BLOCK_LANG,
  DETAILS_BLOCK_LANG,
  ENTRY_BLOCK_LANG,
  KEEP_BLOCK_LANG,
} from '../core/markers';
import {markerBlockProcessor} from './marker-blocks';
import {
  createTypstCompiler,
  type TypstCompiler,
  type VectorCompiler,
} from './compiler';
import type {CompileRequest} from '../core/compile';
import {embeddedFonts} from './compiler/embedded-fonts';
import {compileFonts} from './compile-fonts';
import {
  embeddedCompilerWasm,
  embeddedRendererWasm,
} from './compiler/embedded-wasm';
import {startWorker} from './compiler/start-worker';
import {createDiskWriter} from './disk-writer';
import {inVault, vaultModifiedAt, vaultPathOf} from './in-vault';
import {
  createEntriesApi,
  createEntryProcessor,
  headingAbove,
  inQuote,
  type PreviewDeps,
} from './entries/processor';
import {
  createStatblockTypstApi,
  type StatblockTypstApi,
  type TypstApiDeps,
} from './entries/typst-api';
import {
  composeApi,
  createDetailsApi,
  createDetailsProcessor,
  type DetailsDeps,
  type PluginApi,
} from './details/processor';
import {createFontSet} from './fonts';
import {createExportHost} from './obsidian/export-host';
import {chooseExportFolder} from './obsidian/folder-dialog';
import {stat} from 'node:fs/promises';
import {isAbsolute, join} from 'node:path';
import {ExportDialog} from './export-dialog/dialog';
import {
  createExportProgress,
  type ProgressState,
} from '../core/export-progress';
import {MENU_SECTION} from '../../../../src/core/merge/commands';
import {ExportProgressView, VIEW_TYPE_EXPORT_PROGRESS} from './progress/view';
import {debugInfo} from './debug-info';
import {pickNotePreset} from './note-preset-chooser';
import {STRINGS} from './strings';
import {
  createFontVault,
  createNoteSource,
  createVaultFiles,
} from './obsidian/vault-access';
import {createVaultPort} from './obsidian/vault-port';
import {downsampleImage} from './preview/browser-downsample';
import {
  createPreviewController,
  type CompileJob,
  type PreviewCompile,
  type PreviewState,
} from './preview/controller';
import {VIEW_TYPE_STYLE_PANEL} from './preview/open';
import {StylePanelView} from './preview/panel';
import {createPageRenderer} from './preview/renderer';
import {preparePreview} from './preview/request';
import type {ExportRequest} from './export-command';
import {createExportLock, runExport, type ExportResult} from './run-export';
import {
  exportBookForPublish,
  publishExportRun,
  type PublishExportOutcome,
  type PublishExportRequest,
} from './publish-export';
import {createPresetStore, type PresetStore} from './presets/store';
import {PresetDetailsModal} from './settings/details-modal';
import {NameModal} from './settings/name-modal';
import {presetScreenActions} from './settings/preset-actions';
import {ConfirmModal} from './settings/rows';
import {Obsidian2TypstSettingTab} from './settings/settings-tab';
import {
  RESET_NOTICE,
  createSettingsStore,
  onActivePresetChange,
  type SettingsStore,
} from './settings/data';

export default class Obsidian2TypstPlugin extends Plugin {
  /** The compile service: a worker per single compile, one per export session (US-007 AC-3b, US-028 AC-19). */
  readonly compiler: TypstCompiler & VectorCompiler = createTypstCompiler({
    createWorker: startWorker,
    compilerWasm: embeddedCompilerWasm,
  });

  /** US-010: the bundled and vault fonts (kept per preset folder on demand). */
  readonly fontSet = createFontSet({
    bundled: embeddedFonts,
    vault: createFontVault(this.app),
    compiler: this.compiler,
  });

  /** US-008 AC-8: the plugin data in `data.json`. */
  readonly pluginSettings: SettingsStore = createSettingsStore({
    load: () => this.loadData() as Promise<unknown>,
    save: (data) => this.saveData(data),
  });

  /** US-008 AC-3, US-022 AC-7: the vault port of the preset notes. */
  private readonly presetNotes = createVaultPort(this.app);

  /** US-008 AC-3: the preset notes of the vault. */
  readonly presets: PresetStore = createPresetStore({
    vault: this.presetNotes,
    folder: () => this.pluginSettings.data.presetsFolder,
    defaults: () => this.pluginSettings.data.defaults,
    notify: (text) => void new Notice(text),
  });

  /** US-012: draws the vector documents of the preview. */
  private readonly pageRenderer = createPageRenderer({
    rendererWasm: embeddedRendererWasm,
  });

  private readonly previewListeners = new Set<(state: PreviewState) => void>();

  /** US-012: one controller for the preview; the panel listens to it. */
  readonly preview = createPreviewController({
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (handle) => window.clearTimeout(handle as number),
    prepare: async (path) =>
      preparePreview(
        {
          notes: createNoteSource(this.app),
          vault: createVaultFiles(this.app),
          presets: this.presets,
          fonts: this.fontSet,
          settings: this.pluginSettings,
        },
        path,
        {downsample: downsampleImage, bundledFonts: await embeddedFonts()},
      ),
    compile: (request) => this.compilePreview(request),
    onState: (state) => {
      for (const listener of this.previewListeners) listener(state);
    },
  });

  /**
   * US-035 AC-1, AC-7: what the `o2t-entry` preview reads, each time a
   * block is drawn (SCAR-016): the active preset (`pickActive`, as every
   * other part of the plugin), the icon files, the block's place.
   */
  private readonly entryDeps: PreviewDeps = {
    settings: async () => {
      const view = this.activeView();
      if (!view.valid || view.fields === null) return null;
      return {entries: view.fields.entries, colorMode: view.fields.colorMode};
    },
    readIcon: async (path) => {
      // RPG Publisher US-007 AC-4: through the Vault API.
      const file = this.app.vault.getFileByPath(normalizePath(path));
      return file === null ? null : this.app.vault.cachedRead(file);
    },
    heading: (handle) => {
      const place = this.blockPlace(handle);
      return place === null ? null : headingAbove(place.lines, place.at);
    },
    fileName: (handle) => {
      const path = (handle as {ctx: MarkdownPostProcessorContext}).ctx
        .sourcePath;
      return path.slice(path.lastIndexOf('/') + 1).replace(/\.md$/i, '');
    },
    inContainer: (handle) => {
      const place = this.blockPlace(handle);
      return place !== null && inQuote(place.lines, place.at);
    },
  };

  /** US-035 AC-1: the processor of `o2t-entry` blocks. */
  private readonly entryProcessor = createEntryProcessor(this.entryDeps);

  /**
   * US-038 AC-14: what the details preview reads: the same readers as the
   * statblock's, and the active preset's `details` group.
   */
  private readonly detailsDeps: DetailsDeps = {
    ...this.entryDeps,
    settings: async () => {
      const view = this.activeView();
      if (!view.valid || view.fields === null) return null;
      return {details: view.fields.details, colorMode: view.fields.colorMode};
    },
  };

  /**
   * US-039 AC-7, AC-8: what the Typst answer reads, each time it is asked
   * (SCAR-016): the preset of `view` (the active one unless RPG Publisher
   * names another, its US-006 D9), the icon files as bytes, the fonts of a
   * compile (the bundled ones, then the vault fonts of that preset's folder,
   * as the export hands them over).
   */
  private typstDepsOver(
    view: () => ReturnType<typeof activePresetView>,
  ): TypstApiDeps {
    return {
      settings: async () => {
        const v = view();
        if (!v.valid || v.fields === null) return null;
        return {entries: v.fields.entries, colorMode: v.fields.colorMode};
      },
      readIconBytes: async (path) => {
        const file = this.app.vault.getFileByPath(normalizePath(path));
        return file === null
          ? null
          : new Uint8Array(await this.app.vault.readBinary(file));
      },
      fonts: async () => {
        const folder = mergeFonts(
          view().fields?.fonts,
          this.pluginSettings.data.defaults.fonts,
        ).folder;
        const set = await this.fontSet(folder);
        return compileFonts(await embeddedFonts(), set.files);
      },
    };
  }

  private readonly typstDeps: TypstApiDeps = this.typstDepsOver(() =>
    this.activeView(),
  );

  /**
   * RPG Publisher US-001 AC-8, US-006 D9: the statblock answer for the Cards
   * part, over the preset `preset` (null: the active one, read at each call).
   * The same answer as `api.statblockTypst`; a name that is no preset falls
   * back as `pickActive` does. `version: 1` as in `api` (US-039).
   */
  statblockSourceFor(preset: string | null): StatblockTypstApi & {version: 1} {
    const answer = createStatblockTypstApi(
      preset === null
        ? this.typstDeps
        : this.typstDepsOver(() =>
            activePresetView(
              this.presets.entries(),
              preset,
              this.pluginSettings.data.defaults,
            ),
          ),
    );
    return {version: 1, ...answer};
  }

  /** US-038 AC-14: the processor of details blocks. */
  private readonly detailsProcessor = createDetailsProcessor(this.detailsDeps);

  /**
   * US-035 AC-11 (decision 1): the drawing API for the author's vault views,
   * `app.plugins.plugins["rpg-publisher"].api` (RPG Publisher US-001 AC-8) (documented in the manual).
   */
  api: PluginApi | null = null;

  /** US-020 AC-1: what the actions are built over. */
  private readonly actionDeps: ActionDeps = {
    notes: createNoteSource(this.app),
    vault: createVaultFiles(this.app),
    presets: this.presets,
    fonts: this.fontSet,
    settings: this.pluginSettings,
    // US-042 AC-3: the export dialog (AC-1: only when the active preset has
    // no remembered folder, or from Export…).
    exportDialog: (request) =>
      new ExportDialog(this.app, {
        noteName: request.noteName,
        presets: this.presets.entries(),
        activePreset: request.preset,
        ...(request.problem === undefined ? {} : {problem: request.problem}),
        lastExportFolders: this.pluginSettings.data.lastExportFolders,
        pathApi: {isAbsolute},
        join,
        modifiedAt: async (path) => {
          // RPG Publisher US-007 AC-4: inside the vault, from the vault.
          const inside = vaultPathOf(this.app, path);
          if (inside !== null) return vaultModifiedAt(this.app, inside);
          try {
            return (await stat(path)).mtime;
          } catch {
            return null;
          }
        },
        chooseFolder: chooseExportFolder,
        openSettings: () => this.openOwnSettings(),
      }).choose(),
    // US-042 AC-7 (D3, O2T-6): the progress tab only after 2 s.
    startProgress: (noteName) =>
      createExportProgress({
        noteName,
        delayMs: 2000,
        timers: {
          set: (fn, ms) => window.setTimeout(fn, ms),
          clear: (id) => window.clearTimeout(id),
        },
        openTab: (cancel) => this.openProgressTab(cancel),
      }),
    // US-042 AC-11: notices last 5 s.
    notice: (text) => void new Notice(text, 5000),
    run: (request) => this.runExportRequest(request),
    showNote: (path) => this.showNote(path),
    openPanel: panelOpener({
      getLeavesOfType: (type) => this.app.workspace.getLeavesOfType(type),
      getRightLeaf: () => this.app.workspace.getRightLeaf(false),
      revealLeaf: (leaf) =>
        this.app.workspace.revealLeaf(leaf as WorkspaceLeaf),
    }),
    presetNotes: this.presetNotes,
    // US-045 AC-6
    pickNotePreset: (choices) => pickNotePreset(this.app, choices),
    confirm: (question) =>
      new Promise((resolve) =>
        new ConfirmModal(this.app, question, resolve).open(),
      ),
  };

  /** US-020 AC-1: the actions every entry point calls. */
  private readonly actions: Actions = createActions(this.actionDeps);

  override async onload(): Promise<void> {
    const {reset} = await this.pluginSettings.load();
    if (reset) new Notice(RESET_NOTICE);
    this.addSettingTab(
      new Obsidian2TypstSettingTab(this.app, this, {
        settings: this.pluginSettings,
        presets: this.presets,
        fonts: this.fontSet,
        usePreset: (name) => this.actions.usePreset(name),
        openDetails: (name) => this.openDetails(name),
        // US-042 AC-12: gathered at the click, copied, then a notice. The
        // enabled plugins are private API: a structural type, no `any`.
        copyDebugInfo: async () => {
          const adapter = this.app.vault.adapter;
          const file = normalizePath(`${this.manifest.dir ?? ''}/data.json`);
          const plugins = (
            this.app as unknown as {
              plugins?: {
                enabledPlugins?: Set<string>;
                manifests?: Record<string, {version: string}>;
              };
            }
          ).plugins;
          const text = debugInfo({
            pluginVersion: this.manifest.version,
            obsidianVersion: apiVersion,
            settingsText: (await adapter.exists(file))
              ? await adapter.read(file)
              : null,
            plugins: [...(plugins?.enabledPlugins ?? [])].map((id) => ({
              id,
              version: plugins?.manifests?.[id]?.version ?? '?',
            })),
          });
          await navigator.clipboard.writeText(text);
          new Notice(STRINGS.notices.debugInfoCopied, 5000);
        },
      }),
    );
    this.registerView(
      VIEW_TYPE_STYLE_PANEL,
      (leaf) =>
        new StylePanelView(leaf, {
          settings: this.pluginSettings,
          presets: this.presets,
          fonts: this.fontSet,
          controller: this.preview,
          usePreset: (name) => this.actions.usePreset(name),
          openDetails: (name) => this.openDetails(name),
          subscribe: (listener) => {
            this.previewListeners.add(listener);
            return () => void this.previewListeners.delete(listener);
          },
        }),
    );
    this.addCommand({
      id: 'open-style-panel',
      name: STRINGS.commands.openPanel,
      callback: () => void this.actions.previewNote(),
    });
    this.app.workspace.onLayoutReady(() => void this.presets.load());
    // US-035 AC-1, AC-11: the o2t-entry preview and its drawing API.
    this.registerMarkdownCodeBlockProcessor(
      ENTRY_BLOCK_LANG,
      (source, el, ctx) => this.entryProcessor.handler(source, el, {ctx, el}),
    );
    // US-038 AC-14, AC-15: the details block's preview and `renderDetails`.
    this.registerMarkdownCodeBlockProcessor(
      DETAILS_BLOCK_LANG,
      (source, el, ctx) => this.detailsProcessor.handler(source, el, {ctx, el}),
    );
    // US-053 AC-18: the marker blocks as one muted line in the reading view.
    this.registerMarkdownCodeBlockProcessor(
      KEEP_BLOCK_LANG,
      markerBlockProcessor(KEEP_BLOCK_LANG),
    );
    this.registerMarkdownCodeBlockProcessor(
      BREAK_BLOCK_LANG,
      markerBlockProcessor(BREAK_BLOCK_LANG),
    );
    this.api = composeApi(
      createEntriesApi(this.entryDeps),
      createDetailsApi(this.detailsDeps),
      createStatblockTypstApi(this.typstDeps),
    );
    // US-035 AC-7 (decision 2): a change of the active preset, or of its
    // note, redraws the open previews at once.
    this.register(
      onActivePresetChange(this.pluginSettings, () => this.redrawEntries()),
    );
    this.register(
      this.presets.onChange((names) => {
        if (names.includes(this.activeView().name ?? '')) this.redrawEntries();
      }),
    );
    // US-006 AC-2b (#203): a click on a line of the warnings note.
    registerGoto(
      (action, handler) =>
        this.registerObsidianProtocolHandler(action, handler),
      {
        exists: (path) => this.app.vault.getFileByPath(path) !== null,
        open: async (path) => {
          const file = this.app.vault.getFileByPath(path);
          if (file === null) return null;
          const leaf = this.app.workspace.getLeaf(false);
          await leaf.openFile(file);
          return leaf.view instanceof MarkdownView ? leaf.view.editor : null;
        },
        notice: (text) => new Notice(text, 5000),
      },
    );
    this.addCommand({
      id: 'export-current-note',
      name: STRINGS.commands.exportNote,
      callback: () => void this.actions.exportNote(),
    });
    // US-042 AC-7: the progress tab.
    this.registerView(
      VIEW_TYPE_EXPORT_PROGRESS,
      (leaf) => new ExportProgressView(leaf),
    );
    // US-042 AC-2: the export dialog from the palette.
    this.addCommand({
      id: 'export-dialog',
      name: STRINGS.commands.exportDialog,
      callback: () => void this.actions.exportWithDialog(),
    });
    this.addCommand({
      id: 'check-compiler',
      name: STRINGS.commands.checkCompiler,
      callback: () => void this.checkCompiler(),
    });
    // US-020 AC-3: the ribbon menu, built anew at each click (SCAR-016).
    this.addRibbonIcon('printer', STRINGS.commands.ribbon, (evt) => {
      const menu = new Menu();
      this.showEntries(
        menu,
        ribbonMenuEntries(this.actions, {
          names: this.presets.entries(),
          stored: this.pluginSettings.data.activePreset,
        }),
      );
      menu.showAtMouseEvent(evt);
    });
    // US-020 AC-6: the file explorer menu of one file (not files-menu).
    // US-022 AC-3: an image file gets the cover item; synchronous (AC-9).
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        const folder = file instanceof TFolder;
        this.showEntries(
          menu,
          noteMenuEntries(
            this.actions,
            {path: file.path, folder},
            this.pluginSettings.data.presetsFolder,
          ),
          MENU_SECTION,
        );
        if (folder) return;
        this.showEntries(
          menu,
          imageFileEntries(this.actions, file.path, this.activeView()),
          MENU_SECTION,
        );
      }),
    );
    // US-020 AC-7: the editor menu, for the note of that editor; Preview
    // activates that editor's pane (AC-8).
    this.registerEvent(
      this.app.workspace.on('editor-menu', (menu, editor, info) => {
        const file = info.file;
        if (file === null) return;
        const leaf = info instanceof MarkdownView ? info.leaf : null;
        const actions =
          leaf === null
            ? this.actions
            : createActions({
                ...this.actionDeps,
                showNote: async () =>
                  this.app.workspace.setActiveLeaf(leaf, {focus: true}),
              });
        this.showEntries(
          menu,
          noteMenuEntries(
            actions,
            {path: file.path, folder: false},
            this.pluginSettings.data.presetsFolder,
          ),
          MENU_SECTION,
        );
        // US-022 AC-1, AC-3, AC-9, AC-11: the line of the cursor, from what
        // is in memory now (no file is read: the menu is built synchronously).
        if (isPresetNote(file.path, this.pluginSettings.data.presetsFolder)) {
          return;
        }
        const view = this.activeView();
        const context = lineContext(
          editor.getValue(),
          editor.getCursor().line,
          file.path,
          this.actionDeps.vault.files(),
          view.fields?.headingRules,
        );
        this.showEntries(
          menu,
          presetEditEntries(actions, context, view),
          MENU_SECTION,
        );
      }),
    );
  }

  /**
   * RPG Publisher #2 (its US-001 AC-3): the book presets for the one ribbon
   * menu, read when the menu opens (SCAR-016), drawn into `menu`.
   */
  showPresetEntries(menu: Menu): void {
    this.showEntries(
      menu,
      presetMenuEntries(this.actions, {
        names: this.presets.entries(),
        stored: this.pluginSettings.data.activePreset,
      }),
    );
  }

  /**
   * US-035 AC-1, AC-9: the note's lines and the block's first line, from the
   * section info of the processor's context; null when Obsidian gives none.
   */
  private blockPlace(handle: unknown): {lines: string[]; at: number} | null {
    const {ctx, el} = handle as {
      ctx: MarkdownPostProcessorContext;
      el: HTMLElement;
    };
    const info = ctx.getSectionInfo(el);
    if (info === null) return null;
    return {lines: info.text.split('\n'), at: info.lineStart};
  }

  /**
   * US-035 AC-7 (decision 2): forgets the icons and redraws every open note
   * holding an `o2t-entry` block: reading views with
   * `previewMode.rerender(true)`; live-preview editors through a refresh of
   * the editor options, which rebuilds their block widgets (not measured;
   * the manual check covers it).
   */
  private redrawEntries(): void {
    this.entryProcessor.clearIconCache();
    this.detailsProcessor.clearIconCache();
    this.api?.clearIconCache();
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) continue;
      const text = view.getViewData();
      if (
        !text.includes('```' + ENTRY_BLOCK_LANG) &&
        !text.includes('```' + DETAILS_BLOCK_LANG)
      )
        continue;
      view.previewMode.rerender(true);
    }
    this.app.workspace.updateOptions();
  }

  /** US-022 AC-6: the active preset as the menus see it when they open. */
  private activeView(): ReturnType<typeof activePresetView> {
    return activePresetView(
      this.presets.entries(),
      this.pluginSettings.data.activePreset,
      this.pluginSettings.data.defaults,
    );
  }

  /**
   * US-020 AC-3, AC-6, AC-7: draws menu entries into an Obsidian menu, the
   * only place that turns a `MenuEntry` into a menu item (SCAR-017). The note
   * menus pass `section`, so their two items stay together among Obsidian's
   * own items; the plugin's own ribbon menu needs none.
   * US-029 AC-10: an entry drawn with a section gets the plugin's prefix
   * (`menuItemTitle`); the ribbon menu's titles stay as they are.
   */
  private showEntries(
    menu: Menu,
    entries: readonly MenuEntry[],
    section?: string,
  ): void {
    for (const entry of entries) {
      if (entry.separator === true) {
        menu.addSeparator();
        continue;
      }
      menu.addItem((item) => {
        // US-029 AC-10: the plugin's prefix in the shared menus (with a section).
        item.setTitle(menuItemTitle(entry, section !== undefined));
        if (section !== undefined) item.setSection(section);
        if (entry.icon !== undefined) item.setIcon(entry.icon);
        if (entry.checked !== undefined) item.setChecked(entry.checked);
        if (entry.disabled === true) item.setDisabled(true);
        if (entry.label === true) item.setIsLabel(true);
        const run = entry.run;
        if (run !== undefined) item.onClick(() => void run());
      });
    }
  }

  /**
   * RPG Publisher #6 (its US-006 AC-11): the progress tab for Publish Game,
   * the export's own tab; `cancel` is what its Cancel button calls.
   */
  openPublishProgress(cancel: () => void): {show(state: ProgressState): void} {
    return this.openProgressTab(cancel);
  }

  /**
   * US-042 | AC-7, AC-10 (P5, M32): Opens the progress tab in the background
   * (`active: false`, measured in M32: drawn at once, updated through the
   * compile), or reuses an open one; shows the latest state once the view is
   * there, so a state given while the tab was opening is not lost.
   */
  private openProgressTab(cancel: () => void): {
    show(state: ProgressState): void;
  } {
    let latest: ProgressState | null = null;
    let view: ExportProgressView | null = null;
    void (async () => {
      const existing = this.app.workspace.getLeavesOfType(
        VIEW_TYPE_EXPORT_PROGRESS,
      )[0];
      const leaf = existing ?? this.app.workspace.getLeaf('tab');
      if (existing === undefined) {
        await leaf.setViewState({
          type: VIEW_TYPE_EXPORT_PROGRESS,
          active: false,
        });
      }
      if (leaf.view instanceof ExportProgressView) {
        view = leaf.view;
        if (latest !== null) view.show(latest, cancel);
      }
    })();
    return {
      show: (state) => {
        latest = state;
        view?.show(state, cancel);
      },
    };
  }

  /**
   * US-042 | AC-3: the dialog's gear opens this plugin's settings tab
   * (`app.setting`, private: reached through a structural type; measured for
   * Game Card Creator in its M11 on the same Obsidian, checked here in T7).
   * Public: RPG Publisher #3 replaces it to open its one tab at Book.
   */
  openOwnSettings(): void {
    const setting = (
      this.app as unknown as {
        setting?: {open(): void; openTabById(id: string): void};
      }
    ).setting;
    setting?.open();
    setting?.openTabById(this.manifest.id);
  }

  /** One export at a time (US-007 AC-3). */
  private readonly exportLock = createExportLock();

  /**
   * US-008 AC-15 | US-007 AC-1: runs one export request; the preview waits
   * while it runs (US-012 AC-9).
   */
  private async runExportRequest(
    request: ExportRequest,
  ): Promise<ExportResult> {
    this.preview.exportStarted();
    try {
      return await runExport({
        ...request,
        host: createExportHost(
          this.app,
          createDiskWriter(request.exportDir, inVault(this.app)),
        ),
        compiler: this.compiler,
        fonts: compileFonts(await embeddedFonts(), request.fonts),
        lock: this.exportLock,
      });
    } finally {
      this.preview.exportFinished();
    }
  }

  /** RPG Publisher #6 (its US-006 AC-11): true while an export runs. */
  isExporting(): boolean {
    const release = this.exportLock.tryAcquire();
    if (release === null) return true;
    release();
    return false;
  }

  /**
   * RPG Publisher #6 (its US-006 step 4, AC-3, AC-10): one book export for
   * Publish Game, with the named preset into the named folder; asks nothing,
   * saves no setting, shows no notice (they become the reason), and writes
   * the warnings note into that folder instead of the vault.
   */
  exportForPublish(
    request: PublishExportRequest,
  ): Promise<PublishExportOutcome> {
    return exportBookForPublish(
      {
        notes: this.actionDeps.notes,
        vault: this.actionDeps.vault,
        presets: this.presets,
        fonts: this.fontSet,
        settings: this.pluginSettings,
        run: async (r, notice) => {
          this.preview.exportStarted();
          try {
            return await publishExportRun({
              compiler: this.compiler,
              bundledFonts: embeddedFonts,
              lock: this.exportLock,
            })(r, notice);
          } finally {
            this.preview.exportFinished();
          }
        },
      },
      request,
    );
  }

  /**
   * US-021 AC-8 | US-029 AC-6, AC-8: opens the preset screen of the preset
   * `name` (the tab's gear and the panel's `info` button). Duplicate, Rename
   * and Delete are `presetScreenActions` with Obsidian's dialogs and notices.
   */
  private openDetails(name: string): void {
    const settings = this.pluginSettings;
    new PresetDetailsModal(
      this.app,
      {
        presets: this.presets,
        settings,
        usePreset: (preset) => this.actions.usePreset(preset),
        openNote: (path) => this.showNote(path),
        ...presetScreenActions({
          presets: this.presets,
          settings,
          askName: (title, initial, submit) =>
            new Promise<void>((resolve) =>
              new NameModal(this.app, title, initial, submit, resolve).open(),
            ),
          confirm: (text) =>
            new Promise<boolean>((resolve) =>
              new ConfirmModal(this.app, text, resolve).open(),
            ),
          notify: (text) => void new Notice(text),
        }),
      },
      name,
    ).open();
  }

  /**
   * US-020 AC-8: makes the note at `path` the active note, as a click on it in
   * the file explorer does (the current tab, or a new one when it is pinned).
   */
  private async showNote(path: string): Promise<void> {
    const file = this.app.vault.getFileByPath(path);
    if (file !== null) await this.app.workspace.getLeaf(false).openFile(file);
  }

  /**
   * US-012 AC-8, AC-13: compiles the request to the vector format and opens it
   * in the page renderer; `cancel` ends the worker.
   */
  private compilePreview(request: CompileRequest): CompileJob {
    const job = this.compiler.startVector(request);
    const result = (async (): Promise<PreviewCompile> => {
      const vector = await job.result;
      if (!vector.ok) return {ok: false, error: vector.error};
      const document = await this.pageRenderer.open(vector.vector);
      if (document.pageCount === 0) {
        document.dispose();
        return {ok: false, error: STRINGS.preview.noPages};
      }
      return {
        ok: true,
        pageCount: document.pageCount,
        pageSize: document.pageSize(1),
        document,
        release: () => document.dispose(),
        // US-028 AC-5: the decisions reach the preview's warning count.
        ...(vector.fitDecisions === undefined
          ? {}
          : {fitDecisions: vector.fitDecisions}),
        // US-028 AC-14 (decision C): so does a layout that did not settle.
        ...(vector.settled === undefined ? {} : {settled: vector.settled}),
        // US-032 AC-10: the entries' facts reach the warning count.
        ...(vector.entryPlaces === undefined || vector.entryEnds === undefined
          ? {}
          : {
              entryPlaces: vector.entryPlaces,
              entryEnds: vector.entryEnds,
              entrySections: vector.entrySections ?? [],
            }),
        // US-034 AC-2: the drawn widths reach the IMAGE_LOW_DPI count.
        ...(vector.images === undefined ? {} : {images: vector.images}),
        // US-036 AC-3: the sheet page's small-boxes warning is counted.
        ...(vector.sheets === undefined ? {} : {sheets: vector.sheets}),
        // RPG Publisher US-008 AC-3, AC-9: the statblock warnings are counted.
        ...(vector.statblocks === undefined
          ? {}
          : {statblocks: vector.statblocks}),
      };
    })();
    return {result, cancel: () => job.cancel()};
  }

  override onunload(): void {
    this.preview.dispose();
    this.compiler.dispose();
    this.presets.dispose();
  }

  /**
   * US-007 AC-9, manual procedure M1: compiles a test document through the real
   * worker and the embedded compiler and reports the longest gap between two
   * event-loop turns on the main thread.
   */
  private async checkCompiler(): Promise<void> {
    new Notice(STRINGS.notices.compiling);
    let last = performance.now();
    let longestGap = 0;
    const timer = window.setInterval(() => {
      const now = performance.now();
      longestGap = Math.max(longestGap, now - last);
      last = now;
    }, 10);
    const started = performance.now();
    const result = await this.compiler.compile({
      file: 'check.typ',
      source: '= Compiler check\n\nHello from the embedded compiler.\n',
      files: {},
      fonts: await embeddedFonts(),
    });
    window.clearInterval(timer);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    const outcome = result.ok
      ? `PDF ${new TextDecoder().decode(result.pdf.subarray(0, 5))}, ${result.pdf.length} bytes`
      : result.error;
    const line = `${new Date().toISOString()}: ${outcome}; ${seconds} s; longest gap ${Math.round(longestGap)} ms`;
    const path = 'o2t-check.md';
    const file = this.app.vault.getFileByPath(path);
    if (file === null) await this.app.vault.create(path, `${line}\n`);
    else await this.app.vault.process(file, (before) => `${before}${line}\n`);
    new Notice(line, 10000);
  }
}
