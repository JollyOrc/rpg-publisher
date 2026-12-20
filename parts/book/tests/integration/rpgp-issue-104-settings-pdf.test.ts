// RPG Publisher US-022 AC-11 "Repair: a block moved after its footnote"
// (#104), with the real compiler (Typst 0.14.2, SCAR-040): the repair at
// other values of the rules it depends on (SCAR-019, SCAR-037). Typst moves
// the block because of its orphan and widow control and the line height, so
// the repair is tested at body sizes 8, 10 (the other files) and 12 pt, and
// with a template (US-023: `template: true`, `templateHook: true`) that sets
// `text(costs: (orphan: …, widow: …))` away from the default: the template's
// own costs come after ours and must not undo the repair, and where they
// remove the problem altogether nothing is changed.
// Positions: found by sweeping the lines before the block (b = 0..80, plain
// layout, scratch probe g2/d2, 2026-12-20, A5, single pages):
//   8 pt: paragraph and list item 29, 62; quote 28, 61;
//   12 pt: paragraph 17, 39; list item 18, 40; quote 17, 39;
//   template (orphan 300 %, widow 300 %): first-line mark 22, 48, 74;
//   template (orphan 0 %): mark in the last-but-one line 21, 47, 73;
//   template (orphan 0 %, widow 0 %): never early (control).
// Red until #104 is implemented (G2, 2026-12-20); the control is green.
// SCAR-030: an export is well under a second; 600 s per sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler, type BookOptions} from '../support/book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {
  KINDS,
  SINGLE,
  blockSource,
  checkUntouched,
  pageOf,
  expectRepaired,
  exported,
  plain,
  type Kind,
  type Shape,
} from '../support/rpgp-issue-104';

afterAll(disposeBookCompiler);
const SWEEP = {timeout: 600_000};

/** Body text of `size` pt; every other setting as the other files. */
const sized = (size: number): BookOptions => ({
  ...SINGLE,
  over: {
    headingNumbering: 'none',
    fonts: {...structuredClone(DEFAULT_FONTS), body: {family: null, size}},
  },
});

const PINS: Record<number, Record<Kind, number[]>> = {
  8: {paragraph: [29, 62], 'list item': [29, 62], quote: [28, 61]},
  12: {paragraph: [17, 39], 'list item': [18, 40], quote: [17, 39]},
};

describe('RPG Publisher #104 repair at other body sizes', () => {
  for (const size of [8, 12]) {
    for (const kind of KINDS) {
      it(
        `AC-11 #104: a ${kind} under a heading at ${size} pt, mark in the first line: the footnote text is on the mark's page, the heading with the block`,
        SWEEP,
        async () => {
          for (const before of PINS[size]?.[kind] ?? []) {
            await expectRepaired(
              blockSource(kind, 'first', before),
              sized(size),
              {block: 'First words here', heading: 'Cove'},
              `${size} pt ${kind} b=${before}`,
            );
          }
        },
      );
    }
  }
});

/** A template (US-023) that sets the costs of the text. */
const template = (costs: string): string =>
  `#let template(doc) = {\n  set text(costs: ${costs})\n  doc\n}\n`;

/** The settings with a template copy and its hook. */
const WITH_TEMPLATE: BookOptions = {
  ...SINGLE,
  over: {headingNumbering: 'none', template: true, templateHook: true},
};

describe('RPG Publisher #104 repair with a template that sets the orphan and widow costs', () => {
  const CASES: Array<[string, string, Shape, number[]]> = [
    [
      '(orphan: 300%, widow: 300%)',
      'mark in the first line',
      'first',
      [22, 48, 74],
    ],
    [
      '(orphan: 0%)',
      'mark in the last-but-one line',
      'lastButOne',
      [21, 47, 73],
    ],
  ];
  for (const [costs, mark, shape, pins] of CASES) {
    // Only the paragraph is pinned with a template (g2/d2 swept it alone).
    it(
      `AC-11 #104: a template with costs ${costs}, a paragraph under a heading, ${mark}: the footnote text is on the mark's page, the heading with the block`,
      SWEEP,
      async () => {
        for (const before of pins) {
          await expectRepaired(
            blockSource('paragraph', shape, before),
            WITH_TEMPLATE,
            {
              block: shape === 'first' ? 'First words here' : 'Sentence lorem',
              heading: 'Cove',
            },
            `costs ${costs} b=${before}`,
            template(costs),
          );
        }
      },
    );
  }

  it(
    'AC-11 #104: a template with costs (orphan: 0%, widow: 0%) removes the case: no position is early (sweep of 81), only independently stranded headings use the repair compile',
    SWEEP,
    async () => {
      const costs = template('(orphan: 0%, widow: 0%)');
      let stranded = 0;
      for (const shape of ['first', 'lastButOne'] as const) {
        for (let before = 0; before <= 80; before++) {
          const source = blockSource('paragraph', shape, before);
          const base = await plain(source, WITH_TEMPLATE, costs);
          expect(base.early, `${shape} b=${before}`).toEqual([]);
          const out = await exported(source, WITH_TEMPLATE, costs);
          const start =
            shape === 'first' ? 'First words here' : 'Sentence lorem';
          const paragraph = pageOf(base.pages, start);
          expect(paragraph).toBeGreaterThan(0);
          if (pageOf(base.pages, 'Cove') < paragraph) {
            stranded++;
            expect(pageOf(out.pages, 'Cove')).toBe(pageOf(out.pages, start));
            expect(out.report).not.toContain('HEADING_STRANDED');
            expect(out.compiles).toBe(2);
          } else {
            checkUntouched(base, out, `${shape} b=${before}`);
            expect(out.compiles).toBe(1);
          }
        }
      }
      expect(stranded).toBeGreaterThan(0);
    },
  );
});
