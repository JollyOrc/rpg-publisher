// RPG Publisher US-021 (#49, #101, first step) AC-10 — the two settings rows
// under Page numbers: *Chapter picture height (lines)* (a number row over
// `page.marginaliaPictureLines`) and *Chapter row position* (a dropdown over
// `page.marginaliaAlign`: Beside the page number, Left, Centre, Right): their
// labels, paths, kinds and order, drawn in the Defaults and the style panel,
// saved to the Defaults, owned by a preset, refused with the message of the
// preset, shown in the Details table, and the preview that carries them
// (draw, change, use; SCAR-016, SCAR-037). Red until #101 is implemented (G2,
// 2026-12-21); the controls pass today. Invented text only (SCAR-035).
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
import {resetFake, type FakeSetting} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const HEIGHT = 'Chapter picture height (lines)';
const POSITION = 'Chapter row position';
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

describe('RPG Publisher US-021 AC-10 the rows in the Defaults', () => {
  it('AC-10: the two rows have their labels, paths and kinds, and the dropdown the four values in order', () => {
    const height = DEFAULT_ROWS.find((r) => r.label === HEIGHT);
    const position = DEFAULT_ROWS.find((r) => r.label === POSITION);
    expect(height).toMatchObject({
      path: ['page', 'marginaliaPictureLines'],
      kind: 'number',
    });
    expect(position).toMatchObject({
      path: ['page', 'marginaliaAlign'],
      kind: 'dropdown',
      options: ['beside', 'left', 'center', 'right'],
    });
  });

  it('AC-10: the height is a text field like the other number rows; a number typed is saved as a number, fractions too', async () => {
    const {row, settings} = await rowsRig(null);
    expect(drawn(row, HEIGHT).controls[0]?.kind).toBe(
      drawn(row, 'Running header level').controls[0]?.kind,
    );
    drawn(row, HEIGHT).controls[0]?.type('1.5');
    await vi.waitFor(() =>
      expect(pageOf(settings)).toMatchObject({marginaliaPictureLines: 1.5}),
    );
    drawn(row, HEIGHT).controls[0]?.type('');
    await vi.waitFor(() =>
      expect(pageOf(settings) ?? {}).not.toHaveProperty(
        'marginaliaPictureLines',
      ),
    );
  });

  it('AC-10: a refused height (0, 11, text) is refused with the message of the preset, and the saved value stays', async () => {
    const {row, settings} = await rowsRig(null);
    drawn(row, HEIGHT).controls[0]?.type('3');
    await vi.waitFor(() =>
      expect(pageOf(settings)).toMatchObject({marginaliaPictureLines: 3}),
    );
    for (const typed of ['0', '11', 'big']) {
      drawn(row, HEIGHT).controls[0]?.type(typed);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(pageOf(settings), typed).toMatchObject({
        marginaliaPictureLines: 3,
      });
      expect(drawn(row, HEIGHT).desc, typed).toContain(
        'page.marginaliaPictureLines must be a number from 1 to 10',
      );
    }
  });

  it('AC-10: the position is a dropdown with — and the four choices, showing Beside the page number, Left, Centre and Right', async () => {
    const {row, settings} = await rowsRig(null);
    const select = drawn(row, POSITION).controls[0]!;
    expect(select.kind).toBe('dropdown');
    expect(select.options).toEqual(['', 'beside', 'left', 'center', 'right']);
    expect(select.labels).toMatchObject({
      beside: 'Beside the page number',
      left: 'Left',
      center: 'Centre',
      right: 'Right',
    });
    expect(select.value).toBe('');
    const change = select.changed as (value: string) => Promise<void>;
    await change('right');
    expect(pageOf(settings)).toMatchObject({marginaliaAlign: 'right'});
    await change('');
    expect(pageOf(settings) ?? {}).not.toHaveProperty('marginaliaAlign');
    expect(drawn(row, POSITION).buttons.map((b) => b.icon)).toEqual(['reset']);
  });

  it('AC-10: in the style panel a preset’s values are shown, not editable, and name the preset', async () => {
    const {row} = await rowsRig({
      page: {marginaliaPictureLines: 3, marginaliaAlign: 'left'},
    });
    for (const label of [HEIGHT, POSITION]) {
      expect(drawn(row, label).controls[0]?.disabled, label).toBe(true);
      expect(drawn(row, label).desc, label).toBe(
        'Set by preset "Book"; change it in the preset note',
      );
      expect(drawn(row, label).buttons, label).toHaveLength(0);
    }
    expect(drawn(row, HEIGHT).controls[0]?.value).toBe('3');
    expect(drawn(row, POSITION).controls[0]?.value).toBe('left');
  });

  it('AC-10: the Defaults refuse a bad value with the message of the preset and no line', () => {
    expect(validateFields({page: {marginaliaPictureLines: 0}})).toEqual({
      ok: false,
      error: {
        message: 'page.marginaliaPictureLines must be a number from 1 to 10',
        line: null,
      },
    });
    expect(validateFields({page: {marginaliaAlign: 'middle'}})).toEqual({
      ok: false,
      error: {
        message:
          'page.marginaliaAlign must be "beside", "left", "center" or "right"',
        line: null,
      },
    });
  });

  it('AC-10: the reset question names the height typed after the row was drawn (draw, change, use)', async () => {
    const holder = {value: '2'};
    const confirm = vi.fn(async () => true);
    const save = vi.fn(async () => true);
    holder.value = '4';
    await resetDefaultField(
      {confirm, save},
      {label: HEIGHT, value: () => holder.value},
    );
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        lines: [
          'The value "4" is removed from the Defaults. Presets that do not set this field use the built-in value.',
        ],
      }),
    );
    expect(save).toHaveBeenCalledWith(undefined);
  });
});

describe('RPG Publisher US-021 AC-10 the Details table', () => {
  const find = (fields: unknown, defaults: unknown, label: string) =>
    detailRows(fields, defaults).find((r) => r.label === label);

  it('AC-10 (SCAR-016): drawn, edited, drawn again: built-in, Defaults, preset', () => {
    expect(find({}, {}, HEIGHT)).toMatchObject({used: '2', source: 'built-in'});
    expect(find({}, {page: {marginaliaPictureLines: 3}}, HEIGHT)).toMatchObject(
      {used: '3', source: 'Defaults'},
    );
    expect(
      find(
        {page: {marginaliaPictureLines: 4}},
        {page: {marginaliaPictureLines: 3}},
        HEIGHT,
      ),
    ).toMatchObject({own: '4', used: '4', source: 'preset'});
    expect(find({}, {}, POSITION)).toMatchObject({source: 'built-in'});
    expect(find({}, {}, POSITION)?.used).toMatch(/beside/i);
    expect(find({page: {marginaliaAlign: 'left'}}, {}, POSITION)).toMatchObject(
      {source: 'preset'},
    );
  });
});

describe('RPG Publisher US-021 AC-10 the preview carries the preset’s values', () => {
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

  it('AC-10: a changed height and position change the preview source, and nothing else about the marks', async () => {
    const plain = await prepared();
    const set = await prepared(
      '  marginaliaPictureLines: 3',
      '  marginaliaAlign: right',
    );
    const again = await prepared(
      '  marginaliaPictureLines: 2',
      '  marginaliaAlign: beside',
    );
    expect(set).not.toBe(plain);
    expect(again).toBe(plain);
    const marks = (text: string) =>
      text
        .split('\n')
        .filter(
          (l) => l.includes('<o2t-marginalia>') && l.startsWith('#metadata'),
        );
    expect(marks(set)).toEqual(marks(plain));
    expect(marks(plain)).toHaveLength(1);
  });
});
