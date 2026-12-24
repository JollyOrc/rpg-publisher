// US-024 (#122) AC-1: the Book settings controls. The tab is drawn with the
// fake `obsidian` as in us-042-settings-tab; the engine ports are the plugin's
// own over a fake machine-local storage and a scripted process seam.
import {mkdtempSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll, beforeEach, describe, expect, it, vi} from 'vitest';
import type {App} from 'obsidian';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  DEFAULT_PLUGIN_DATA,
  createSettingsStore,
} from '../../src/plugin/settings/data';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {bookEnginePorts} from '../../src/plugin/obsidian/book-engine';
import {
  made,
  drawPages,
  resetFake,
  type FakeSetting,
} from '../support/fake-obsidian';
import {FakeVault} from '../support/fake-vault';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));
vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
  fn();
  return 0;
});

const executable = process.execPath;
const linkDir = mkdtempSync(join(tmpdir(), 'rpgp-122-link-'));
const link = join(linkDir, 'typst-link');
symlinkSync(executable, link);
const other = link;

afterAll(() => rmSync(linkDir, {recursive: true, force: true}));

async function tab(options: {
  available: boolean;
  picks: (string | null)[];
  storage?: Map<string, unknown>;
}) {
  resetFake();
  const storage = options.storage ?? new Map<string, unknown>();
  const app = {
    loadLocalStorage: (key: string) => storage.get(key) ?? null,
    saveLocalStorage: (key: string, value: unknown) =>
      void storage.set(key, value),
  } as unknown as App;
  const versions: (() => Promise<string>)[] = [];
  const ports = bookEnginePorts(
    app,
    {dispose: () => undefined} as unknown as TypstCompiler,
    new AbortController().signal,
    {
      available: options.available,
      choose: async () => options.picks.shift() ?? null,
      execute: async () => ({
        code: 0,
        stdout: await (
          versions.shift() ?? (async () => 'typst 0.14.2 (b33de9de)')
        )(),
        stderr: '',
      }),
    },
  );
  let saved: unknown = structuredClone(DEFAULT_PLUGIN_DATA);
  const settings = createSettingsStore({
    load: async () => saved,
    save: async (data) => {
      saved = JSON.parse(JSON.stringify(data));
    },
  });
  await settings.load();
  const presets = createPresetStore({
    vault: new FakeVault({}, []),
    folder: () => settings.data.presetsFolder,
    defaults: () => settings.data.defaults,
    notify: () => undefined,
  });
  const {Obsidian2TypstSettingTab} =
    await import('../../src/plugin/settings/settings-tab');
  const t = new Obsidian2TypstSettingTab(
    {} as never,
    {} as never,
    {
      settings,
      presets,
      fonts: (async () => ({catalog: {}, files: [], warnings: []})) as never,
      usePreset: async () => undefined,
      openDetails: () => undefined,
      bookEngine: ports,
    } as never,
  );
  const refresh = vi.fn();
  t.connectSettings(() => null, refresh);
  const draw = () => {
    made.length = 0;
    drawPages(t.getSettingDefinitions());
    const rows = new Map<string, FakeSetting>();
    for (const row of made) rows.set(row.name, row);
    return rows;
  };
  return {ports, storage, versions, draw, refresh, saved: () => saved};
}

const NAMES = {
  engine: 'Book export compiler',
  executable: 'Native Typst executable',
  test: 'Test',
};

describe('US-024 AC-1 · the Book compiler controls', () => {
  beforeEach(() => resetFake());

  it('starts Bundled with no Native choice; the controls are operable buttons and a select', async () => {
    const t = await tab({available: true, picks: []});
    const rows = t.draw();
    const engine = rows.get(NAMES.engine)!;
    expect(engine.controls[0]!.kind).toBe('dropdown');
    expect(engine.controls[0]!.value).toBe('bundled');
    expect(engine.controls[0]!.options).toEqual(['bundled']);
    expect(rows.get(NAMES.executable)!.desc).toBe('No executable selected');
    expect(rows.get(NAMES.executable)!.buttons[0]!.disabled).toBe(false);
    // Test has nothing to test yet.
    expect(rows.get(NAMES.test)!.buttons[0]!.disabled).toBe(true);
  });

  it('picks, tests and then offers Native; the choice lands only in local storage', async () => {
    const t = await tab({available: true, picks: [executable]});
    let rows = t.draw();
    await rows.get(NAMES.executable)!.buttons[0]!.clicked!();
    rows = t.draw();
    expect(rows.get(NAMES.executable)!.desc).toBe(executable);
    expect(rows.get(NAMES.engine)!.controls[0]!.options).toEqual(['bundled']);
    await rows.get(NAMES.test)!.buttons[0]!.clicked!();
    rows = t.draw();
    expect(rows.get(NAMES.test)!.desc).toBe('Typst 0.14.2 verified');
    const dropdown = rows.get(NAMES.engine)!.controls[0]!;
    expect(dropdown.options).toEqual(['bundled', 'native']);
    dropdown.changed!('native' as never);
    expect(t.storage.get('rpg-publisher:book-typst-engine')).toEqual({
      mode: 'native',
      executable,
    });
    expect(JSON.stringify(t.saved())).not.toContain(executable);
  });

  it('after a restart with Bundled stored, Native needs a new successful Test; a stored Native stays selected (decision 2026-12-24)', async () => {
    const storage = new Map<string, unknown>();
    const KEY = 'rpg-publisher:book-typst-engine';
    storage.set(KEY, {mode: 'bundled', executable});
    const restarted = await tab({available: true, picks: [], storage});
    let rows = restarted.draw();
    expect(rows.get(NAMES.engine)!.controls[0]!.value).toBe('bundled');
    expect(rows.get(NAMES.engine)!.controls[0]!.options).toEqual(['bundled']);
    await rows.get(NAMES.test)!.buttons[0]!.clicked!();
    rows = restarted.draw();
    expect(rows.get(NAMES.engine)!.controls[0]!.options).toEqual([
      'bundled',
      'native',
    ]);
    storage.set(KEY, {mode: 'native', executable});
    const again = await tab({available: true, picks: [], storage});
    expect(again.draw().get(NAMES.engine)!.controls[0]!.value).toBe('native');
    expect(again.ports.settings.current().mode).toBe('native');
  });

  it('cancel in the picker leaves the previous selection and its result', async () => {
    const t = await tab({available: true, picks: [executable, null]});
    let rows = t.draw();
    await rows.get(NAMES.executable)!.buttons[0]!.clicked!();
    rows = t.draw();
    await rows.get(NAMES.test)!.buttons[0]!.clicked!();
    rows = t.draw();
    await rows.get(NAMES.executable)!.buttons[0]!.clicked!();
    rows = t.draw();
    expect(rows.get(NAMES.executable)!.desc).toBe(executable);
    expect(rows.get(NAMES.test)!.desc).toBe('Typst 0.14.2 verified');
  });

  it('a new path clears the previous result; a late result for the old path does not return', async () => {
    const t = await tab({available: true, picks: [executable, other]});
    let release!: () => void;
    let entered!: () => void;
    const inside = new Promise<void>((done) => (entered = done));
    t.versions.push(
      () =>
        new Promise((done) => {
          release = () => done('typst 0.14.2');
          entered();
        }),
      async () => 'typst 0.15.1 (new)',
    );
    let rows = t.draw();
    await rows.get(NAMES.executable)!.buttons[0]!.clicked!();
    rows = t.draw();
    const slow = rows.get(NAMES.test)!.buttons[0]!.clicked!();
    // The first version child is running before the author picks again.
    await inside;
    rows = t.draw();
    await rows.get(NAMES.executable)!.buttons[0]!.clicked!();
    rows = t.draw();
    expect(rows.get(NAMES.executable)!.desc).toBe(other);
    expect(rows.get(NAMES.test)!.desc).toBe('');
    await rows.get(NAMES.test)!.buttons[0]!.clicked!();
    release();
    await slow;
    rows = t.draw();
    expect(rows.get(NAMES.test)!.desc).toMatch(/0\.15\.1/);
    expect(rows.get(NAMES.engine)!.controls[0]!.options).toEqual(['bundled']);
  });

  it('shows Native as unavailable where the build has no evidence', async () => {
    const t = await tab({available: false, picks: []});
    const rows = t.draw();
    expect(rows.get(NAMES.engine)!.desc).toMatch(/unavailable/i);
    expect(rows.get(NAMES.executable)!.buttons[0]!.disabled).toBe(true);
    expect(rows.get(NAMES.test)!.buttons[0]!.disabled).toBe(true);
    expect(rows.get(NAMES.engine)!.controls[0]!.options).toEqual(['bundled']);
  });
});
