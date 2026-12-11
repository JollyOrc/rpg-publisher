// RPG Publisher starts the three parts — Compile (was Obsidian Vault
// Compiler), Book (was Obsidian2Typst), Cards (was Game Card Creator) — as
// children of one plugin (#1). #2 (US-001): paused while an old plugin is
// enabled (AC-9); every part's command is registered under its new id and
// name (AC-2); one ribbon icon with one menu instead of three (AC-3).
// #3 (US-003, US-004): the old settings are imported once on the first start;
// the parts' settings tabs are drawn inside one tab instead of three; their
// "More options" open that tab at their heading. Each part keeps its own
// manifest id (`rpg-publisher-<part>`), no longer seen by the user.
// #6 (US-005 AC-3, US-006): the command "Publish game…" and the file-menu
// item "Publish this game…" (`publish/command.ts`).
import {
  Menu,
  Notice,
  Plugin,
  apiVersion,
  normalizePath,
  type Command,
  type PluginManifest,
  type PluginSettingTab,
} from 'obsidian';
import VaultCompilerPlugin from '../../parts/compile/plugin/src/main';
import Obsidian2TypstPlugin from '../../parts/book/src/plugin/main';
import GameCardCreatorPlugin from '../../parts/cards/src/plugin/main';
import {RIBBON, RIBBON_COMMANDS, commandFor} from '../core/merge/commands';
import {setDebugLogging} from '../../parts/book/src/plugin/debug-log';
import {debugInfoText} from '../core/merge/about';
import {readAdvanced} from '../core/merge/advanced';
import {pauseNotice} from '../core/merge/pause';
import {partStore} from './part-store';
import {importOnce, localToday} from './settings-import';
import {RpgPublisherSettingTab, type TabPart} from './settings-tab';
import {registerPublish} from './publish/command';

type PartClass = new (app: Plugin['app'], manifest: PluginManifest) => Plugin;

/** The parts: their data key, class, settings-tab label and old plugin id. */
const PARTS: [TabPart, PartClass, string, string][] = [
  ['compile', VaultCompilerPlugin, 'Compile', 'obsidian-vault-compiler'],
  ['book', Obsidian2TypstPlugin, 'Book', 'obsidian2typst'],
  ['cards', GameCardCreatorPlugin, 'Cards', 'game-card-creator'],
];

/** The ids of the enabled community plugins (not in Obsidian's typings: a structural read). */
function enabledPluginIds(app: Plugin['app']): string[] {
  const plugins = (app as unknown as {plugins?: {enabledPlugins?: Set<string>}})
    .plugins;
  return [...(plugins?.enabledPlugins ?? [])];
}

/** The enabled community plugins with their versions (structural read). */
function enabledPlugins(app: Plugin['app']): {id: string; version: string}[] {
  const plugins = (
    app as unknown as {
      plugins?: {plugins?: Record<string, {manifest?: {version?: unknown}}>};
    }
  ).plugins;
  return enabledPluginIds(app).map((id) => {
    const version = plugins?.plugins?.[id]?.manifest?.version;
    return {id, version: typeof version === 'string' ? version : '?'};
  });
}

/** Obsidian's command registry (not in its typings: a structural read). */
interface CommandRegistry {
  commands: Record<string, unknown>;
  executeCommandById(id: string): boolean;
}

export default class RpgPublisherPlugin extends Plugin {
  private book: Obsidian2TypstPlugin | null = null;

  /**
   * US-001 AC-8 (owner 2026-12-11): Book's drawing API for the author's vault
   * views (`renderStatblock`, `renderDetails`, …), unchanged, now at
   * `app.plugins.plugins["rpg-publisher"].api`; null before load or paused.
   */
  get api(): Obsidian2TypstPlugin['api'] {
    return this.book?.api ?? null;
  }
  private compile: VaultCompilerPlugin | null = null;
  private cards: GameCardCreatorPlugin | null = null;

  override async onload(): Promise<void> {
    // US-001 AC-9: nothing is registered while an old plugin is enabled.
    const paused = pauseNotice(enabledPluginIds(this.app));
    if (paused !== null) {
      new Notice(paused, 0);
      return;
    }
    // US-003 AC-1: before any part reads its settings (SCAR-022).
    const adapter = this.app.vault.adapter;
    await importOnce({
      configDir: this.app.vault.configDir,
      ownDir: this.manifest.dir ?? '',
      exists: (path) => adapter.exists(normalizePath(path)),
      read: (path) => adapter.read(normalizePath(path)),
      save: (data) => this.saveData(data),
      notice: (text) => void new Notice(text),
      today: localToday,
    });
    const store = partStore(
      () => this.loadData() as Promise<unknown>,
      (d) => this.saveData(d),
    );
    // US-007 AC-2: debug lines only while the switch is on (off by default).
    setDebugLogging(readAdvanced(await store.load('advanced')).debugLogging);
    const tab = new RpgPublisherSettingTab(this.app, this, {
      store,
      setDebugLogging,
      copyDebugInfo: async () => {
        const text = debugInfoText({
          version: this.manifest.version,
          obsidian: apiVersion,
          plugins: enabledPlugins(this.app),
          data: await store.all(),
        });
        await navigator.clipboard.writeText(text);
        new Notice('RPG Publisher: debug info copied (nothing was sent).');
      },
    });
    for (const [key, Part, label, oldId] of PARTS) {
      const part = new Part(this.app, {
        ...this.manifest,
        id: `${this.manifest.id}-${key}`,
        name: `RPG Publisher: ${label}`,
      });
      part.loadData = () => store.load(key) as Promise<never>;
      part.saveData = (data: unknown) => store.save(key, data);
      // US-001 AC-2: the part's commands under their new id and name.
      part.addCommand = (command: Command): Command => {
        const entry = commandFor(oldId, command.id);
        if (entry === null) {
          throw new Error(
            `RPG Publisher: no new id for the command ${oldId}:${command.id}`,
          );
        }
        return this.addCommand({...command, id: entry.id, name: entry.name});
      };
      // US-001 AC-3: the parts' own ribbon icons are replaced by the one below.
      part.addRibbonIcon = (): HTMLElement => createDiv();
      // US-004 AC-1: the part's tab is drawn inside the one tab.
      part.addSettingTab = (partTab: PluginSettingTab): void =>
        tab.addPart(key, partTab);
      // US-004 AC-3: "More options" opens the one tab at the part's heading.
      (part as unknown as {openOwnSettings(): void}).openOwnSettings = () =>
        tab.openAt(key);
      // US-003 AC-2: no backup copy of the shared data.json (Cards' US-007 D14).
      if (part instanceof GameCardCreatorPlugin) {
        part.keepSettingsBackup = false;
        // US-001 AC-8: creature cards ask the Book part, no plugin lookup.
        part.statblockSource = (preset) =>
          this.book?.statblockSourceFor(preset);
      }
      if (part instanceof Obsidian2TypstPlugin) this.book = part;
      if (part instanceof VaultCompilerPlugin) this.compile = part;
      if (part instanceof GameCardCreatorPlugin) this.cards = part;
      this.addChild(part);
    }
    // #6 (US-005 AC-3, US-006): Publish Game over the three parts.
    if (this.compile !== null && this.book !== null && this.cards !== null) {
      registerPublish(this, {
        compile: this.compile,
        book: this.book,
        cards: this.cards,
        store,
      });
    }
    this.addSettingTab(tab);
    this.addRibbonIcon(RIBBON.icon, RIBBON.title, (evt) =>
      this.showRibbonMenu(evt),
    );
  }

  /**
   * US-001 | AC-3: the one ribbon menu, built anew at each click (SCAR-016):
   * the fixed items whose command exists, then the book presets as a checked
   * list (Obsidian2Typst's ribbon menu).
   */
  private showRibbonMenu(evt: MouseEvent): void {
    const menu = new Menu();
    const registry = (this.app as unknown as {commands: CommandRegistry})
      .commands;
    for (const title of RIBBON.items) {
      const id = `${this.manifest.id}:${RIBBON_COMMANDS[title]}`;
      if (!(id in registry.commands)) continue;
      menu.addItem((item) =>
        item
          .setTitle(title)
          .onClick(() => void registry.executeCommandById(id)),
      );
    }
    this.book?.showPresetEntries(menu);
    menu.showAtMouseEvent(evt);
  }
}
