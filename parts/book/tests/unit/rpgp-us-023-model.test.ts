// RPG Publisher US-023 (#108, T1) AC-1, AC-3, AC-4, AC-5, AC-10, AC-12 — the
// model of the header and footer, the unit side of the ticket's cases 1 and 2
// (G3, 2026-12-22): the explicit rule per half, the built-in's slots of AC-12 for
// facing × the four `marginaliaAlign` values and single, the "page numbers on"
// table, the style and mirror defaults, the part overrides carried whole, and a
// text check (whole statement, SCAR-023) that the raw keys `header`, `footer`,
// `parts` and `mirror` of the page group are read in `core/presets/parse.ts`
// only. The model is read from the real chain `parsePreset` →
// `effectiveSettings` → `furnitureModel` (SCAR-037). Invented text only
// (SCAR-035).
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  builtinSlots,
  furnitureModel,
  pageNumbersOn,
  type FurnitureModel,
} from '../../src/core/presets/furniture';
import {effectiveSettings, parsePreset} from '../../src/core/presets';
import type {PageFurniture} from '../../src/core/layout/page-setup';
import {pageNote} from '../support/rpgp-us-023';

/** The effective furniture of a preset whose `page:` group is `body`. */
function furnitureOf(body: string, defaults: object = {}): PageFurniture {
  const parsed = parsePreset(pageNote(body));
  if (!parsed.ok) throw new Error(`valid: ${JSON.stringify(parsed.error)}`);
  const result = effectiveSettings(parsed, defaults as never, () => false);
  if (!result.ok) throw new Error('valid');
  return result.settings.pageFurniture;
}
const modelOf = (body: string, defaults: object = {}): FurnitureModel =>
  furnitureModel(furnitureOf(body, defaults));

/** The kinds of the items of each slot, for a readable comparison. */
const kinds = (slots: Record<string, {kind: string}[]>) =>
  Object.fromEntries(
    Object.entries(slots)
      .filter(([, items]) => items.length > 0)
      .map(([slot, items]) => [slot, items.map((i) => i.kind)]),
  );

describe('US-023 AC-1: the explicit rule, per half', () => {
  it.each([
    ['a slot written', 'footer:\n  right: [pageNumber]', true],
    ['a slot written as none', 'footer:\n  left: none', true],
    ['a slot written as []', 'footer:\n  centre: []', true],
    ['the half written as none', 'footer: none', true],
    ['an empty group', 'footer: {}', false],
    ['the style keys only', 'footer:\n  size: 8\n  font: heading', false],
    ['the key not written', 'folios: true', false],
  ])('AC-1: the footer with %s is explicit: %s', (_, body, explicit) => {
    expect(modelOf(body).footer.explicit).toBe(explicit);
  });

  it('AC-1: the halves are decided separately: an explicit header leaves the footer built-in, and the other way round', () => {
    const header = modelOf('header:\n  left: [pageNumber]');
    expect([header.header.explicit, header.footer.explicit]).toEqual([
      true,
      false,
    ]);
    const footer = modelOf('footer:\n  left: [pageNumber]');
    expect([footer.header.explicit, footer.footer.explicit]).toEqual([
      false,
      true,
    ]);
  });

  it('AC-1: an explicit half is the slots written and nothing else: the built-in is not built (a slot not written is empty)', () => {
    const model = modelOf('footer:\n  left: [{text: "Lantern Coast"}]');
    expect(kinds(model.footer.facing)).toEqual({left: ['text']});
    expect(kinds(model.footer.single)).toEqual({left: ['text']});
    expect(model.pageNumbers, 'no pageNumber item: no page numbers').toBe(
      false,
    );
  });

  it('AC-1: a half that is not explicit is the built-in, whatever the style keys say', () => {
    const model = modelOf('footer:\n  size: 8');
    expect(kinds(model.footer.facing)).toEqual({
      right: ['marginalia', 'pageNumber'],
    });
  });
});

describe('US-023 AC-12: the built-in’s slots, the global ones', () => {
  const ON = {folios: true, runningHeader: true} as const;
  const facing = (align: 'beside' | 'left' | 'center' | 'right' | 'centre') =>
    kinds(builtinSlots('footer', {...ON, marginaliaAlign: align}, true));
  const single = (align: 'beside' | 'left' | 'center' | 'right' | 'centre') =>
    kinds(builtinSlots('footer', {...ON, marginaliaAlign: align}, false));

  it.each([
    ['beside', {right: ['marginalia', 'pageNumber']}],
    ['left', {left: ['marginalia'], right: ['pageNumber']}],
    ['center', {centre: ['marginalia'], right: ['pageNumber']}],
    ['centre', {centre: ['marginalia'], right: ['pageNumber']}],
    ['right', {right: ['marginalia', 'pageNumber']}],
  ] as const)('facing, marginaliaAlign %s: the footer slots', (align, want) => {
    expect(facing(align)).toEqual(want);
  });

  it.each([
    ['beside', {centre: ['pageNumber', 'marginalia']}],
    ['center', {centre: ['pageNumber', 'marginalia']}],
    ['left', {left: ['marginalia'], centre: ['pageNumber']}],
    ['right', {centre: ['pageNumber'], right: ['marginalia']}],
  ] as const)('single, marginaliaAlign %s: the footer slots', (align, want) => {
    expect(single(align)).toEqual(want);
  });

  it('single pages, beside and center: the marginalia hangs beside the number (AC-12); nowhere else', () => {
    const hanging = (slots: ReturnType<typeof builtinSlots>) =>
      Object.values(slots)
        .flat()
        .filter((i) => i.kind === 'marginalia' && i.hanging === true).length;
    expect(
      hanging(
        builtinSlots('footer', {...ON, marginaliaAlign: 'beside'}, false),
      ),
    ).toBe(1);
    expect(
      hanging(
        builtinSlots('footer', {...ON, marginaliaAlign: 'center'}, false),
      ),
    ).toBe(1);
    for (const align of ['left', 'right'] as const)
      expect(
        hanging(builtinSlots('footer', {...ON, marginaliaAlign: align}, false)),
        align,
      ).toBe(0);
    expect(
      hanging(builtinSlots('footer', {...ON, marginaliaAlign: 'beside'}, true)),
    ).toBe(0);
  });

  it('the header is `centre: [runningHeader]` on facing and single pages, empty with `runningHeader` off', () => {
    for (const facingPages of [true, false]) {
      expect(kinds(builtinSlots('header', ON, facingPages))).toEqual({
        centre: ['runningHeader'],
      });
      expect(
        kinds(
          builtinSlots('header', {...ON, runningHeader: false}, facingPages),
        ),
      ).toEqual({});
    }
  });

  it('the footer is empty with `folios` off, whatever `marginaliaAlign` says (the built-in keeps today’s coupling)', () => {
    for (const align of ['beside', 'left', 'center', 'right'] as const)
      for (const facingPages of [true, false])
        expect(
          kinds(
            builtinSlots(
              'footer',
              {folios: false, runningHeader: true, marginaliaAlign: align},
              facingPages,
            ),
          ),
          `${align}, facing ${facingPages}`,
        ).toEqual({});
  });

  it('with nothing set the model’s global slots are the built-in’s (the old keys as shorthands, from the chain)', () => {
    const model = modelOf('marginaliaAlign: left\nrunningHeader: false');
    expect(kinds(model.footer.facing)).toEqual({
      left: ['marginalia'],
      right: ['pageNumber'],
    });
    expect(kinds(model.header.facing)).toEqual({});
    const fromDefaults = modelOf('runningHeaderLevel: 3', {
      page: {folios: false},
    });
    expect(kinds(fromDefaults.footer.single)).toEqual({});
  });

  it('an explicit footer ignores its old keys: `folios: false` and `marginaliaAlign: left` change nothing of its slots', () => {
    const body = 'footer:\n  right: [pageNumber]';
    const plain = modelOf(body);
    const old = modelOf(`${body}\nfolios: false\nmarginaliaAlign: left`);
    expect(old.footer).toEqual(plain.footer);
    expect(
      modelOf(body, {page: {folios: false, marginaliaAlign: 'left'}}).footer,
    ).toEqual(plain.footer);
  });
});

describe('US-023 AC-4: page numbers on', () => {
  it.each([
    ['no explicit footer, folios on (built-in)', 'runningHeader: true', true],
    ['no explicit footer, folios off', 'folios: false', false],
    [
      'an explicit footer without a pageNumber item',
      'footer:\n  left: [{text: "Lantern Coast"}]',
      false,
    ],
    [
      'an explicit footer without a pageNumber item, folios on',
      'folios: true\nfooter:\n  left: [marginalia]',
      false,
    ],
    [
      'a pageNumber item in the header only',
      'folios: false\nheader:\n  right: [pageNumber]',
      true,
    ],
    [
      'a pageNumber item in the header only, footer explicit without one',
      'header:\n  right: [pageNumber]\nfooter:\n  left: [marginalia]',
      true,
    ],
    [
      'a pageNumber item only in a part override',
      'folios: false\nparts:\n  cover:\n    footer:\n      centre: [pageNumber]',
      true,
    ],
    [
      'a part override without one, folios off',
      'folios: false\nparts:\n  cover:\n    footer:\n      centre: [{text: "Lantern Coast"}]',
      false,
    ],
    [
      'a part override without one, folios on (the global footer is built-in)',
      'parts:\n  cover:\n    footer:\n      centre: [{text: "Lantern Coast"}]',
      true,
    ],
    [
      'folios: false with a pageNumber item',
      'folios: false\nfooter:\n  right: [pageNumber]',
      true,
    ],
    [
      'an explicit header without one, folios on, footer built-in',
      'header:\n  left: [{text: "Lantern Coast"}]',
      true,
    ],
  ])('AC-4: %s: %s', (_, body, on) => {
    const furniture = furnitureOf(body);
    expect(pageNumbersOn(furniture)).toBe(on);
    expect(furnitureModel(furniture).pageNumbers).toBe(on);
  });

  it('AC-4: the Defaults’ `folios: false` does not turn off an item (the chain of the old key is unchanged)', () => {
    const furniture = furnitureOf('footer:\n  right: [pageNumber]', {
      page: {folios: false},
    });
    expect(furniture.folios).toBe(false);
    expect(pageNumbersOn(furniture)).toBe(true);
  });
});

describe('US-023 AC-5, AC-10, AC-12: style, mirror and parts in the model', () => {
  it('AC-5: the built-in style is body, no size of its own (0.9 × the body size) and no colour (the text colour)', () => {
    const model = modelOf('folios: true');
    expect(model.header.style).toEqual({font: 'body'});
    expect(model.footer.style).toEqual({font: 'body'});
  });

  it('AC-5: the style of a half is its own keys, in an explicit half and in a built-in one; `colour` is `color`', () => {
    const model = modelOf(
      'header:\n  left: [pageNumber]\n  font: code\n  size: 7.5\n  colour: "#112233"\nfooter:\n  font: heading',
    );
    expect(model.header.style).toEqual({
      font: 'code',
      size: 7.5,
      color: '#112233',
    });
    expect(model.footer.style).toEqual({font: 'heading'});
    expect(model.footer.explicit).toBe(false);
  });

  it('AC-10: `page.mirror` is true when not written, and as written', () => {
    expect(modelOf('folios: true').mirror).toBe(true);
    expect(modelOf('mirror: false').mirror).toBe(false);
    expect(modelOf('mirror: true').mirror).toBe(true);
  });

  it('AC-12: the part overrides are carried whole: a written slot, none on a half, none on a part; slots not written are not in the override', () => {
    const model = modelOf(
      'parts:\n  glossary:\n    header: none\n    footer:\n      right: none\n      centre: [pageNumber]\n  cover: none\n  addedBlank:\n    footer:\n      left: [{text: "Lantern Coast"}]',
    );
    expect(Object.keys(model.parts)).toEqual([
      'cover',
      'addedBlank',
      'glossary',
    ]);
    expect(kinds(model.parts.glossary?.header ?? {})).toEqual({});
    expect(Object.keys(model.parts.glossary?.header ?? {})).toEqual([
      'left',
      'centre',
      'right',
    ]);
    expect(Object.keys(model.parts.glossary?.footer ?? {})).toEqual([
      'centre',
      'right',
    ]);
    expect(kinds(model.parts.glossary?.footer ?? {})).toEqual({
      centre: ['pageNumber'],
    });
    expect(model.parts.cover?.header && model.parts.cover.footer).toBeTruthy();
    expect(Object.keys(model.parts.addedBlank ?? {})).toEqual(['footer']);
    expect(Object.keys(model.parts.addedBlank?.footer ?? {})).toEqual(['left']);
  });

  it('AC-12: a part group with no half, or a half with no slot, is no override (the global one applies)', () => {
    expect(modelOf('parts:\n  cover: {}').parts).toEqual({});
    expect(modelOf('parts:\n  cover:\n    footer: {}').parts).toEqual({});
  });

  it('a preset that sets none of the new keys leaves `pageFurniture` as it was before #107 (no new field is set)', () => {
    expect(Object.keys(furnitureOf('folios: true')).sort()).toEqual([
      'folios',
      'marginaliaAlign',
      'marginaliaPictureLines',
      'rowVerticalAlign',
      'runningHeader',
      'runningHeaderLevel',
    ]);
  });
});

describe('US-023 AC-4: the conflict warning, decided in core', () => {
  /** The conflicts of the warnings of a preset note body. */
  function conflicts(body: string): string[] {
    const parsed = parsePreset(pageNote(body));
    if (!parsed.ok) throw new Error('valid');
    const result = effectiveSettings(parsed, {}, () => false);
    return result.ok
      ? result.warnings
          .filter((w) => w.code === 'PAGE_FURNITURE_CONFLICT')
          .map((w) => w.message)
      : [];
  }

  it('AC-4: the text has both lines and no preset name (the export adds its name); line 13 for the footer and 9 for folios, as E4', () => {
    expect(
      conflicts(
        'runningHeaderLevel: 2\nfolios: false\nfooter:\n  right: [pageNumber]',
      ),
    ).toEqual([
      'page.footer (line 6) replaces page.folios (line 5); page.folios is not used',
    ]);
  });

  it('AC-4: the order is folios, marginaliaAlign, runningHeader, once each, however the note is ordered', () => {
    const texts = conflicts(
      'runningHeader: false\nmarginaliaAlign: left\nfolios: false\nheader:\n  left: [pageNumber]\nfooter:\n  right: [pageNumber]',
    );
    expect(texts.map((t) => /replaces (page\.\w+)/.exec(t)?.[1])).toEqual([
      'page.folios',
      'page.marginaliaAlign',
      'page.runningHeader',
    ]);
  });

  it('AC-4: an explicit half that is `none` or `[]` conflicts like one with items; a half with style keys only does not', () => {
    expect(conflicts('folios: false\nfooter: none')).toHaveLength(1);
    expect(conflicts('folios: false\nfooter:\n  left: []')).toHaveLength(1);
    expect(conflicts('folios: false\nfooter:\n  size: 8')).toEqual([]);
  });
});

describe('US-023 AC-1 (SCAR-023, SCAR-031): the raw keys are read in parse.ts only', () => {
  /** Every `.ts` file under `dir`. */
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? sources(path)
        : path.endsWith('.ts')
          ? [path]
          : [];
    });
  }
  /** A read of one of the four keys of the page group: `read(group, 'header')`. */
  const RAW =
    /\bread\(\s*[A-Za-z_][\w.]*\s*,\s*['"](header|footer|parts|mirror)['"]\s*\)/g;
  const reads = (file: string): string[] =>
    [...readFileSync(file, 'utf8').matchAll(RAW)].map((m) => m[1] ?? '');

  it('exactly four places read them (header, footer, parts, mirror), all in core/presets/parse.ts', () => {
    const found = sources('src/core')
      .map((file) => ({file, keys: reads(file)}))
      .filter((r) => r.keys.length > 0);
    expect(found.map((r) => r.file)).toEqual(['src/core/presets/parse.ts']);
    expect(found[0]?.keys).toEqual(['header', 'footer', 'parts', 'mirror']);
  });

  it('the readers of the slots are called from parse.ts only', () => {
    const callers = sources('src')
      .filter((file) => !file.endsWith('furniture-read.ts'))
      .filter((file) =>
        /\b(readHalf|readParts)\(/.test(readFileSync(file, 'utf8')),
      );
    expect(callers).toEqual(['src/core/presets/parse.ts']);
  });

  it('the control: the pattern finds a read when there is one', () => {
    expect('const x = read(value, "mirror");'.match(RAW)).toHaveLength(1);
    expect("read(input, 'parts')".match(RAW)).toHaveLength(1);
    expect("read(value, 'folios')".match(RAW)).toBeNull();
  });
});
