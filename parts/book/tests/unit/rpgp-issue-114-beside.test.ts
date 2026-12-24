// RPG Publisher #114, US-023 AC-2, AC-6 *Beside the centre*, AC-15:
// `marginalia: {beside: true}` in a preset note: what is read, what is refused
// with which text and line, and what the manual says of it. The pages are
// measured in integration/rpgp-issue-114-beside-pdf.test.ts. The three messages
// are written out here, never taken from the code (SCAR-023). Invented text
// only (SCAR-035).
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {formatPresetError, parsePreset} from '../../src/core/presets';
import {MSG, pageNote, PARTS} from '../support/rpgp-us-023';

const HANGING = {kind: 'marginalia', hanging: true};
const ROW = {kind: 'marginalia'};
const NUMBER = {kind: 'pageNumber'};

/** The error text of a preset whose `page:` group is `body`, or null when valid. */
function errorOf(body: string): string | null {
  const result = parsePreset(pageNote(body));
  return result.ok ? null : formatPresetError(result.error);
}

/** The items of the centre slot of the footer of a valid preset. */
function centreOf(body: string): unknown {
  const result = parsePreset(pageNote(body));
  expect(result.ok, `valid: ${body}`).toBe(true);
  return result.ok ? result.fields.page?.footer?.slots.centre : undefined;
}

describe('#114 US-023 AC-2, AC-6: what is read', () => {
  it.each([
    ['true', '{marginalia: {beside: true}}', HANGING],
    [
      'true with lines',
      '{marginalia: {lines: 3, beside: true}}',
      {...HANGING, lines: 3},
    ],
    ['false, as not written', '{marginalia: {beside: false}}', ROW],
    [
      'false with lines',
      '{marginalia: {beside: false, lines: 3}}',
      {...ROW, lines: 3},
    ],
    ['empty, as not written', '{marginalia: {beside: }}', ROW],
    ['not written (control)', 'marginalia', ROW],
  ])('AC-6: beside %s', (_, item, want) => {
    expect(centreOf(`footer:\n  centre: [pageNumber, ${item}]`)).toEqual([
      NUMBER,
      want,
    ]);
  });

  it('AC-6: `center` is the same slot, and the place in the list is kept as written', () => {
    expect(
      centreOf('footer:\n  center: [{marginalia: {beside: true}}, pageNumber]'),
    ).toEqual([HANGING, NUMBER]);
  });

  it('AC-6: a header takes it, and one beside row in each half is not "twice"', () => {
    const slot = 'centre: [pageNumber, {marginalia: {beside: true}}]';
    expect(errorOf(`header:\n  ${slot}\nfooter:\n  ${slot}`)).toBeNull();
  });

  it.each(PARTS)('AC-6: the centre slot of the part %s takes it', (part) => {
    const result = parsePreset(
      pageNote(
        `parts:\n  ${part}:\n    footer:\n      centre: [{marginalia: {beside: true}}]`,
      ),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields.page?.parts?.[part]?.footer?.centre).toEqual([
      HANGING,
    ]);
  });

  it('AC-6: a plain row and a beside row may stand in one slot', () => {
    expect(
      centreOf('footer:\n  centre: [marginalia, {marginalia: {beside: true}}]'),
    ).toEqual([ROW, HANGING]);
  });
});

describe('#114 US-023 AC-15: what is refused, with its line', () => {
  it.each([
    ['footer', 'left'],
    ['footer', 'right'],
    ['header', 'left'],
    ['header', 'right'],
  ])('AC-15: in %s.%s', (half, slot) => {
    expect(
      errorOf(
        `${half}:\n  ${slot}:\n    - marginalia:\n        beside: true\n    - pageNumber`,
      ),
    ).toContain(
      `page.${half}.${slot}[1].marginalia.beside can be used in the centre slot only (line 7)`,
    );
  });

  it('AC-15: in a side slot of a part', () => {
    expect(
      errorOf(
        'parts:\n  chapterOpening:\n    footer:\n      right: [{marginalia: {beside: true}}]',
      ),
    ).toContain(
      'page.parts.chapterOpening.footer.right[1].marginalia.beside can be used in the centre slot only (line 7)',
    );
  });

  it('AC-15: `beside: false` in a side slot is the same as not writing it', () => {
    expect(
      errorOf('footer:\n  right: [{marginalia: {beside: false}}]'),
    ).toBeNull();
  });

  it('AC-15: twice in one slot, at the second one', () => {
    expect(
      errorOf(
        'footer:\n  centre:\n    - marginalia:\n        beside: true\n    - pageNumber\n    - marginalia:\n        beside: true',
      ),
    ).toContain(
      'page.footer.centre[3].marginalia.beside is written twice in this slot; write it once (line 10)',
    );
  });

  it.each(['"yes"', '1', '"true"', '[true]', '{a: 1}'])(
    'AC-15: the value %s',
    (value) => {
      for (const slot of ['centre', 'right'])
        expect(
          errorOf(
            `footer:\n  ${slot}: [pageNumber, {marginalia: {beside: ${value}}}]`,
          ),
        ).toContain(
          `page.footer.${slot}[2].marginalia.beside must be true or false (line 5)`,
        );
    },
  );

  it('AC-15 control: another key of the group, and `beside` on a picture, are still refused as before', () => {
    expect(
      errorOf('footer:\n  centre: [{marginalia: {besides: true}}]'),
    ).toContain(MSG.notItem('page.footer.centre[1]'));
    expect(
      errorOf('footer:\n  centre: [{picture: {path: "a.png", beside: true}}]'),
    ).toContain(MSG.notItem('page.footer.centre[1]'));
    expect(
      errorOf('footer:\n  centre: [{marginalia: {beside: true, lines: 11}}]'),
    ).toContain(MSG.badLines('page.footer.centre[1].marginalia.lines'));
  });
});

describe('#114 US-023 AC-19: the manual', () => {
  const page = (name: string): string =>
    readFileSync(
      join(process.cwd(), '..', '..', 'manual', 'book', name),
      'utf8',
    );

  it('AC-19: page-layout.md shows the single-page built-in written out, as an example that is valid', () => {
    const text = page('page-layout.md');
    expect(text).not.toContain('slots cannot say that');
    const example = [...text.matchAll(/```yaml\n([\s\S]*?)```/g)]
      .map((m) => m[1]!)
      .find((b) => b.includes('beside: true'));
    expect(example, 'an example with beside').toBeDefined();
    const result = parsePreset(
      ['---', 'schemaVersion: 1', example!.trimEnd(), '---', ''].join('\n'),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields.page?.footer?.slots.centre).toEqual([NUMBER, HANGING]);
  });

  it.each([
    'marginalia.beside can be used in the centre slot only',
    'marginalia.beside is written twice in this slot; write it once',
    'marginalia.beside must be true or false',
  ])('AC-19: presets.md shows the message "%s"', (message) => {
    expect(page('presets.md').replace(/\s+/g, ' ')).toContain(message);
  });
});
