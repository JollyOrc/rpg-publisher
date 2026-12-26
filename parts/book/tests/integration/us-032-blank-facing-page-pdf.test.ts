// US-032 AC-3 (amended 2026-12-26, RPG Publisher #128) — a facing page that
// would stay blank takes the illustration of an automatically laid out entry.
// Source of truth: docs/user-stories/US-032-entry-fit-overflow-and-auto-layout.md.
// Expected pages and sizes: the story's example and the control run of G0
// (the unchanged code), docs/state/30_scar_checks.md, 2026-12-26.
import {afterAll, describe, expect, it} from 'vitest';
import {
  entryLayoutWarnings,
  sectionWarnings,
  type EntryEndFact,
} from '../../src/core/entries/report';
import {bookSettings, filler} from '../support/book';
import {ENTRIES, entry} from '../support/entries';
import {
  compileEntries,
  disposeEntriesCompiler,
  type CompiledEntries,
} from '../support/entries-pdf';
import {png} from '../support/images';

afterAll(disposeEntriesCompiler);

/** Several compiles per test; about 0.1 s each alone (measured at G0). */
const SLOW = 60_000;
const MM = 72 / 25.4;
const RATIOS = {
  'r4-1': png(400, 100),
  'r3-2': png(300, 200),
  'r1-1': png(200, 200),
  'r2-3': png(200, 300),
  'r1-2': png(100, 200),
};
type Ratio = keyof typeof RATIOS;
const IMAGES = Object.fromEntries(
  Object.entries(RATIOS).map(([k, v]) => [`Sample/assets/${k}.png`, v]),
);

const LEDE =
  'Fen hares are quick and shy. They live in reed beds and flee at the first sound.';

/** An entry with `paragraphs` two-line paragraphs after its opening one. */
function e(
  name: string,
  paragraphs: number,
  image?: Ratio,
  layout = 'auto',
): string {
  const yaml = ['might: 4', `layout: ${layout}`];
  if (image !== undefined)
    yaml.push(`illustration: "![](assets/${image}.png)"`);
  return entry(`### ${name}`, yaml, [LEDE, '', filler(paragraphs, name)]);
}
const section = (name: string, ...entries: string[]): string =>
  [`## ${name}`, '', `${name} intro.`, '', ...entries.flatMap((x) => [x, ''])]
    .join('\n')
    .concat('\n');
const book = (...sections: string[]): string =>
  ['# Menagerie', '', ...sections].join('\n');

const HARE = e('Fen Hare', 2);
const OWL = e('Marsh Owl', 2);
const STAG = e('Bog Stag', 14, 'r3-2');

const compile = (
  source: string,
  over: Record<string, unknown> = {},
): Promise<CompiledEntries> =>
  compileEntries(source, {
    over: {
      headingRules: {Menagerie: 'entries'},
      entries: {...ENTRIES, image: {minScale: 70}},
      ...over,
    },
    images: IMAGES,
  });

/** `[heading, layout, first page, last page]` of every entry, in order. */
const layouts = (c: CompiledEntries): [string, string, number, number][] =>
  c.places.map((p) => {
    const end = c.ends.find((x) => x.heading === p.heading);
    if (end === undefined) throw new Error(`no end for ${p.heading}`);
    return [p.heading, p.layout, p.page, end.page];
  });
/** The warnings of the layout, as the export makes them, `CODE message`. */
const warnings = (c: CompiledEntries, emptyWarn = 50): string[] => {
  const ends = c.ends as EntryEndFact[];
  return [
    ...entryLayoutWarnings(c.places, ends, {emptyWarn}),
    ...sectionWarnings(c.sections, c.places, ends),
  ].map((w) => `${w.code} ${w.message}`);
};
/** The drawn sizes of the images on a page (1-based), whole mm. */
const sizes = (c: CompiledEntries, page: number): [number, number][] =>
  (c.pages[page - 1]?.images ?? []).map((i) => [
    Math.round(i.width / MM),
    Math.round(i.height / MM),
  ]);

describe('US-032 AC-3 (#128) the example', () => {
  it(
    'a shrunk landscape illustration moves to the blank right page, at full width; the text stays; no page is added',
    async () => {
      const c = await compile(
        book(section('Beasts', HARE, OWL, e('Reed Cat', 8, 'r3-2'), STAG)),
      );
      expect(layouts(c)).toEqual([
        ['Fen Hare', 'page-text', 2, 2],
        ['Marsh Owl', 'page-text', 3, 3],
        ['Reed Cat', 'spread-landscape', 4, 5],
        ['Bog Stag', 'spread-landscape', 6, 7],
      ]);
      expect(c.pages).toHaveLength(7);
      expect(sizes(c, 4)).toEqual([]);
      expect(sizes(c, 5)).toEqual([[113, 75]]);
      expect(c.pages[3]?.text).toContain('Reed Cat 0 lorem');
      expect(c.pages[3]?.text).toContain('Reed Cat 7 lorem');
      expect(c.pages[4]?.text).not.toContain('lorem');
      expect(warnings(c)).toEqual([
        'ENTRY_AUTO "Fen Hare": page-text',
        'ENTRY_AUTO "Marsh Owl": page-text',
        'ENTRY_AUTO "Reed Cat": spread-landscape',
        'ENTRY_AUTO "Bog Stag": spread-landscape',
      ]);
    },
    SLOW,
  );

  it(
    'a portrait illustration moves too and fills the right page',
    async () => {
      const c = await compile(
        book(section('Beasts', HARE, OWL, e('Reed Cat', 4, 'r1-2'), STAG)),
      );
      expect(layouts(c)[2]).toEqual(['Reed Cat', 'spread-portrait', 4, 5]);
      expect(c.pages).toHaveLength(7);
      expect(sizes(c, 4)).toEqual([]);
      expect(sizes(c, 5)).toEqual([[85, 170]]);
      expect(warnings(c)).toContain('ENTRY_AUTO "Reed Cat": spread-portrait');
      expect(warnings(c).join('\n')).not.toContain('ENTRY_UNPAIRED');
    },
    SLOW,
  );
});

describe('US-032 AC-3 (#128) every shape and text length', () => {
  // Paragraph counts from short text to nearly a full page (G0: all of them
  // take a page layout in the control run).
  for (const ratio of Object.keys(RATIOS) as Ratio[]) {
    it(
      `${ratio}: the illustration moves at every length, never smaller than beside a partner`,
      async () => {
        const kind = ['r2-3', 'r1-2'].includes(ratio)
          ? 'portrait'
          : 'landscape';
        for (const n of [1, 3, 5, 7]) {
          const cat = e('Reed Cat', n, ratio);
          const alone = await compile(book(section('Beasts', cat, STAG)));
          const paired = await compile(book(section('Beasts', cat, OWL, STAG)));
          expect(layouts(paired)[0], `control ${n}`).toEqual([
            'Reed Cat',
            `page-${kind}`,
            2,
            2,
          ]);
          expect(layouts(alone), `${n}`).toEqual([
            ['Reed Cat', `spread-${kind}`, 2, 3],
            ['Bog Stag', 'spread-landscape', 4, 5],
          ]);
          expect(alone.pages.length, `${n}`).toBe(paired.pages.length);
          const [before] = sizes(paired, 2);
          const [after] = sizes(alone, 3);
          expect(before, `${n}`).toBeDefined();
          expect(after?.[0] ?? 0, `${n}`).toBeGreaterThanOrEqual(
            before?.[0] ?? Infinity,
          );
        }
      },
      SLOW,
    );
  }

  it(
    'AC-9: a very wide picture alone on its page warns ENTRY_SPREAD_EMPTY only below its 42 %',
    async () => {
      const c = await compile(
        book(section('Beasts', e('Reed Cat', 3, 'r4-1'), STAG)),
      );
      const empty = (at: number): string[] =>
        warnings(c, at).filter((w) => w.includes('SPREAD_EMPTY "Reed Cat"'));
      expect(empty(50)).toEqual([]);
      expect(empty(40)).toEqual([
        'ENTRY_SPREAD_EMPTY "Reed Cat": spread-landscape, right page 42 % empty – consider an illustration or trimming',
      ]);
    },
    SLOW,
  );
});

describe('US-032 AC-3 (#128) what follows the entry', () => {
  const CAT = e('Reed Cat', 4, 'r3-2');

  it(
    'the end of the book, another chapter, the quick reference: the illustration moves',
    async () => {
      const source = book(section('Beasts', HARE, OWL, CAT));
      const runs: [string, CompiledEntries][] = [
        ['end of the book', await compile(source)],
        ['chapter', await compile(`${source}\n# After\n\nLater text.\n`)],
        [
          'quick reference',
          await compile(source, {
            entries: {...ENTRIES, image: {minScale: 70}, quickReference: true},
          }),
        ],
      ];
      for (const [name, c] of runs) {
        expect(layouts(c)[2], name).toEqual([
          'Reed Cat',
          'spread-landscape',
          4,
          5,
        ]);
        expect(sizes(c, 5), name).toEqual([[113, 75]]);
      }
      // What follows starts on page 6, as in the control run.
      expect(runs[0]?.[1].pages).toHaveLength(5);
      expect(runs[1]?.[1].pages).toHaveLength(6);
      expect(runs[1]?.[1].pages[5]?.text).toContain('Later text.');
      expect(runs[2]?.[1].pages).toHaveLength(6);
      expect(runs[2]?.[1].pages[5]?.text).toContain('Quick Reference');
    },
    SLOW,
  );

  it(
    "US-033 AC-3: the next section's opener keeps the right page; the illustration stays",
    async () => {
      const c = await compile(
        book(
          section('Beasts', HARE, OWL, CAT),
          section('Horrors', e('Bog Wight', 2)),
        ),
      );
      expect(layouts(c)[2]).toEqual(['Reed Cat', 'page-landscape', 4, 4]);
      expect(c.sections.find((s) => s.section === 'Horrors')?.page).toBe(5);
      expect(warnings(c).join('\n')).not.toMatch(/UNPAIRED|BLANK_PAGE/);
    },
    SLOW,
  );

  it(
    'a partner takes the right page: the illustration is back under the text',
    async () => {
      const c = await compile(
        book(section('Beasts', HARE, OWL, CAT, e('Eel', 1), STAG)),
      );
      expect(layouts(c).slice(2)).toEqual([
        ['Reed Cat', 'page-landscape', 4, 4],
        ['Eel', 'page-text', 5, 5],
        ['Bog Stag', 'spread-landscape', 6, 7],
      ]);
    },
    SLOW,
  );

  it(
    'US-031 AC-8: the second of a pair, already on the right page, keeps its page layout',
    async () => {
      const c = await compile(book(section('Beasts', HARE, CAT, STAG)));
      expect(layouts(c)).toEqual([
        ['Fen Hare', 'page-text', 2, 2],
        ['Reed Cat', 'page-landscape', 3, 3],
        ['Bog Stag', 'spread-landscape', 4, 5],
      ]);
      expect(c.pages).toHaveLength(5);
    },
    SLOW,
  );

  it(
    'AC-11: two unpaired entries in one section both move',
    async () => {
      const c = await compile(
        book(
          section('Beasts', CAT, STAG, e('Heron', 2, 'r1-2'), e('Boar', 14)),
        ),
      );
      expect(layouts(c)).toEqual([
        ['Reed Cat', 'spread-landscape', 2, 3],
        ['Bog Stag', 'spread-landscape', 4, 5],
        ['Heron', 'spread-portrait', 6, 7],
        ['Boar', 'spread-text', 8, 9],
      ]);
      expect(warnings(c).join('\n')).not.toContain('ENTRY_UNPAIRED');
    },
    SLOW,
  );
});

describe('US-032 AC-3, AC-11 (#128) replaced layouts and the unchanged cases', () => {
  it(
    'AC-11: a layout replaced by the automatic choice moves too, reported once as the conflict',
    async () => {
      const cat = e('Reed Cat', 4, 'r3-2', 'page-portrait');
      const c = await compile(book(section('Beasts', HARE, OWL, cat, STAG)));
      expect(layouts(c)[2]).toEqual(['Reed Cat', 'spread-landscape', 4, 5]);
      expect(warnings(c).filter((w) => w.includes('Reed Cat'))).toEqual([
        'ENTRY_LAYOUT_CONFLICT "Reed Cat": page-portrait → spread-landscape (image is landscape)',
      ]);
    },
    SLOW,
  );

  it(
    'a written page layout and an entry without an illustration stay, with ENTRY_UNPAIRED',
    async () => {
      const rows: [string, string][] = [
        [e('Reed Cat', 4, 'r3-2', 'page-landscape'), 'page-landscape'],
        [e('Reed Cat', 4, 'r1-2', 'page-portrait'), 'page-portrait'],
        [e('Reed Cat', 4), 'page-text'],
      ];
      for (const [cat, layout] of rows) {
        const c = await compile(book(section('Beasts', HARE, OWL, cat, STAG)));
        expect(layouts(c)[2]).toEqual(['Reed Cat', layout, 4, 4]);
        expect(sizes(c, 5), layout).toEqual([]);
        expect(warnings(c), layout).toContain('ENTRY_UNPAIRED "Reed Cat"');
      }
    },
    SLOW,
  );

  it(
    'AC-11: without facing pages nothing changes',
    async () => {
      const cat = e('Reed Cat', 4, 'r3-2');
      const c = await compile(book(section('Beasts', HARE, OWL, cat, STAG)), {
        page: {...bookSettings({facingPages: false}).page},
      });
      expect(layouts(c).slice(2)).toEqual([
        ['Reed Cat', 'page-landscape', 4, 4],
        ['Bog Stag', 'spread-landscape', 5, 6],
      ]);
    },
    SLOW,
  );
});
