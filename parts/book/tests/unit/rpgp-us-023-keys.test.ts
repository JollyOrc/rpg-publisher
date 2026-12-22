// RPG Publisher US-023 (#107) AC-1, AC-2, AC-4, AC-5, AC-12, AC-15 — the keys
// of the story in a preset note, the unit side (test plan 1 to 3): what is
// read (the slots, the five item kinds, `page.mirror`, the style keys, the
// eleven parts), every message of AC-15 with its line for each named input, the
// Defaults that ignore the new keys, the old keys that stay shorthands (chain,
// the explicit half, `PAGE_FURNITURE_CONFLICT`). The pages are measured in
// integration/rpgp-us-023-*-pdf.test.ts. Red until #107 is implemented (G2,
// 2026-12-22): the new keys are ignored today, so a "read" check fails on the
// value missing from the parsed fields and a "refused" check on a preset that
// is still valid. The controls (named so) pass today and after.
//
// What the tests assume and what they do not: they read the parsed fields as
// text (`JSON.stringify`) for "the key was kept", never by a field name the
// story does not give (SCAR-023: the model is the implementation's); the
// conflict warning is read from `effectiveSettings(...).warnings` as `{code,
// line, message}` like the settings warnings of #101 and #106 (the owner's
// reading of the interface at G2; the whole text with the preset's name is
// read in the routes test). Invented text only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {
  BUILTIN_DEFAULTS,
  effectiveSettings,
  formatPresetError,
  parsePreset,
  validateFields,
} from '../../src/core/presets';
import {MSG, note, pageNote, PARTS} from '../support/rpgp-us-023';

/** The error text of a preset whose `page:` group is `body`, or null when valid. */
function errorOf(body: string): string | null {
  const result = parsePreset(pageNote(body));
  return result.ok ? null : formatPresetError(result.error);
}
/** The line of the preset note of the first body line that holds `needle`. */
function lineOf(body: string, needle: string): number {
  const lines = body.split('\n').filter((l) => l.trim() !== '');
  const at = lines.findIndex((l) => l.includes(needle));
  if (at < 0) throw new Error(`no line with ${needle}`);
  return at + 4;
}
/** The parsed fields of a valid preset, as text. */
function kept(body: string): string {
  const result = parsePreset(pageNote(body));
  expect(result.ok, `valid: ${body}`).toBe(true);
  return result.ok ? JSON.stringify(result.fields) : '';
}

describe('US-023 AC-1, AC-2, AC-5, AC-12: what is read', () => {
  it.each([
    [
      'E1 as slots',
      'header:\n  centre: [runningHeader]\nfooter:\n  right: [marginalia, pageNumber]',
      ['runningHeader', 'marginalia', 'pageNumber'],
    ],
    [
      'the three slots of a header',
      'header:\n  left: [{text: "Lantern Coast"}]\n  centre: [runningHeader]\n  right: [pageNumber]',
      ['Lantern Coast', 'runningHeader', 'pageNumber'],
    ],
    [
      'none, [] and a slot not written',
      'footer:\n  left: none\n  right: []\n  centre: [pageNumber]',
      ['pageNumber'],
    ],
    [
      'text, with the characters of AC-2',
      'footer:\n  left: [{text: "Lantern Coast ◆"}, {text: ""}]',
      ['Lantern Coast ◆'],
    ],
    [
      'picture without and with lines (1, 1.5, 10)',
      'header:\n  left: [{picture: {path: "Layout/Icons/lantern.png"}}]\n  centre: [{picture: {path: "a.JPG", lines: 1.5}}]\n  right: [{picture: {path: "b.svg", lines: 10}}]',
      ['Layout/Icons/lantern.png', 'a.JPG', 'b.svg', '1.5', '10'],
    ],
    [
      'marginalia bare and with lines',
      'footer:\n  left: [marginalia]\n  right: [{marginalia: {lines: 3}}]',
      ['marginalia', '3'],
    ],
    [
      'the style keys, with `colour` for `color`',
      'header:\n  left: [pageNumber]\n  font: heading\n  size: 14\n  colour: "#aabbcc"',
      ['heading', '14', '#aabbcc'],
    ],
    ['page.mirror false', 'mirror: false', ['"mirror":false']],
    ['page.mirror true', 'mirror: true', ['"mirror":true']],
    [
      'a part and a half and a slot with none',
      'parts:\n  cover: none\n  glossary:\n    header: none\n    footer:\n      right: none\n      centre: [pageNumber]',
      ['cover', 'glossary', 'pageNumber'],
    ],
  ])(
    'AC-1, AC-2, AC-5, AC-12: %s is kept (it is valid and its values are in the parsed fields)',
    (_, body, needles) => {
      const text = kept(body);
      for (const needle of needles) expect(text).toContain(needle);
    },
  );

  it.each(PARTS)('AC-12: the part name %s is read', (name) => {
    const text = kept(
      `parts:\n  ${name}:\n    footer:\n      centre: [{text: "Distinct ${name}"}]`,
    );
    expect(text).toContain(name);
    expect(text).toContain(`Distinct ${name}`);
  });

  it('AC-1: `center` is accepted as the same name as `centre`, and `colour` as `color`', () => {
    const a = parsePreset(
      pageNote('footer:\n  centre: [pageNumber]\n  colour: "#112233"'),
    );
    const b = parsePreset(
      pageNote('footer:\n  center: [pageNumber]\n  color: "#112233"'),
    );
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(JSON.stringify(a.fields)).toBe(JSON.stringify(b.fields));
    expect(JSON.stringify(a.fields)).toContain('pageNumber');
    const settings = (p: typeof a) => {
      const r = effectiveSettings(p, {}, () => false);
      return r.ok ? JSON.stringify(r.settings.pageFurniture) : 'invalid';
    };
    expect(settings(a)).toBe(settings(b));
    expect(settings(a)).toContain('pageNumber');
  });

  it('AC-1 control: the first line of every key is known (the lines of AC-15 come from it)', () => {
    const result = parsePreset(
      pageNote('footer:\n  right: [pageNumber]\nmirror: false'),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines['page.footer']).toBe(4);
    expect(result.lines['page.mirror']).toBe(6);
  });

  it('AC-1 control: a preset that sets none of the new keys gives today’s effective settings, with the old keys in `pageFurniture`', () => {
    const parsed = parsePreset(note('page:', '  runningHeaderLevel: 3'));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const result = effectiveSettings(parsed, {}, () => false);
    expect(result.ok && result.settings.pageFurniture).toMatchObject({
      folios: true,
      runningHeader: true,
      runningHeaderLevel: 3,
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
      rowVerticalAlign: 'bottom',
    });
    expect(result.ok && result.warnings).toEqual([]);
  });

  it('AC-1 control: the built-in values of the old keys are the shorthands’ today (AC-4)', () => {
    expect(BUILTIN_DEFAULTS.page).toMatchObject({
      folios: true,
      runningHeader: true,
      runningHeaderLevel: 2,
      marginaliaPictureLines: 2,
      marginaliaAlign: 'beside',
      rowVerticalAlign: 'bottom',
    });
  });

  it('AC-1, AC-17 (G2-5): the Defaults refuse the new keys with the preset-only message, the first in the order of the fields; the old key beside them is still a Defaults key (control)', () => {
    const result = validateFields({
      page: {
        header: {left: [{text: 'Lantern Coast'}]},
        footer: {right: ['pageNumber']},
        mirror: false,
        parts: {cover: 'none'},
        folios: false,
      },
    });
    expect(result.ok, 'refused').toBe(false);
    if (!result.ok)
      expect(result.error.message).toBe(MSG.presetOnly('page.header'));
    const old = validateFields({page: {folios: false}});
    expect(old.ok, 'the old key is a Defaults key').toBe(true);
    if (old.ok) expect(old.fields.page).toMatchObject({folios: false});
  });
});

describe('US-023 AC-15: what is refused, with its message and line', () => {
  const FOOT = 'footer:\n  right: ';

  it.each([
    [
      'a bare word that is not an item',
      `${FOOT}[pagenumber]`,
      'page.footer.right[1]',
      5,
    ],
    [
      'a group with another key',
      `${FOOT}[{page: 1}]`,
      'page.footer.right[1]',
      5,
    ],
    [
      'a group with two item keys',
      `${FOOT}[{text: "a", picture: {path: "a.png"}}]`,
      'page.footer.right[1]',
      5,
    ],
    [
      'a text group with another key',
      `${FOOT}[{text: "a", font: "body"}]`,
      'page.footer.right[1]',
      5,
    ],
    ['a number', `${FOOT}[5]`, 'page.footer.right[1]', 5],
    [
      'the second item',
      `${FOOT}[pageNumber, PageNumber]`,
      'page.footer.right[2]',
      5,
    ],
    [
      'the second item of a block list, at its own line',
      'footer:\n  right:\n    - pageNumber\n    - pagenumber',
      'page.footer.right[2]',
      7,
    ],
    [
      'the same in a header',
      'header:\n  left: [{page: 1}]',
      'page.header.left[1]',
      5,
    ],
  ])('AC-15: %s', (_, body, path, line) => {
    expect(errorOf(body)).toBe(`${MSG.notItem(path)} (line ${line})`);
  });

  it.each([
    [
      'page.header.middle',
      'header:\n  middle: [runningHeader]',
      MSG.notSlot('page.header.middle'),
      5,
    ],
    [
      'page.footer.middle',
      'footer:\n  middle: [pageNumber]',
      MSG.notSlot('page.footer.middle'),
      5,
    ],
    [
      'a typo in a style key',
      'footer:\n  siez: 9',
      MSG.notSlot('page.footer.siez'),
      5,
    ],
    [
      'a slot that is a number',
      'footer:\n  left: 5',
      MSG.slotType('page.footer.left'),
      5,
    ],
    [
      'a slot that is other text than none',
      'footer:\n  left: "pageNumber"',
      MSG.slotType('page.footer.left'),
      5,
    ],
    [
      'a slot that is a group',
      'footer:\n  left: {text: "a"}',
      MSG.slotType('page.footer.left'),
      5,
    ],
    ['a header that is a number', 'header: 5', MSG.halfType('page.header'), 4],
    [
      'a footer that is a list',
      'footer: [pageNumber]',
      MSG.halfType('page.footer'),
      4,
    ],
    [
      'a footer that is other text than none',
      'footer: "page"',
      MSG.halfType('page.footer'),
      4,
    ],
  ])('AC-15: %s', (_, body, message, line) => {
    expect(errorOf(body)).toBe(`${message} (line ${line})`);
  });

  it.each([
    [
      'page.parts.frontcover',
      'parts:\n  frontcover: none',
      MSG.notPart('page.parts.frontcover'),
      5,
    ],
    [
      'a part that is a number',
      'parts:\n  cover: 5',
      MSG.partType('page.parts.cover'),
      5,
    ],
    [
      'a part that is a list',
      'parts:\n  cover: [pageNumber]',
      MSG.partType('page.parts.cover'),
      5,
    ],
    [
      'page.parts.cover.top',
      'parts:\n  cover:\n    top: none',
      MSG.notHalf('page.parts.cover.top'),
      6,
    ],
    [
      'a half of a part that is a number',
      'parts:\n  cover:\n    header: 5',
      MSG.halfType('page.parts.cover.header'),
      6,
    ],
    [
      'a slot of a part that is not one',
      'parts:\n  addedBlank:\n    footer:\n      middle: []',
      MSG.notSlot('page.parts.addedBlank.footer.middle'),
      7,
    ],
    [
      'an item of a part that is not one',
      'parts:\n  glossary:\n    header:\n      centre: [runningheader]',
      MSG.notItem('page.parts.glossary.header.centre[1]'),
      7,
    ],
  ])('AC-15: %s', (_, body, message, line) => {
    expect(errorOf(body)).toBe(`${message} (line ${line})`);
  });

  it.each([
    ['"rune.bmp"', '"rune.bmp"'],
    ['a folder', '"Layout/Icons"'],
    ['an empty path', '""'],
    ['a number', '5'],
    ['a list', '[a.png]'],
    ['an extension that is not an image', '"notes.md"'],
  ])('AC-15: the picture path %s is refused', (_, path) => {
    const path_ = 'page.footer.left[1].picture.path';
    expect(
      errorOf(`${FOOT.replace('right', 'left')}[{picture: {path: ${path}}}]`),
    ).toBe(`${MSG.badPath(path_)} (line 5)`);
  });

  it('AC-15: a picture with no `path` is refused the same way', () => {
    expect(errorOf('footer:\n  left: [{picture: {lines: 2}}]')).toBe(
      `${MSG.badPath('page.footer.left[1].picture.path')} (line 5)`,
    );
  });

  it('AC-15: the picture path of a block list is refused at the line of `path`', () => {
    const body =
      'footer:\n  left:\n    - picture:\n        path: "rune.bmp"\n        lines: 2';
    expect(errorOf(body)).toBe(
      `${MSG.badPath('page.footer.left[1].picture.path')} (line ${lineOf(body, 'path:')})`,
    );
  });

  it.each(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'PNG', 'Svg'])(
    'AC-15: the extension .%s is a picture path (any case): it is accepted and kept',
    (extension) => {
      const path = `Layout/rune.${extension}`;
      expect(kept(`footer:\n  left: [{picture: {path: "${path}"}}]`)).toContain(
        path,
      );
    },
  );

  it.each([
    ['0', '0'],
    ['0.5', '0.5'],
    ['11', '11'],
    ['10.01', '10.01'],
    ['.nan', '.nan'],
    ['.inf', '.inf'],
    ['"big"', '"big"'],
    ['true', 'true'],
    ['a quoted "2"', '"2"'],
  ])(
    'AC-15: `lines: %s` is refused, for a picture and for the marginalia item',
    (_, value) => {
      expect(
        errorOf(
          `footer:\n  left: [{picture: {path: "a.png", lines: ${value}}}]`,
        ),
      ).toBe(`${MSG.badLines('page.footer.left[1].picture.lines')} (line 5)`);
      expect(
        errorOf(`footer:\n  left: [{marginalia: {lines: ${value}}}]`),
      ).toBe(
        `${MSG.badLines('page.footer.left[1].marginalia.lines')} (line 5)`,
      );
    },
  );

  it.each(['1', '1.5', '10'])(
    'AC-15: `lines: %s` is accepted, and kept',
    (value) => {
      expect(
        kept(`footer:\n  left: [{picture: {path: "a.png", lines: ${value}}}]`),
      ).toContain(value);
      expect(
        kept(`footer:\n  left: [{marginalia: {lines: ${value}}}]`),
      ).toContain(value);
    },
  );

  it.each([
    ['a number', '5'],
    ['true', 'true'],
    ['a list', '[a]'],
  ])(
    'AC-15: `text` that is %s is refused; an empty text is accepted',
    (_, value) => {
      expect(errorOf(`footer:\n  left: [{text: ${value}}]`)).toBe(
        `${MSG.badText('page.footer.left[1].text')} (line 5)`,
      );
      expect(errorOf('footer:\n  left: [{text: ""}]')).toBeNull();
    },
  );

  it.each(['"yes"', '1', 'maybe', '[true]'])(
    'AC-15: `mirror: %s` is refused',
    (value) => {
      expect(errorOf(`mirror: ${value}`)).toBe(`${MSG.mirror} (line 4)`);
    },
  );

  it.each(['header', 'footer'] as const)(
    'AC-15: the style keys of the %s: font, size and color',
    (half) => {
      const at = (key: string, value: string) =>
        errorOf(`${half}:\n  left: [pageNumber]\n  ${key}: ${value}`);
      for (const value of ['"serif"', '1', 'true'])
        expect(at('font', value)).toBe(`${MSG.font(half)} (line 6)`);
      for (const value of ['0', '200.5', '"big"', '-1', '.nan', '.inf', 'true'])
        expect(at('size', value)).toBe(`${MSG.size(half)} (line 6)`);
      for (const value of ['red', '"#fff"', '"#12345g"', '"aabbcc"', '5'])
        expect(at('color', value)).toBe(`${MSG.color(half)} (line 6)`);
      for (const value of ['red', '"#fff"'])
        expect(at('colour', value)).toBe(`${MSG.color(half)} (line 6)`);
      // Accepted: the four roles, 0.5 and 200 pt, a six-digit colour.
      for (const value of ['body', 'heading', 'caption', 'code'])
        expect(at('font', value)).toBeNull();
      for (const value of ['0.5', '9', '200'])
        expect(at('size', value)).toBeNull();
      expect(at('color', '"#aabbcc"')).toBeNull();
      expect(at('colour', '"#AABBCC"')).toBeNull();
    },
  );

  it('AC-15: the first problem is the one shown, in the order of the note', () => {
    const body =
      'header:\n  middle: [runningHeader]\nfooter:\n  right: [pagenumber]';
    expect(errorOf(body)).toBe(`${MSG.notSlot('page.header.middle')} (line 5)`);
  });

  it('AC-15: nothing is guessed: a preset with a refused new key is invalid, not valid with the key dropped', () => {
    const result = parsePreset(
      pageNote('folios: true\nfooter:\n  right: [pagenumber]'),
    );
    expect(result.ok).toBe(false);
  });

  it('AC-15 control: a refused old key keeps its message (US-019), the new messages did not replace it', () => {
    expect(errorOf('folios: "yes"')).toBe(
      'page.folios must be true or false (line 4)',
    );
  });
});

describe('US-023 AC-4: the old keys are shorthands', () => {
  /** The warnings of a preset (read from its effective settings) whose `page:` is `body`. */
  function warningsOf(body: string, defaults: object = {}, needle?: string) {
    const parsed = parsePreset(pageNote(body));
    expect(parsed.ok, body).toBe(true);
    if (!parsed.ok) return [];
    // A preset whose slots are not read has nothing to warn about: say the
    // slots were read, so that "no warning" is not true for the wrong reason.
    if (needle !== undefined)
      expect(JSON.stringify(parsed.fields), 'the slots are read').toContain(
        needle,
      );
    const result = effectiveSettings(parsed, defaults as never, () => false);
    expect(result.ok, body).toBe(true);
    return result.ok
      ? result.warnings.filter(
          (w) => (w as {code?: string}).code === 'PAGE_FURNITURE_CONFLICT',
        )
      : [];
  }

  it('AC-4, E4: `page.folios: false` and `page.footer` in one note warn once, at the footer’s line, naming both lines', () => {
    const body = 'folios: false\nfooter:\n  right: [pageNumber]';
    const warnings = warningsOf(body);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.line).toBe(lineOf(body, 'footer:'));
    expect(warnings[0]!.message).toContain(
      `page.footer (line ${lineOf(body, 'footer:')}) replaces page.folios (line ${lineOf(body, 'folios:')})`,
    );
    expect(warnings[0]!.message).toContain('page.folios is not used');
  });

  it.each([
    ['footer', 'marginaliaAlign: left', 'marginaliaAlign'],
    ['header', 'runningHeader: false', 'runningHeader'],
  ])('AC-4: an explicit %s and `%s` warn once', (half, old, name) => {
    const body = `${old}\n${half}:\n  centre: [pageNumber]`;
    const warnings = warningsOf(body);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.line).toBe(lineOf(body, `${half}:`));
    expect(warnings[0]!.message).toContain(
      `page.${half} (line ${lineOf(body, `${half}:`)}) replaces page.${name} (line ${lineOf(body, name)})`,
    );
    expect(warnings[0]!.message).toContain(`page.${name} is not used`);
  });

  it('AC-4: once per old key: the three that belong to a footer or a header give three warnings', () => {
    const body =
      'folios: false\nmarginaliaAlign: right\nrunningHeader: false\nheader:\n  left: [pageNumber]\nfooter:\n  right: [pageNumber]';
    const warnings = warningsOf(body);
    expect(warnings).toHaveLength(3);
    const texts = warnings.map((w) => w.message).join('\n');
    expect(texts).toContain('replaces page.folios');
    expect(texts).toContain('replaces page.marginaliaAlign');
    expect(texts).toContain('replaces page.runningHeader');
  });

  it.each([
    ['runningHeaderLevel', 'runningHeaderLevel: 3'],
    ['marginaliaPictureLines', 'marginaliaPictureLines: 3'],
    ['rowVerticalAlign', 'rowVerticalAlign: top'],
  ])(
    'AC-4: no warning for %s with an explicit header and footer (it still applies)',
    (_, old) => {
      const body = `${old}\nheader:\n  centre: [runningHeader]\nfooter:\n  right: [marginalia, pageNumber]`;
      expect(warningsOf(body, {}, '"pageNumber"')).toEqual([]);
      // And it is still read, whatever the new keys say.
      const parsed = parsePreset(pageNote(body));
      if (!parsed.ok) throw new Error('valid');
      const result = effectiveSettings(parsed, {}, () => false);
      const key = old.split(':')[0]!;
      expect(result.ok && result.settings.pageFurniture).toHaveProperty(key);
    },
  );

  it.each([
    ['an empty footer group', 'folios: false\nfooter: {}', undefined],
    [
      'a footer with style keys only',
      'folios: false\nfooter:\n  size: 8\n  font: heading',
      '"heading"',
    ],
    [
      'an old key of the other half',
      'runningHeader: false\nfooter:\n  right: [pageNumber]',
      '"pageNumber"',
    ],
    [
      'a part override beside an old key',
      'folios: false\nparts:\n  cover:\n    footer:\n      centre: [{text: "Lantern Coast"}]',
      '"Lantern Coast"',
    ],
    [
      'an explicit footer alone',
      'footer:\n  right: [pageNumber]',
      '"pageNumber"',
    ],
  ])(
    'AC-4: no warning for %s (the half is not explicit, or no old key belongs to it)',
    (_, body, needle) => {
      expect(warningsOf(body, {}, needle)).toEqual([]);
    },
  );

  it('AC-4: a Defaults value of `page.folios: false` does not touch an explicit footer and says nothing about it', () => {
    const body = 'footer:\n  right: [pageNumber]';
    expect(warningsOf(body, {page: {folios: false}}, '"pageNumber"')).toEqual(
      [],
    );
    const parsed = parsePreset(pageNote(body));
    if (!parsed.ok) throw new Error('valid');
    const result = effectiveSettings(
      parsed,
      {page: {folios: false}} as never,
      () => false,
    );
    // The chain of the old key is unchanged (control): the Defaults give it.
    expect(result.ok && result.settings.pageFurniture).toMatchObject({
      folios: false,
    });
  });

  it.each([
    ['folios', 'folios: false', {folios: false}, {folios: true}],
    [
      'runningHeader',
      'runningHeader: false',
      {runningHeader: false},
      {runningHeader: true},
    ],
    [
      'marginaliaAlign',
      'marginaliaAlign: left',
      {marginaliaAlign: 'left'},
      {marginaliaAlign: 'beside'},
    ],
  ])(
    'AC-4 control: the chain preset, Defaults, built-in of %s is today’s',
    (key, line, fromPreset, builtin) => {
      const none = effectiveSettings({fields: {}, lines: {}}, {}, () => false);
      expect(none.ok && none.settings.pageFurniture).toMatchObject(builtin);
      const parsed = parsePreset(pageNote(line));
      if (!parsed.ok) throw new Error('valid');
      expect(
        effectiveSettings(
          parsed,
          {page: {[key]: key === 'marginaliaAlign' ? 'right' : true}} as never,
          () => false,
        ),
      ).toMatchObject({ok: true, settings: {pageFurniture: fromPreset}});
      const fromDefaults = effectiveSettings(
        {fields: {}, lines: {}},
        {page: {[key]: key === 'marginaliaAlign' ? 'right' : false}} as never,
        () => false,
      );
      expect(
        fromDefaults.ok && fromDefaults.settings.pageFurniture,
      ).toHaveProperty(key);
    },
  );
});
