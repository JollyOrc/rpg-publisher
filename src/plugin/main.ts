// #1: RPG Publisher starts the three parts — Compile (was Obsidian Vault
// Compiler), Book (was Obsidian2Typst), Cards (was Game Card Creator) — as
// children of one plugin. Their code is unchanged in parts/. Until #2 and #3
// each part gets its own manifest id (`rpg-publisher-<part>`): Obsidian keys
// commands and settings tabs by it, and three tabs with one id would collide.
// Each part reads and writes its own key in the one data.json.
import {Plugin, type PluginManifest} from 'obsidian';
import VaultCompilerPlugin from '../../parts/compile/plugin/src/main';
import Obsidian2TypstPlugin from '../../parts/book/src/plugin/main';
import GameCardCreatorPlugin from '../../parts/cards/src/plugin/main';
import {partStore, type PartKey} from './part-store';

type PartClass = new (app: Plugin['app'], manifest: PluginManifest) => Plugin;

const PARTS: [PartKey, PartClass, string][] = [
  ['compile', VaultCompilerPlugin, 'Compile'],
  ['book', Obsidian2TypstPlugin, 'Book'],
  ['cards', GameCardCreatorPlugin, 'Cards'],
];

export default class RpgPublisherPlugin extends Plugin {
  override async onload(): Promise<void> {
    const store = partStore(
      () => this.loadData() as Promise<unknown>,
      (d) => this.saveData(d),
    );
    for (const [key, Part, label] of PARTS) {
      // The settings tab of each part shows under this name until #3.
      const part = new Part(this.app, {
        ...this.manifest,
        id: `${this.manifest.id}-${key}`,
        name: `RPG Publisher: ${label}`,
      });
      part.loadData = () => store.load(key) as Promise<never>;
      part.saveData = (data: unknown) => store.save(key, data);
      this.addChild(part);
    }
  }
}
