// US-004 (#3): the one settings tab "RPG Publisher". At the top Help, Copy
// debug info and About; below, the headings Compile, Book and Cards, each
// drawn by its part's own tab code into its own box (sections, saving,
// resets and dialogs as before, AC-2), then Publish (AC-1).
import {
  Notice,
  PluginSettingTab,
  Setting,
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
  store: PartStore;
  copyDebugInfo(): Promise<void>;
  /** US-007 AC-2: switches the parts' debug lines on or off. */
  setDebugLogging(on: boolean): void;
}

/** A text field that saves on Enter or when it loses focus (as VC and O2T). */
function onCommit(text: TextComponent, commit: () => void): void {
  text.inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    }
  });
  text.inputEl.addEventListener('blur', commit);
}

export class RpgPublisherSettingTab extends PluginSettingTab {
  private readonly parts = new Map<TabPart, PluginSettingTab>();
  private readonly headings = new Map<Heading, HTMLElement>();
  private publish: PublishSettings = readPublishSettings(null);
  private drawn = 0;

  constructor(
    app: App,
    private readonly plugin: Plugin,
    private readonly deps: TabDeps,
  ) {
    super(app, plugin);
  }

  /** A part's own tab, drawn under its heading instead of on its own. */
  addPart(part: TabPart, tab: PluginSettingTab): void {
    this.parts.set(part, tab);
  }

  override display(): void {
    const token = ++this.drawn;
    const {containerEl} = this;
    containerEl.empty();
    containerEl.addClass('rpgp-tab');
    this.headings.clear();
    this.drawTop(containerEl, token);
    for (const part of ['compile', 'book', 'cards'] as const) {
      this.heading(containerEl, part);
      const box = containerEl.createDiv({cls: `rpgp-part rpgp-part-${part}`});
      const tab = this.parts.get(part);
      if (tab === undefined) continue;
      tab.containerEl = box;
      tab.display();
    }
    this.heading(containerEl, 'publish');
    const box = containerEl.createDiv({cls: 'rpgp-part rpgp-part-publish'});
    // SCAR-016: drawn from the file as it is now.
    void this.deps.store.load('publish').then((raw) => {
      if (token !== this.drawn) return;
      this.publish = readPublishSettings(raw);
      this.drawPublish(box);
    });
    this.heading(containerEl, 'advanced');
    const advanced = containerEl.createDiv({
      cls: 'rpgp-part rpgp-part-advanced',
    });
    void this.deps.store.load('advanced').then((raw) => {
      if (token !== this.drawn) return;
      this.drawAdvanced(advanced, readAdvanced(raw).debugLogging);
    });
  }

  override hide(): void {
    for (const tab of this.parts.values()) tab.hide();
    // A value typed just before closing is saved (the fields commit on blur).
    (activeDocument.activeElement as HTMLElement | null)?.blur?.();
  }

  /** US-004 | AC-3: opens Obsidian's settings at this tab, scrolled to `part`. */
  openAt(part: TabPart): void {
    const setting = (
      this.app as unknown as {
        setting?: {open(): void; openTabById(id: string): void};
      }
    ).setting;
    if (setting === undefined) return;
    setting.open();
    setting.openTabById(this.plugin.manifest.id);
    // The tab is drawn by openTabById; the parts may draw a moment later.
    window.requestAnimationFrame(() =>
      this.headings.get(part)?.scrollIntoView({block: 'start'}),
    );
  }

  private heading(el: HTMLElement, part: Heading): void {
    const row = new Setting(el).setName(HEADINGS[part]).setHeading();
    row.settingEl.addClass('rpgp-heading');
    this.headings.set(part, row.settingEl);
  }

  /** US-004 | AC-1: Help, Copy debug info, About (US-003 AC-5). */
  private drawTop(el: HTMLElement, token: number): void {
    const help = new Setting(el).setDesc(
      'Copy debug info: versions, enabled plugins and the settings; nothing is sent.',
    );
    help.nameEl.createEl('a', {text: 'Help: the manual', href: HELP_URL});
    help.addExtraButton((b) =>
      b
        .setIcon('bug')
        .setTooltip('Copy debug info')
        .onClick(() => void this.deps.copyDebugInfo()),
    );
    const about = new Setting(el)
      .setName('About')
      .setDesc(`RPG Publisher ${this.plugin.manifest.version}`);
    void this.deps.store.all().then((all) => {
      if (token !== this.drawn) return;
      about.setDesc(
        `RPG Publisher ${this.plugin.manifest.version}. ${importRecordText(all.imported)}`,
      );
    });
  }

  private async savePublish(): Promise<void> {
    try {
      await this.deps.store.save('publish', {...this.publish});
    } catch (error) {
      new Notice(
        `Could not save the settings: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** US-007 | AC-2: the Advanced section, the debug switch. */
  private drawAdvanced(box: HTMLElement, debugLogging: boolean): void {
    box.empty();
    new Setting(box)
      .setName('Debug logging')
      .setDesc(
        'Writes diagnostic lines to the developer console. Off: only errors are shown.',
      )
      .addToggle((t) =>
        t.setValue(debugLogging).onChange((value) => {
          this.deps.setDebugLogging(value);
          void this.deps.store
            .save('advanced', {debugLogging: value})
            .catch((error: unknown) => {
              new Notice(
                `Could not save the settings: ${error instanceof Error ? error.message : String(error)}`,
              );
            });
        }),
      );
  }

  /** US-004 | AC-1: the Publish section (US-006's defaults). */
  private drawPublish(box: HTMLElement): void {
    box.empty();
    this.folderRow(
      box,
      'publishFolder',
      'Publish folder',
      'The folder releases are written to (an absolute path). Empty: the game note must name it.',
    );
    this.folderRow(
      box,
      'vaultFolder',
      'Vault copy folder',
      'The vault folder for the copies placed in the vault. Empty: the Compile output folder.',
    );
    for (const [key, name, allowed] of TEMPLATE_ROWS)
      this.templateRow(box, key, name, allowed);
    new Setting(box)
      .setName('Ask before replacing a release or vault copy')
      .setDesc('Turned off by "Publish, don\'t ask again".')
      .addToggle((t) =>
        t.setValue(this.publish.confirmReplace).onChange((value) => {
          this.publish.confirmReplace = value;
          void this.savePublish();
        }),
      );
  }

  private folderRow(
    box: HTMLElement,
    key: 'publishFolder' | 'vaultFolder',
    name: string,
    desc: string,
  ): void {
    new Setting(box)
      .setName(name)
      .setDesc(desc)
      .addText((text) => {
        text.setValue(this.publish[key]);
        onCommit(text, () => {
          if (text.getValue() === this.publish[key]) return;
          this.publish[key] = text.getValue();
          void this.savePublish();
        });
      });
  }

  /** US-006 AC-2: a name template with its live example and its reset. */
  private templateRow(
    box: HTMLElement,
    key: TemplateKey,
    name: string,
    allowed: string,
  ): void {
    const row = new Setting(box).setName(name);
    const kind = TEMPLATE_KIND[key];
    const show = (value: string): void => {
      row.descEl.empty();
      row.descEl.createDiv({text: `Placeholders: ${allowed}`});
      const problem = checkTemplate(value, kind);
      if (problem === null)
        row.descEl.createDiv({text: `→ ${fillTemplate(value, EXAMPLE)}`});
      else row.descEl.createDiv({text: problem, cls: 'mod-warning'});
    };
    let input: TextComponent | null = null;
    row.addText((text) => {
      input = text;
      text.setValue(this.publish[key]);
      text.onChange((value) => show(value));
      onCommit(text, () => {
        const value = text.getValue();
        // Refused templates are not saved; the reason stays under the field.
        if (checkTemplate(value, kind) !== null) return;
        if (value === this.publish[key]) return;
        this.publish[key] = value;
        void this.savePublish();
      });
    });
    row.addExtraButton((b) =>
      b
        .setIcon('rotate-ccw')
        .setTooltip('Reset to default')
        .onClick(() => {
          this.publish[key] = DEFAULT_TEMPLATES[key];
          input?.setValue(DEFAULT_TEMPLATES[key]);
          show(DEFAULT_TEMPLATES[key]);
          void this.savePublish();
        }),
    );
    show(this.publish[key]);
  }
}
