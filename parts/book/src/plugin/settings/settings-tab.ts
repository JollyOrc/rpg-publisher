// US-008 AC-1, AC-4, AC-5, AC-13: the settings tab. The tab holds layout only:
// values are checked by `core/presets`, notes are written by the preset store,
// data.json by the settings store. Preset fields are edited in the preset note;
// the tab edits the Defaults only (decided by the user on 2026-10-17).
import {
  PluginSettingTab,
  type Setting,
  type SettingDefinition,
  type SettingDefinitionItem,
  type SettingGroupItem,
  type App,
  type Plugin,
} from 'obsidian';
import {formatPresetError, getField, groupPresets} from '../../core/presets';
import type {FontSet} from '../fonts';
import type {PresetStore} from '../presets/store';
import {onActivePresetChange, type SettingsStore} from './data';
import {commitOnChange, createPendingFields} from './commit';
import {TAB_LAYOUT} from './layout';
import {NameModal} from './name-modal';
import {
  addDefaultRow,
  addFontRows,
  startTrim,
  DEFAULT_ROWS,
  FONT_ROWS,
  createTrimState,
  noOwner,
  type RowsEnv,
} from './rows';

import {STRINGS} from '../strings';
import type {bookEnginePorts} from '../obsidian/book-engine';
import {ConfirmModal} from './rows';
import {
  RESETTABLE_SECTIONS,
  resetSection,
  type ResettableSection,
} from './section-reset';

export interface SettingsTabDeps {
  /** US-024 AC-1: the vault-scoped machine-local Book engine controls. */
  bookEngine?: ReturnType<typeof bookEnginePorts>;
  settings: SettingsStore;
  presets: PresetStore;
  /** US-010 AC-6: the fonts for the family dropdowns. */
  fonts: FontSet;
  /** US-020 AC-1: the action behind the `Use` button. */
  usePreset(name: string): Promise<void>;
  /** US-021 AC-8: opens the details pop-up of a preset. */
  openDetails(name: string): void;
}

export class Obsidian2TypstSettingTab extends PluginSettingTab {
  private refresh = () => this.update();
  private readonly mounted = new Set<() => void>();
  private stopActive?: () => void;
  private stopIndex?: () => void;
  private epoch = 0;
  private readonly trim = createTrimState();
  private fontRequest?: {folder: string | null; result: ReturnType<FontSet>};
  constructor(
    app: App,
    plugin: Plugin,
    private readonly deps: SettingsTabDeps,
  ) {
    super(app, plugin);
  }
  connectSettings(_read: () => unknown, refresh: () => void): void {
    this.refresh = refresh;
    // Layout-ready loads the notes after registration. Keep the search
    // index current even without mounted rows. PresetStore.dispose clears
    // this subscription when the Book plugin unloads.
    this.stopIndex?.();
    this.stopIndex = this.deps.presets.onChange(() => this.rebuild());
  }

  private rebuild(): void {
    this.epoch++;
    this.fontRequest = undefined;
    this.refresh();
  }
  override hide(): void {
    for (const dispose of [...this.mounted]) dispose();
    this.epoch++;
    this.fontRequest = undefined;
  }
  // Active markers and font requests belong to mounted rows only.
  private editor(
    name: string,
    draw: (row: Setting, env: RowsEnv) => void,
  ): SettingDefinition {
    return {
      name,
      render: (row) => {
        const {settings, presets, fonts} = this.deps;
        if (!this.mounted.size) {
          this.stopActive = onActivePresetChange(settings, () =>
            this.rebuild(),
          );
        }
        const pending = createPendingFields();
        const epoch = this.epoch;
        const dispose = () => {
          if (!this.mounted.delete(dispose)) return;
          pending.flush();
          if (!this.mounted.size) {
            this.stopActive?.();
            this.stopActive = undefined;
            this.fontRequest = undefined;
          }
        };
        this.mounted.add(dispose);
        const current = () => epoch === this.epoch && this.mounted.has(dispose);
        draw(row, {
          app: this.app,
          settings,
          presets,
          fonts: (folder) => {
            if (this.fontRequest?.folder !== folder)
              this.fontRequest = {folder, result: fonts(folder)};
            return this.fontRequest.result;
          },
          nativeRow: row,
          current,
          pending,
          redraw: () => {
            if (current()) this.rebuild();
          },
          ownerNote: noOwner,
          shown: (path) => getField(settings.data.defaults, path),
          trim: this.trim,
        });
        return dispose;
      },
    };
  }
  override getSettingDefinitions(): SettingGroupItem[] {
    let custom: boolean | undefined;
    const field = (label: string, desc?: string) =>
      this.editor(label, (row, env) => {
        if (FONT_ROWS.some((f) => f.label === label)) {
          void addFontRows(row.settingEl, env, label);
          return;
        }
        const def = DEFAULT_ROWS.find((f) => f.label === label);
        if (!def) throw new Error(label);
        custom ??= startTrim(env);
        addDefaultRow(row.settingEl, env, def, custom, desc);
      });
    const pages = TAB_LAYOUT.map((section): SettingGroupItem => {
      const items: SettingDefinitionItem[] = [];
      for (const item of section.items) {
        if (item.kind === 'presets') items.push(...this.presetRows());
        if (item.kind === 'plain') {
          if (
            item.label === STRINGS.tab.presetsFolder ||
            item.label === STRINGS.tab.warningsFolder
          )
            items.push(this.folder(item.label));
          else items.push(field(item.label));
        }
        if (item.kind !== 'feature') continue;
        if (item.toggle === 'strictMode') {
          items.push(
            this.editor(item.name, (row, {settings}) => {
              row
                .setDesc(item.desc)
                .addToggle((t) =>
                  t
                    .setValue(settings.data.strictMode)
                    .onChange((on) => void settings.update({strictMode: on})),
                );
            }),
          );
          continue;
        }
        const fields: SettingDefinition[] = [];
        if (item.toggle) fields.push(field(item.name, item.desc));
        fields.push(...item.rows.map((label) => field(label)));
        if (item.rows.length)
          items.push({
            type: 'page',
            name: item.name,
            desc: item.desc,
            items: fields,
          });
        else items.push(...fields);
      }
      const name = section.name;
      if ((RESETTABLE_SECTIONS as readonly string[]).includes(name))
        items.push(
          this.editor(STRINGS.tab.resetSection, (row, env) => {
            row.addButton((b) =>
              b.setButtonText(STRINGS.tab.resetSection).onClick(async () => {
                const reset = await resetSection(
                  {
                    settings: env.settings,
                    confirm: (question) =>
                      new Promise<boolean>((resolve) =>
                        new ConfirmModal(this.app, question, resolve).open(),
                      ),
                  },
                  name as ResettableSection,
                );
                if (reset) env.redraw();
              }),
            );
          }),
        );
      return {type: 'page', name, items};
    });
    if (this.deps.bookEngine !== undefined)
      pages.push(this.compilerPage(this.deps.bookEngine));
    return pages;
  }

  /** US-024 AC-1: local executable picker, explicit Test and a capability-gated engine choice. */
  private compilerPage(
    book: ReturnType<typeof bookEnginePorts>,
  ): SettingGroupItem {
    const {settings, available} = book;
    const text = STRINGS.nativeTypst;
    return {
      type: 'page',
      name: text.engine,
      items: [
        this.editor(text.engine, (row, env) => {
          const config = settings.current();
          const enabled =
            available &&
            (settings.checked()?.ok === true || config.mode === 'native');
          row
            .setDesc(available ? text.localOnly : text.unavailable)
            .addDropdown((select) => {
              select.addOption('bundled', text.bundled);
              if (enabled || config.mode === 'native')
                select.addOption('native', text.native);
              select.setValue(config.mode).onChange((mode) => {
                if (
                  mode === 'bundled' ||
                  (mode === 'native' && available && settings.checked()?.ok)
                ) {
                  settings.setMode(mode);
                  env.redraw();
                }
              });
            });
        }),
        this.editor(text.executable, (row, env) => {
          const executable = settings.current().executable;
          row.setDesc(executable || text.unset).addButton((button) =>
            button
              .setButtonText(text.choose)
              .setDisabled(!available)
              .onClick(async () => {
                try {
                  const picked = await book.choose();
                  // A cancelled picker leaves the previous selection.
                  if (picked === null) return;
                  settings.select(picked);
                  if (env.current?.() ?? true) env.redraw();
                } catch (error) {
                  if (env.current?.() ?? true)
                    row.setDesc(
                      error instanceof Error ? error.message : String(error),
                    );
                }
              }),
          );
        }),
        this.editor(text.test, (row, env) => {
          const executable = settings.current().executable;
          const checked = settings.checked();
          row
            .setDesc(
              checked === null
                ? STRINGS.empty
                : checked.ok
                  ? text.verified(checked.version)
                  : checked.error,
            )
            .addButton((button) =>
              button
                .setButtonText(text.test)
                .setDisabled(!available || executable === '')
                .onClick(async () => {
                  button.setDisabled(true);
                  row.setDesc(text.testing);
                  await settings.test();
                  env.redraw();
                }),
            );
        }),
      ],
    };
  }
  private presetRows(): SettingDefinitionItem[] {
    const {presets, settings} = this.deps;
    const groups = groupPresets(presets.entries());
    if (!groups.length) groups.push({heading: null, entries: []});
    const lists: SettingDefinitionItem[] = groups.map((group) => ({
      type: 'list',
      heading: group.heading ?? STRINGS.sections.presets,
      items: group.entries.map((entry) =>
        this.editor(entry.name, (row) => {
          const isActive = entry.name === settings.data.activePreset;
          if (entry.valid) {
            row.setDesc(isActive ? STRINGS.tab.active : STRINGS.empty);
          } else {
            row.setDesc(
              STRINGS.tab.invalidPreset(
                formatPresetError(
                  entry.error ?? {
                    message: STRINGS.tab.unknownError,
                    line: null,
                  },
                ),
              ),
            );
            row.descEl.addClass('mod-warning');
          }
          row.addButton((b) =>
            b
              .setButtonText(
                isActive ? STRINGS.details.inUse : STRINGS.details.use,
              )
              .setDisabled(!entry.valid || isActive)
              .onClick(async () => {
                await this.deps.usePreset(entry.name);
              }),
          );
          // US-029 AC-6: the gear opens the preset screen of this row's preset
          // (US-021's details with Duplicate, Rename and Delete).
          row.addExtraButton((b) =>
            b
              .setIcon('settings')
              .setTooltip(STRINGS.tab.presetTooltip(entry.name))
              .onClick(() => this.deps.openDetails(entry.name)),
          );
        }),
      ),
    }));
    lists.push(
      this.editor(STRINGS.tab.newPreset, (row) => {
        row.setDesc(STRINGS.tab.presetsIntro).addButton((b) =>
          b
            .setButtonText(STRINGS.tab.newPreset)
            .setCta()
            .onClick(() =>
              new NameModal(
                this.app,
                STRINGS.tab.newPreset,
                '',
                async (name) => {
                  const result = await presets.create(name);
                  return result.ok ? null : result.error;
                },
              ).open(),
            ),
        );
      }),
    );
    return lists;
  }
  private folder(label: string): SettingDefinition {
    return this.editor(label, (row, {settings, presets, pending}) => {
      if (label === STRINGS.tab.presetsFolder)
        row.setDesc(STRINGS.tab.presetsFolderDesc).addText((t) => {
          t.setValue(settings.data.presetsFolder);
          commitOnChange(
            t.inputEl,
            () => t.getValue(),
            async (text) => {
              const folder = text.trim().replace(/\/+$/, '');
              if (folder === '') return;
              await settings.update({presetsFolder: folder});
              await presets.load();
            },
            pending,
          );
        });
      else
        row.setDesc(STRINGS.tab.warningsFolderDesc).addText((t) => {
          t.setValue(settings.data.warningsNoteFolder);
          commitOnChange(
            t.inputEl,
            () => t.getValue(),
            (text) =>
              settings.update({
                warningsNoteFolder: text.trim().replace(/\/+$/, ''),
              }),
            pending,
          );
        });
    });
  }
}
