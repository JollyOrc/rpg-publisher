import {expect, it, vi} from 'vitest';
import type {App, Plugin, Setting} from 'obsidian';
import {DEFAULT_CARDS} from '../../src/core/run/settings';
import {GameCardCreatorSettingTab} from '../../src/plugin/settings/tab';
import {serial} from '../../src/plugin/settings/commit';
import {memoryStore} from '../support/memory-store';

const suggest = vi.hoisted(() => ({pick: (s: string): void => void s}));
vi.mock('obsidian', () => ({
  PluginSettingTab: class {
    constructor(public app: App) {}
  },
  AbstractInputSuggest: class {
    constructor() {
      suggest.pick = (s) => this.selectSuggestion(s);
    }
    selectSuggestion(s: string) {
      void s;
    }
    close() {}
    setValue() {}
  },
  Notice: class {},
}));

interface Item {
  name?: string;
  type?: string;
  items?: Item[];
  render?: (row: Setting) => unknown;
  visible?: () => boolean;
  searchable?: () => boolean;
  addItem?: {action: () => void};
  onDelete?: (i: number) => void;
}
function mount(item: Item) {
  let change = (v: unknown): unknown => v;
  let click = (): unknown => undefined;
  const inputEl = Object.assign(new EventTarget(), {value: ''});
  const control = {
    inputEl,
    setValue(v: unknown) {
      inputEl.value = String(v);
      return this;
    },
    getValue: () => inputEl.value,
    setPlaceholder() {
      return this;
    },
    addOptions() {
      return this;
    },
    setButtonText() {
      return this;
    },
    setDestructive() {
      return this;
    },
    onChange(fn: typeof change) {
      change = fn;
    },
    onClick(fn: typeof click) {
      click = fn;
    },
  };
  const add = (fn: (c: typeof control) => void) => fn(control);
  let message = '';
  const dispose = item.render!({
    descEl: {
      createDiv: () => ({
        setText: (s: string) => {
          message = s;
        },
        addClass() {},
        removeClass() {},
      }),
    },
    addText: add,
    addDropdown: add,
    addToggle: add,
    addButton: add,
  } as unknown as Setting);
  return {
    message: () => message,
    change,
    click,
    dispose,
    inputEl,
    blur(value: string) {
      inputEl.value = value;
      inputEl.dispatchEvent(new Event('blur'));
    },
  };
}
function setup() {
  const store = memoryStore({
    ...DEFAULT_CARDS,
    kindRules: [],
    outputFolder: '/Export',
    schemeNote: 'Scheme.md',
  });
  const confirm = vi.fn(async () => false);
  const refresh = vi.fn();
  const tab = new GameCardCreatorSettingTab(
    {vault: {configDir: '.obsidian'}} as unknown as App,
    {} as Plugin,
    {
      store,
      confirm,
      vaultRoot: () => '/Lantern',
      folders: () => ['Items', 'Spells'],
      folderExists: (f) => f !== 'Lost',
      exists: async () => true,
      noteExists: (p) => p === 'Scheme.md',
    },
  );
  tab.connectSettings(store.file, refresh);
  const pages = () => tab.getSettingDefinitions() as unknown as Item[];
  const list = () =>
    pages()
      .find((p) => p.name === 'Which note is which card')!
      .items!.find((p) => p.type === 'list')!;
  const done = () => serial(store, async () => {});
  return {pages, list, done, store, confirm, refresh, tab};
}
it('US-012 AC-6 keeps pending kinds out of storage and reindexes surviving rules', async () => {
  const {pages, list, done, store} = setup();
  expect(mount(pages()[0]!).message()).toContain(
    'Check Which note is which card',
  );
  for (const folder of ['Spells', 'Items']) {
    list().addItem!.action();
    const row = mount(list().items!.at(-1)!);
    row.change('spell');
    expect(store.writes).toHaveLength(folder === 'Spells' ? 0 : 1);
    suggest.pick(folder);
    row.blur(folder);
    await done();
  }
  expect(store.writes).toHaveLength(2);
  expect(mount(pages()[0]!).message()).toContain('Ready: 2');
  list().onDelete!(0);
  await done();
  mount(list().items![0]!).change('skill');
  await done();
  mount(list().items![0]!).blur('Lost');
  await done();
  const row = mount(list().items![0]!);
  expect(row.message()).toContain('Lost');
  suggest.pick('Items');
  await done();
  expect(store.file()).toMatchObject({
    kindRules: [{kind: 'skill', folder: 'Items'}],
  });
});
it('US-012 AC-6 gates both title sizes and scopes a confirmed reset', async () => {
  const {pages, store, confirm, refresh, tab, done} = setup();
  const titles = pages().find((p) => p.name === 'Titles')!.items!;
  const [toggle, ...sizes] = titles[0]!.items!;
  expect(sizes).toHaveLength(2);
  for (const size of sizes) expect(size.searchable!()).toBe(false);
  await mount(toggle!).change(true);
  expect(refresh).toHaveBeenCalled();
  for (const size of sizes) expect(size.visible!()).toBe(true);
  mount(sizes[0]!).inputEl.value = '13';
  tab.hide();
  await done();
  const reset = mount(titles.at(-1)!);
  await reset.click();
  expect(store.file()).toMatchObject({
    skill: {equalTitles: true, titleSize: 13},
  });
  confirm.mockResolvedValue(true);
  await reset.click();
  expect(store.file()).toMatchObject({
    outputFolder: '/Export',
    skill: {equalTitles: false, titleSize: 9.1},
  });
});
it('US-012 AC-6 shows sheet and scheme feedback from the snapshot', () => {
  const {pages} = setup();
  const rows = pages()
    .flatMap((p) => p.items ?? [])
    .flatMap((g) => g.items ?? []);
  expect(mount(rows.find((r) => r.name === 'Sheet grid')!).message()).toContain(
    '3 × 3',
  );
  expect(
    mount(rows.find((r) => r.name === 'Scheme status')!).message(),
  ).toContain('Scheme.md');
});
