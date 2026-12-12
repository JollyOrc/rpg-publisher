// RPG Publisher US-010 AC-3, AC-4: the preset store's wait for quiet runs on
// `window` (`window.setTimeout`, `window.clearTimeout`), as Obsidian's
// guideline rule asks for pop-out windows. The test gives the code its own
// `window` object that records each call and hands it on to the (fake) global
// timers, so a bare `setTimeout()` is not counted: red on 9337a97. The wait
// itself is unchanged (US-008 AC-3's timings, us-008-preset-store).
// The panel's and the settings tab's `window.requestAnimationFrame` are tested
// beside their rigs (us-029-panel, us-029-settings-tab).
// Source of truth: docs/user-stories/US-010-popout-ready-views.md (repo root).
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {BUILTIN_PRESET_TEXTS, type PresetFields} from '../../src/core/presets';
import {createPresetStore} from '../../src/plugin/presets/store';
import {FakeVault} from '../support/fake-vault';

const FOLDER = 'RPG Publisher/presets';
const A5 = `${FOLDER}/A5 print.md`;
const withBleed = (bleed: number): string =>
  `---\nschemaVersion: 1\npage:\n  trimSize: A5\n  bleed: ${bleed}\n---\nremarks\n`;

const g = globalThis as unknown as {window: unknown};
let saved: unknown;
let calls: string[];

/** A `window` of its own: records the call, then uses the global timer. */
function recordingWindow() {
  return {
    setTimeout: (fn: () => void, ms?: number) => {
      calls.push('setTimeout');
      return globalThis.setTimeout(fn, ms);
    },
    clearTimeout: (id?: number) => {
      calls.push('clearTimeout');
      globalThis.clearTimeout(id);
    },
  };
}

async function rig() {
  const vault = new FakeVault({[A5]: BUILTIN_PRESET_TEXTS['A5 print']}, [
    FOLDER,
  ]);
  const store = createPresetStore({
    vault,
    folder: () => FOLDER,
    defaults: () => ({}) as PresetFields,
    notify: () => undefined,
  });
  await store.load();
  return {vault, store};
}

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  saved = g.window;
  g.window = recordingWindow();
});
afterEach(() => {
  g.window = saved;
  vi.useRealTimers();
});

describe('RPG Publisher US-010 AC-3, AC-4: the preset store waits on window', () => {
  it('US-010 AC-4: an edit starts the wait with window.setTimeout and a second edit clears it with window.clearTimeout', async () => {
    const {vault, store} = await rig();
    vault.edit(A5, withBleed(1));
    await vi.advanceTimersByTimeAsync(100);
    vault.edit(A5, withBleed(4));
    expect(calls).toEqual(['setTimeout', 'clearTimeout', 'setTimeout']);
    await vi.advanceTimersByTimeAsync(2000);
    expect(store.get('A5 print')?.preset?.fields.page?.bleed).toBe(4);
  });

  it('US-010 AC-4: loading again and disposing clear a pending wait with window.clearTimeout', async () => {
    const {vault, store} = await rig();
    vault.edit(A5, withBleed(2));
    await store.load();
    expect(calls).toEqual(['setTimeout', 'clearTimeout']);
    vault.edit(A5, withBleed(3));
    store.dispose();
    expect(calls).toEqual([
      'setTimeout',
      'clearTimeout',
      'setTimeout',
      'clearTimeout',
    ]);
  });
});
