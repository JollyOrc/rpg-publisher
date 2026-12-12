// US-012 #35: the searchable shell. Parts still using the old UI are
// mounted in temporary render rows until their individual migrations.
import {
  Notice,
  PluginSettingTab,
  type Setting,
  type SettingDefinitionItem,
  type SettingGroupItem,
  type App,
  type Plugin,
  type TextComponent,
} from 'obsidian';
import {importRecordText} from '../core/merge/about';
import {readAdvanced} from '../core/merge/advanced';
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_KIND,
  checkTemplate,
  fillTemplate,
  type TemplateKey,
} from '../core/publish/names';
import {
  readPublishSettings,
  type PublishSettings,
} from '../core/publish/settings';
import type {PartStore} from './part-store';

export type TabPart = 'compile' | 'book' | 'cards';

type Heading = TabPart | 'publish' | 'advanced';

const HEADINGS: Record<Heading, string> = {
  compile: 'Compile',
  book: 'Book',
  cards: 'Cards',
  publish: 'Publish',
  advanced: 'Advanced',
};

const HELP_URL = 'https://github.com/JollyOrc/rpg-publisher#readme';

/** The invented game the template examples are filled with. */
const EXAMPLE = {
  title: 'Lantern Coast',
  version: '1.2.0',
  preset: 'A5 Lantern Print',
  deck: 'Spell Deck',
};

const TEMPLATE_ROWS: [TemplateKey, string, string][] = [
  ['releaseBookName', 'Release book name', '<title>, <version>, <preset>'],
  ['releaseCardsName', 'Release cards name', '<title>, <version>, <deck>'],
  ['vaultBookName', 'Vault copy book name', '<title>, <version>, <preset>'],
  ['vaultCardsName', 'Vault copy cards name', '<title>, <version>, <deck>'],
];

export interface TabDeps {
  store: Pick<PartStore, 'snapshot' | 'patch'>;
  copyDebugInfo(): Promise<void>;
  /** US-007 AC-2: switches the parts' debug lines on or off. */
  setDebugLogging(on: boolean): void;
}

export class RpgPublisherSettingTab extends PluginSettingTab {
  private readonly parts = new Map<TabPart, PluginSettingTab>();
  private readonly mounted = new Set<PluginSettingTab>();
  private readonly flush = new Set<() => void>();
  private readonly pending = new Map<string, {value: unknown}>();
  private registered = false;

  constructor(
    app: App,
    private readonly plugin: Plugin,
    private readonly deps: TabDeps,
  ) {
    super(app, plugin);
  }

  /** US-012 AC-2: a child may finish loading after the shell was indexed. */
  addPart(
    part: TabPart,
    tab: PluginSettingTab & {
      connectSettings?(read: () => unknown, refresh: () => void): void;
    },
  ): void {
    // US-012 #37: the registered shell owns indexing and the live data snapshot.
    tab.connectSettings?.(
      () => this.deps.store.snapshot()[part],
      () => this.update(),
    );
    this.parts.set(part, tab);
    if (this.registered) this.update();
  }

  /** US-012 AC-2: group children may contain pages, but not further groups. */
  private partRows(part: TabPart): SettingGroupItem[] {
    const tab = this.parts.get(part);
    if (!tab) return [];
    const items = tab.getSettingDefinitions();
    if (items.length) {
      this.mounted.add(tab);
      if (
        items.every(
          (item): item is SettingGroupItem =>
            !('type' in item) || item.type === 'page',
        )
      )
        return items;
      return [{type: 'page', name: HEADINGS[part], items}];
    }
    return [
      {
        name: HEADINGS[part],
        searchable: false,
        render: (row) => {
          row.settingEl.addClass('rpgp-legacy');
          const box = row.settingEl.createDiv({
            cls: 'rpgp-part rpgp-part-' + part,
          });
          tab.containerEl = box;
          // Temporary bridge until #36–38 supply native definitions.
          this.mounted.add(tab);
          tab.display();
          return () => {
            if (tab.containerEl === box && this.mounted.delete(tab)) tab.hide();
          };
        },
      },
    ];
  }

  /** US-012 AC-2/4: indexing only reads data. Mount editors at render time. */
  override getSettingDefinitions(): SettingDefinitionItem[] {
    this.registered = true;
    const groups: SettingDefinitionItem[] = [];
    for (const part of ['compile', 'book', 'cards'] as const) {
      groups.push({
        type: 'group',
        heading: HEADINGS[part],
        cls: 'rpgp-group-' + part,
        items: this.partRows(part),
      });
    }
    return [
      {
        name: 'Help: the manual',
        render: (row) => {
          row.nameEl.empty();
          row.nameEl.createEl('a', {text: 'Help: the manual', href: HELP_URL});
        },
      },
      {
        name: 'Copy debug info',
        desc: 'Versions, enabled plugins and settings. Nothing is sent.',
        action: () => void this.deps.copyDebugInfo(),
      },
      {
        name: 'About',
        desc: `RPG Publisher ${this.plugin.manifest.version}. ${importRecordText(this.deps.store.snapshot().imported)}`,
      },
      ...groups,
      {
        type: 'group',
        heading: HEADINGS.publish,
        items: [
          {
            name: 'Publish folder',
            desc: 'Absolute path for releases. Leave empty to use the folder in the game note.',
            render: (row) => this.folderRow(row, 'publishFolder'),
          },
          {
            name: 'Vault copy folder',
            desc: 'Leave empty to use the Compile output folder.',
            render: (row) => this.folderRow(row, 'vaultFolder'),
          },
          ...TEMPLATE_ROWS.map(([key, name, allowed]) => ({
            name,
            render: (row: Setting) => this.templateRow(row, key, allowed),
          })),
          {
            name: 'Ask before replacing a release or vault copy',
            desc: 'Turned off by "Publish, don’t ask again".',
            control: {type: 'toggle', key: 'confirmReplace'},
          },
        ],
      },
      {
        type: 'group',
        heading: HEADINGS.advanced,
        items: [
          {
            name: 'Debug logging',
            desc: 'Write diagnostic lines to the developer console. When off, only errors are shown.',
            control: {type: 'toggle', key: 'debugLogging'},
          },
        ],
      },
    ];
  }

  /** US-012 AC-9: Publish Game can also change confirmReplace. */
  private publishValue<K extends keyof PublishSettings>(
    key: K,
  ): PublishSettings[K] {
    const pending = this.pending.get(key);
    return pending
      ? (pending.value as PublishSettings[K])
      : readPublishSettings(this.deps.store.snapshot().publish)[key];
  }

  /** US-012 AC-4: keys belong to the shell until native part controls arrive. */
  override getControlValue(key: string): unknown {
    if (key === 'debugLogging')
      return (
        this.pending.get(key)?.value ??
        readAdvanced(this.deps.store.snapshot().advanced).debugLogging
      );
    if (key === 'confirmReplace') return this.publishValue(key);
    return undefined;
  }

  /** US-012 AC-4: switches apply immediately. */
  override async setControlValue(key: string, value: unknown): Promise<void> {
    if (typeof value !== 'boolean') return;
    if (key === 'debugLogging') this.deps.setDebugLogging(value);
    else if (key !== 'confirmReplace') return;
    await this.write(key, value);
  }

  /** US-012 AC-9: only the latest in-flight edit may restore a failed field. */
  private async write(
    key: keyof PublishSettings | 'debugLogging',
    value: string | boolean,
    retry?: () => void,
  ): Promise<void> {
    const change = {value};
    this.pending.set(key, change);
    try {
      await this.deps.store.patch(
        key === 'debugLogging' ? 'advanced' : 'publish',
        {[key]: value},
      );
    } catch (error) {
      if (this.pending.get(key) === change) {
        this.pending.delete(key);
        retry?.();
        if (key === 'debugLogging')
          this.deps.setDebugLogging(
            readAdvanced(this.deps.store.snapshot().advanced).debugLogging,
          );
        if (key === 'debugLogging' || key === 'confirmReplace') this.update();
      }
      new Notice(
        `Could not save the settings: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      if (this.pending.get(key) === change) this.pending.delete(key);
    }
  }

  /** US-012 AC-3: flush a dirty draft once, including removal without blur. */
  private bind(
    text: TextComponent,
    key: Exclude<keyof PublishSettings, 'confirmReplace'>,
    valid: (value: string) => boolean,
  ): {commit: () => void; dispose: () => void} {
    let last = text.getValue();
    const commit = () => {
      const value = text.getValue();
      if (value === last || !valid(value)) return;
      last = value;
      if (value !== this.publishValue(key))
        void this.write(key, value, () => {
          if (last === value) last = this.publishValue(key);
        });
    };
    text.inputEl.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      commit();
    });
    text.inputEl.addEventListener('blur', commit);
    this.flush.add(commit);
    return {
      commit,
      dispose: () => {
        if (this.flush.delete(commit)) commit();
      },
    };
  }

  /** US-012 AC-3: commit focused fields even if the host removes the DOM first. */
  override hide(): void {
    for (const commit of this.flush) commit();
    this.flush.clear();
    // Native editors can lose focus before their render cleanup runs.
    for (const tab of this.mounted) tab.hide();
    this.mounted.clear();
  }

  /** US-012 AC-2: resolve the current group after each settings visit. */
  openAt(part: TabPart): void {
    const setting = (
      this.app as unknown as {
        setting?: {open(): void; openTabById(id: string): void};
      }
    ).setting;
    if (!setting) return;
    setting.open();
    setting.openTabById(this.plugin.manifest.id);
    window.requestAnimationFrame(() =>
      this.containerEl
        .querySelector('.rpgp-group-' + part)
        ?.scrollIntoView({block: 'start'}),
    );
  }

  /** US-012 AC-4: editing a path never creates files. */
  private folderRow(
    row: Setting,
    key: 'publishFolder' | 'vaultFolder',
  ): () => void {
    let cleanup = () => {};
    row.addText((text) => {
      text.setValue(this.publishValue(key));
      cleanup = this.bind(text, key, () => true).dispose;
    });
    return cleanup;
  }

  /** US-012 AC-4: preview every draft, persist only valid commits. */
  private templateRow(
    row: Setting,
    key: TemplateKey,
    allowed: string,
  ): () => void {
    const kind = TEMPLATE_KIND[key];
    const show = (value: string): void => {
      row.descEl.empty();
      row.descEl.createDiv({text: `Placeholders: ${allowed}`});
      const problem = checkTemplate(value, kind);
      if (problem === null)
        row.descEl.createDiv({text: `→ ${fillTemplate(value, EXAMPLE)}`});
      else row.descEl.createDiv({text: problem, cls: 'mod-warning'});
    };
    let cleanup = () => {};
    row.addText((text) => {
      const initial = this.publishValue(key);
      text.setValue(initial);
      text.onChange(show);
      show(initial);
      const binding = this.bind(
        text,
        key,
        (value) => checkTemplate(value, kind) === null,
      );
      cleanup = binding.dispose;
      row.addExtraButton((b) =>
        b
          .setIcon('rotate-ccw')
          .setTooltip('Reset to default')
          .onClick(() => {
            const value = DEFAULT_TEMPLATES[key];
            text.setValue(value);
            show(value);
            binding.commit();
          }),
      );
    });
    return cleanup;
  }
}
