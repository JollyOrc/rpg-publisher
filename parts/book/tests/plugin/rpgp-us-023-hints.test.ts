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
import {parsedFields, rowsRig} from '../support/book-rig';
import {slotBookCompiled} from '../support/rpgp-us-023';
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
/** The preset notes' `page:` lines, read by the real parser (SCAR-023). */
const preset = (...lines: string[]) => parsedFields('page:', ...lines);
const FOOTER = preset('  footer:', '    right: [pageNumber]');
const HEADER = preset('  header:', '    centre: [runningHeader]');
const BOTH = preset(
  '  footer:',
  '    right: [pageNumber]',
  '  header:',
  '    centre: [runningHeader]',
);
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
    async (label, fields, half) => {
      const plain = await rowsRig(parsedFields());
      const explicit = await rowsRig(structuredClone(fields));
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
    async (label, fields) => {
      const plain = await rowsRig(parsedFields());
      const other = await rowsRig(structuredClone(fields));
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
    const removed = await rowsRig(parsedFields());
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
    const plain = await rowsRig(parsedFields());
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

// #112 (G5 review of US-023): the sentence follows "explicit" as AC-1 defines
// it: the note has the half with at least one slot written (`none` and `[]`
// count); style keys only, or `{}`, do not. Every field below is what
// `parsePreset` makes of the note text (SCAR-023), never a hand-made shape.
const HALVES = [
  {half: 'footer', rows: ['Page numbers', 'Chapter row position']},
  {half: 'header', rows: ['Running header']},
] as const;
/** The `page:` lines of a half: what is written, and whether AC-1 calls it explicit. */
const WRITTEN: readonly [string, readonly string[], boolean][] = [
  ['only style keys', ['    size: 8', '    color: "#445566"'], false],
  ['only the font key', ['    font: heading'], false],
  ['an empty group `{}`', [' {}'], false],
  ['a slot with an item', ['    left: [pageNumber]'], true],
  ['a slot `none`', ['    right: none'], true],
  ['a slot `[]`', ['    centre: []'], true],
  ['the whole half `none`', [' none'], true],
  ['a slot and style keys', ['    right: [pageNumber]', '    size: 8'], true],
];

describe('RPG Publisher US-023 AC-1, AC-17 (#112) the hint follows an explicit half', () => {
  let checked = 0;
  it.each(WRITTEN)(
    'AC-17: %s: the second sentence is there only when AC-1 says explicit (footer rows, header row)',
    async (_name, lines, explicit) => {
      const plain = await rowsRig(parsedFields());
      for (const {half, rows} of HALVES) {
        const [first, ...rest] = lines;
        // `lines` hold the group's lines; ` {}` / ` none` continue the key line.
        const note = first?.startsWith('    ')
          ? [`  ${half}:`, ...lines]
          : [`  ${half}:${first}`, ...rest];
        const fields = parsedFields('page:', ...note);
        const rig = await rowsRig(fields);
        for (const label of rows) {
          const desc = rowOf(rig.row, label).desc ?? '';
          const before = rowOf(plain.row, label).desc ?? '';
          expect(desc, `${half}: ${label}`).toBe(
            explicit ? `${before} ${sentence(half)}` : before,
          );
          checked += 1;
        }
      }
    },
  );

  it('AC-17 (SCAR-023): the cases above checked every row of both halves each time', () => {
    expect(checked).toBe(WRITTEN.length * 3);
  });

  it('AC-17: the parser makes the shapes this test relies on (style only has no slot; `none` and `[]` have a slot)', () => {
    const page = (lines: string[]) =>
      (parsedFields('page:', ...lines).page ?? {}) as Record<string, unknown>;
    expect(page(['  footer:', '    size: 8'])).toEqual({
      footer: {slots: {}, style: {size: 8}},
    });
    expect(page(['  footer: {}'])).toEqual({});
    expect(page(['  footer:', '    right: none'])).toEqual({
      footer: {slots: {right: []}},
    });
  });

  it('AC-1, AC-4, AC-17: with only style keys in the footer the old key still rules: `folios: true` prints the number at the written size, and the Page numbers hint has no second sentence', async () => {
    const body = 'folios: true\nfooter:\n  size: 8';
    const {pages} = await slotBookCompiled(body, {n: 3});
    expect(
      pages[1]!.footerRuns.map((r) => [r.text.trim(), r.size]),
      'the page number is printed at 8 pt',
    ).toContainEqual(['2', 8]);
    const rig = await rowsRig(
      parsedFields('page:', '  folios: true', '  footer:', '    size: 8'),
    );
    expect(rowOf(rig.row, 'Page numbers').desc ?? '').not.toContain('Not used');
  }, 60_000);
});
