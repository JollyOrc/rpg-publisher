// US-012 AC-2–4. Exercise the shell's real definitions and render callbacks.
// The host supplies the control events. Search results and focus require M7.
import {DEFAULT_SETTINGS} from '../../parts/compile/plugin/src/settings-layout';
import {GameCardCreatorSettingTab} from '../../parts/cards/src/plugin/settings/tab';
import {Obsidian2TypstSettingTab} from '../../parts/book/src/plugin/settings/settings-tab';
import {it, expect, vi} from 'vitest';
import type {
  App,
  Plugin,
  Setting,
  SettingGroup,
  SettingDefinitionItem,
  SettingDefinition,
  PluginSettingTab,
} from 'obsidian';
import {RpgPublisherSettingTab} from '../../src/plugin/settings-tab';

vi.mock('obsidian', () => ({
  PluginSettingTab: class {
    constructor(public app: App) {}
    update() {}
    getSettingDefinitions() {
      return [];
    }
  },
  Notice: class {},
  Modal: class {},
  AbstractInputSuggest: class {},
  Setting: class {},
}));

/** US-012 AC-2: walk the indexable tree, keeping the parent path for each row. */
function flatten(
  items: SettingDefinitionItem[],
  path: string[] = [],
): {path: string[]; row: SettingDefinition}[] {
  return items.flatMap((item) => {
    if ('type' in item) {
      const label = item.type === 'page' ? item.name : item.heading;
      return flatten(item.items ?? [], label ? [...path, label] : path);
    }
    return [{path, row: item}];
  });
}

/** US-012 AC-2: stand-ins contribute nested definitions, never pre-rendered DOM. */
function setup(
  app = {} as App,
  snapshot: () => Record<string, unknown> = () => ({}),
) {
  const save = vi
    .fn<(part: string, data: unknown) => Promise<void>>()
    .mockResolvedValue(undefined);
  const setDebugLogging = vi.fn();
  const tab = new RpgPublisherSettingTab(
    app,
    {manifest: {id: 'rpg-publisher', version: '1.1.1'}} as Plugin,
    {
      store: {snapshot, patch: save},
      copyDebugInfo: async () => {},
      setDebugLogging,
    },
  );
  for (const key of ['compile', 'book', 'cards'] as const) {
    tab.addPart(key, {
      hide: () => {},
      getSettingDefinitions: () => [
        {
          type: 'page',
          name: 'Details',
          items: [
            {name: key + ' size', control: {type: 'toggle', key: key + 'Size'}},
          ],
        },
      ],
    } as unknown as PluginSettingTab);
  }
  const rows = flatten(tab.getSettingDefinitions());
  const find = (name: string) => {
    const matches = rows.filter(({row}) => row.name === name);
    expect(matches, name).toHaveLength(1);
    const result = matches[0]!;
    expect(result.row.searchable).not.toBe(false);
    return result;
  };
  return {tab, rows, find, save, setDebugLogging};
}

it('US-012 AC-2: keeps the nested entries under their own part in order', () => {
  const {find, rows} = setup();
  for (const part of ['Compile', 'Book', 'Cards']) {
    expect(find(part.toLowerCase() + ' size').path).toEqual([part, 'Details']);
  }
  expect(
    [...new Set(rows.flatMap((r) => r.path.slice(0, 1)))].filter((n) =>
      ['Compile', 'Book', 'Cards', 'Publish', 'Advanced'].includes(n),
    ),
  ).toEqual(['Compile', 'Book', 'Cards', 'Publish', 'Advanced']);
});

it('US-012 AC-2/4: exposes all seven Publish settings exactly once', () => {
  const {find} = setup();
  for (const name of [
    'Publish folder',
    'Vault copy folder',
    'Release book name',
    'Release cards name',
    'Vault copy book name',
    'Vault copy cards name',
    'Ask before replacing a release or vault copy',
  ]) {
    const {row, path} = find(name);
    expect(path).toContain('Publish');
    expect(row.control || row.render, name).toBeTruthy();
  }
});

it('US-012 AC-4: Advanced changes the running logger and persists both values', async () => {
  const {find, tab, save, setDebugLogging} = setup();
  const {row, path} = find('Debug logging');
  expect(path).toContain('Advanced');
  expect(row.control?.type).toBe('toggle');
  for (const value of [true, false])
    await tab.setControlValue(row.control!.key, value);
  expect(setDebugLogging.mock.calls).toEqual([[true], [false]]);
  expect(save.mock.calls).toEqual([
    ['advanced', {debugLogging: true}],
    ['advanced', {debugLogging: false}],
  ]);
});

/** US-012 AC-3/4: only the public text component methods used by the template row. */
function editor(name = 'Release book name') {
  const {find, save, tab} = setup();
  const {row} = find(name);
  expect(row.render).toBeTypeOf('function');
  const inputEl = new EventTarget() as EventTarget & {value: string};
  let change = (v: string) => {
      void v;
    },
    reset = () => {};
  const preview: string[] = [];
  const text = {
    inputEl,
    setValue(v: string) {
      inputEl.value = v;
      return this;
    },
    getValue: () => inputEl.value,
    onChange(fn: typeof change) {
      change = fn;
      return this;
    },
  };
  const button = {
    setIcon() {
      return this;
    },
    setTooltip() {
      return this;
    },
    onClick(fn: () => void) {
      reset = fn;
      return this;
    },
  };
  const setting = {
    descEl: {
      empty() {
        preview.length = 0;
      },
      createDiv(o: {text: string}) {
        preview.push(o.text);
      },
    },
    addText(fn: (t: typeof text) => void) {
      fn(text);
      return this;
    },
    addExtraButton(fn: (b: typeof button) => void) {
      fn(button);
      return this;
    },
  };
  const dispose = row.render!(
    setting as unknown as Setting,
    {} as SettingGroup,
  );
  return {
    save,
    preview,
    tab,
    dispose,
    reset: () => reset(),
    type(v: string) {
      inputEl.value = v;
      change(v);
      inputEl.dispatchEvent(new Event('input'));
    },
    enter(isComposing = false) {
      inputEl.dispatchEvent(
        Object.assign(new Event('keydown', {cancelable: true}), {
          key: 'Enter',
          isComposing,
        }),
      );
    },
    blur() {
      inputEl.dispatchEvent(new Event('blur'));
    },
  };
}

it('US-012 AC-3: composition and drafts do not save, Enter then blur saves once', () => {
  const e = editor();
  for (const value of ['a', 'ab', 'abc']) e.type(value);
  e.enter(true);
  expect(e.save).not.toHaveBeenCalled();
  e.enter();
  expect(e.save).toHaveBeenCalledTimes(1);
  e.blur();
  expect(e.save.mock.calls).toEqual([
    ['publish', expect.objectContaining({releaseBookName: 'abc'})],
  ]);
});
it('US-012 AC-4: preview precedes blur, a refused draft cannot overwrite, reset restores the example', () => {
  const e = editor();
  e.type('<preset> - <title>');
  expect(e.preview.join(' ')).toContain('A5 Lantern Print - Lantern Coast.pdf');
  expect(e.save).not.toHaveBeenCalled();
  e.blur();
  expect(e.save).toHaveBeenCalledWith(
    'publish',
    expect.objectContaining({releaseBookName: '<preset> - <title>'}),
  );
  e.type('<deck>');
  e.blur();
  expect(e.preview.at(-1)).toContain('<deck>');
  expect(e.save).toHaveBeenCalledTimes(1);
  e.reset();
  expect(e.preview.join(' ')).toContain(
    'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
  );
  expect(e.save).toHaveBeenLastCalledWith(
    'publish',
    expect.objectContaining({releaseBookName: '<title> <version> - <preset>'}),
  );
});

/** US-012 AC-5–7: count actual sub-pages and lists, including grouped ones. */
function containers(items: SettingDefinitionItem[]): string[] {
  return items.flatMap((item) =>
    'type' in item ? [item.type, ...containers(item.items ?? [])] : [],
  );
}

/** US-012 AC-5–7: check the editor inside a page, not a similarly named heading. */
function nested(items: SettingDefinitionItem[], name: string): boolean {
  return items.some(
    (item) =>
      'type' in item &&
      ((item.type === 'page' &&
        flatten(item.items ?? []).some(
          ({row}) =>
            row.name === name &&
            row.searchable !== false &&
            !!(row.control || row.render),
        )) ||
        nested(item.items ?? [], name)),
  );
}

it('US-012 AC-5: Compile exposes Output folder and a nested Map font editor', async () => {
  // Compile checks its plugin with its own override policy. Load its real
  // class across that project boundary using only the public tab interface.
  const {VaultCompilerSettingTab} = await vi.importActual<{
    VaultCompilerSettingTab: new (
      app: App,
      host: {settings: typeof DEFAULT_SETTINGS},
    ) => PluginSettingTab;
  }>('../../parts/compile/plugin/src/settings-tab');
  const tab = new VaultCompilerSettingTab({} as App, {
    settings: {...DEFAULT_SETTINGS},
  });
  const items = tab.getSettingDefinitions();
  expect(flatten(items).map((x) => x.row.name)).toContain('Output folder');
  expect(nested(items, 'Map font')).toBe(true);
});
it('US-012 AC-6: Cards exposes a rule list and a nested title size editor', () => {
  const tab = new GameCardCreatorSettingTab(
    {} as App,
    {} as Plugin,
    {} as ConstructorParameters<typeof GameCardCreatorSettingTab>[2],
  );
  const items = tab.getSettingDefinitions();
  expect(containers(items)).toContain('list');
  expect(nested(items, 'Smallest title size')).toBe(true);
});
it('US-012 AC-7: Book exposes a preset list and a nested margin editor', () => {
  const tab = new Obsidian2TypstSettingTab(
    {} as App,
    {} as Plugin,
    {
      presets: {entries: () => []},
      settings: {data: {}},
    } as unknown as ConstructorParameters<typeof Obsidian2TypstSettingTab>[2],
  );
  const items = tab.getSettingDefinitions();
  expect(containers(items)).toContain('list');
  expect(nested(items, 'Top margin (mm)')).toBe(true);
});

it('US-012 #35: close commits an unblurred folder once even with cleanup', () => {
  const e = editor('Vault copy folder');
  e.type('Proofs');
  expect(e.save).not.toHaveBeenCalled();
  e.tab.hide();
  e.dispose?.();
  expect(e.save.mock.calls).toEqual([['publish', {vaultFolder: 'Proofs'}]]);
});

it('US-012 #35: a reset does not swallow the previous custom value when retyped', () => {
  const e = editor();
  e.type('Proof');
  e.enter();
  e.reset();
  e.type('Proof');
  e.blur();
  expect(e.save.mock.calls.map((call) => call[1])).toEqual([
    {releaseBookName: 'Proof'},
    {releaseBookName: '<title> <version> - <preset>'},
    {releaseBookName: 'Proof'},
  ]);
});

it('US-012 #35: a failed draft can be retried without retyping', async () => {
  const e = editor();
  e.save.mockRejectedValueOnce(new Error('disk full'));
  e.type('Proof');
  e.enter();
  await Promise.resolve();
  await Promise.resolve();
  e.enter();
  expect(e.save).toHaveBeenCalledTimes(2);
});

it('US-012 #35: read the import record and a changed confirmation flag without saving', () => {
  const data = {
    publish: {confirmReplace: true},
    imported: {date: '2026-12-11'},
  };
  const {tab, find, save} = setup({} as App, () => data);
  expect(find('About').row.desc).toContain('2026-12-11');
  expect(tab.getControlValue('confirmReplace')).toBe(true);
  data.publish.confirmReplace = false;
  expect(tab.getControlValue('confirmReplace')).toBe(false);
  expect(save).not.toHaveBeenCalled();
});

it('US-012 #35: a rejected debug toggle restores the logger and the next save works', async () => {
  const {tab, save, setDebugLogging} = setup();
  save.mockRejectedValueOnce(new Error('disk full'));
  await tab.setControlValue('debugLogging', true);
  expect(tab.getControlValue('debugLogging')).toBe(false);
  expect(setDebugLogging.mock.calls).toEqual([[true], [false]]);
  await tab.setControlValue('confirmReplace', false);
  expect(save).toHaveBeenLastCalledWith('publish', {confirmReplace: false});
});

it('US-012 #35: each visit scrolls to the newly rendered part group', () => {
  const setting = {open: vi.fn(), openTabById: vi.fn()};
  const {tab} = setup({setting} as unknown as App);
  const querySelector = vi.fn();
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('window', {
    requestAnimationFrame: (fn: FrameRequestCallback) => frames.push(fn),
  });
  try {
    tab.containerEl = {querySelector} as unknown as HTMLElement;
    for (const part of ['compile', 'book', 'cards', 'compile'] as const) {
      const scrollIntoView = vi.fn();
      tab.openAt(part);
      querySelector.mockReturnValueOnce({scrollIntoView});
      frames.shift()!(0);
      expect(querySelector).toHaveBeenLastCalledWith('.rpgp-group-' + part);
      expect(scrollIntoView).toHaveBeenCalledWith({block: 'start'});
    }
    expect(setting.openTabById).toHaveBeenCalledTimes(4);
    expect(setting.openTabById).toHaveBeenCalledWith('rpg-publisher');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('US-012 #35: a late legacy part mounts once and releases its listeners', () => {
  const {tab} = setup();
  const update = vi.spyOn(tab, 'update');
  const child = {
    getSettingDefinitions: () => [],
    display: vi.fn(),
    hide: vi.fn(),
    containerEl: null,
  };
  tab.addPart('compile', child as unknown as PluginSettingTab);
  expect(update).toHaveBeenCalledOnce();
  const entry = flatten(tab.getSettingDefinitions()).find(
    (x) => x.row.name === 'Compile',
  )!;
  const box = {};
  const dispose = entry.row.render!(
    {
      settingEl: {addClass: vi.fn(), createDiv: () => box},
    } as unknown as Setting,
    {} as SettingGroup,
  );
  expect(child.containerEl).toBe(box);
  expect(child.display).toHaveBeenCalledOnce();
  dispose?.();
  tab.hide();
  expect(child.hide).toHaveBeenCalledOnce();
});
