// RPG Publisher US-021 (#49, #106) AC-11 — the settings row *Row alignment
// beside a picture* (a dropdown over `page.rowVerticalAlign`: Top, Centre,
// Bottom) in the Page numbers gear after *Chapter row position*: its label,
// path, kind and place, drawn in the Defaults and the style panel, saved to the
// Defaults, owned by a preset, empty with nothing set and its hint naming the
// built-in, refused with the message of the preset, shown in the Details
// table, and the preview that carries it (draw, change, use; SCAR-016,
// SCAR-037). The gear itself and the settings index are pinned in
// us-029-settings-tab, us-029-layout and (root) us-012-settings, changed for
// the new row. Red until #106 is implemented (G2, 2026-12-21); the controls
// (named so) pass today. Invented text only (SCAR-035).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {validateFields} from '../../src/core/presets';
import {preparePreview} from '../../src/plugin/preview/request';
import {resetDefaultField} from '../../src/plugin/settings/dialog';
import {detailRows} from '../../src/plugin/settings/details';
import {DEFAULT_ROWS} from '../../src/plugin/settings/rows';
import {
  NO_DOWNSAMPLE,
  RIG_NOTE,
  presetNote,
  previewRig,
  rowsRig,
} from '../support/book-rig';
import {
  modals,
  resetFake,
  type FakeEl,
  type FakeSetting,
} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const LABEL = 'Row alignment beside a picture';
const POSITION = 'Chapter row position';
const HEIGHT = 'Chapter picture height (lines)';
const MESSAGE = 'page.rowVerticalAlign must be "top", "center" or "bottom"';
/** The drawn row, or a failed expectation (not a thrown lookup error). */
const drawn = (row: (label: string) => FakeSetting, label: string) => {
  let found: FakeSetting | undefined;
  try {
    found = row(label);
  } catch {
    found = undefined;
  }
  expect(found, `the row ${label} is drawn`).toBeDefined();
  return found!;
};
const pageOf = (settings: {data: {defaults: unknown}}) =>
  (settings.data.defaults as {page?: Record<string, unknown>}).page;

describe('RPG Publisher US-021 AC-11 the row in the Defaults', () => {
  it('AC-11: the row has its label, path and kind, the dropdown the three values in order, and stands right after Chapter row position', () => {
    const row = DEFAULT_ROWS.find((r) => r.label === LABEL);
    expect(row).toMatchObject({
      path: ['page', 'rowVerticalAlign'],
      kind: 'dropdown',
      options: ['top', 'center', 'bottom'],
    });
    const labels = DEFAULT_ROWS.map((r) => r.label);
    expect(labels.indexOf(LABEL)).toBe(labels.indexOf(POSITION) + 1);
    expect(labels.indexOf(POSITION)).toBe(labels.indexOf(HEIGHT) + 1);
  });

  it('AC-11: the dropdown is empty with nothing set, offers —, Top, Centre and Bottom, and saves into the Defaults and back', async () => {
    const {row, settings} = await rowsRig(null);
    const select = drawn(row, LABEL).controls[0]!;
    expect(select.kind).toBe('dropdown');
    expect(select.options).toEqual(['', 'top', 'center', 'bottom']);
    expect(select.labels).toMatchObject({
      top: 'Top',
      center: 'Centre',
      bottom: 'Bottom',
    });
    expect(select.value).toBe('');
    const change = select.changed as (value: string) => Promise<void>;
    await change('top');
    expect(pageOf(settings)).toMatchObject({rowVerticalAlign: 'top'});
    await change('center');
    expect(pageOf(settings)).toMatchObject({rowVerticalAlign: 'center'});
    await change('');
    expect(pageOf(settings) ?? {}).not.toHaveProperty('rowVerticalAlign');
    expect(drawn(row, LABEL).buttons.map((b) => b.icon)).toEqual(['reset']);
  });

  it('AC-11: with nothing set the hint names the built-in and ends with a full stop, as the hints of #101 do', async () => {
    const {row} = await rowsRig(null);
    expect(drawn(row, LABEL).desc).toBe(
      "Built-in: bottom, the text at the picture's foot.",
    );
  });

  it('AC-11: in the style panel a preset’s value is shown, not editable, and names the preset', async () => {
    const {row} = await rowsRig({page: {rowVerticalAlign: 'center'}});
    expect(drawn(row, LABEL).controls[0]?.disabled).toBe(true);
    expect(drawn(row, LABEL).desc).toBe(
      'Set by preset "Book"; change it in the preset note',
    );
    expect(drawn(row, LABEL).buttons).toHaveLength(0);
    expect(drawn(row, LABEL).controls[0]?.value).toBe('center');
  });

  it('AC-11: the Defaults refuse a bad value with the message of the preset and no line', () => {
    for (const value of ['middle', 'baseline', 1, true, '']) {
      expect(validateFields({page: {rowVerticalAlign: value}})).toEqual({
        ok: false,
        error: {message: MESSAGE, line: null},
      });
    }
    expect(validateFields({page: {rowVerticalAlign: 'centre'}})).toMatchObject({
      ok: true,
    });
  });

  it('AC-11 (SCAR-016, F7): the row draws a reset icon whose question names the value chosen after the row was drawn (draw, change, use), and Reset removes it from the Defaults', async () => {
    const {row, settings} = await rowsRig(null);
    const drawnRow = drawn(row, LABEL);
    // Drawn with nothing set; the value is chosen afterwards through the row.
    expect(drawnRow.controls[0]?.value).toBe('');
    const select = drawnRow.controls[0]!;
    await (select.changed as (value: string) => Promise<void>)('top');
    expect(pageOf(settings)).toMatchObject({rowVerticalAlign: 'top'});
    const icon = drawnRow.buttons[0];
    expect(icon?.icon, 'the reset icon of the row').toBe('reset');
    const answered = icon!.clicked!();
    await vi.waitFor(() => expect(modals).toHaveLength(1));
    const modal = modals.at(-1) as unknown as {
      onOpen(): void;
      contentEl: FakeEl;
    };
    modal.onOpen();
    const texts = (el: FakeEl): string[] => [
      el.text,
      ...el.children.flatMap(texts),
    ];
    expect(texts(modal.contentEl)).toContain(
      'The value "top" is removed from the Defaults. Presets that do not set this field use the built-in value.',
    );
    modal.contentEl.children
      .at(-1)
      ?.children.find((b) => b.text === 'Reset')
      ?.click();
    await answered;
    await vi.waitFor(() =>
      expect(pageOf(settings) ?? {}).not.toHaveProperty('rowVerticalAlign'),
    );
  });

  it('AC-11 control (SCAR-016): resetDefaultField itself names the value read when the icon is clicked, not the one at draw time', async () => {
    const holder = {value: 'bottom'};
    const confirm = vi.fn(async () => true);
    const save = vi.fn(async () => true);
    holder.value = 'top';
    await resetDefaultField(
      {confirm, save},
      {label: LABEL, value: () => holder.value},
    );
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          'The value "top" is removed from the Defaults. Presets that do not set this field use the built-in value.',
        ],
      }),
    );
    expect(save).toHaveBeenCalledWith(undefined);
  });

  it('AC-11 control: the two rows of #101 are still drawn with their own labels and paths', () => {
    expect(DEFAULT_ROWS.find((r) => r.label === HEIGHT)).toMatchObject({
      path: ['page', 'marginaliaPictureLines'],
    });
    expect(DEFAULT_ROWS.find((r) => r.label === POSITION)).toMatchObject({
      path: ['page', 'marginaliaAlign'],
      options: ['beside', 'left', 'center', 'right'],
    });
  });
});

describe('RPG Publisher US-021 AC-11 the Details table', () => {
  const find = (fields: unknown, defaults: unknown) =>
    detailRows(fields, defaults).find((r) => r.label === LABEL);

  it('AC-11 (SCAR-016): drawn, edited, drawn again: built-in bottom, Defaults, preset', () => {
    expect(find({}, {})).toMatchObject({source: 'built-in'});
    expect(find({}, {})?.used).toMatch(/bottom/i);
    expect(find({}, {page: {rowVerticalAlign: 'top'}})).toMatchObject({
      source: 'Defaults',
    });
    expect(find({}, {page: {rowVerticalAlign: 'top'}})?.used).toMatch(/top/i);
    expect(
      find(
        {page: {rowVerticalAlign: 'center'}},
        {page: {rowVerticalAlign: 'top'}},
      ),
    ).toMatchObject({source: 'preset'});
  });

  it('AC-11: the row comes right after Chapter row position in the table', () => {
    const labels = detailRows({}, {}).map((r) => r.label);
    expect(labels.indexOf(LABEL)).toBe(labels.indexOf(POSITION) + 1);
  });
});

describe('RPG Publisher US-021 AC-11 the preview carries the preset’s value', () => {
  const SOURCE = `# Harbour\n\n%% chapter-marginalia: Watch ![](assets/map.png) %%\n\nText.\n`;
  const prepared = async (...lines: string[]) => {
    const {deps} = await previewRig(
      presetNote('page:', '  folios: true', ...lines),
      SOURCE,
    );
    const result = await preparePreview(deps, RIG_NOTE, NO_DOWNSAMPLE);
    if (!result.ok) throw new Error('prepared');
    return result.request.source;
  };

  it('AC-11: a changed alignment changes the preview source, `bottom` is the source of nothing set, and the marks do not change', async () => {
    const plain = await prepared();
    const top = await prepared('  rowVerticalAlign: top');
    const center = await prepared('  rowVerticalAlign: centre');
    const bottom = await prepared('  rowVerticalAlign: bottom');
    expect(top).not.toBe(plain);
    expect(center).not.toBe(plain);
    expect(center).not.toBe(top);
    expect(bottom).toBe(plain);
    const marks = (text: string) =>
      text
        .split('\n')
        .filter(
          (l) => l.includes('<o2t-marginalia>') && l.startsWith('#metadata'),
        );
    expect(marks(top)).toEqual(marks(plain));
    expect(marks(plain)).toHaveLength(1);
  });

  it('AC-11: a refused value stops the preview with the message of the preset (nothing is guessed)', async () => {
    const {deps} = await previewRig(
      presetNote('page:', '  folios: true', '  rowVerticalAlign: middle'),
      SOURCE,
    );
    const result = await preparePreview(deps, RIG_NOTE, NO_DOWNSAMPLE);
    expect(result.ok).toBe(false);
    // Not `JSON.stringify(result)`: it escapes the quotes of the message.
    expect(result.ok ? '' : result.error).toContain(MESSAGE);
  });
});
