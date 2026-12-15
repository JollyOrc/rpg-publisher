// RPG Publisher US-018 (#40) AC-8 — the preview of US-012 sets marked
// sections in two columns as the export does: the preview source holds the
// column stretch, and an edit of `page.columnGap` in the active preset note
// reaches the next preview request (SCAR-016: the state when it is used, not
// when the panel was drawn). Pattern: us-016-callout-preview.test.ts.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo
// root). Red until the code (G2, 2026-12-15); the Typst contract is the one
// of rpgp-us-018-columns-convert.test.ts.
import {describe, expect, it} from 'vitest';
import {type PrepareDeps} from '../../src/plugin/prepare-note';
import {preparePreview} from '../../src/plugin/preview/request';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {standIn} from '../support/convert';
import {FakeVault} from '../support/fake-vault';

const FOLDER = 'RPG Publisher/presets';
const PRESET = `${FOLDER}/Book.md`;
const NOTE = 'Sample/Rules.md';
const SOURCE =
  '# Book\n\n## Rules %% columns %%\n\nThe lantern burns.\n\n## Tides\n\nThe tide turns.\n';

const preset = (gap: number): string =>
  ['---', 'schemaVersion: 1', 'page:', `  columnGap: ${gap}`, '---', ''].join(
    '\n',
  );

async function rig() {
  const vault = new FakeVault({[PRESET]: preset(8)}, [FOLDER]);
  const data: PluginData = JSON.parse(
    JSON.stringify(DEFAULT_PLUGIN_DATA),
  ) as PluginData;
  data.activePreset = 'Book';
  const presets = createPresetStore({
    vault,
    folder: () => data.presetsFolder,
    defaults: () => data.defaults,
    notify: () => undefined,
  });
  await presets.load();
  const deps: PrepareDeps = {
    notes: {activePath: () => NOTE, read: async () => SOURCE},
    vault: {
      files: () => [NOTE],
      readHead: async (path, length = 16) => standIn(path).subarray(0, length),
      readBytes: async (path) => standIn(path),
      readText: async () => null,
    },
    presets,
    settings: {
      get data() {
        return data;
      },
      setLastExportFolder: async () => undefined,
      update: async () => undefined,
    },
  };
  return {vault, presets, deps};
}

const none = {downsample: async () => null};

describe('RPG Publisher US-018 AC-8 the preview sets columns as the export', () => {
  it('AC-8: the preview source holds the column stretch and the gap of the active preset', async () => {
    const {deps} = await rig();
    const prepared = await preparePreview(deps, NOTE, none);
    if (!prepared.ok) throw new Error('prepared');
    expect(prepared.request.source).toContain('#o2t-columns(line: 3');
    expect(prepared.request.source).toContain('#let o2t-columns-gap = 8mm');
  });

  it('AC-8: an edit of page.columnGap in the preset note reaches the next preview request (draw, change, use)', async () => {
    const {vault, presets, deps} = await rig();
    const before = await preparePreview(deps, NOTE, none);
    vault.edit(PRESET, preset(3));
    await presets.load();
    const after = await preparePreview(deps, NOTE, none);
    if (!before.ok || !after.ok) throw new Error('prepared');
    expect(before.request.source).toContain('#let o2t-columns-gap = 8mm');
    expect(after.request.source).toContain('#let o2t-columns-gap = 3mm');
    expect(after.request.source).not.toContain('o2t-columns-gap = 8mm');
  });
});
