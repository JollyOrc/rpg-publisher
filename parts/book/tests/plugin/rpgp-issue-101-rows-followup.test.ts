// RPG Publisher US-021 (#49, #101, first step) AC-10 — G3 follow-up
// (2026-12-21) to rpgp-issue-101-rows.test.ts: F6 the rows with nothing set
// (the field is empty, the hint names the built-in, the Details table and the
// style panel's lookup give 2 and beside) and F7 the edges of the number row
// (10.01, `Infinity`, `NaN` are refused with the message of the preset and the
// saved value stays). Red until #101 is implemented; the controls (named so)
// pass today. The text of the hint is not in AC-10: the tests pin only that
// it names the built-in value (open point for the owner). Invented text only
// (SCAR-035).
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {detailRows} from '../../src/plugin/settings/details';
import {effectiveValue} from '../../src/core/presets/owner';
import {rowsRig} from '../support/book-rig';
import {resetFake, type FakeSetting} from '../support/fake-obsidian';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

beforeEach(() => resetFake());

const HEIGHT = 'Chapter picture height (lines)';
const POSITION = 'Chapter row position';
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

describe('RPG Publisher US-021 AC-10 (F6) the rows with nothing set', () => {
  it('AC-10 (F6): in the Defaults the height field is empty and its hint names the built-in 2; the position shows — and its hint names `beside`', async () => {
    const {row} = await rowsRig(null);
    const height = drawn(row, HEIGHT);
    expect(height.controls[0]?.value ?? '').toBe('');
    expect(height.desc).toMatch(/\b2\b/);
    const position = drawn(row, POSITION);
    expect(position.controls[0]?.value).toBe('');
    expect(position.desc).toMatch(/beside/i);
  });

  it('AC-10 (F6): in the style panel (a preset that sets neither key) the rows are not owned, are editable, and the value an export would use is 2 and beside', async () => {
    const {row} = await rowsRig({page: {folios: true}});
    for (const label of [HEIGHT, POSITION]) {
      expect(drawn(row, label).controls[0]?.disabled, label).not.toBe(true);
      expect(drawn(row, label).desc, label).not.toContain('Set by preset');
    }
    expect(
      effectiveValue({page: {folios: true}}, {}, [
        'page',
        'marginaliaPictureLines',
      ]),
    ).toBe(2);
    expect(
      effectiveValue({page: {folios: true}}, {}, ['page', 'marginaliaAlign']),
    ).toBe('beside');
  });

  it('AC-10 (F6): the Details table gives the used value of an unset row as the built-in (2, beside), for the preset and for the Defaults alike', () => {
    const find = (fields: unknown, defaults: unknown, label: string) =>
      detailRows(fields, defaults).find((r) => r.label === label);
    for (const [fields, defaults] of [
      [{}, {}],
      [{page: {folios: true}}, {page: {bleed: 3}}],
    ] as const) {
      expect(find(fields, defaults, HEIGHT)).toMatchObject({
        used: '2',
        source: 'built-in',
      });
      expect(find(fields, defaults, POSITION)).toMatchObject({
        used: 'beside',
        source: 'built-in',
      });
    }
  });
});

describe('RPG Publisher US-021 AC-10 (F7) the edges of the height row', () => {
  it.each(['10.01', 'Infinity', 'NaN', '0.99', '1e2'])(
    'AC-10 (F7): %s typed into the height is refused with the message of the preset, and the saved 3 stays',
    async (typed) => {
      const {row, settings} = await rowsRig(null);
      drawn(row, HEIGHT).controls[0]?.type('3');
      await vi.waitFor(() =>
        expect(pageOf(settings)).toMatchObject({marginaliaPictureLines: 3}),
      );
      drawn(row, HEIGHT).controls[0]?.type(typed);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(pageOf(settings), typed).toMatchObject({
        marginaliaPictureLines: 3,
      });
      expect(drawn(row, HEIGHT).desc, typed).toContain(
        'page.marginaliaPictureLines must be a number from 1 to 10',
      );
    },
  );

  it('AC-10 (F7): 10 and 9.99 typed are saved as numbers (the edges that are in)', async () => {
    const {row, settings} = await rowsRig(null);
    for (const typed of ['10', '9.99']) {
      drawn(row, HEIGHT).controls[0]?.type(typed);
      await vi.waitFor(() =>
        expect(pageOf(settings)).toMatchObject({
          marginaliaPictureLines: Number(typed),
        }),
      );
    }
  });
});
