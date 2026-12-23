// US-047 AC-1 to AC-8, AC-13 — the "needs N %" sentence, built in
// TypeScript from the compile's records: `fitDecisionWarnings` for
// IMAGE_FLOATED / IMAGE_MOVED (`<o2t-fit-decision>` with `need`, `min`) and
// `entryLayoutWarnings` for ENTRY_OVERFLOW (`<o2t-entry-end>` with `runOn`,
// `need`, `min`, `textLines`). A record without the new fields (an older
// engine) gives today's text unchanged. The numbers come from the compile;
// they are checked with the real compiler in
// tests/integration/us-047-lone-picture-pdf.test.ts and
// tests/integration/us-047-flow-need-pdf.test.ts.
// Source of truth: docs/user-stories/US-047-fit-feedback-and-lone-pictures.md.
// Red until US-047 is implemented (G2, 2026-12-03).
import {describe, expect, it} from 'vitest';
import {fitDecisionWarnings} from '../../src/core/emit';
import {type Warning} from '../../src/core/emit/context';
import {entryLayoutWarnings} from '../../src/core/entries/report';
import {type EntryEnd, type EntryPlace} from '../support/entries-pdf';

type Entries = Parameters<typeof entryLayoutWarnings>;
const entryWarnings = (places: EntryPlace[], ends: EntryEnd[]): Warning[] =>
  entryLayoutWarnings(
    places as unknown as Entries[0],
    ends as unknown as Entries[1],
    {emptyWarn: 0},
  );
const texts = (ws: readonly Warning[]): string[] =>
  ws.map((w) => `${w.code} ${w.message}`);

const P = (heading: string, layout: string, page: number): EntryPlace => ({
  heading,
  layout,
  size: layout.startsWith('page') ? 'page' : 'spread',
  page,
});
const E = (
  heading: string,
  page: number,
  extra: Partial<EntryEnd> = {},
): EntryEnd => ({heading, page, overflowLines: 0, ...extra});

const FLOATED =
  'Image "map.png" did not fit after its text; placed at the top of the next page';
const MOVED =
  'Image "map.png" did not fit after its text; moved to the next page, the space before it stays empty';
const NO_SCALE = 'It does not fit there at any allowed scale (10–100 %).';

describe('US-047 AC-1, AC-2 flow pictures: the needed scale', () => {
  it("US-047 AC-1: IMAGE_FLOATED and IMAGE_MOVED get the needed scale and the run's minScale", () => {
    expect(
      fitDecisionWarnings([
        {d: 'float', line: 12, name: 'map.png', need: 52, min: 70},
        {d: 'move', line: 20, name: 'map.png', need: 52, min: 70},
      ]),
    ).toEqual([
      {
        code: 'IMAGE_FLOATED',
        message: `${FLOATED}. It needs 52 % to fit there; minScale for this run is 70 %.`,
        line: 12,
      },
      {
        code: 'IMAGE_MOVED',
        message: `${MOVED}. It needs 52 % to fit there; minScale for this run is 70 %.`,
        line: 20,
      },
    ]);
  });

  it('US-047 AC-1 (SCAR-019): minScale 10, 50, 99 are printed as given while the needed scale is under it', () => {
    // Amended 2026-12-23 (RPG Publisher #116, US-047 AC-20): the row
    // [10, 10] (need = min) moved to the AC-20 block below, where its
    // sentence is left out.
    for (const [need, min] of [
      [10, 50],
      [31, 50],
      [98, 99],
    ] as const) {
      const [w] = fitDecisionWarnings([
        {d: 'move', line: 3, name: 'map.png', need, min},
      ]);
      expect(w?.message).toBe(
        `${MOVED}. It needs ${need} % to fit there; minScale for this run is ${min} %.`,
      );
    }
  });

  it('US-047 AC-2: a needed scale under 10 is not printed; 9 and 0 give the "any allowed scale" sentence, 10 still a number', () => {
    const one = (need: number): string =>
      fitDecisionWarnings([
        {d: 'float', line: 3, name: 'map.png', need, min: 70},
      ])[0]?.message ?? '';
    expect(one(9)).toBe(`${FLOATED}. ${NO_SCALE}`);
    expect(one(0)).toBe(`${FLOATED}. ${NO_SCALE}`);
    expect(one(6)).toBe(`${FLOATED}. ${NO_SCALE}`);
    expect(one(10)).toBe(
      `${FLOATED}. It needs 10 % to fit there; minScale for this run is 70 %.`,
    );
  });

  it("US-047 AC-13: a record without need (an older engine) gives today's text; full and shrink still give none", () => {
    expect(
      fitDecisionWarnings([
        {d: 'float', line: 12, name: 'map.png'},
        {d: 'move', line: 20, name: 'map.png', min: 70},
        {d: 'full', line: 3, name: 'a.png', need: 100, min: 70},
        {d: 'shrink', line: 5, name: 'b.png', need: 80, min: 70},
      ]).map((w) => w.message),
    ).toEqual([FLOATED, MOVED]);
  });

  it("US-047 AC-13 (SCAR-023): a need that is not a whole number, or no min, is not printed (today's text, never a made-up number)", () => {
    const one = (extra: Record<string, unknown>): string =>
      fitDecisionWarnings([{d: 'move', line: 3, name: 'map.png', ...extra}])[0]
        ?.message ?? '';
    expect(one({need: 52.5, min: 70})).toBe(MOVED);
    expect(one({need: '52', min: 70})).toBe(MOVED);
    expect(one({need: 52})).toBe(MOVED);
    expect(one({need: 52, min: 'x'})).toBe(MOVED);
  });
});

describe('US-047 AC-20 (RPG Publisher #116, owner D2): the needed scale is printed only when it is under the min that applies', () => {
  const move = (need: number, min: number, extra: object = {}): string =>
    fitDecisionWarnings([
      {d: 'move', line: 12, name: 'grid.png', need, min, ...extra},
    ])[0]?.message ?? '';
  const float = (need: number, min: number, extra: object = {}): string =>
    fitDecisionWarnings([
      {d: 'float', line: 12, name: 'grid.png', need, min, ...extra},
    ])[0]?.message ?? '';
  const MOVED_G =
    'Image "grid.png" did not fit after its text; moved to the next page, the space before it stays empty';
  const FLOATED_G =
    'Image "grid.png" did not fit after its text; placed at the top of the next page';

  it('AC-20 example 1: need 183 with minScale 60 — the first sentence alone, unchanged in its words', () => {
    expect(move(183, 60)).toBe(MOVED_G);
  });

  it('AC-20 examples 2 to 5: need 100, 99 and 60 with minScale 60 are left out (the boundary is in); 59 stays with its sentence', () => {
    expect(move(100, 60)).toBe(MOVED_G);
    expect(move(99, 60)).toBe(MOVED_G);
    expect(move(60, 60)).toBe(MOVED_G);
    expect(move(59, 60)).toBe(
      `${MOVED_G}. It needs 59 % to fit there; minScale for this run is 60 %.`,
    );
  });

  it('AC-20 example 6: need 75 with minScale 80 is under the min and stays', () => {
    expect(move(75, 80)).toBe(
      `${MOVED_G}. It needs 75 % to fit there; minScale for this run is 80 %.`,
    );
  });

  it('AC-20 example 7 (SCAR-017, the same pattern): IMAGE_FLOATED with need 183 ends after its first sentence; need 59 with min 60 keeps its sentence', () => {
    expect(float(183, 60)).toBe(FLOATED_G);
    expect(float(60, 60)).toBe(FLOATED_G);
    expect(float(59, 60)).toBe(
      `${FLOATED_G}. It needs 59 % to fit there; minScale for this run is 60 %.`,
    );
  });

  it('AC-20 example 8: a record with `minOf: "picture"` follows the same rule; the picture’s own floor goes with the sentence', () => {
    const own = {minOf: 'picture'};
    expect(move(183, 40, own)).toBe(MOVED_G);
    expect(move(40, 40, own)).toBe(MOVED_G);
    expect(move(39, 40, own)).toBe(
      `${MOVED_G}. It needs 39 % to fit there; minScale for this picture is 40 %.`,
    );
  });

  it('AC-20 (SCAR-019): minScale 10, 99 and 100 at their boundaries — the old row [10, 10] now leaves the sentence out; 98 with 99 stays', () => {
    expect(move(10, 10)).toBe(MOVED_G);
    expect(move(11, 10)).toBe(MOVED_G);
    expect(move(98, 99)).toBe(
      `${MOVED_G}. It needs 98 % to fit there; minScale for this run is 99 %.`,
    );
    expect(move(99, 99)).toBe(MOVED_G);
    expect(move(100, 99)).toBe(MOVED_G);
  });

  it('AC-20 (control): a need under 10 still gives the “any allowed scale” sentence — it is always under the min', () => {
    expect(move(9, 10)).toBe(`${MOVED_G}. ${NO_SCALE}`);
    expect(float(0, 70)).toBe(`${FLOATED_G}. ${NO_SCALE}`);
  });

  it('AC-20 (control): a record without `need` gives today’s text (AC-13)', () => {
    expect(
      fitDecisionWarnings([{d: 'move', line: 12, name: 'grid.png', min: 60}])[0]
        ?.message,
    ).toBe(MOVED_G);
  });

  it('AC-20 (control, owner Q6): ENTRY_OVERFLOW is not changed — its sentence stays when the needed scale is at or above the min', () => {
    const out = texts(
      entryWarnings(
        [P('Reed Cat', 'page-landscape', 6)],
        [
          E('Reed Cat', 8, {
            overflowLines: 15,
            runOn: 'image',
            need: 80,
            min: 70,
          }),
        ],
      ),
    );
    expect(out.join(' ')).toContain(
      'It needs 80 % to fit; minScale for this run is 70 %.',
    );
  });
});

describe('US-047 AC-5 to AC-8 entries: run-on, columns over, text alone', () => {
  it('US-047 AC-5: an illustration that runs on is named as such, with the needed scale (not "lines over")', () => {
    expect(
      texts(
        entryWarnings(
          [P('Glass Mantis', 'spread-landscape', 6)],
          [
            E('Glass Mantis', 8, {
              overflowLines: 15,
              runOn: 'image',
              need: 62,
              min: 70,
            }),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Glass Mantis": spread-landscape, the illustration runs on to its own page. It needs 62 % to fit; minScale for this run is 70 %.',
    ]);
  });

  it('US-047 AC-5: page-landscape the same; under 10 the "any allowed scale" sentence', () => {
    expect(
      texts(
        entryWarnings(
          [P('Reed Cat', 'page-landscape', 4)],
          [
            E('Reed Cat', 5, {
              overflowLines: 20,
              runOn: 'image',
              need: 4,
              min: 70,
            }),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Reed Cat": page-landscape, the illustration runs on to its own page. It does not fit there at any allowed scale (10–100 %).',
    ]);
  });

  it('US-047 AC-6: portrait columns over keep "about N lines over" and add the needed scale', () => {
    expect(
      texts(
        entryWarnings(
          [P('Marsh Owl', 'page-portrait', 4)],
          [E('Marsh Owl', 5, {overflowLines: 4, need: 45, min: 70})],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Marsh Owl": page-portrait, about 4 lines over. It needs 45 % to fit; minScale for this run is 70 %.',
    ]);
  });

  it('US-047 AC-7: the text alone runs over: no percentage', () => {
    expect(
      texts(
        entryWarnings(
          [P('Cave Wyrm', 'spread-landscape', 6)],
          [E('Cave Wyrm', 8, {overflowLines: 30, textLines: 6})],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Cave Wyrm": spread-landscape, the text alone runs over by about 6 lines.',
    ]);
  });

  it("US-047 AC-7: text-only layouts and full-image keep today's text", () => {
    expect(
      texts(
        entryWarnings(
          [P('Fen Hare', 'page-text', 4), P('Bog Wight', 'full-image', 6)],
          [
            E('Fen Hare', 5, {overflowLines: 4}),
            E('Bog Wight', 8, {overflowLines: 3}),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Fen Hare": page-text, about 4 lines over',
      'ENTRY_OVERFLOW "Bog Wight": full-image, about 3 lines over',
    ]);
  });

  it('US-047 AC-8: the partner ending stays at the end of the first sentence', () => {
    expect(
      texts(
        entryWarnings(
          [P('Fen Hare', 'page-landscape', 4), P('Marsh Owl', 'page-text', 6)],
          [
            E('Fen Hare', 5, {
              overflowLines: 20,
              runOn: 'image',
              need: 40,
              min: 70,
              partnerMoved: 'Marsh Owl',
            }),
            E('Marsh Owl', 6),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Fen Hare": page-landscape, the illustration runs on to its own page (partner "Marsh Owl" moved). It needs 40 % to fit; minScale for this run is 70 %.',
    ]);
  });

  it('US-047 AC-5, AC-6 (SCAR-019, G4 #209): a need of exactly 10 is still a number; 9 is not', () => {
    const one = (need: number, runOn?: 'image'): string =>
      texts(
        entryWarnings(
          [P('Reed Cat', 'page-landscape', 4)],
          [E('Reed Cat', 5, {overflowLines: 3, need, min: 70, runOn})],
        ),
      )[0] ?? '';
    expect(one(10, 'image')).toBe(
      'ENTRY_OVERFLOW "Reed Cat": page-landscape, the illustration runs on to its own page. It needs 10 % to fit; minScale for this run is 70 %.',
    );
    expect(one(10)).toBe(
      'ENTRY_OVERFLOW "Reed Cat": page-landscape, about 3 lines over. It needs 10 % to fit; minScale for this run is 70 %.',
    );
    expect(one(9, 'image')).toBe(
      'ENTRY_OVERFLOW "Reed Cat": page-landscape, the illustration runs on to its own page. It does not fit there at any allowed scale (10–100 %).',
    );
  });

  it('US-047 AC-7 (G4 #209): text-only layouts and full-image keep the US-032 text even when a fact carries the new fields', () => {
    const extra = {runOn: 'image' as const, need: 40, min: 70, textLines: 2};
    expect(
      texts(
        entryWarnings(
          [
            P('Fen Hare', 'page-text', 4),
            P('Mire Toad', 'spread-text', 6),
            P('Bog Wight', 'full-image', 10),
          ],
          [
            E('Fen Hare', 5, {overflowLines: 4, ...extra}),
            E('Mire Toad', 8, {overflowLines: 5, ...extra}),
            E('Bog Wight', 12, {overflowLines: 3, ...extra}),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Fen Hare": page-text, about 4 lines over',
      'ENTRY_OVERFLOW "Mire Toad": spread-text, about 5 lines over',
      'ENTRY_OVERFLOW "Bog Wight": full-image, about 3 lines over',
    ]);
  });

  it('US-047 AC-7 (G4 #209): the text alone wins over a run-on illustration (no percentage)', () => {
    expect(
      texts(
        entryWarnings(
          [P('Cave Wyrm', 'spread-landscape', 6)],
          [
            E('Cave Wyrm', 9, {
              overflowLines: 40,
              textLines: 6,
              runOn: 'image',
              need: 30,
              min: 70,
            }),
          ],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Cave Wyrm": spread-landscape, the text alone runs over by about 6 lines.',
    ]);
  });

  it("US-047 AC-13: an end fact without the new fields (an older engine) gives today's text", () => {
    expect(
      texts(
        entryWarnings(
          [P('Cave Wyrm', 'spread-landscape', 6)],
          [E('Cave Wyrm', 8, {overflowLines: 6})],
        ),
      ),
    ).toEqual([
      'ENTRY_OVERFLOW "Cave Wyrm": spread-landscape, about 6 lines over',
    ]);
  });
});
