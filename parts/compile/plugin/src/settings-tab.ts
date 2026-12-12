// US-012 #36: the shell owns the header. Compile provides its own fields
// and three searchable pages. Render callbacks bind the live field values.
import {
  Notice,
  PluginSettingTab,
  type Setting,
  type SettingGroupItem,
  type SettingDefinition,
  type App,
  type Plugin,
} from 'obsidian';
import {attachCommit} from './commit.ts';
import {ConfirmModal} from './confirm-modal.ts';
import {outputPathText, type OutputLocationResult} from './output-location.ts';
import type {CompileRun} from './compile-dialog-rules.ts';
import {
  SETTINGS_SECTIONS,
  resetQuestion,
  sectionReset,
  type VaultCompilerSettings,
} from './settings-layout.ts';
import {STRINGS} from './strings.ts';

/** What the tab needs of the plugin. */
export interface SettingsTabHost extends Plugin {
  settings: VaultCompilerSettings;
  saveSettings(): Promise<void>;
  resolveOutputLocation(run?: CompileRun): OutputLocationResult;
  pickOutputFolder(current: string): Promise<string | null>;
}

type TextKey = {
  [K in keyof VaultCompilerSettings]: VaultCompilerSettings[K] extends string
    ? K
    : never;
}[keyof VaultCompilerSettings];
type ToggleKey = {
  [K in keyof VaultCompilerSettings]: VaultCompilerSettings[K] extends boolean
    ? K
    : never;
}[keyof VaultCompilerSettings];

/** US-7.4 | AC-11: the rows of each key: name, description, placeholder. */
const ROWS: Record<
  keyof VaultCompilerSettings,
  {name: string; desc?: string; placeholder?: string}
> = {
  startingFile: {
    name: STRINGS.dialog.startingFile,
    desc: STRINGS.tab.startingFileDesc,
    placeholder: 'index2compile.md',
  },
  outputFolder: {name: STRINGS.dialog.outputFolder},
  outputFile: {
    name: STRINGS.dialog.outputFile,
    desc: STRINGS.tab.outputFileDesc,
    placeholder: 'compiledtext.md',
  },
  enableTextMapper: {
    name: STRINGS.tab.textMapper,
    desc: STRINGS.tab.textMapperDesc,
  },
  mapFont: {
    name: STRINGS.tab.mapFont,
    desc: STRINGS.tab.mapFontDesc,
    placeholder: STRINGS.tab.mapFontPlaceholder,
  },
  tidyMapLabels: {
    name: STRINGS.tab.tidyLabels,
    desc: STRINGS.tab.tidyLabelsDesc,
  },
  normaliseHeadings: {
    name: STRINGS.tab.normalise,
    desc: STRINGS.tab.normaliseDesc,
  },
  entryMarkerKeys: {
    name: STRINGS.tab.entryMarker,
    desc: STRINGS.tab.entryMarkerDesc,
  },
  entryExcludeKeys: {
    name: STRINGS.tab.entryExclude,
    desc: STRINGS.tab.entryExcludeDesc,
  },
  entryAssetKeys: {
    name: STRINGS.tab.entryImage,
    desc: STRINGS.tab.entryImageDesc,
  },
  expectCompiledFolders: {
    name: STRINGS.tab.expectCompiled,
    desc: STRINGS.tab.expectCompiledDesc,
  },
  detailMarkerKeys: {
    name: STRINGS.tab.detailMarker,
    desc: STRINGS.tab.detailMarkerDesc,
  },
  encounterCalloutType: {
    name: STRINGS.tab.encounterCallout,
    desc: STRINGS.tab.encounterCalloutDesc,
  },
};

export class VaultCompilerSettingTab extends PluginSettingTab {
  private readonly editors = new Set<{
    key: keyof VaultCompilerSettings;
    flush(): void;
    reload(): void;
  }>();
  private readonly previews = new Set<() => void>();
  private visit = 0;
  private readonly draft: Partial<CompileRun> = {};

  constructor(
    app: App,
    private readonly plugin: SettingsTabHost,
  ) {
    super(app, plugin);
  }

  /** US-012 AC-3: switching tabs and unloading can remove a focused field. */
  override hide(): void {
    this.visit++;
    this.flushAll();
  }

  /** US-7.4 AC-12: the plugin also calls this before unloading. */
  flushAll(): void {
    for (const editor of this.editors) editor.flush();
  }

  /** US-012 AC-2/5: keep the three path fields at the More options target. */
  override getSettingDefinitions(): SettingGroupItem[] {
    const result: SettingGroupItem[] = [];
    for (const section of SETTINGS_SECTIONS) {
      const items: SettingDefinition[] = section.keys.map((key) => ({
        name: ROWS[key].name,
        desc: ROWS[key].desc,
        render: (row) =>
          typeof this.plugin.settings[key] === 'boolean'
            ? this.toggleRow(row, key as ToggleKey)
            : this.textRow(row, key as TextKey),
      }));
      if (section.name === STRINGS.sections.compile) {
        items.push({
          name: STRINGS.tab.resolvedPath,
          render: (row) => this.watchPath(row, false),
        });
      }
      items.push({
        name: STRINGS.tab.resetSection,
        action: () => this.reset(section.name, section.keys),
      });
      if (section.name === STRINGS.sections.compile) result.push(...items);
      else result.push({type: 'page', name: section.name, items});
    }
    return result;
  }

  /** US-012 AC-5: both previews use the same resolver as the compile command. */
  private watchPath(row: Setting, folder: boolean): () => void {
    const draw = () => {
      const {startingFile, outputFolder, outputFile} = this.plugin.settings;
      const path = outputPathText(
        this.plugin.resolveOutputLocation({
          startingFile,
          outputFolder,
          outputFile,
          ...this.draft,
        }),
      );
      row.setDesc(folder ? STRINGS.tab.outputFolderDesc(path) : path);
    };
    this.previews.add(draw);
    draw();
    return () => {
      this.previews.delete(draw);
    };
  }

  /** US-012 AC-3/5: preview drafts immediately. Only commit valid key events or blur. */
  private textRow(row: Setting, key: TextKey): () => void {
    const stop = key === 'outputFolder' ? this.watchPath(row, true) : undefined;
    let dispose = () => {};
    row.addText((t) => {
      t.setPlaceholder(ROWS[key].placeholder ?? STRINGS.empty).setValue(
        this.plugin.settings[key],
      );
      let revision = 0;
      const preview = (value: string) => {
        revision++;
        if (
          key === 'startingFile' ||
          key === 'outputFolder' ||
          key === 'outputFile'
        ) {
          this.draft[key] = value;
          for (const draw of this.previews) draw();
        }
      };
      t.onChange(preview);
      const binding = attachCommit(t.inputEl, (value) => {
        if (!this.editors.has(editor)) return;
        this.plugin.settings = {...this.plugin.settings, [key]: value};
        void this.save();
      });
      const editor = {
        key,
        flush: () => binding.flush(),
        reload: () => {
          const value = this.plugin.settings[key];
          t.setValue(value);
          binding.sync();
          preview(value);
        },
      };
      this.editors.add(editor);
      if (key === 'outputFolder') {
        row.addButton((button) =>
          button
            .setButtonText(STRINGS.dialog.chooseFolder)
            .onClick(async () => {
              const visit = this.visit;
              const request = ++revision;
              const chosen = await this.plugin.pickOutputFolder(t.getValue());
              if (
                chosen === null ||
                visit !== this.visit ||
                request !== revision ||
                !this.editors.has(editor)
              )
                return;
              t.setValue(chosen);
              preview(chosen);
              binding.flush();
            }),
        );
      }
      dispose = () => {
        binding.flush();
        this.editors.delete(editor);
        if (
          key === 'startingFile' ||
          key === 'outputFolder' ||
          key === 'outputFile'
        ) {
          delete this.draft[key];
        }
        stop?.();
      };
    });
    return dispose;
  }

  /** US-012 AC-5: switches write immediately and follow a section reset in place. */
  private toggleRow(row: Setting, key: ToggleKey): () => void {
    let dispose = () => {};
    row.addToggle((toggle) => {
      const editor = {
        key,
        flush: () => {},
        reload: () => {
          toggle.setValue(this.plugin.settings[key]);
        },
      };
      this.editors.add(editor);
      editor.reload();
      toggle.onChange(async (value) => {
        if (!this.editors.has(editor)) return;
        this.plugin.settings = {...this.plugin.settings, [key]: value};
        await this.save();
      });
      dispose = () => {
        this.editors.delete(editor);
      };
    });
    return dispose;
  }

  /** US-012 AC-8: Cancel first, then refresh just the confirmed section. */
  private reset(
    name: string,
    keys: readonly (keyof VaultCompilerSettings)[],
  ): void {
    new ConfirmModal(this.app, resetQuestion(name), (yes) => {
      if (!yes) return;
      this.plugin.settings = sectionReset(this.plugin.settings, name);
      for (const editor of this.editors) {
        if (keys.includes(editor.key)) editor.reload();
      }
      void this.save();
    }).open();
  }

  /** US-012 AC-9: surface storage errors and leave the queue usable. */
  private async save(): Promise<void> {
    try {
      await this.plugin.saveSettings();
    } catch (error) {
      new Notice(
        STRINGS.tab.saveFailed(
          error instanceof Error ? error.message : String(error),
        ),
      );
    }
  }
}
