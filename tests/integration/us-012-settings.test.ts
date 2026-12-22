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

it('US-012 #35: a late native part updates the index and releases its listeners', () => {
  const {tab} = setup();
  const update = vi.spyOn(tab, 'update');
  const child = {
    getSettingDefinitions: () => [{name: 'New field'}],
    hide: vi.fn(),
    containerEl: null,
  };
  tab.addPart('compile', child as unknown as PluginSettingTab);
  expect(update).toHaveBeenCalledOnce();
  expect(
    flatten(tab.getSettingDefinitions()).filter(
      (x) => x.row.name === 'New field',
    ),
  ).toHaveLength(1);
  tab.hide();
  expect(child.hide).toHaveBeenCalledOnce();
});

it('US-012 AC-10: the combined index preserves every editor and action under its parent', async () => {
  const {tab} = setup({} as App, () => ({
    cards: {kindRules: [{folder: 'Items', kind: 'skill'}]},
  }));
  const app = {} as App;
  const {VaultCompilerSettingTab} = await vi.importActual<{
    VaultCompilerSettingTab: new (
      app: App,
      host: {settings: typeof DEFAULT_SETTINGS},
    ) => PluginSettingTab;
  }>('../../parts/compile/plugin/src/settings-tab');
  tab.addPart(
    'compile',
    new VaultCompilerSettingTab(app, {settings: {...DEFAULT_SETTINGS}}),
  );
  tab.addPart(
    'book',
    new Obsidian2TypstSettingTab(
      app,
      {} as Plugin,
      {
        presets: {
          entries: () => [{name: 'Lantern', valid: true, group: null}],
          onChange: () => () => {},
        },
        settings: {data: {}},
      } as unknown as ConstructorParameters<typeof Obsidian2TypstSettingTab>[2],
    ),
  );
  tab.addPart(
    'cards',
    new GameCardCreatorSettingTab(
      app,
      {} as Plugin,
      {} as ConstructorParameters<typeof GameCardCreatorSettingTab>[2],
    ),
  );
  const index: Record<string, string[]> = {};
  for (const {path, row} of flatten(tab.getSettingDefinitions())) {
    if (row.searchable === false) continue;
    if (row.name !== 'About')
      expect(row.render || row.action || row.control, row.name).toBeTruthy();
    (index[path.join(' / ') || 'Root'] ??= []).push(row.name);
  }
  expect(
    Object.entries(index)
      .map(([path, names]) => path + ' → ' + names.join(', '))
      .join('\n'),
  ).toMatchInlineSnapshot(`
   "Root → Help: the manual, Copy debug info, About
   Compile → Starting file, Output folder, Output filename, Resolved output path, Reset this section to defaults
   Compile / Maps → Enable TextMapper rendering, Map font, Tidy map labels, Reset this section to defaults
   Compile / Headings → Normalise headings, Reset this section to defaults
   Compile / Entry data → Entry marker keys, Entry exclude keys, Entry image keys, Expect compiled folders, Detail marker keys, Encounter callout type, Reset this section to defaults
   Book / Presets / Presets → Lantern
   Book / Presets → New preset
   Book / Page / Page setup → Trim size, Trim width (mm), Trim height (mm), Top margin (mm), Bottom margin (mm), Inside margin (mm), Outside margin (mm), Bleed (mm), Slug (mm), Facing pages, Gutter (mm), Column gap (mm)
   Book / Page / Page numbers → Page numbers, Chapter picture height (lines), Chapter row position, Row alignment beside a picture
   Book / Page / Running header → Running header, Running header level
   Book / Page / Page breaks → Break before H1, Break before H2, Break before H3, Break before H4, Break before H5, Break before H6
   Book / Page → Reset this section to defaults
   Book / Text / Fonts → Font folder, Default font, Body font, Body size (pt), Heading font, Heading size (pt), Caption font, Caption size (pt), Code font, Code size (pt)
   Book / Text → Heading numbering, Highlight colour, Footnotes for external links, Template file, Reset this section to defaults
   Book / Text / Page numbers in links → Page numbers in links, Link page level, Link page word
   Book / Book / Book parts → First chapter, Colophon heading, Back notes heading
   Book / Book → Roman folios in the front matter, Reset this section to defaults
   Book / Book / Signatures → Pages per signature
   Book / Book / Contents → Contents depth, Contents title, Contents page numbers, Contents dot leaders
   Book / Book / Image fit → Smallest image size, Image kinds
   Book / Book / Print resolution → Minimum print resolution
   Book / Export → Strict mode, Presets folder, Warnings note folder
   Cards / Output / Output → Output folder
   Cards / Which note is which card / Which note is which card → Rule 1
   Cards / Note properties / Skill notes → Tags property, Timing property, Timing label, Kind property, Kind label, Requires property, Requires label
   Cards / Note properties / Spell notes → Tags property
   Cards / Note properties / Creature notes → Instincts heading, Actions heading, Signs heading
   Cards / Note properties / Scheme note → Scheme note
   Cards / Note properties → Reset this section to defaults
   Cards / Page and text size / Sheet → Card width, Card height, Margin, Gap, Cut marks, Bleed
   Cards / Page and text size / Text size → Largest size, Smallest size, Size step
   Cards / Page and text size → Reset this section to defaults
   Cards / Titles / Skill titles → Equal title bars, Title size, Smallest title size
   Cards / Titles / Spell titles → Equal title bars, Title size, Smallest title size
   Cards / Titles / Creature titles → Equal title bars, Title size, Smallest title size
   Cards / Titles → Reset this section to defaults
   Publish → Publish folder, Vault copy folder, Release book name, Release cards name, Vault copy book name, Vault copy cards name, Ask before replacing a release or vault copy
   Advanced → Debug logging"
 `);
});
