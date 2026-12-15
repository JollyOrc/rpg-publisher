// RPG Publisher US-019 (#48) AC-1, AC-3, AC-6, AC-7, AC-8, AC-9, AC-10, AC-12,
// AC-14 — full-page and full-bleed pictures as `convert` writes them: the
// `page` and `bleed` pieces of an image reference, the crop warning, the
// caption rules, kinds that carry a placement, the `%% images … %%` region
// marker, the precedence of the levels, where a placement has no effect, and
// the books that do not use any of it. The markers are written as the author
// writes them (`%% images … %%`), so the plugin's own comment parser is part
// of every case (US-053 lesson). PDF, preview and Publish Game: the other
// rpgp-us-019 files. Not the Book part's own US-019 (folios), SCAR-011.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md
// (repo root). Test plan: docs/technical/tests.md, "US-019 (#48)".
//
// The Typst contract these tests read (G2, 2026-12-15; red until the code): a
// placed picture is written as ONE call
// `#o2t-place("bleed" | "page", "<path>", line: <source line>, …)` (the
// caption of a `page` picture as a named argument); the preamble defines
// `o2t-place` only when the note has at least one placed picture (AC-14).
// Warnings are compared as exact lists of `CODE@line` (SCAR-038).
import {describe, expect, it} from 'vitest';
import {
  convert,
  type ConvertResult,
  type ConvertSettings,
} from '../../src/core/convert';
import {DEFAULT_COVER} from '../../src/core/cover';
import type {Warning} from '../../src/core/emit';
import {A5_PRINT, FakeIndex, NOTE_PATH, SETTINGS} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {png} from '../support/images';

const NAMES = [
  'harbour',
  'chart',
  'eel',
  'crab',
  'after',
  'page',
  'plate',
  'map',
  'cover',
];
const FILES = [NOTE_PATH, ...NAMES.map((n) => `Sample/assets/${n}.png`)];

interface Opts {
  /** Merged over `{minScale: 70}` (the fit is on, so a placed picture must skip it). */
  images?: Record<string, unknown>;
  cropWarningPercent?: number;
  /** Pixel size by file name (default 300 × 200). */
  sizes?: Record<string, readonly [number, number]>;
  withCover?: boolean;
  entries?: boolean;
  /** More settings (heading rules, callout styles). */
  over?: Record<string, unknown>;
}

const convertWith = (
  source: string,
  opts: Opts = {},
): Promise<ConvertResult> => {
  const index = new FakeIndex(FILES);
  for (const name of NAMES) {
    const [w, h] = opts.sizes?.[name] ?? [300, 200];
    index.images.set(`Sample/assets/${name}.png`, png(w, h));
  }
  const settings = {
    ...SETTINGS,
    page: A5_PRINT,
    images: {minScale: 70, ...opts.images},
    ...(opts.withCover === true || opts.cropWarningPercent !== undefined
      ? {
          cover: {
            ...DEFAULT_COVER,
            cropWarningPercent:
              opts.cropWarningPercent ?? DEFAULT_COVER.cropWarningPercent,
          },
        }
      : {}),
    ...(opts.entries === true ? {entries: ENTRIES} : {}),
    ...opts.over,
  } as unknown as ConvertSettings;
  return convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings,
    assets: index,
  });
};

/** The 1-based line of the first line of `source` that contains `text`. */
const lineOf = (source: string, text: string): number =>
  source.split('\n').findIndex((l) => l.includes(text)) + 1;

/** One placed picture: where, which file, the whole call. */
interface Placed {
  place: string;
  path: string;
  call: string;
}

const placed = (typ: string): Placed[] =>
  [...typ.matchAll(/#o2t-place\("(bleed|page)", "([^"]*)"[^\n]*/g)].map(
    (m) => ({place: m[1] as string, path: m[2] as string, call: m[0]}),
  );

/** `bleed:assets/eel.png` for each placed picture, in order. */
const placedList = (typ: string): string[] =>
  placed(typ).map((p) => `${p.place}:${p.path}`);

/** What follows the path in a placed call: line, caption, never the pieces. */
const restOf = (p: Placed): string =>
  p.call.slice(`#o2t-place("${p.place}", "${p.path}"`.length);

/** The `#fit-flow(` calls (the image-fit pictures) of `typ`. */
const fitCalls = (typ: string): string[] =>
  typ
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('#fit-flow('));

const minOf = (call: string | undefined): string | null => {
  const m = /min: ([^,)]+)/.exec(call ?? '');
  return m ? (m[1] as string) : null;
};

const STORY_CODES = /^(IMAGE_PLACE_|IMAGE_BLEED_|IMAGES_|KEEP_BREAK_DROPPED$)/;

/** The warnings of this story, as `CODE@line`, in order. */
const storyWarnings = (warnings: readonly Warning[]): string[] =>
  warnings
    .filter((w) => STORY_CODES.test(w.code))
    .map((w) => `${w.code}@${w.line ?? 0}`);

const BOOK = '# Harbour\n\nThe lantern burns.';

/** All orders of `items`. */
function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

describe('RPG Publisher US-019 AC-1 the pieces in both reference forms', () => {
  it('AC-1: `![[harbour.png|bleed]]` is placed bleed, whole page, no caption', async () => {
    const src = `${BOOK}\n\n![[harbour.png|bleed]]\n\nAfter.`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(placed(typ)[0]?.call).toContain(`line: ${lineOf(src, '![[')}`);
    expect(restOf(placed(typ)[0] as Placed)).not.toMatch(/bleed/i);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-1: `![[chart.png|page|The harbour chart]]` is placed page with its caption, the piece not in it', async () => {
    const src = `${BOOK}\n\n![[chart.png|page|The harbour chart]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
    const rest = restOf(placed(typ)[0] as Placed);
    expect(rest).toContain('The harbour chart');
    expect(rest).not.toMatch(/page/i);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-1: the markdown form `![The harbour chart|page](assets/chart.png)` is placed page with its caption', async () => {
    const src = `${BOOK}\n\n![The harbour chart|page](assets/chart.png)`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
    const rest = restOf(placed(typ)[0] as Placed);
    expect(rest).toContain('The harbour chart');
    expect(rest).not.toMatch(/page/i);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-1: the markdown form with a bleed piece after an empty alt: `![|bleed](assets/harbour.png)`', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n![|bleed](assets/harbour.png)`);
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
  });

  it('AC-1: `![[chart.png|kind diagram|page]]` is placed page; the kind piece is not in the Typst', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\n![[chart.png|kind diagram|page]]`,
      {
        images: {kinds: {diagram: 90}},
      },
    );
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
    expect(restOf(placed(typ)[0] as Placed)).not.toMatch(/diagram|kind/i);
  });

  it('AC-1: any order of page, kind, min and a size, then the caption: placed, caption clean', async () => {
    const pieces = ['page', 'kind diagram', 'min 40%', '300'];
    for (const order of permutations(pieces)) {
      const ref = `![[chart.png|${order.join('|')}|The harbour chart]]`;
      const {typ, warnings} = await convertWith(`${BOOK}\n\n${ref}`, {
        images: {kinds: {diagram: 90}},
      });
      expect(placedList(typ), ref).toEqual(['page:assets/chart.png']);
      const rest = restOf(placed(typ)[0] as Placed);
      expect(rest, ref).toContain('The harbour chart');
      expect(rest, ref).not.toMatch(/page|kind|diagram|min|300/i);
      expect(storyWarnings(warnings), ref).toEqual([]);
    }
  }, 60_000);

  it('AC-1: case-insensitive: `Bleed`, `PAGE`', async () => {
    for (const [piece, place] of [
      ['Bleed', 'bleed'],
      ['BLEED', 'bleed'],
      ['PAGE', 'page'],
      ['Page', 'page'],
    ] as const) {
      const {typ} = await convertWith(`${BOOK}\n\n![[harbour.png|${piece}]]`);
      expect(placedList(typ), piece).toEqual([`${place}:assets/harbour.png`]);
    }
  });

  it('AC-1: look-alikes `pages`, `full page`, `bleed 3` stay caption text and place nothing', async () => {
    for (const piece of ['pages', 'full page', 'bleed 3']) {
      const {typ, warnings} = await convertWith(
        `${BOOK}\n\n![[harbour.png|${piece}]]`,
      );
      expect(placedList(typ), piece).toEqual([]);
      expect(typ, piece).toContain(`caption: [${piece}]`);
      expect(fitCalls(typ), piece).toHaveLength(1);
      expect(storyWarnings(warnings), piece).toEqual([]);
    }
  });

  it('AC-1: a file named page.png is a picture, not a piece', async () => {
    const {typ, warnings} = await convertWith(`${BOOK}\n\n![[page.png]]`);
    expect(placedList(typ)).toEqual([]);
    expect(fitCalls(typ)).toHaveLength(1);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-1: `page` and `bleed` together: the last wins, IMAGE_PLACE_CONFLICT once at the picture’s line', async () => {
    for (const [refs, place] of [
      ['page|bleed', 'bleed'],
      ['bleed|page', 'page'],
      ['page|bleed|page', 'page'],
    ] as const) {
      const src = `${BOOK}\n\n![[harbour.png|${refs}]]`;
      const {typ, warnings} = await convertWith(src);
      expect(placedList(typ), refs).toEqual([`${place}:assets/harbour.png`]);
      expect(storyWarnings(warnings), refs).toEqual([
        `IMAGE_PLACE_CONFLICT@${lineOf(src, '![[')}`,
      ]);
    }
  });

  it('AC-1: a placed picture is not an image-fit picture: no fit-flow call; an unplaced one beside it keeps its call', async () => {
    const src = `${BOOK}\n\n![[harbour.png|bleed]]\n\n![[chart.png]]`;
    const {typ} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(fitCalls(typ)).toHaveLength(1);
    expect(fitCalls(typ)[0]).toContain('assets/chart.png');
  });
});

describe('RPG Publisher US-019 AC-3 IMAGE_BLEED_CROPPED', () => {
  const SRC = `${BOOK}\n\n![[harbour.png|bleed]]`;
  const AT = lineOf(SRC, '![[');

  it('AC-3: a 300 × 200 px picture on the A5 page (52.5 % cut off) warns at cropWarningPercent 0, 5 and 50', async () => {
    for (const percent of [0, 5, 50]) {
      const {warnings} = await convertWith(SRC, {cropWarningPercent: percent});
      expect(storyWarnings(warnings), `${percent}`).toEqual([
        `IMAGE_BLEED_CROPPED@${AT}`,
      ]);
    }
  });

  it('AC-3: the built-in threshold (5) warns; cropWarningPercent 100 and 60 do not', async () => {
    const builtIn = await convertWith(SRC, {withCover: true});
    expect(storyWarnings(builtIn.warnings)).toEqual([
      `IMAGE_BLEED_CROPPED@${AT}`,
    ]);
    for (const percent of [60, 100]) {
      const {warnings} = await convertWith(SRC, {cropWarningPercent: percent});
      expect(storyWarnings(warnings), `${percent}`).toEqual([]);
    }
  });

  it('AC-3: the message names the share, the picture size in pixels and the page size', async () => {
    const {warnings} = await convertWith(SRC, {cropWarningPercent: 5});
    const w = warnings.find((x) => x.code === 'IMAGE_BLEED_CROPPED');
    expect(w?.line).toBe(AT);
    expect(w?.message).toMatch(/52\.5\s*%/);
    expect(w?.message).toMatch(/300\s*[×x]\s*200/);
    // The A5 test page: 148 × 210 mm trim plus 3 mm bleed on each side.
    expect(w?.message).toMatch(/154\s*[×x]\s*216/);
  });

  it('AC-3: a picture of the page’s shape (154 × 216 proportions) is not cropped: no warning at 5', async () => {
    const {typ, warnings} = await convertWith(SRC, {
      cropWarningPercent: 5,
      sizes: {harbour: [77, 108]},
    });
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-3: a `page` picture is never cropped: no warning, whatever its shape', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|page]]`,
      {cropWarningPercent: 0},
    );
    expect(placedList(typ)).toEqual(['page:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-12: the print resolution check reads the drawn size: the bleed picture is recorded 324 mm wide (918 pt)', async () => {
    const {images} = await convertWith(SRC, {cropWarningPercent: 100});
    const fact = (images ?? []).find((f) => f.file.endsWith('harbour.png'));
    expect(fact?.widthMm).toBeCloseTo(324, 0);
  });
});

describe('RPG Publisher US-019 AC-6 the caption', () => {
  it('AC-6: `bleed` with caption text → IMAGE_BLEED_CAPTION naming the text, at the picture’s line; the text is not printed', async () => {
    const src = `${BOOK}\n\n![[harbour.png|bleed|The harbour chart]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(typ).not.toContain('The harbour chart');
    expect(storyWarnings(warnings)).toEqual([
      `IMAGE_BLEED_CAPTION@${lineOf(src, '![[')}`,
    ]);
    expect(
      warnings.find((w) => w.code === 'IMAGE_BLEED_CAPTION')?.message,
    ).toContain('The harbour chart');
  });

  it('AC-6: the markdown form `![The harbour chart|bleed](…)` warns the same', async () => {
    const src = `${BOOK}\n\n![The harbour chart|bleed](assets/harbour.png)`;
    const {typ, warnings} = await convertWith(src);
    expect(typ).not.toContain('The harbour chart');
    expect(storyWarnings(warnings)).toEqual([
      `IMAGE_BLEED_CAPTION@${lineOf(src, '![')}`,
    ]);
  });

  it('AC-6: `bleed` without caption text gives no caption warning', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|bleed]]`,
    );
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-6: `page` keeps its caption and does not warn', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|page|The harbour chart]]`,
    );
    expect(typ).toContain('The harbour chart');
    expect(storyWarnings(warnings)).toEqual([]);
  });
});

describe('RPG Publisher US-019 AC-7 kinds carry placement (convert settings)', () => {
  const KINDS = {
    diagram: 90,
    plate: {place: 'bleed'},
    map: {place: 'page', min: 80},
  };

  it('AC-7: `kind plate` (group, place bleed) places the picture bleed, the kind piece not in the Typst', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|kind plate]]`,
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(restOf(placed(typ)[0] as Placed)).not.toMatch(/plate|kind/i);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-7: `kind map` (group, place page, min 80) places the picture page; the kind name is case-insensitive', async () => {
    for (const name of ['map', 'Map']) {
      const {typ} = await convertWith(
        `${BOOK}\n\n![[chart.png|kind ${name}|The harbour chart]]`,
        {images: {kinds: KINDS}},
      );
      expect(placedList(typ), name).toEqual(['page:assets/chart.png']);
      expect(restOf(placed(typ)[0] as Placed), name).toContain(
        'The harbour chart',
      );
    }
  });

  it('AC-7: the markdown form `![The harbour chart|kind map](…)` is placed page', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\n![The harbour chart|kind map](assets/chart.png)`,
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
  });

  it('AC-7: a bleed kind with caption text warns IMAGE_BLEED_CAPTION as an own `bleed` does', async () => {
    const src = `${BOOK}\n\n![[harbour.png|kind plate|The harbour chart]]`;
    const {warnings} = await convertWith(src, {images: {kinds: KINDS}});
    expect(storyWarnings(warnings)).toEqual([
      `IMAGE_BLEED_CAPTION@${lineOf(src, '![[')}`,
    ]);
  });

  it('AC-7 (guard, green today): a number kind stays a min only: not placed, the fit call carries min 0.9', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|kind diagram]]`,
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual([]);
    expect(minOf(fitCalls(typ)[0])).toBe('0.9');
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-7: a kind that is not defined places nothing', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n![[harbour.png|kind plates]]`, {
      images: {kinds: KINDS},
    });
    expect(placedList(typ)).toEqual([]);
  });
});

describe('RPG Publisher US-019 AC-8 the region marker', () => {
  it('AC-8: the line form applies to every picture inside, none outside; the marker is not printed and not a dropped comment', async () => {
    const src = [
      BOOK,
      '',
      '![[chart.png]]',
      '',
      '%% images bleed %%',
      '',
      '![[eel.png]]',
      '',
      'Between.',
      '',
      '![[crab.png]]',
      '',
      '%% /images %%',
      '',
      '![[after.png]]',
    ].join('\n');
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(fitCalls(typ).map((c) => /assets\/(\w+)\.png/.exec(c)?.[1])).toEqual(
      ['chart', 'after'],
    );
    expect(typ).not.toContain('%%');
    expect(typ).not.toMatch(/images bleed|\/images/);
    expect(warnings.map((w) => w.code)).not.toContain('COMMENT_DROPPED');
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-8: the story’s example: a heading marker, `kind plate`: eel.png bleed by the kind, crab.png page by its own piece', async () => {
    const src = [
      BOOK,
      '',
      '## Creatures of the Shoals %% images kind plate %%',
      '',
      '![[eel.png]]',
      '![[crab.png|page]]',
    ].join('\n');
    const {typ, warnings} = await convertWith(src, {
      images: {kinds: {plate: {place: 'bleed'}}},
    });
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'page:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-8: the marker on a heading prints without the marker: the heading is the plain heading', async () => {
    const src = `${BOOK}\n\n## Creatures of the Shoals %% images bleed %%\n\n![[eel.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(typ).toMatch(
      /^== Creatures of the Shoals\s+<h-creatures-of-the-shoals>$/m,
    );
    expect(typ).not.toContain('%%');
    expect(warnings.map((w) => w.code)).not.toContain('COMMENT_DROPPED');
  });

  it('AC-8: a heading region runs to the next heading of the same or a higher level; sub-headings stay inside', async () => {
    const src = [
      BOOK,
      '',
      '## Shoals %% images bleed %%',
      '',
      '![[eel.png]]',
      '',
      '### Deep water',
      '',
      '![[crab.png]]',
      '',
      '## Tides',
      '',
      '![[after.png]]',
    ].join('\n');
    const {typ} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(fitCalls(typ)).toHaveLength(1);
    expect(fitCalls(typ)[0]).toContain('assets/after.png');
  });

  it('AC-8: a heading region of level two ends at a level-one heading', async () => {
    const src = [
      '# Book',
      '',
      '## Shoals %% images bleed %%',
      '',
      '![[eel.png]]',
      '',
      '# Next chapter',
      '',
      '![[after.png]]',
    ].join('\n');
    const {typ} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/eel.png']);
    expect(fitCalls(typ)[0]).toContain('assets/after.png');
  });

  it('AC-8: a heading region as the last heading runs to the end of the note', async () => {
    const src = `${BOOK}\n\n## Shoals %% images page %%\n\n![[eel.png]]\n\nText.\n\n![[crab.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'page:assets/eel.png',
      'page:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-8: a marker in a callout, a quote or a list is not read and not printed: IMAGES_IN_CONTAINER at its line', async () => {
    const cases: [string, string, string][] = [
      [
        'a callout',
        '> [!note] Box\n> Inside %% images bleed %% text',
        'Inside',
      ],
      ['a quote', '> Quoted line\n> %% images bleed %%', '> %% images'],
      ['a list item', '- item one\n- %% images bleed %%', '- %% images'],
    ];
    for (const [where, body, find] of cases) {
      const src = `${BOOK}\n\n${body}\n\n![[eel.png]]`;
      const {typ, warnings} = await convertWith(src);
      expect(placedList(typ), where).toEqual([]);
      expect(fitCalls(typ), where).toHaveLength(1);
      expect(storyWarnings(warnings), where).toEqual([
        `IMAGES_IN_CONTAINER@${lineOf(src, find)}`,
      ]);
      expect(typ, where).not.toMatch(/images bleed/);
    }
  });

  it('AC-8: a marker in the middle of a line is not read and not printed: IMAGES_NOT_ALONE at its line', async () => {
    const src = `${BOOK}\n\nSome text %% images bleed %% more text.\n\n![[eel.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_NOT_ALONE@${lineOf(src, 'Some text')}`,
    ]);
    expect(typ).not.toMatch(/images bleed/);
  });

  it('AC-8: in a code fence the marker is printed as written, no warning, nothing placed', async () => {
    const src = `${BOOK}\n\n\`\`\`\n%% images bleed %%\n\`\`\`\n\n![[eel.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([]);
    expect(typ).toContain('%% images bleed %%');
  });

  it('AC-8: a region inside a region is ignored, the outer one applies: IMAGES_NESTED at the inner marker', async () => {
    const src = [
      BOOK,
      '',
      '%% images bleed %%',
      '',
      '![[eel.png]]',
      '',
      '%% images page %%',
      '',
      '![[crab.png]]',
      '',
      '%% /images %%',
    ].join('\n');
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_NESTED@${lineOf(src, '%% images page %%')}`,
    ]);
  });

  it('AC-8: an unclosed region runs to the end of the note: IMAGES_UNCLOSED at the opening marker', async () => {
    const src = `${BOOK}\n\n%% images bleed %%\n\n![[eel.png]]\n\nText.\n\n![[crab.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_UNCLOSED@${lineOf(src, '%% images bleed %%')}`,
    ]);
  });

  it('AC-8: an unknown piece in the marker warns IMAGES_PIECE_UNKNOWN at its line and the rest applies', async () => {
    const src = `${BOOK}\n\n%% images bleed huge %%\n\n![[eel.png]]\n\n%% /images %%`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/eel.png']);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_PIECE_UNKNOWN@${lineOf(src, '%% images bleed huge %%')}`,
    ]);
    expect(
      warnings.find((w) => w.code === 'IMAGES_PIECE_UNKNOWN')?.message,
    ).toContain('huge');
  });

  it('AC-8: the marker pieces are the reference pieces: `min 40%` in a region sets the fit min of an unplaced picture', async () => {
    const src = `${BOOK}\n\n%% images min 40% %%\n\n![[eel.png]]\n\n%% /images %%`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(minOf(fitCalls(typ)[0])).toBe('0.4');
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-8: another %% comment is not an images marker', async () => {
    const src = `${BOOK}\n\n%% a note to self %%\n\n![[eel.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([]);
  });
});

describe('RPG Publisher US-019 AC-9 precedence (one case per pair of levels per sort)', () => {
  const KINDS = {
    diagram: 90,
    plate: {place: 'bleed'},
    map: {place: 'page'},
  };
  const IN_REGION = (pieces: string, ref: string): string =>
    `${BOOK}\n\n%% images ${pieces} %%\n\n${ref}\n\n%% /images %%`;

  it('AC-9 placement, own vs region: the own `page` beats the region’s `bleed`', async () => {
    const {typ} = await convertWith(IN_REGION('bleed', '![[chart.png|page]]'), {
      images: {kinds: KINDS},
    });
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
  });

  it('AC-9 placement, own vs kind: the own `page` beats the picture’s kind plate (bleed)', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\n![[chart.png|kind plate|page]]`,
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
  });

  it('AC-9 placement, region vs kind (D6): in a `bleed` region `kind map` (page) is placed bleed — the story’s example', async () => {
    const {typ} = await convertWith(
      IN_REGION('bleed', '![[chart.png|kind map]]'),
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['bleed:assets/chart.png']);
  });

  it('AC-9 placement, kind vs preset: the kind’s place applies, without it nothing is placed', async () => {
    const withKind = await convertWith(`${BOOK}\n\n![[chart.png|kind plate]]`, {
      images: {kinds: KINDS},
    });
    expect(placedList(withKind.typ)).toEqual(['bleed:assets/chart.png']);
    const without = await convertWith(`${BOOK}\n\n![[chart.png]]`, {
      images: {kinds: KINDS},
    });
    expect(placedList(without.typ)).toEqual([]);
  });

  it('AC-9 placement, region vs preset: a `page` region places a plain picture', async () => {
    const {typ} = await convertWith(IN_REGION('page', '![[chart.png]]'), {
      images: {kinds: KINDS},
    });
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
  });

  it('AC-9 kind, own vs region (D6): a region `kind plate` changes nothing for a picture with its own `kind map` (page)', async () => {
    const {typ} = await convertWith(
      IN_REGION('kind plate', '![[chart.png|kind map]]'),
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
  });

  it('AC-9 kind, region vs none: a region `kind plate` gives a picture without a kind the kind’s place (bleed)', async () => {
    const {typ} = await convertWith(IN_REGION('kind plate', '![[chart.png]]'), {
      images: {kinds: KINDS},
    });
    expect(placedList(typ)).toEqual(['bleed:assets/chart.png']);
  });

  it('AC-9 min, own vs region: the own `min 40%` beats the region’s `min 50%`', async () => {
    const {typ, warnings} = await convertWith(
      IN_REGION('min 50%', '![[chart.png|min 40%]]'),
      {images: {kinds: KINDS}},
    );
    expect(minOf(fitCalls(typ)[0])).toBe('0.4');
    // The region marker is read, not dropped as a comment.
    expect(warnings.map((w) => w.code)).not.toContain('COMMENT_DROPPED');
  });

  it('AC-9 min, own vs kind: the own `min 40%` beats the kind diagram (90)', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\n![[chart.png|kind diagram|min 40%]]`,
      {images: {kinds: KINDS}},
    );
    expect(minOf(fitCalls(typ)[0])).toBe('0.4');
  });

  it('AC-9 min, region vs kind: the region’s `min 50%` beats the picture’s kind diagram (90)', async () => {
    const {typ} = await convertWith(
      IN_REGION('min 50%', '![[chart.png|kind diagram]]'),
      {images: {kinds: KINDS}},
    );
    expect(minOf(fitCalls(typ)[0])).toBe('0.5');
  });

  it('AC-9 min, kind vs preset: the kind diagram (90) beats the preset 70', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n![[chart.png|kind diagram]]`, {
      images: {kinds: KINDS},
    });
    expect(minOf(fitCalls(typ)[0])).toBe('0.9');
  });

  it('AC-9 min, region vs preset: the region’s `min 50%` beats the preset 70', async () => {
    const {typ} = await convertWith(IN_REGION('min 50%', '![[chart.png]]'), {
      images: {kinds: KINDS},
    });
    expect(minOf(fitCalls(typ)[0])).toBe('0.5');
  });

  it('AC-9 min, region kind vs preset: a region `kind diagram` gives a plain picture min 0.9', async () => {
    const {typ} = await convertWith(
      IN_REGION('kind diagram', '![[chart.png]]'),
      {images: {kinds: KINDS}},
    );
    expect(minOf(fitCalls(typ)[0])).toBe('0.9');
  });

  it('AC-9: the sorts are independent: a region `bleed` and an own `min 40%` place the picture bleed (the min has no use there)', async () => {
    const {typ} = await convertWith(
      IN_REGION('bleed', '![[chart.png|min 40%]]'),
      {images: {kinds: KINDS}},
    );
    expect(placedList(typ)).toEqual(['bleed:assets/chart.png']);
    expect(fitCalls(typ)).toEqual([]);
  });

  it('AC-9 (guard, green today): no piece, no region, no kind: the preset minScale 70 and nothing placed', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n![[chart.png]]`, {
      images: {kinds: KINDS},
    });
    expect(placedList(typ)).toEqual([]);
    expect(minOf(fitCalls(typ)[0])).toBe('0.7');
  });
});

describe('RPG Publisher US-019 AC-10 where a placement has no effect', () => {
  const YAML = ['might: 4', 'wits: 2', 'speed: 5'];
  const CONTEXTS: [string, (ref: string) => string, boolean][] = [
    [
      'a callout',
      (r) => `${BOOK}\n\n> [!note] Tide table\n> The lantern burns.\n>\n> ${r}`,
      false,
    ],
    ['a quote', (r) => `${BOOK}\n\n> Quoted.\n>\n> ${r}`, false],
    ['a list item', (r) => `${BOOK}\n\n- First.\n- ${r}`, false],
    [
      'a table cell',
      (r) => `${BOOK}\n\n| Name | Picture |\n|---|---|\n| Quay | ${r} |`,
      false,
    ],
    ['a link', (r) => `${BOOK}\n\n[${r}](https://example.com/lantern)`, false],
    ['a heading', (r) => `${BOOK}\n\n## Shoals ${r}\n\nText.`, false],
    ['a footnote', (r) => `${BOOK}\n\nSee the note.[^1]\n\n[^1]: ${r}`, false],
    [
      'a creature entry',
      (r) => `${BOOK}\n\n${entry('### Fen Hare', YAML, [r])}`,
      true,
    ],
    [
      'the back notes',
      (r) => `${BOOK}\n\n# Back notes\n\nNote text.\n\n${r}`,
      false,
    ],
  ];
  // A pipe inside a table cell is written `\|`.
  const ref = (inCell: boolean, piece: string): string =>
    inCell ? `![[harbour.png\\|${piece}]]` : `![[harbour.png|${piece}]]`;

  for (const piece of ['bleed', 'page']) {
    for (const [where, make, entries] of CONTEXTS) {
      const cell = where === 'a table cell';
      it(`AC-10: an own \`${piece}\` in ${where}: set as today, IMAGE_PLACE_IGNORED at the picture’s line`, async () => {
        const src = make(ref(cell, piece));
        const plain = make('![[harbour.png]]');
        const {typ, warnings} = await convertWith(src, {entries});
        const today = await convertWith(plain, {entries});
        expect(placedList(typ)).toEqual([]);
        expect(typ).toBe(today.typ);
        expect(storyWarnings(warnings)).toEqual([
          `IMAGE_PLACE_IGNORED@${lineOf(src, 'harbour.png')}`,
        ]);
        expect(
          warnings.find((w) => w.code === 'IMAGE_PLACE_IGNORED')?.message,
        ).toContain(piece);
      });
    }
  }

  for (const [where, make, entries] of CONTEXTS) {
    it(`AC-10: a region \`bleed\` around ${where}: set as today, IMAGE_PLACE_IGNORED at the picture’s line`, async () => {
      const inner = make('![[harbour.png]]');
      const src = `%% images bleed %%\n\n${inner}\n\n%% /images %%`;
      const {typ, warnings} = await convertWith(src, {entries});
      // The same note with the two marker lines blank: the lines stay.
      const today = await convertWith(`\n\n${inner}\n\n`, {entries});
      expect(placedList(typ)).toEqual([]);
      expect(typ).toBe(today.typ);
      expect(storyWarnings(warnings)).toEqual([
        `IMAGE_PLACE_IGNORED@${lineOf(src, 'harbour.png')}`,
      ]);
    });

    it(`AC-10: a kind's placement in ${where}: no effect and no warning`, async () => {
      const src = make(
        where === 'a table cell'
          ? '![[harbour.png\\|kind plate]]'
          : '![[harbour.png|kind plate]]',
      );
      const {typ, warnings} = await convertWith(src, {
        entries,
        images: {kinds: {plate: {place: 'bleed'}}},
      });
      expect(placedList(typ)).toEqual([]);
      expect(typ.split('assets/harbour.png').length - 1).toBe(1);
      expect(storyWarnings(warnings)).toEqual([]);
    });
  }

  it('AC-10: the cover is never placed: a first picture with `bleed` stays the cover', async () => {
    const src = '![[cover.png|bleed]]\n\n# Harbour\n\nThe lantern burns.';
    const {typ} = await convertWith(src, {withCover: true});
    expect(placedList(typ)).toEqual([]);
    expect(typ).toContain('assets/cover.png", width: 100%, height: 100%');
    expect(typ).toContain('fit: "cover"');
  });
});

describe('RPG Publisher US-019 AC-10 (#68, SCAR-017) the other routes of a picture', () => {
  const YAML = ['might: 4', 'wits: 2', 'speed: 5'];
  const PIC = '![[harbour.png]]';
  const KINDS = {plate: {place: 'bleed'}};
  // Every route that writes a picture and is not a paragraph of the body.
  const ROUTES: [string, string, Opts][] = [
    ['a callout title', `${BOOK}\n\n> [!note] Tides ${PIC}\n> Text.`, {}],
    ['bold text', `${BOOK}\n\n**${PIC}**`, {}],
    [
      'a callout in a list',
      `${BOOK}\n\n- Item\n\n  > [!note] T\n  > ${PIC}`,
      {},
    ],
    [
      'the run-in text of a glossary term',
      `${BOOK}\n\n## Glossary\n\n### Ebb\n\nWater falls. ${PIC}`,
      {over: {headingRules: {Glossary: 'glossary'}}},
    ],
    [
      'an entry of an entries chapter',
      `# Creatures\n\n${entry('## Fen Hare', YAML, ['Quick and shy.', '', PIC])}`,
      {entries: true, over: {headingRules: {Creatures: 'entries'}}},
    ],
    [
      'a sub-heading of an entry outside the chapters',
      `${BOOK}\n\n${entry('## Fen Hare', YAML)}\n\n### Habits\n\n${PIC}`,
      {entries: true},
    ],
    [
      'a nested entry',
      `${BOOK}\n\n${entry('## Fen Hare', YAML)}\n\n${entry('### Leveret', YAML, [PIC])}`,
      {entries: true},
    ],
    [
      'a callout in a kept passage',
      `${BOOK}\n\n%% keep %%\n\nKept.\n\n> [!note] T\n> ${PIC}\n\n%% /keep %%`,
      {},
    ],
    [
      'a kept passage in the back notes',
      `${BOOK}\n\n# Back notes\n\n%% keep %%\n\nKept.\n\n${PIC}\n\n%% /keep %%`,
      {},
    ],
    [
      'a footnote called twice',
      `${BOOK}\n\nOne.[^1] Two.[^1]\n\n[^1]: ${PIC}`,
      {},
    ],
    [
      'a callout in a column section',
      `${BOOK}\n\n## Shoals %% columns %%\n\nText.\n\n> [!note] T\n> ${PIC}`,
      {},
    ],
  ];

  for (const [where, src, opts] of ROUTES) {
    for (const minScale of [70, 100]) {
      it(`AC-10: ${where}, minScale ${minScale}: own piece and region warn once and change nothing, a kind is silent`, async () => {
        const withImages = {...opts, images: {kinds: KINDS, minScale}};
        const today = await convertWith(src, withImages);
        expect(today.typ).toContain('assets/harbour.png');
        const own = src.replace(PIC, '![[harbour.png|bleed]]');
        const got = await convertWith(own, withImages);
        expect(got.typ).toBe(today.typ);
        expect(storyWarnings(got.warnings)).toEqual([
          `IMAGE_PLACE_IGNORED@${lineOf(own, 'harbour.png')}`,
        ]);
        const region = `%% images page %%\n\n${src}`;
        const around = await convertWith(
          `${region}\n\n%% /images %%`,
          withImages,
        );
        const blank = await convertWith(`\n\n${src}`, withImages);
        expect(around.typ).toBe(blank.typ);
        expect(storyWarnings(around.warnings)).toEqual([
          `IMAGE_PLACE_IGNORED@${lineOf(region, 'harbour.png')}`,
        ]);
        const kind = await convertWith(
          src.replace(PIC, '![[harbour.png|kind plate]]'),
          withImages,
        );
        expect(placedList(kind.typ)).toEqual([]);
        expect(storyWarnings(kind.warnings)).toEqual([]);
      });
    }
  }

  it('AC-10: the illustration of an entry: an own piece warns at the block’s line, a kind does not; the output is the same', async () => {
    const make = (ref: string): string =>
      `${BOOK}\n\n${entry('## Fen Hare', [...YAML, `illustration: "${ref}"`])}`;
    const opts: Opts = {entries: true, images: {kinds: KINDS}};
    const today = await convertWith(make(PIC), opts);
    const src = make('![[harbour.png|page]]');
    const own = await convertWith(src, opts);
    expect(own.typ).toBe(today.typ);
    expect(storyWarnings(own.warnings)).toEqual([
      `IMAGE_PLACE_IGNORED@${lineOf(src, 'o2t-entry')}`,
    ]);
    const kind = await convertWith(make('![[harbour.png|kind plate]]'), opts);
    expect(storyWarnings(kind.warnings)).toEqual([]);
  });

  it('AC-10: after an entry’s end (a heading of its level) a picture is placed again', async () => {
    const src = `${BOOK}\n\n${entry('### Fen Hare', YAML)}\n\n### Tides\n\n![[harbour.png|bleed]]`;
    const {typ, warnings} = await convertWith(src, {entries: true});
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-10: an entry whose heading carries a keep marker: the picture in it is not placed', async () => {
    const src = `${BOOK}\n\n${entry('### Fen Hare %% keep %%', YAML, ['![[harbour.png|bleed]]'])}`;
    const {typ, warnings} = await convertWith(src, {entries: true});
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([
      // The entry's keep rule (US-053 AC-8), then the picture.
      `KEEP_BREAK_DROPPED@${lineOf(src, '### Fen')}`,
      `IMAGE_PLACE_IGNORED@${lineOf(src, 'harbour.png')}`,
    ]);
  });

  it('AC-10: both pieces in a container: one warning, naming the last', async () => {
    const src = `${BOOK}\n\n> ![[harbour.png|page|bleed]]`;
    const {warnings} = await convertWith(src);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGE_PLACE_IGNORED@${lineOf(src, 'harbour.png')}`,
    ]);
    expect(
      warnings.find((w) => w.code === 'IMAGE_PLACE_IGNORED')?.message,
    ).toContain('bleed');
  });

  it('AC-10: a missing picture in a container warns ASSET_MISSING only', async () => {
    const {warnings} = await convertWith(`${BOOK}\n\n> ![[none.png|bleed]]`);
    expect(warnings.map((w) => w.code)).toEqual(['ASSET_MISSING']);
  });
});

describe('RPG Publisher US-019 AC-12 image fit and keep', () => {
  it('AC-12: a placed picture gets no fit-flow call, an unplaced one does (the fit is on)', async () => {
    const plain = await convertWith(`${BOOK}\n\n![[harbour.png]]`);
    expect(fitCalls(plain.typ)).toHaveLength(1);
    for (const piece of ['bleed', 'page']) {
      const {typ} = await convertWith(`${BOOK}\n\n![[harbour.png|${piece}]]`);
      expect(fitCalls(typ), piece).toEqual([]);
      expect(typ, piece).not.toContain('<o2t-fit-1>');
    }
  });

  it('AC-12 (D7): a placed picture inside a kept passage is not placed: KEEP_BREAK_DROPPED at the picture’s line, the keep stays', async () => {
    const src = `${BOOK}\n\n%% keep %%\n\nKept text.\n\n![[harbour.png|bleed]]\n\n%% /keep %%\n\nAfter.`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(typ).toContain('<o2t-keep-start>');
    expect(storyWarnings(warnings)).toEqual([
      `KEEP_BREAK_DROPPED@${lineOf(src, '![[')}`,
    ]);
  });

  it('AC-12 (D7): the same for `page` in a heading’s keep region', async () => {
    const src = `${BOOK}\n\n## Shoals %% keep %%\n\nKept text.\n\n![[harbour.png|page]]\n\n## Tides\n\nAfter.`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([
      `KEEP_BREAK_DROPPED@${lineOf(src, '![[')}`,
    ]);
  });

  it('AC-12 (D7): own piece, region and kind are dropped alike; the output is that of an unplaced picture', async () => {
    const opts: Opts = {images: {kinds: {plate: {place: 'bleed'}}}};
    const make = (ref: string): string =>
      `${BOOK}\n\n%% keep %%\n\nKept text.\n\n${ref}\n\n%% /keep %%\n\nAfter.`;
    const today = await convertWith(make('![[harbour.png]]'), opts);
    const own = make('![[harbour.png|page|bleed]]');
    const got = await convertWith(own, opts);
    expect(got.typ).toBe(today.typ);
    expect(storyWarnings(got.warnings)).toEqual([
      `KEEP_BREAK_DROPPED@${lineOf(own, '![[')}`,
    ]);
    // A kind's placement would have worked here without the keep, so it warns.
    const kind = make('![[harbour.png|kind plate]]');
    const byKind = await convertWith(kind, opts);
    expect(placedList(byKind.typ)).toEqual([]);
    expect(storyWarnings(byKind.warnings)).toEqual([
      `KEEP_BREAK_DROPPED@${lineOf(kind, '![[')}`,
    ]);
    const region = `%% images page %%\n\n${make('![[harbour.png]]')}\n\n%% /images %%`;
    const byRegion = await convertWith(region, opts);
    expect(placedList(byRegion.typ)).toEqual([]);
    expect(storyWarnings(byRegion.warnings)).toEqual([
      `KEEP_BREAK_DROPPED@${lineOf(region, '![[')}`,
    ]);
  });

  it('AC-12 (D7): the picture right after a kept passage is placed', async () => {
    const src = `${BOOK}\n\n%% keep %%\n\nKept text.\n\n%% /keep %%\n\n![[harbour.png|bleed]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });
});

describe('RPG Publisher US-019 AC-14 books without a placement are unchanged', () => {
  const NOTES: [string, string][] = [
    ['text only', `${BOOK}\n\nA second paragraph.\n\n## Tides\n\nMore text.`],
    [
      'pictures with and without pieces',
      `${BOOK}\n\n![[harbour.png]]\n\n![[chart.png|min 40%|The harbour chart]]\n\n![[map.png|kind diagram]]\n\n![Lantern|300](assets/eel.png)`,
    ],
    [
      'look-alike words',
      `${BOOK}\n\n![[harbour.png|pages]]\n\n![[chart.png|full page]]\n\n![[page.png|bleed 3]]`,
    ],
    [
      'other comments and a code fence with the marker',
      `${BOOK}\n\n%% a note to self %%\n\n\`\`\`\n%% images bleed %%\n\`\`\`\n\n![[crab.png]]`,
    ],
  ];

  it('AC-14 (guard, green today): no placement anywhere → no o2t-place call and no o2t-place helper', async () => {
    for (const [name, src] of NOTES) {
      const {typ, warnings} = await convertWith(src, {
        images: {kinds: {diagram: 90, plate: {place: 'bleed'}}},
      });
      expect(typ, name).not.toContain('o2t-place');
      expect(storyWarnings(warnings), name).toEqual([]);
    }
  });

  it('AC-14 (guard, green today): a kind with `place` that no picture uses changes nothing: byte for byte', async () => {
    for (const [name, src] of NOTES) {
      const plain = await convertWith(src, {images: {kinds: {diagram: 90}}});
      const withPlace = await convertWith(src, {
        images: {kinds: {diagram: 90, plate: {place: 'bleed'}}},
      });
      expect(withPlace.typ, name).toBe(plain.typ);
    }
  });

  it('AC-14 (guard, green today): the cover setting and the images setting do not make the helper appear', async () => {
    for (const [name, src] of NOTES) {
      const {typ} = await convertWith(src, {withCover: true});
      expect(typ, name).not.toContain('o2t-place');
    }
  });

  it('AC-14: with a placed picture the preamble defines the helper once; without one it does not', async () => {
    const withPlace = await convertWith(`${BOOK}\n\n![[harbour.png|bleed]]`);
    expect(withPlace.typ.split('#let o2t-place(').length - 1).toBe(1);
    const without = await convertWith(`${BOOK}\n\n![[harbour.png]]`);
    expect(without.typ).not.toContain('o2t-place');
  });
});

// Added while coding #65 (2026-12-15): cases the G2 tests left open.
describe('RPG Publisher US-019 AC-1, AC-3 placing without the other settings', () => {
  it('AC-1, AC-3: placed with the image fit off (minScale 100)', async () => {
    const src = `${BOOK}\n\n![[harbour.png|bleed]]\n\n![[chart.png|page]]`;
    const {typ, warnings} = await convertWith(src, {
      images: {minScale: 100},
      withCover: true,
    });
    expect(placedList(typ)).toEqual([
      'bleed:assets/harbour.png',
      'page:assets/chart.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGE_BLEED_CROPPED@${lineOf(src, 'harbour')}`,
    ]);
  });

  it('AC-3: without cover settings (a bare `convert` call; the plugin always has them) there is no threshold and no crop warning, as for the cover', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[harbour.png|bleed]]`,
    );
    expect(placedList(typ)).toEqual(['bleed:assets/harbour.png']);
    expect(storyWarnings(warnings)).toEqual([]);
  });

  it('AC-1: a picture in the middle of a paragraph is placed; the text around it stays', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\nBefore it ![[chart.png|page]] and after.`,
    );
    expect(placedList(typ)).toEqual(['page:assets/chart.png']);
    expect(typ).toContain('Before it');
    expect(typ).toContain('and after.');
  });

  it('AC-1: a missing file is not placed: the placeholder and ASSET_MISSING as today, no helper', async () => {
    const {typ, warnings} = await convertWith(
      `${BOOK}\n\n![[nowhere.png|bleed]]`,
    );
    expect(typ).not.toContain('o2t-place');
    expect(typ).toContain('Missing image: nowhere.png');
    expect(warnings.map((w) => w.code)).toEqual(['ASSET_MISSING']);
  });
});

// Added while coding #67: cases the G2 tests do not cover.
describe('RPG Publisher US-019 AC-7 to AC-9 regions and kinds, further cases (#67)', () => {
  const KINDS = {diagram: 90, plate: {place: 'bleed'}, map: {place: 'page'}};

  it('AC-8: markers directly above and below the text, without blank lines, are read as with keep', async () => {
    for (const end of [
      '![[eel.png]]',
      'Text.',
      '- item',
      '> Quoted.',
      '<b>x',
    ]) {
      const src = `${BOOK}\n%% images min 40% bleed %%\n![[crab.png]]\n\n${end}\n%% /images %%\n![[after.png]]`;
      const {typ, warnings} = await convertWith(src);
      expect(placedList(typ), end).toEqual([
        'bleed:assets/crab.png',
        ...(end.startsWith('![[') ? ['bleed:assets/eel.png'] : []),
      ]);
      expect(fitCalls(typ), end).toHaveLength(1);
      expect(fitCalls(typ)[0], end).toContain('assets/after.png');
      expect(storyWarnings(warnings), end).toEqual([]);
    }
  });

  it('AC-8: a marker line with other text after it, or another %% line, does not end the paragraph', async () => {
    const other = await convertWith(`${BOOK}\n%% imagesque %%\nMore.`);
    expect(other.typ).toContain('The lantern burns.\nMore.');
    const {warnings} = await convertWith(
      `${BOOK}\n%% images bleed %% More.\n\n![[eel.png]]`,
    );
    expect(storyWarnings(warnings)).toEqual(['IMAGES_NOT_ALONE@4']);
  });

  it('AC-8: a region inside a heading region: nested, its closer is consumed, the heading region goes on', async () => {
    const src = `${BOOK}\n\n## Shoals %% images bleed %%\n\n%% images page %%\n\n![[eel.png]]\n\n%% /images %%\n\n![[crab.png]]\n\n## Tides\n\n![[after.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_NESTED@${lineOf(src, '%% images page')}`,
    ]);
  });

  it('AC-8: a marked heading of the same level opens its own region; a marked sub-heading is nested', async () => {
    const src = `${BOOK}\n\n## Shoals %% images bleed %%\n\n### Deep %% images page %%\n\n![[eel.png]]\n\n## Tides %% images page %%\n\n![[crab.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'page:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual([
      `IMAGES_NESTED@${lineOf(src, '### Deep')}`,
    ]);
  });

  it('AC-8: a closer without a region warns IMAGES_UNCLOSED; on a heading it is not alone', async () => {
    const src = `${BOOK}\n\n%% /images %%\n\n## Shoals %% /images %%\n\n![[eel.png]]`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([]);
    expect(storyWarnings(warnings)).toEqual([
      'IMAGES_UNCLOSED@5',
      'IMAGES_NOT_ALONE@7',
    ]);
    expect(typ).toMatch(/^== Shoals\s+<h-shoals>$/m);
  });

  it('AC-8: page and bleed in one marker: the last wins, one conflict at the marker; no piece at all warns', async () => {
    const src = `${BOOK}\n\n%% images page bleed %%\n\n![[eel.png]]\n\n![[crab.png]]\n\n%% /images %%`;
    const {typ, warnings} = await convertWith(src);
    expect(placedList(typ)).toEqual([
      'bleed:assets/eel.png',
      'bleed:assets/crab.png',
    ]);
    expect(storyWarnings(warnings)).toEqual(['IMAGE_PLACE_CONFLICT@5']);
    const empty = await convertWith(
      `${BOOK}\n\n%% images %%\n\n![[eel.png]]\n\n%% /images %%`,
    );
    expect(placedList(empty.typ)).toEqual([]);
    expect(storyWarnings(empty.warnings)).toEqual(['IMAGES_PIECE_UNKNOWN@5']);
  });

  it('AC-8: `min 5%` is out of range: unknown, named whole; `min 40 %` and any case are read', async () => {
    const src = `${BOOK}\n\n%% Images Kind Diagram min 5% %%\n\n![[eel.png]]\n\n%% /IMAGES %%`;
    const low = await convertWith(src, {images: {kinds: KINDS}});
    expect(minOf(fitCalls(low.typ)[0])).toBe('0.9');
    expect(
      low.warnings.find((w) => w.code === 'IMAGES_PIECE_UNKNOWN')?.message,
    ).toContain('"min 5%"');
    const wide = await convertWith(src.replace('min 5%', 'min 40 %'), {
      images: {kinds: KINDS},
    });
    expect(minOf(fitCalls(wide.typ)[0])).toBe('0.4');
    expect(storyWarnings(wide.warnings)).toEqual([]);
  });

  it('AC-8: on one heading with keep and columns, every marker is read and none printed', async () => {
    const m = ['%% images min 40% %%', '%% keep %%', '%% columns %%'];
    for (const order of permutations(m)) {
      const {typ, warnings} = await convertWith(
        `${BOOK}\n\n## Shoals ${order.join(' ')}\n\nText.\n\n![[eel.png]]`,
      );
      const where = order.join(' ');
      expect(typ, where).toMatch(/== Shoals\s+<h-shoals>$/m);
      expect(typ, where).not.toContain('%%');
      expect(typ, where).toContain('<o2t-keep-start>');
      expect(typ, where).toContain('#o2t-columns(');
      expect(minOf(fitCalls(typ)[0]), where).toBe('0.4');
      expect(
        warnings.map((w) => w.code),
        where,
      ).toEqual([]);
    }
  });

  it('AC-9: a region’s min reaches a picture in a callout, which stays in its box', async () => {
    const {typ} = await convertWith(
      `${BOOK}\n\n%% images min 40% %%\n\n> [!note] Box\n> Text.\n>\n> ![[eel.png]]\n\n%% /images %%`,
    );
    expect(minOf(/#fit-flow\(.*/.exec(typ)?.[0])).toBe('0.4');
  });

  it('AC-3, AC-7, AC-8: a picture placed by its region or kind is checked for its crop, with the image fit off too', async () => {
    for (const body of [
      '%% images bleed %%\n\n![[eel.png]]\n\n%% /images %%',
      '%% images kind plate %%\n\n![[eel.png]]\n\n%% /images %%',
      '\n\n![[eel.png|kind Plate]]\n\n',
    ]) {
      for (const minScale of [70, 100]) {
        const {typ, warnings} = await convertWith(`${BOOK}\n\n${body}`, {
          images: {minScale, kinds: KINDS},
          cropWarningPercent: 5,
        });
        const where = `${body} at ${minScale}`;
        expect(placedList(typ), where).toEqual(['bleed:assets/eel.png']);
        expect(storyWarnings(warnings), where).toEqual([
          'IMAGE_BLEED_CROPPED@7',
        ]);
      }
    }
  });
});
