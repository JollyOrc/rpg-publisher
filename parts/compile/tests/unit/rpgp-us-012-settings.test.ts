// US-012 #36: render the real definitions with in-memory Obsidian controls.
import {it, expect, vi} from 'vitest';
import type {
  App,
  Setting,
  SettingGroup,
  SettingDefinition,
  SettingDefinitionItem,
} from 'obsidian';
import {DEFAULT_SETTINGS} from '../../plugin/src/settings-layout.ts';
import {resolveOutputLocation} from '../../plugin/src/output-location.ts';
import {
  VaultCompilerSettingTab,
  type SettingsTabHost,
} from '../../plugin/src/settings-tab.ts';

const dialogs = vi.hoisted(() => ({answer: vi.fn(), notice: vi.fn()}));
vi.mock('obsidian', () => ({
  PluginSettingTab: class {},
  Notice: class {
    constructor(message: string) {
      dialogs.notice(message);
    }
  },
}));
vi.mock('../../plugin/src/confirm-modal.ts', () => ({
  ConfirmModal: class {
    constructor(
      _app: unknown,
      readonly question: unknown,
      readonly done: (yes: boolean) => void,
    ) {}
    open() {
      this.done(dialogs.answer(this.question));
    }
  },
}));

/** US-012 AC-5: seed non-default values and resolve paths without file writes. */
function fixture() {
  const saveSettings = vi
    .fn<() => Promise<void>>()
    .mockResolvedValue(undefined);
  const pickOutputFolder = vi
    .fn<(path: string) => Promise<string | null>>()
    .mockResolvedValue(null);
  const host = {
    settings: {
      ...DEFAULT_SETTINGS,
      outputFile: 'book.md',
      outputFolder: 'Export',
      mapFont: 'Georgia',
      normaliseHeadings: true,
    },
    saveSettings,
    pickOutputFolder,
    resolveOutputLocation: (
      draft: Pick<
        typeof DEFAULT_SETTINGS,
        'startingFile' | 'outputFolder' | 'outputFile'
      >,
    ) =>
      resolveOutputLocation({
        folder: draft.outputFolder,
        file: draft.outputFile,
        startingFile: draft.startingFile,
        vaultRoot: '/Lantern',
        configDir: '.obsidian',
        folderExists: () => false,
      }),
  };
  const tab = new VaultCompilerSettingTab(
    {} as App,
    host as unknown as SettingsTabHost,
  );
  const rows = new Map<string, SettingDefinition>();
  const collect = (items: SettingDefinitionItem[], prefix = '') => {
    for (const item of items) {
      if ('type' in item) {
        if (item.type === 'page')
          collect(item.items ?? [], prefix + item.name + '/');
        continue;
      }
      const path = prefix + item.name;
      expect(rows.has(path), path).toBe(false);
      rows.set(path, item);
    }
  };
  collect(tab.getSettingDefinitions());
  return {
    tab,
    host,
    rows,
    render: (path: string) => mount(rows.get(path)!),
    reset: (prefix: string) =>
      rows.get(prefix + 'Reset this section to defaults')!.action!(
        {} as HTMLElement,
        0,
      ),
  };
}

/** US-012 AC-3: user input emits a change, setting the component value does not. */
function mount(def: SettingDefinition) {
  const inputEl = Object.assign(new EventTarget(), {value: ''});
  let change: (s: string) => void = () => {};
  let choose: () => Promise<void> = async () => {};
  let toggle: (value: boolean) => Promise<void> = async () => {};
  const state = {desc: '', checked: false};
  const row = {
    setDesc(value: string) {
      state.desc = value;
      return this;
    },
    addText(fn: (field: typeof text) => void) {
      fn(text);
      return this;
    },
    addToggle(fn: (control: typeof switcher) => void) {
      fn(switcher);
      return this;
    },
    addButton(fn: (b: typeof button) => void) {
      fn(button);
      return this;
    },
  };
  const text = {
    inputEl,
    setPlaceholder() {
      return this;
    },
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
    setButtonText() {
      return this;
    },
    onClick(fn: typeof choose) {
      choose = fn;
      return this;
    },
  };
  const switcher = {
    setValue(value: boolean) {
      state.checked = value;
      return this;
    },
    onChange(fn: typeof toggle) {
      toggle = fn;
      return this;
    },
  };
  const dispose = def.render!(row as unknown as Setting, {} as SettingGroup);
  return {
    state,
    dispose,
    inputEl,
    choose: () => choose(),
    toggle: (v: boolean) => toggle(v),
    type: (value: string) => {
      inputEl.value = value;
      change(value);
    },
    blur: () => inputEl.dispatchEvent(new Event('blur')),
    enter: (isComposing = false) =>
      inputEl.dispatchEvent(
        Object.assign(new Event('keydown'), {key: 'Enter', isComposing}),
      ),
  };
}

it('exposes all thirteen fields once and a reset per section', () => {
  const {rows} = fixture();
  expect([...rows.keys()]).toEqual([
    'Starting file',
    'Output folder',
    'Output filename',
    'Resolved output path',
    'Reset this section to defaults',
    'Maps/Enable TextMapper rendering',
    'Maps/Map font',
    'Maps/Tidy map labels',
    'Maps/Reset this section to defaults',
    'Headings/Normalise headings',
    'Headings/Reset this section to defaults',
    ...[
      'Entry marker keys',
      'Entry exclude keys',
      'Entry image keys',
      'Expect compiled folders',
      'Detail marker keys',
      'Encounter callout type',
      'Reset this section to defaults',
    ].map((n) => 'Entry data/' + n),
  ]);
  for (const [name, row] of rows) {
    expect(row.searchable).not.toBe(false);
    expect(
      name.endsWith('Reset this section to defaults') ? row.action : row.render,
    ).toBeTypeOf('function');
  }
});

it('previews all three path fields in both places without persisting drafts', () => {
  const {render, host, tab} = fixture();
  const folder = render('Output folder'),
    path = render('Resolved output path'),
    file = render('Output filename'),
    start = render('Starting file');
  expect(path.state.desc).toBe('Export/book.md');
  folder.type('Proofs');
  expect(path.state.desc).toBe('Proofs/book.md');
  file.type('draft.md');
  expect(path.state.desc).toBe('Proofs/draft.md');
  start.type('Proofs/draft.md');
  expect(path.state.desc).toContain('not usable');
  expect(folder.state.desc).toContain(path.state.desc);
  start.type('index2compile.md');
  folder.enter(true);
  expect(host.saveSettings).not.toHaveBeenCalled();
  folder.enter();
  folder.blur();
  expect(host.saveSettings).toHaveBeenCalledTimes(1);
  expect(host.settings.outputFolder).toBe('Proofs');
  tab.hide();
  file.dispose?.();
  expect(host.settings.outputFile).toBe('draft.md');
  expect(host.saveSettings).toHaveBeenCalledTimes(2);
});

it('commits a picked folder once and ignores cancelled and stale picks', async () => {
  const {host, render, tab} = fixture();
  const folder = render('Output folder');
  await folder.choose();
  expect(host.saveSettings).not.toHaveBeenCalled();
  host.pickOutputFolder.mockResolvedValue('Proofs');
  await folder.choose();
  expect(host.pickOutputFolder).toHaveBeenCalledWith('Export');
  expect(folder.inputEl.value).toBe('Proofs');
  expect(folder.state.desc).toContain('Proofs/book.md');
  folder.blur();
  expect(host.saveSettings).toHaveBeenCalledTimes(1);
  host.pickOutputFolder.mockResolvedValue('Stale');
  const choice = folder.choose();
  folder.type('Current');
  await choice;
  expect(folder.inputEl.value).toBe('Current');
  const late = folder.choose();
  tab.hide();
  await late;
  expect(host.settings.outputFolder).toBe('Current');
});

it('keeps Maps on Headings reset, respects cancellation and rebases text edits after reset', async () => {
  const {render, host, reset} = fixture();
  const headings = render('Headings/Normalise headings'),
    font = render('Maps/Map font');
  dialogs.answer.mockReturnValueOnce(false).mockReturnValue(true);
  reset('Headings/');
  expect(host.settings.normaliseHeadings).toBe(true);
  expect(host.saveSettings).not.toHaveBeenCalled();
  reset('Headings/');
  expect(headings.state.checked).toBe(false);
  expect(host.settings.mapFont).toBe('Georgia');
  await headings.toggle(true);
  expect(host.settings.normaliseHeadings).toBe(true);
  expect(host.saveSettings).toHaveBeenCalledTimes(2);
  reset('Maps/');
  expect(font.inputEl.value).toBe('');
  font.type('Georgia');
  font.blur();
  expect(host.settings.mapFont).toBe('Georgia');
  expect(host.saveSettings).toHaveBeenCalledTimes(4);
});
