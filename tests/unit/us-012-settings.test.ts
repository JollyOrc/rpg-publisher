import {
  attachCommit,
  type CommitKeyEvent,
} from '../../parts/compile/plugin/src/commit';
// US-012 AC-3–9. Exercise the same stores and decisions the editors call.
// Native focus, rendering and the links into Obsidian are checked in M7–M10.
import {
  resetSection,
  resetSectionDialog,
  firstProblemSection,
} from '../../parts/cards/src/plugin/settings/sections';
import {DEFAULT_CARDS} from '../../parts/cards/src/core/run/settings';
import {describe, expect, it, vi} from 'vitest';
import {partStore} from '../../src/plugin/part-store';
import {readPublishSettings} from '../../src/core/publish/settings';
import {
  checkTemplate,
  fillTemplate,
  TEMPLATE_KIND,
  DEFAULT_TEMPLATES,
} from '../../src/core/publish/names';
import {
  DEFAULT_SETTINGS,
  sectionReset,
} from '../../parts/compile/plugin/src/settings-layout';
import {
  resolveOutputLocation,
  outputPathText,
} from '../../parts/compile/plugin/src/output-location';
import {memoryStore} from '../../parts/cards/tests/support/memory-store';
import {
  commitRule,
  suggestFolders,
} from '../../parts/cards/src/plugin/settings/rules';
import {fieldKey} from '../../parts/cards/src/plugin/settings/fields';
import {groupPresets} from '../../parts/book/src/core/presets/groups';
import {
  commitOnChange,
  createPendingFields,
} from '../../parts/book/src/plugin/settings/commit';

describe('US-012 AC-4 — Publish', () => {
  const sample = {
    title: 'Lantern Coast',
    version: '1.2.0',
    preset: 'A5 Lantern Print',
    deck: 'Spell Deck',
  };
  it.each([
    ['releaseBookName', 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf', '<deck>'],
    ['vaultBookName', 'Lantern Coast - A5 Lantern Print.pdf', '<deck>'],
    [
      'releaseCardsName',
      'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
      '<preset>',
    ],
    ['vaultCardsName', 'Spell Deck cards.pdf', '<preset>'],
  ] as const)(
    '%s has its own example and placeholder rules',
    (key, expected, bad) => {
      expect(fillTemplate(DEFAULT_TEMPLATES[key], sample)).toBe(expected);
      expect(checkTemplate(bad, TEMPLATE_KIND[key])).toBeTruthy();
      expect(
        checkTemplate(DEFAULT_TEMPLATES[key], TEMPLATE_KIND[key]),
      ).toBeNull();
    },
  );
  it('keeps a custom name and an explicit false through reload', () => {
    const settings = readPublishSettings({
      releaseBookName: '<preset> - <title>',
      confirmReplace: false,
    });
    expect(fillTemplate(settings.releaseBookName, sample)).toBe(
      'A5 Lantern Print - Lantern Coast.pdf',
    );
    expect(settings).toMatchObject({
      publishFolder: '',
      vaultFolder: '',
      confirmReplace: false,
    });
  });
});
describe('US-012 AC-5/8 — Compile', () => {
  it('resolves a draft without changing the saved folder and resets only Headings', () => {
    const saved = {
      ...DEFAULT_SETTINGS,
      outputFolder: 'Export',
      mapFont: 'Lantern',
      normaliseHeadings: true,
    };
    const preview = resolveOutputLocation({
      folder: 'Proofs',
      file: 'book.md',
      startingFile: 'index.md',
      configDir: '.obsidian',
      vaultRoot: '/Lantern',
      folderExists: () => false,
    });
    expect(outputPathText(preview)).toBe('Proofs/book.md');
    expect(sectionReset(saved, 'Headings')).toEqual({
      ...saved,
      normaliseHeadings: false,
    });
    expect(saved.outputFolder).toBe('Export');
    expect(saved.normaliseHeadings).toBe(true);
  });
});
describe('US-012 AC-3/6 — Cards', () => {
  it('does not confirm during composition', () => {
    expect(fieldKey({key: 'Enter', isComposing: true})).toBe('none');
    expect(fieldKey({key: 'Enter', keyCode: 229})).toBe('none');
    expect(fieldKey({key: 'Enter'})).toBe('commit');
  });
  it('edits the remaining rule by its current position after deletion', async () => {
    const store = memoryStore({outputFolder: 'Proofs'});
    const deps = {
      store,
      vaultRoot: () => '/Lantern',
      folderExists: (f: string) => ['Items', 'Spells'].includes(f),
    };
    for (const [index, folder] of ['Spells', 'Items'].entries()) {
      expect(
        await commitRule(deps, {
          op: 'set',
          index,
          rule: {folder, kind: 'spell'},
        }),
      ).toMatchObject({ok: true});
    }
    expect(await commitRule(deps, {op: 'delete', index: 0})).toMatchObject({
      ok: true,
    });
    expect(
      await commitRule(deps, {
        op: 'set',
        index: 0,
        rule: {folder: 'Items', kind: 'skill'},
      }),
    ).toMatchObject({ok: true});
    expect(store.file()).toEqual({
      outputFolder: 'Proofs',
      kindRules: [{folder: 'Items', kind: 'skill'}],
    });
    expect(store.writes).toHaveLength(4);
  });
  it('suggests only visible folders and warns without losing an absent folder', async () => {
    expect(
      suggestFolders('spe', ['.hidden/Spells', 'Spells', 'Items']),
    ).toEqual(['Spells']);
    const store = memoryStore();
    const rule = {folder: 'Lost', kind: 'spell'} as const;
    const result = await commitRule(
      {store, vaultRoot: () => '/Lantern', folderExists: () => false},
      {op: 'set', index: 0, rule},
    );
    expect(result).toMatchObject({
      ok: true,
      warnings: [expect.stringContaining('Lost')],
    });
    expect(store.file()).toEqual({kindRules: [rule]});
  });
});
describe('US-012 AC-3/7 — Book', () => {
  it('keeps grouped order and ungrouped entries', () => {
    const a = {name: 'A', group: 'Print'},
      b = {name: 'B', group: ' print '},
      c = {name: 'C', group: null};
    expect(groupPresets([c, a, b])).toEqual([
      {heading: 'Print', entries: [a, b]},
      {heading: 'Other', entries: [c]},
    ]);
  });
  it.each([true, false])(
    'close flushes an edit exactly once, prior change = %s',
    (changed) => {
      const pending = createPendingFields(),
        save = vi.fn();
      let value = '',
        fire = () => {};
      commitOnChange(
        {
          addEventListener: (type, fn) => {
            if (type === 'change') fire = fn;
          },
        },
        () => value,
        save,
        pending,
      );
      value = 'abc';
      expect(save).not.toHaveBeenCalled();
      if (changed) fire();
      pending.flush();
      expect(save.mock.calls).toEqual([['abc']]);
    },
  );
});
describe('US-012 AC-9 — shared persistence', () => {
  const original = {
    imported: {date: '2026-12-11'},
    book: {preset: 'A'},
    compile: {outputFolder: 'Proofs'},
    extra: 42,
  };
  it('serialises overlapping writes and opens the result in a new store', async () => {
    let disk: unknown = original;
    const writes: unknown[] = [];
    const open = () =>
      partStore(
        async () => structuredClone(disk),
        async (next) => {
          writes.push(next);
          disk = structuredClone(next);
        },
      );
    const store = open();
    expect(await store.all()).toEqual(original);
    expect(writes).toEqual([]);
    const publish = {confirmReplace: false},
      cards = {kindRules: []};
    await Promise.all([
      store.save('publish', publish),
      store.save('cards', cards),
    ]);
    expect(writes).toEqual([
      {...original, publish},
      {...original, publish, cards},
    ]);
    expect(await open().all()).toEqual({...original, publish, cards});
  });
  it('reports a rejected write and excludes it from the queued successor', async () => {
    const write = vi
      .fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValue(undefined);
    const store = partStore(async () => original, write);
    const bad = store.save('publish', {confirmReplace: false});
    const good = store.save('advanced', {debugLogging: true});
    await expect(bad).rejects.toThrow('disk full');
    await good;
    expect(write).toHaveBeenLastCalledWith({
      ...original,
      advanced: {debugLogging: true},
    });
    expect(await store.all()).toEqual({
      ...original,
      advanced: {debugLogging: true},
    });
  });
});

it('US-012 AC-6/8: report invalid titles, focus Cancel and reset only Titles on confirmation', async () => {
  const settings = {
    ...DEFAULT_CARDS,
    kindRules: [{folder: 'Spells', kind: 'spell' as const}],
    outputFolder: '/LanternProofs',
    skill: {...DEFAULT_CARDS.skill, titleSize: 9, minTitleSize: 15},
  };
  const store = memoryStore(settings);
  expect(firstProblemSection(settings, '/Lantern', '.obsidian')).toBe('titles');
  expect(resetSectionDialog('titles')).toMatchObject({
    focus: 'cancel',
    cancelLabel: 'Cancel',
  });
  expect(store.writes).toEqual([]);
  await resetSection({store}, 'titles');
  expect(store.file()).toEqual({...settings, skill: DEFAULT_CARDS.skill});
  expect(store.writes).toHaveLength(1);
});

it('US-012 AC-3/5: Compile keeps the draft private, commits once on Enter and flushes on close', () => {
  const handlers = new Map<string, (event: Partial<CommitKeyEvent>) => void>();
  const input = {
    value: 'Export',
    addEventListener: (
      name: string,
      listener: (event: Partial<CommitKeyEvent>) => void,
    ) => {
      handlers.set(name, listener);
    },
  };
  const save = vi.fn();
  const binding = attachCommit(input, save);
  input.value = 'Proofs';
  handlers.get('keydown')!({key: 'Enter', isComposing: true});
  expect(save).not.toHaveBeenCalled();
  handlers.get('keydown')!({key: 'Enter'});
  expect(save.mock.calls).toEqual([['Proofs']]);
  handlers.get('blur')!({});
  input.value = 'Drafts';
  binding.flush();
  binding.flush();
  expect(save.mock.calls).toEqual([['Proofs'], ['Drafts']]);
});

it('US-012 #35: queued edits preserve unrelated fields and exclude a rejected draft', async () => {
  const original = {
    publish: {unknownKey: 42, confirmReplace: true},
    advanced: {other: true},
  };
  const write = vi
    .fn()
    .mockRejectedValueOnce(new Error('disk full'))
    .mockResolvedValue(undefined);
  const store = partStore(async () => original, write);
  await store.all();
  const failed = store.patch('publish', {publishFolder: 'Lost'});
  const accepted = store.patch('publish', {confirmReplace: false});
  const debug = store.patch('advanced', {debugLogging: true});
  await expect(failed).rejects.toThrow('disk full');
  await Promise.all([accepted, debug]);
  expect(store.snapshot()).toEqual({
    publish: {unknownKey: 42, confirmReplace: false},
    advanced: {other: true, debugLogging: true},
  });
  expect(write).toHaveBeenLastCalledWith(store.snapshot());
});
