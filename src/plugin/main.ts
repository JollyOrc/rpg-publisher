// RPG Publisher starts the three parts — Compile (was Obsidian Vault
// Compiler), Book (was Obsidian2Typst), Cards (was Game Card Creator) — as
// children of one plugin (#1). #2 (US-001): paused while an old plugin is
// enabled (AC-9); every part's command is registered under its new id and
// name (AC-2); one ribbon icon with one menu instead of three (AC-3).
// Until #3 each part keeps its own manifest id (`rpg-publisher-<part>`):
// Obsidian keys settings tabs by it, and three tabs with one id would collide.
import {
  Menu,
  Notice,
  Plugin,
  type Command,
  type PluginManifest,
} from 'obsidian';
import VaultCompilerPlugin from '../../parts/compile/plugin/src/main';
import Obsidian2TypstPlugin from '../../parts/book/src/plugin/main';
import GameCardCreatorPlugin from '../../parts/cards/src/plugin/main';
import {RIBBON, RIBBON_COMMANDS, commandFor} from '../core/merge/commands';
import {pauseNotice} from '../core/merge/pause';
import {partStore, type PartKey} from './part-store';

type PartClass = new (app: Plugin['app'], manifest: PluginManifest) => Plugin;

/** The parts: their data key, class, settings-tab label and old plugin id. */
const PARTS: [PartKey, PartClass, string, string][] = [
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

/** Obsidian's command registry (not in its typings: a structural read). */
interface CommandRegistry {
  commands: Record<string, unknown>;
  executeCommandById(id: string): boolean;
}

export default class RpgPublisherPlugin extends Plugin {
  private book: Obsidian2TypstPlugin | null = null;

  override async onload(): Promise<void> {
    // US-001 AC-9: nothing is registered while an old plugin is enabled.
    const paused = pauseNotice(enabledPluginIds(this.app));
    if (paused !== null) {
      new Notice(paused, 0);
      return;
    }
    const store = partStore(
      () => this.loadData() as Promise<unknown>,
      (d) => this.saveData(d),
    );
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
      part.addRibbonIcon = (): HTMLElement => document.createElement('div');
      if (part instanceof Obsidian2TypstPlugin) this.book = part;
      this.addChild(part);
    }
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
