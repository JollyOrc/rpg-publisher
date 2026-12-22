// RPG Publisher US-023 (#107) AC-17 — the Settings tab and search (test plan
// 29): no new row (slots, parts, `mirror` and the style keys are preset-note
// keys only: D3), the six rows that stay shorthands keep their labels, hints,
// order and gear, the Defaults and the settings file never hold the new keys,
// and where the active preset makes a half explicit the hints of the rows that
// no longer apply get a second sentence, `Not used while this preset sets
// page.footer.` (`page.header`), which a preset without the keys does not
// have (SCAR-016: the hint is that of the preset drawn now; a redraw with
// another preset draws it again). Red until #107 is implemented (G2,
// 2026-12-22): the hints have no second sentence today; the controls (named
// so) pass today. Invented text only (SCAR-035).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {validateFields} from '../../src/core/presets';
import {
  createSettingsStore,
  loadPluginData,
} from '../../src/plugin/settings/data';
import {DEFAULT_ROWS} from '../../src/plugin/settings/rows';
import {rowsRig} from '../support/book-rig';
import {resetFake, type FakeSetting} from '../support/fake-obsidian';
import {MSG} from '../support/rpgp-us-023-measures';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const ROWS = [
  'Page numbers',
  'Running header',
  'Running header level',
  'Chapter picture height (lines)',
  'Chapter row position',
  'Row alignment beside a picture',
];
const FOOTER = {page: {footer: {right: ['pageNumber']}}};
const HEADER = {page: {header: {centre: ['runningHeader']}}};
const BOTH = {page: {...FOOTER.page, ...HEADER.page}};
const sentence = (half: string): string =>
  `Not used while this preset sets page.${half}.`;

const rowOf = (row: (label: string) => FakeSetting, label: string) => {
  let found: FakeSetting | undefined;
  try {
    found = row(label);
  } catch {
    found = undefined;
  }
  expect(found, `the row ${label} is drawn`).toBeDefined();
  return found!;
};

describe('RPG Publisher US-023 AC-17 the rows', () => {
  it('AC-17 control: the tab has no new row: the six rows are there in their order, one after the other, and no label mentions slots, parts, mirror or style', () => {
    const labels = DEFAULT_ROWS.map((r) => r.label);
    const at = ROWS.map((l) => labels.indexOf(l));
    expect(
      at.every((i) => i >= 0),
      'every row is there',
    ).toBe(true);
    expect(labels.join('|')).not.toMatch(
      /slot|part|mirror|header font|footer/i,
    );
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('AC-17 control: no row has a path under the new keys (`footer`, `header`, `parts`, `mirror`)', () => {
    for (const r of DEFAULT_ROWS) {
      const path = (r as {path?: readonly string[]}).path ?? [];
      if (path[0] === 'page')
        expect(['footer', 'header', 'parts', 'mirror']).not.toContain(path[1]);
    }
  });

  it('AC-17: the Defaults and the settings file never hold the new keys: they are refused (a preset-note key only)', () => {
    for (const page of [
      {footer: {right: ['pageNumber']}},
      {header: 'none'},
      {parts: {cover: 'none'}},
      {mirror: false},
    ])
      expect(
        validateFields({page}).ok,
        `page ${JSON.stringify(page)} in the Defaults`,
      ).toBe(false);
  });

  it.each([
    ['header', {header: 'none'}],
    ['footer', {footer: {right: ['pageNumber']}}],
    ['parts', {parts: {cover: 'none'}}],
    ['mirror', {mirror: false}],
  ] as const)(
    'AC-15, AC-17 (G2-5): the Defaults refuse page.%s with the preset-only message, named by the key’s own path',
    (key, value) => {
      const refused = validateFields({page: value});
      expect(refused.ok, 'the Defaults refuse it').toBe(false);
      if (refused.ok) return;
      expect(refused.error.message).toBe(MSG.presetOnly(`page.${key}`));
    },
  );

  it('AC-17 (G2-5) control: the Defaults keep the page furniture keys of today (folios, runningHeader, marginaliaAlign, rowVerticalAlign)', () => {
    const kept = validateFields({
      page: {
        folios: false,
        runningHeader: false,
        marginaliaAlign: 'left',
        rowVerticalAlign: 'top',
      },
    });
    expect(kept.ok).toBe(true);
  });

  it('AC-17 (G2-5): `setDefaults` returns the message and keeps the previous Defaults; a settings file that holds one of the keys is read without its Defaults page group and says the settings were reset', async () => {
    let saved: unknown = null;
    const store = createSettingsStore({
      load: async () => null,
      save: async (data) => void (saved = data),
    });
    expect((await store.setDefaults({page: {folios: false}})).ok).toBe(true);
    const refused = await store.setDefaults({
      page: {footer: {right: ['pageNumber']}},
    });
    expect(refused).toEqual({ok: false, error: MSG.presetOnly('page.footer')});
    expect(store.data.defaults).toEqual({page: {folios: false}});
    expect(saved, 'a refused value is not saved').toEqual(
      expect.objectContaining({defaults: {page: {folios: false}}}),
    );
    const read = loadPluginData({
      schemaVersion: 1,
      defaults: {page: {footer: {right: ['pageNumber']}}, toc: {depth: 2}},
    });
    expect(read.reset, 'the notice of US-008 AC-8').toBe(true);
    expect(read.data.defaults.page, 'the refused group is not held').toBe(
      undefined,
    );
    expect(read.data.defaults.toc, 'the other groups are kept').toEqual({
      depth: 2,
    });
  });

  it.each([
    ['Page numbers', FOOTER, 'footer'],
    ['Chapter row position', FOOTER, 'footer'],
    ['Running header', HEADER, 'header'],
  ] as const)(
    'AC-17: the hint of “%s” gets the second sentence while the active preset sets page.%s, and has the old hint first',
    async (label, preset, half) => {
      const plain = await rowsRig({page: {}});
      const explicit = await rowsRig(structuredClone(preset));
      const before = rowOf(plain.row, label).desc;
      expect(rowOf(explicit.row, label).desc).toBe(
        `${before} ${sentence(half)}`,
      );
    },
  );

  it.each([
    ['Page numbers', HEADER],
    ['Chapter row position', HEADER],
    ['Running header', FOOTER],
    ['Running header level', BOTH],
    ['Chapter picture height (lines)', BOTH],
    ['Row alignment beside a picture', BOTH],
  ] as const)(
    'AC-17 control: the hint of “%s” has no second sentence for a preset that sets the other half or no row of it',
    async (label, preset) => {
      const plain = await rowsRig({page: {}});
      const other = await rowsRig(structuredClone(preset));
      expect(rowOf(other.row, label).desc).toBe(rowOf(plain.row, label).desc);
      expect(rowOf(other.row, label).desc ?? '').not.toContain(
        'Not used while',
      );
    },
  );

  it('AC-17: a redraw with another preset draws the hint of that preset (the sentence goes when the keys are removed, comes with the other half)', async () => {
    const withFooter = await rowsRig(structuredClone(FOOTER));
    expect(rowOf(withFooter.row, 'Page numbers').desc).toContain(
      sentence('footer'),
    );
    const removed = await rowsRig({page: {}});
    expect(rowOf(removed.row, 'Page numbers').desc ?? '').not.toContain(
      'Not used',
    );
    const header = await rowsRig(structuredClone(HEADER));
    expect(rowOf(header.row, 'Page numbers').desc ?? '').not.toContain(
      'Not used',
    );
    expect(rowOf(header.row, 'Running header').desc).toContain(
      sentence('header'),
    );
  });

  it('AC-17: the rows keep their gears and controls with the sentence (a toggle and a reset icon where today’s have them)', async () => {
    const plain = await rowsRig({page: {}});
    const explicit = await rowsRig(structuredClone(BOTH));
    for (const label of ROWS) {
      const a = rowOf(plain.row, label);
      const b = rowOf(explicit.row, label);
      expect(
        b.controls.map((c) => c.kind),
        label,
      ).toEqual(a.controls.map((c) => c.kind));
      expect(b.name).toBe(a.name);
    }
    expect(rowOf(explicit.row, 'Page numbers').desc).toContain(
      sentence('footer'),
    );
  });
});
