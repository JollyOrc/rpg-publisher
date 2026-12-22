// RPG Publisher US-023 (#107) AC-17, G4 (#111): the hint in the real style
// panel (SCAR-016). The panel draws the rows with the preset that is active
// now; when the preset note changes (its keys are written or removed, another
// preset is chosen) the presets announce it and the panel draws again, so the
// second sentence comes and goes without the panel being closed. Stand-ins for
// Obsidian and the preset store as in us-012-panel-behavior. Invented text only.
import {beforeEach, describe, expect, it, vi} from 'vitest';
import type {PreviewController} from '../../src/plugin/preview/controller';
import {StylePanelView} from '../../src/plugin/preview/panel';
import type {PresetStore} from '../../src/plugin/presets/store';
import type {FontSet} from '../../src/plugin/fonts';
import {
  createSettingsStore,
  type SettingsStorage,
} from '../../src/plugin/settings/data';
import {FakeApp, made, resetFake} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));
vi.stubGlobal('requestAnimationFrame', () => 0);
vi.spyOn(console, 'log').mockImplementation(() => undefined);

class Storage implements SettingsStorage {
  async load(): Promise<unknown> {
    return null;
  }
  async save(): Promise<void> {}
}

const SENTENCE = (half: string): string =>
  `Not used while this preset sets page.${half}.`;

/** The panel over a preset note `fields.current` that a test changes after the draw. */
async function panel() {
  resetFake();
  const settings = createSettingsStore(new Storage());
  await settings.load();
  const fields: {current: unknown} = {current: {page: {}}};
  const listeners: (() => void)[] = [];
  const presets = {
    entries: () => [],
    use: () => ({ok: true as const, preset: {fields: fields.current}}),
    refresh: () => undefined,
    onChange: (l: () => void) => {
      listeners.push(l);
      return () => void listeners.splice(listeners.indexOf(l), 1);
    },
  } as unknown as PresetStore;
  const view = new StylePanelView({app: new FakeApp()} as never, {
    settings,
    presets,
    fonts: (async () => {
      throw new Error('no fonts');
    }) as unknown as FontSet,
    controller: {
      state: {
        status: 'ready',
        note: 'N.md',
        noteName: 'N',
        error: null,
        hint: null,
        warnings: 0,
        greyed: false,
        pages: null,
        rangeText: '',
        rangeError: null,
        rangeMessage: null,
        shown: [],
      },
      styleChanged: () => undefined,
      setNote: () => undefined,
    } as unknown as PreviewController,
    usePreset: async () => undefined,
    openDetails: () => undefined,
    subscribe: () => () => undefined,
  });
  await view.onOpen();
  /** The hint of the row now on the screen (the last one drawn with that name). */
  const desc = (name: string): string =>
    made.filter((s) => s.name === name).at(-1)?.desc ?? '(no row)';
  return {
    desc,
    change: (next: unknown) => {
      fields.current = next;
      for (const l of [...listeners]) l();
    },
  };
}

beforeEach(() => resetFake());

describe('US-023 AC-17 the hint in the style panel (SCAR-016)', () => {
  it('AC-17: the sentence comes with the keys, goes with them, and the panel stays open', async () => {
    const p = await panel();
    expect(p.desc('Page numbers')).not.toContain('Not used');
    expect(p.desc('Running header')).not.toContain('Not used');

    p.change({page: {footer: {right: ['pageNumber']}}});
    expect(p.desc('Page numbers')).toContain(SENTENCE('footer'));
    expect(p.desc('Running header')).not.toContain('Not used');

    p.change({
      page: {
        footer: {right: ['pageNumber']},
        header: {centre: ['runningHeader']},
      },
    });
    expect(p.desc('Page numbers')).toContain(SENTENCE('footer'));
    expect(p.desc('Running header')).toContain(SENTENCE('header'));

    p.change({page: {header: {centre: ['runningHeader']}}});
    expect(p.desc('Page numbers')).not.toContain('Not used');
    expect(p.desc('Running header')).toContain(SENTENCE('header'));

    p.change({page: {}});
    expect(p.desc('Page numbers')).not.toContain('Not used');
    expect(p.desc('Running header')).not.toContain('Not used');
  });

  it('AC-17: the old hint stays first on the feature rows', async () => {
    const p = await panel();
    p.change({page: {footer: {right: ['pageNumber']}}});
    expect(p.desc('Page numbers')).toBe(
      `A page number at the foot of every body page. ${SENTENCE('footer')}`,
    );
  });
});
