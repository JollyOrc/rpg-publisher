// RPG Publisher US-018 (#40) AC-8 — the preview of US-012 sets marked
// sections in two columns as the export does: the preview source holds the
// column stretch, and an edit of `page.columnGap` in the active preset note
// reaches the next preview request (SCAR-016: the state when it is used, not
// when the panel was drawn). Pattern: us-016-callout-preview.test.ts.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo
// root). Red until the code (G2, 2026-12-15); the Typst contract is the one
// of rpgp-us-018-columns-convert.test.ts.
import {describe, expect, it} from 'vitest';
import {prepareNote, type PrepareDeps} from '../../src/plugin/prepare-note';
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

async function rig(source = SOURCE) {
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
    notes: {activePath: () => NOTE, read: async () => source},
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

  // #63, AC-8 amended (owner, 2026-12-15): the preview compiles once, so it
  // switches balancing off for every column section; its Typst differs from
  // the export's in that one line only (US-012 AC-10 otherwise).
  it('AC-8 (amended): the preview source is the export Typst with the one line that switches balancing off', async () => {
    const {deps} = await rig();
    const exported = await prepareNote(deps, NOTE);
    const prepared = await preparePreview(deps, NOTE, none);
    if (!exported.ok || !prepared.ok) throw new Error('prepared');
    const a = exported.typ.split('\n');
    const b = prepared.request.source.split('\n');
    expect(b).toHaveLength(a.length);
    const changed = a.flatMap((line, i) =>
      line === b[i] ? [] : [[line, b[i]]],
    );
    expect(changed).toEqual([
      ['#let o2t-columns-off = ()', '#let o2t-columns-off = auto'],
    ]);
  });

  it('AC-8, AC-9: without a column section the preview source is the export Typst unchanged', async () => {
    const {deps} = await rig(SOURCE.replace(' %% columns %%', ''));
    const exported = await prepareNote(deps, NOTE);
    const prepared = await preparePreview(deps, NOTE, none);
    if (!exported.ok || !prepared.ok) throw new Error('prepared');
    expect(prepared.request.source).not.toContain('o2t-columns');
    expect(prepared.request.source).toBe(exported.typ);
  });
});
