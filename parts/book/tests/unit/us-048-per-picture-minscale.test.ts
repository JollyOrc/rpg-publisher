// US-048 AC-1 to AC-10 — per-picture minScale: the `min N%` override and
// `kind <name>` pieces in both reference forms, the `images.kinds` preset
// list, the precedence override → kind → preset minScale, clean captions,
// the warning texts (the "needs N %" sentence names the picture's effective
// min; the new IMAGE_KIND_UNDEFINED), and the dropped pieces where minScale
// does not apply. The fit itself (AC-11, AC-12) and the entry illustrations
// (AC-8) are end-to-end in the AC-14 composed cases.
// Source of truth: docs/user-stories/US-048-per-picture-minscale.md.
// Red until US-048 is implemented (G2, 2026-12-04).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import * as emit from '../../src/core/emit';
import {fitDecisionWarnings, fitKindWarnings} from '../../src/core/emit';
import {type Warning} from '../../src/core/emit/context';
import {formatPresetError, parsePreset} from '../../src/core/presets';
import {SETTINGS, run} from '../support/convert';
import {ENTRIES, entry, runEntries} from '../support/entries';

const note = (...lines: string[]): string =>
  ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

function errorOf(...lines: string[]): string | null {
  const result = parsePreset(note(...lines));
  return result.ok ? null : formatPresetError(result.error);
}

const convertWith = (
  source: string,
  images: Record<string, unknown>,
): Promise<{typ: string}> =>
  run(source, {
    settings: {
      ...SETTINGS,
      images: {minScale: 70, ...images},
    } as unknown as ConvertSettings,
  }) as Promise<{typ: string}>;

/** The `#fit-flow(` lines of `typ`, in order. */
const calls = (typ: string): string[] =>
  typ
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('#fit-flow('));

/** The `min:` argument of the first `#fit-flow(` call, as written. */
const minOf = (typ: string): string | null => {
  const m = /min: ([^,]+)/.exec(calls(typ)[0] ?? '');
  return m ? (m[1] as string) : null;
};

/** US-048 AC-7: the core function under its expected name (red until the code). */
function imageKindWarning(rec: unknown): Warning {
  const fn = (emit as unknown as Record<string, (r: unknown) => Warning>)[
    'imageKindWarning'
  ];
  if (!fn) throw new Error('imageKindWarning not implemented yet (US-048)');
  return fn(rec);
}

describe('US-048 AC-1: the `min N%` override in both reference forms', () => {
  it('embed form: `min 40%` sets the fit min to 0.4 (preset 70)', async () => {
    const {typ} = await convertWith('![[map.png|min 40%]]', {});
    expect(minOf(typ)).toBe('0.4');
  });

  it('markdown form: `min 40%` in the alt sets the fit min to 0.4', async () => {
    // `assets/map.png` resolves from the note's folder (a markdown image is
    // relative; the embed form above resolves by name).
    const {typ} = await convertWith('![a map|min 40%](assets/map.png)', {});
    expect(minOf(typ)).toBe('0.4');
  });

  it('accepted forms: `min 40`, `min40%`; rejected: `min 5%`, `min 105%`, `minx` stay caption', async () => {
    for (const piece of ['min 40', 'min40%', 'min 40%']) {
      const {typ} = await convertWith(`![[map.png|${piece}]]`, {});
      expect(minOf(typ), piece).toBe('0.4');
    }
    for (const piece of ['min 5%', 'min 105%', 'minx', 'minimum 40%']) {
      const {typ} = await convertWith(`![[map.png|${piece}]]`, {});
      expect(minOf(typ), piece).toBe('0.7');
      expect(typ, piece).toContain(piece);
    }
  });
});

describe('US-048 AC-2, AC-4: the kind and the precedence', () => {
  const KINDS = {kinds: {diagram: 90, flavour: 40}};

  it('kind sets the fit min from images.kinds (flavour 40)', async () => {
    const {typ} = await convertWith('![[map.png|kind flavour]]', KINDS);
    expect(minOf(typ)).toBe('0.4');
  });

  it('kind is case-insensitive (Diagram = diagram 90)', async () => {
    const {typ} = await convertWith('![[map.png|kind Diagram]]', KINDS);
    expect(minOf(typ)).toBe('0.9');
  });

  it('override wins over kind, no warning (R1-8)', async () => {
    const {typ} = await convertWith('![[map.png|kind diagram|min 40%]]', KINDS);
    expect(minOf(typ)).toBe('0.4');
  });

  it('no override, no kind: the preset minScale 0.7 applies', async () => {
    const {typ} = await convertWith('![[map.png]]', KINDS);
    expect(minOf(typ)).toBe('0.7');
  });

  it('min 100% is passed as min: 1 (R2-19: floats instead of shrinking)', async () => {
    const {typ} = await convertWith('![[map.png|min 100%]]', {});
    expect(minOf(typ)).toBe('1');
  });

  it('AC-12: a fixed size with an override keeps both (`|300` + `min 40%`)', async () => {
    const {typ} = await convertWith('![[map.png|300|min 40%]]', {});
    const call = calls(typ)[0] ?? '';
    expect(minOf(typ)).toBe('0.4');
    expect(call).toContain('width: 225pt');
  });
});

describe('US-048 AC-3: the images.kinds preset list', () => {
  it('valid kinds parse into the settings', () => {
    const result = parsePreset(
      note(
        'images:',
        '  minScale: 70',
        '  kinds:',
        '    diagram: 90',
        '    flavour: 40',
      ),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      const fields = result.fields as unknown as {
        images: {kinds?: Record<string, number>};
      };
      expect(fields.images.kinds).toEqual({diagram: 90, flavour: 40});
    }
  });

  it('an illegal kind name is a settings error naming the path (R3-21)', () => {
    const err = errorOf('images:', '  kinds:', '    "bad name": 40');
    expect(err).toContain('images.kinds');
  });

  it('a value outside 10–100 is a settings error naming the path', () => {
    expect(errorOf('images:', '  kinds:', '    diagram: 5')).toContain(
      'images.kinds.diagram',
    );
    expect(errorOf('images:', '  kinds:', '    diagram: 105')).toContain(
      'images.kinds.diagram',
    );
  });

  it('no kinds group: parsing is unchanged', () => {
    const result = parsePreset(note('images:', '  minScale: 70'));
    expect(result.ok).toBe(true);
  });
});

describe('US-048 AC-6: the warning names the picture’s effective min', () => {
  const FLOATED =
    'Image "map.png" did not fit after its text; placed at the top of the next page';

  it('a picture with its own min: "minScale for this picture is 40 %"', () => {
    expect(
      fitDecisionWarnings([
        {
          d: 'float',
          line: 12,
          name: 'map.png',
          need: 31,
          min: 40,
          minOf: 'picture',
        },
      ]),
    ).toEqual([
      {
        code: 'IMAGE_FLOATED',
        message: `${FLOATED}. It needs 31 % to fit there; minScale for this picture is 40 %.`,
        line: 12,
      },
    ]);
  });

  it('no per-picture min: "minScale for this run is 70 %" (US-047 form)', () => {
    expect(
      fitDecisionWarnings([
        {d: 'float', line: 12, name: 'map.png', need: 52, min: 70},
      ]),
    ).toEqual([
      {
        code: 'IMAGE_FLOATED',
        message: `${FLOATED}. It needs 52 % to fit there; minScale for this run is 70 %.`,
        line: 12,
      },
    ]);
  });
});

describe('US-048 AC-6 with US-047 AC-20 (RPG Publisher #116): the picture’s own floor goes with the sentence', () => {
  const FLOATED =
    'Image "map.png" did not fit after its text; placed at the top of the next page';
  const one = (need: number, min: number): string =>
    fitDecisionWarnings([
      {d: 'float', line: 12, name: 'map.png', need, min, minOf: 'picture'},
    ])[0]?.message ?? '';

  it('a need at or above the picture’s own min leaves the whole second sentence out, “minScale for this picture is 40 %” with it', () => {
    expect(one(40, 40)).toBe(FLOATED);
    expect(one(183, 40)).toBe(FLOATED);
  });

  it('(control) a need under the picture’s own min keeps the sentence with that floor', () => {
    expect(one(39, 40)).toBe(
      `${FLOATED}. It needs 39 % to fit there; minScale for this picture is 40 %.`,
    );
  });

  it('the run’s min of the same note does not decide for a picture with its own floor: need 50 is under the run’s 70 but above the picture’s 40', () => {
    expect(one(50, 40)).toBe(FLOATED);
  });
});

describe('US-048 AC-7 (#214): fitKindWarnings reads the undefined kinds from the records', () => {
  it('a record whose kind did not supply the min warns once per picture, listing the defined kinds', () => {
    expect(
      fitKindWarnings(
        [
          {
            d: 'full',
            line: 8,
            name: 'map.png',
            need: 90,
            min: 70,
            kind: 'diagramm',
            minOf: 'run',
          },
          {
            d: 'full',
            line: 8,
            name: 'map.png',
            need: 90,
            min: 70,
            kind: 'diagramm',
            minOf: 'run',
          },
        ],
        ['diagram', 'flavour'],
      ),
    ).toEqual([
      {
        code: 'IMAGE_KIND_UNDEFINED',
        message:
          'Image "map.png" names kind "diagramm", which is not defined in images.kinds (defined: diagram, flavour); using the preset minScale 70 %.',
        line: 8,
      },
    ]);
  });

  it('no kinds defined: "(no kinds defined)"', () => {
    expect(
      fitKindWarnings(
        [
          {
            d: 'move',
            line: 3,
            name: 'map.png',
            need: 20,
            min: 70,
            kind: 'flavour',
            minOf: 'run',
          },
        ],
        [],
      ),
    ).toEqual([
      {
        code: 'IMAGE_KIND_UNDEFINED',
        message:
          'Image "map.png" names kind "flavour", which is not defined in images.kinds (no kinds defined); using the preset minScale 70 %.',
        line: 3,
      },
    ]);
  });

  it('a defined kind (minOf picture), an override (minOf picture) and records without a kind give none', () => {
    expect(
      fitKindWarnings(
        [
          {
            d: 'float',
            line: 1,
            name: 'a.png',
            need: 30,
            min: 40,
            kind: 'flavour',
            minOf: 'picture',
          },
          {
            d: 'float',
            line: 2,
            name: 'b.png',
            need: 30,
            min: 40,
            kind: 'diagramm',
            minOf: 'picture',
          },
          {d: 'float', line: 3, name: 'c.png', need: 52, min: 70},
          {d: 'move', line: 4, name: 'd.png', need: 52, min: 70, minOf: 'run'},
          'not a record',
        ],
        ['flavour'],
      ),
    ).toEqual([]);
  });
});

describe('US-048 AC-7: the undefined kind warns (IMAGE_KIND_UNDEFINED)', () => {
  it('names the kind, lists the defined kinds, names the fallback min', () => {
    expect(
      imageKindWarning({
        line: 12,
        name: 'map.png',
        kind: 'diagramm',
        defined: ['diagram', 'flavour'],
        min: 70,
      }),
    ).toEqual({
      code: 'IMAGE_KIND_UNDEFINED',
      message:
        'Image "map.png" names kind "diagramm", which is not defined in images.kinds (defined: diagram, flavour); using the preset minScale 70 %.',
      line: 12,
    });
  });

  it('no kinds defined: "(no kinds defined)"', () => {
    expect(
      imageKindWarning({
        line: 3,
        name: 'map.png',
        kind: 'flavour',
        defined: [],
        min: 70,
      }),
    ).toEqual({
      code: 'IMAGE_KIND_UNDEFINED',
      message:
        'Image "map.png" names kind "flavour", which is not defined in images.kinds (no kinds defined); using the preset minScale 70 %.',
      line: 3,
    });
  });
});

describe('US-048 AC-5 (#213): the fit-flow call carries kind/minof when the picture has them', () => {
  it('kind only: min from the kind, `kind:` and `minof: "picture"` on the call', async () => {
    const {typ} = await convertWith('![[map.png|kind flavour]]', {
      kinds: {flavour: 40},
    });
    const call = calls(typ)[0] ?? '';
    expect(call).toContain('min: 0.4');
    expect(call).toContain('kind: "flavour", minof: "picture"');
  });

  it('override + kind: the override wins on the call, kind still as written', async () => {
    const {typ} = await convertWith('![[map.png|min 40%|kind diagram]]', {
      kinds: {diagram: 90},
    });
    const call = calls(typ)[0] ?? '';
    expect(call).toContain('min: 0.4');
    expect(call).toContain('kind: "diagram", minof: "picture"');
  });

  it('an undefined kind: preset min, kind written, no minof (the run)', async () => {
    const {typ} = await convertWith('![[map.png|kind diagramm]]', {
      kinds: {diagram: 90},
    });
    const call = calls(typ)[0] ?? '';
    expect(call).toContain('min: 0.7');
    expect(call).toContain('kind: "diagramm"');
    expect(call).not.toContain('minof');
  });

  it('a plain picture: the call stays as US-028 wrote it (no kind/minof args)', async () => {
    const {typ} = await convertWith('![[map.png]]', {});
    expect(calls(typ)[0]).toBe(
      '#fit-flow("assets/map.png", <o2t-fit-1>, 1, "map.png", min: 0.7, sides: true, floats: false)',
    );
  });
});

describe('US-048 AC-8 seam (#213): the entry illustration carries its effective min', () => {
  const chapter = (illustration: string): string =>
    [
      '# Menagerie',
      '',
      entry(
        '### Fen Hare',
        [
          'might: 4',
          `illustration: "${illustration}"`,
          'layout: spread-landscape',
        ],
        ['Fen hares are quick and shy.'],
      ),
    ].join('\n');
  const over = {
    headingRules: {Menagerie: 'entries'},
    images: {minScale: 70, kinds: {diagram: 90, flavour: 40}},
    entries: {...ENTRIES, image: {minScale: 70}},
  };
  const imgDict = (typ: string): string => {
    const m = /img: \(path: [^)]*\)/.exec(typ);
    if (m === null) throw new Error('no img dict in the entries call');
    return m[0];
  };

  it('embed form with a kind: min 40, kind as written, minOf picture', async () => {
    const {typ} = await runEntries(chapter('![[map.png|kind flavour]]'), over);
    expect(imgDict(typ)).toBe(
      'img: (path: "assets/map.png", w: 30, h: 20, credit: none, min: 40, kind: "flavour", minOf: "picture")',
    );
  });

  it('markdown form with an override: min 40, kind none, minOf picture; the piece leaves the credit', async () => {
    const {typ} = await runEntries(
      chapter('![Drawn by A. Nobody|min 40%](assets/map.png)'),
      over,
    );
    expect(imgDict(typ)).toBe(
      'img: (path: "assets/map.png", w: 30, h: 20, credit: [Drawn by A. Nobody], min: 40, kind: none, minOf: "picture")',
    );
  });

  // US-003 AC-1b amendment 2026-12-08 (#234): a size-only alt text (as the
  // Vault Compiler writes a sized embed) is no credit, as an embed's size is not.
  it('markdown form with a size-only alt text: no credit (US-003 AC-1b amendment)', async () => {
    const {typ} = await runEntries(chapter('![500](assets/map.png)'), over);
    expect(imgDict(typ)).toContain('credit: none');
  });

  it('no pieces: the preset entries.image.minScale 70, minOf run', async () => {
    const {typ} = await runEntries(chapter('![[map.png]]'), over);
    expect(imgDict(typ)).toContain('min: 70, kind: none, minOf: "run"');
  });
});

describe('US-048 AC-9, AC-10: dropped where minScale does not apply; captions clean', () => {
  it('a heading image drops the `min 40%` piece (no caption, no effect)', async () => {
    const {typ} = await convertWith('# Title ![[map.png|min 40%]]', {});
    expect(typ).not.toContain('min 40%');
  });

  it('a recognized piece never appears in the caption; the rest stays caption', async () => {
    const {typ} = await convertWith(
      '![[map.png|min 40%|a map of the vale]]',
      {},
    );
    expect(typ).toContain('a map of the vale');
    const figure = typ.split('\n').find((l) => l.includes('caption:'));
    expect(figure).toBeDefined();
    expect(figure).not.toContain('min 40%');
  });

  it('an unrecognized piece stays caption as today', async () => {
    const {typ} = await convertWith('![[map.png|minimum 40%|a map]]', {});
    expect(typ).toContain('minimum 40%');
  });
});
