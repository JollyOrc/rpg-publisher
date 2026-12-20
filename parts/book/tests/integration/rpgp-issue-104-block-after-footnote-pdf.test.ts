// RPG Publisher US-022 AC-11 "Repair: a block moved after its footnote"
// (#104), with the real compiler (Typst 0.14.2, SCAR-040). Typst places a
// block's first lines and their footnote, then its orphan and widow control
// moves the block (and a heading directly before it) to the next page; the
// footnote text stays behind (typst#5314). Where the export finds
// FOOTNOTE_BEFORE_MARK for a mark in a paragraph, a list item or a quote, it
// keeps that block with the heading directly before it together on one page
// and compiles once more; the footnote text then prints on the mark's page.
// Red until #104 is implemented (G2, 2026-12-20): each red test fails at a
// feature assertion (a footnote printed before its mark, a warning, one
// compile). The PDF is read per page (SCAR-015, SCAR-028): marks in the body,
// numbered footnote texts at the foot (texts start with "Note").
// This file: the cases of the story (kind × heading × mark position, several
// footnotes, a picture after the block, facing and single pages) and the
// controls (a book where the warning does not fire is not changed; one extra
// compile only when it fires). Places the repair leaves alone, and the
// routes: ...-places-pdf, ...-settings-pdf and tests/integration/
// rpgp-issue-104-routes.test.ts.
// Positions: `lines(b)` before the block moves it a line at a time; the pins
// were found by sweeping b = 0..50 (scratch probes g2/d1, 2026-12-20, A5, 10
// pt): two positions per page, the same on single and facing pages.
// SCAR-030: an export is well under a second; 600 s per sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  KINDS,
  SIDES,
  blockSource,
  checkUntouched,
  expectRepaired,
  exported,
  lines,
  plain,
  SENTENCE,
  type Kind,
  type Shape,
} from '../support/rpgp-issue-104';

afterAll(disposeBookCompiler);
const SWEEP = {timeout: 600_000};

/** First words of the block, per shape (where the block starts on the page). */
const START: Record<Shape, string> = {
  first: 'First words here',
  lastButOne: 'Sentence lorem ipsum',
  two: 'First words here',
  tall: 'First words here',
};

/**
 * Pinned early positions (`lines(b)` before the heading): found by the sweep
 * b = 0..50 of the plain layout, 2026-12-20; the first one on the first
 * page break, the others on the second.
 */
const PINS: Record<
  Kind,
  Record<'first' | 'lastButOne', {head: number[]; none: number[]}>
> = {
  paragraph: {
    first: {head: [22, 48], none: [23, 49]},
    lastButOne: {head: [21, 47], none: [22, 48]},
  },
  'list item': {
    first: {head: [22, 48], none: [23, 49]},
    lastButOne: {head: [21, 47], none: [22, 48]},
  },
  quote: {
    first: {head: [21, 47], none: [22, 48]},
    lastButOne: {head: [20, 46], none: [21, 47]},
  },
};

describe('RPG Publisher #104 repair: the footnote text prints on the mark’s page', () => {
  for (const kind of KINDS) {
    for (const [mark, shape] of [
      ['in the first line', 'first'],
      ['in the last-but-one line (the widow case)', 'lastButOne'],
    ] as const) {
      for (const heading of [true, false]) {
        for (const [side, options] of SIDES) {
          it(
            `AC-11 #104: a ${kind} ${heading ? 'under a heading' : 'without a heading'}, mark ${mark}, ${side}: the footnote text is on the mark's page, the heading with the block, no FOOTNOTE_BEFORE_MARK`,
            SWEEP,
            async () => {
              const pins = PINS[kind][shape][heading ? 'head' : 'none'];
              for (const before of pins) {
                await expectRepaired(
                  blockSource(kind, shape, before, {heading}),
                  options,
                  {
                    block: START[shape],
                    ...(heading ? {heading: 'Cove'} : {}),
                  },
                  `${kind} b=${before}`,
                );
              }
            },
          );
        }
      }
    }
  }

  for (const kind of ['paragraph', 'list item'] as const) {
    it(
      `AC-11 #104: a ${kind} with two footnotes (first line and later), ${SIDES[1][0]}: the first text is on its mark page and the later text never prints early`,
      SWEEP,
      async () => {
        // b = 22, 46 and 48 with a heading; 21 and 23 without (sweep, d1).
        for (const [heading, pins] of [
          [true, [22, 46, 48]],
          [false, [21, 23]],
        ] as const) {
          for (const before of pins) {
            const {out} = await expectRepaired(
              blockSource(kind, 'two', before, {heading}),
              SIDES[1][1],
              {
                block: START.two,
                carried: true,
                ...(heading ? {heading: 'Cove'} : {}),
              },
              `${kind} two footnotes, b=${before}, heading ${heading}`,
            );
            expect(out.pages.map((p) => p.text).join(' ')).toContain(
              'Note two.',
            );
          }
        }
      },
    );
  }

  // The #104 case: the paragraph is followed by a tall picture (the picture
  // plays no part; measured with and without, G0).
  for (const kind of KINDS) {
    it(
      `AC-11 #104: a ${kind} under a heading followed by a tall picture (the owner's case), single pages: the footnote text is on the mark's page`,
      SWEEP,
      async () => {
        for (const before of PINS[kind].first.head) {
          await expectRepaired(
            blockSource(kind, 'first', before, {picture: true}),
            SIDES[0][1],
            {block: START.first, heading: 'Cove'},
            `${kind} + picture b=${before}`,
          );
        }
      },
    );
  }

  it(
    'AC-11 #104: a repaired chapter: what stands before the block does not move, what follows it moves with it (a paragraph and a later chapter, single pages)',
    SWEEP,
    async () => {
      const source = (before: number): string =>
        [
          blockSource('paragraph', 'first', before),
          '# Harbour',
          lines(10, 'Quay'),
        ].join('\n\n');
      const {out, base} = await expectRepaired(
        source(22),
        SIDES[0][1],
        {block: START.first, heading: 'Cove'},
        'chapter after',
      );
      // The text after the block is all there, in order.
      for (const text of ['Tail text.', 'Harbour', 'Quay 0.', 'Quay 9.']) {
        expect(out.pages.map((p) => p.text).join(' ')).toContain(text);
      }
      expect(out.pages.length).toBeGreaterThanOrEqual(base.pages.length);
    },
  );
});

describe('RPG Publisher #104 controls: a book where the warning does not fire is not changed', () => {
  for (const kind of KINDS) {
    it(
      `AC-11 #104: a ${kind} under a heading, sweep of 51 positions, facing pages: where the warning does not fire the Typst, the pages and the compile count (one) are those of the plain layout`,
      SWEEP,
      async () => {
        let untouched = 0;
        let withWarning = 0;
        for (let before = 0; before <= 50; before++) {
          const source = blockSource(kind, 'first', before);
          const base = await plain(source, SIDES[1][1]);
          if (base.early.length > 0) {
            withWarning++;
            continue;
          }
          const out = await exported(source, SIDES[1][1]);
          checkUntouched(base, out, `${kind} b=${before}`);
          expect(out.compiles, `${kind} b=${before}: compiles`).toBe(1);
          untouched++;
        }
        // SCAR-021: the sweep shows both the case and the control.
        expect(withWarning, 'positions with the warning').toBeGreaterThan(0);
        expect(untouched, 'positions without it').toBeGreaterThan(0);
      },
    );

    it(
      `AC-11 #104: a ${kind} under a heading, facing pages: where the warning fires one extra compile repairs it (two compiles; one where it does not fire, at the position before)`,
      SWEEP,
      async () => {
        for (const before of PINS[kind].first.head) {
          const source = blockSource(kind, 'first', before);
          const calm = await exported(
            blockSource(kind, 'first', before - 1),
            SIDES[1][1],
          );
          expect(calm.compiles, `b=${before - 1}: no warning`).toBe(1);
          const {out} = await expectRepaired(
            source,
            SIDES[1][1],
            {block: START.first, heading: 'Cove'},
            `${kind} b=${before}`,
          );
          expect(out.compiles, `b=${before}: compiles`).toBe(calm.compiles + 1);
        }
      },
    );
  }

  it(
    'AC-11 #104: a book without footnotes is not changed: the Typst, the pages and the compile count are those of the plain layout (sweep, single pages)',
    SWEEP,
    async () => {
      for (let before = 0; before <= 50; before += 2) {
        const source = [
          '# Rules',
          lines(before),
          '### Cove',
          `First words here. ${SENTENCE}${SENTENCE}`,
          'Tail text.',
        ].join('\n\n');
        const base = await plain(source, SIDES[0][1]);
        const out = await exported(source, SIDES[0][1]);
        checkUntouched(base, out, `no footnotes b=${before}`);
        expect(out.compiles).toBe(1);
      }
    },
  );

  it(
    'AC-11 #104: the repair is made only where the warning is found: a footnoted paragraph before and one after the repaired block keep their Typst line',
    SWEEP,
    async () => {
      const source = [
        '# Rules',
        'Opening words.^[Note a.] Harbour lights.',
        lines(20),
        '### Cove',
        `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
        lines(60, 'Quay'),
        '### Pier',
        'Later words.^[Note c.] A short paragraph.',
        lines(5, 'End'),
      ].join('\n\n');
      // 20 lines + the heading's block put the first break near b = 22: the
      // pin is checked, not assumed.
      const base = await plain(source, SIDES[0][1]);
      expect(base.early.length, 'the plain layout is early').toBeGreaterThan(0);
      const out = await exported(source, SIDES[0][1]);
      expect(
        out.report,
        'no FOOTNOTE_BEFORE_MARK after the repair',
      ).not.toContain('FOOTNOTE_BEFORE_MARK');
      const baseLines = base.typ.split('\n');
      const outLines = new Set(out.typ.split('\n'));
      for (const needle of ['Opening words.', 'Later words.']) {
        const line = baseLines.find((l) => l.includes(needle));
        expect(line, `the plain Typst has the "${needle}" line`).toBeDefined();
        expect(
          outLines.has(line as string),
          `the "${needle}" line is written as emitted (not wrapped)`,
        ).toBe(true);
      }
    },
  );
});
