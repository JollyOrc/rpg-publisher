// The readers of the G3 tests of RPG Publisher #117 (US-053 AC-23), checked on
// their own (SCAR-028): the book builder of tests/support/late-contexts.ts
// writes the text that the G3 search measured (a list is `- ` lines, a quote
// is `> ` paragraphs, a picture block ends with a text that the PDF reader can
// find), `unitOfLine` reads which unit a source line lies in, and `splitCtx`
// reads a region's first and last text from the pages of a PDF. Invented text
// only (SCAR-035). The measured books themselves are checked against a real
// compile by the integration test tests/integration/us-053-late-crossers-contexts-pdf.test.ts
// (its premise control: the late crossers cross, the PDF shows them split).
import {describe, expect, it} from 'vitest';
import {
  CTX_CASES,
  REMOVED_AND_ADDED,
  ctxBlock,
  ctxBook,
  ctxUnit,
  splitCtx,
  unitOfLine,
  type CtxUnit,
} from '../support/late-contexts';
import {columnHead, footnoteHead} from '../support/late-crossers';

const unit = (over: Partial<CtxUnit> = {}): CtxUnit => ({
  src: 'marker',
  before: 'p',
  bn: 2,
  inside: 'p',
  inn: 3,
  w: 400,
  ...over,
});

describe('US-053 AC-23 G3 support: the blocks and units', () => {
  it('a list is `- ` lines (one list), a quote is `> ` paragraphs with a `>` line between, paragraphs are the filler of the older tests', () => {
    expect(ctxBlock('list', 2, 'S1-', 400).split('\n')).toEqual([
      '- S1- 0 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.',
      '- S1- 1 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.',
    ]);
    expect(ctxBlock('quote', 2, 'S1-', 400).split('\n')).toEqual([
      '> S1- 0 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.',
      '>',
      '> S1- 1 lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.',
    ]);
    expect(ctxBlock('p', 2, 'S1-', 400)).toMatch(
      /^S1- 0 lorem ipsum[^\n]*\n\nS1- 1 lorem ipsum/,
    );
  });

  it('a picture block is paragraphs, the picture at the given width, and a closing line that names the label', () => {
    expect(ctxBlock('pic', 1, 'P3-', 450)).toBe(
      `${ctxBlock('p', 1, 'P3-', 450)}\n\n![[grid.png|450]]\n\nAfter picture P3-.`,
    );
  });

  it('a unit is `## Part k`, the block before, the opener of its source and the block inside; marker lines close, a heading marker does not', () => {
    const marker = ctxUnit(unit({inside: 'list', inn: 2}), 4);
    expect(marker.startsWith('## Part 4\n\nP4- 0 lorem')).toBe(true);
    expect(marker).toContain('\n\n%% keep %%\n\n- S4- 0 lorem');
    expect(marker.endsWith('\n\n%% /keep %%')).toBe(true);
    const heading = ctxUnit(unit({src: 'heading', inside: 'quote', inn: 1}), 2);
    expect(heading).toContain('\n\n### Skill 2 %% keep %%\n\n> S2- 0 lorem');
    expect(heading).not.toContain('/keep');
  });

  it('a book is the head of its pass and the units in order; the page sizes set the page, A5 sets none', () => {
    const columns = ctxBook({
      head: {kind: 'columns', lead: 4, sections: [3, 8, 25]},
      units: [unit(), unit({src: 'heading'})],
      page: 'a5',
    });
    expect(columns.source.startsWith(columnHead(4, [3, 8, 25], 'note'))).toBe(
      true,
    );
    expect(columns.source).toContain('## Part 0');
    expect(columns.source.indexOf('## Part 0')).toBeLessThan(
      columns.source.indexOf('## Part 1'),
    );
    expect(columns.options.over).toBeUndefined();
    expect(columns.options.extra).toEqual({images: {minScale: 60}});
    const footnote = ctxBook({
      head: {kind: 'footnote', block: 'list item', shape: 'first', pos: 47},
      units: [unit()],
      page: 'a6',
    });
    expect(
      footnote.source.startsWith(footnoteHead('list item', 'first', 47)),
    ).toBe(true);
    expect(footnote.options.over).toMatchObject({
      headingNumbering: 'none',
      page: {},
    });
    const page = (
      footnote.options.over as {page: {pageWidth: number; pageHeight: number}}
    ).page;
    expect([page.pageWidth, page.pageHeight]).toEqual([111, 154]);
  });

  it('every book of the set builds, and the late crossers of each lie in a unit of it', () => {
    for (const c of CTX_CASES) {
      const {source} = ctxBook(c.spec);
      for (const line of c.late) {
        const k = unitOfLine(source, line);
        expect(c.spec.units[k], `${c.name}: line ${line}`).toBeDefined();
      }
    }
    const {source} = ctxBook(REMOVED_AND_ADDED.spec);
    for (const line of REMOVED_AND_ADDED.late) {
      expect(
        REMOVED_AND_ADDED.spec.units[unitOfLine(source, line)],
      ).toBeDefined();
    }
  });
});

describe('US-053 AC-23 G3 support: reading the source and the pages', () => {
  const source =
    '# Book\n\nIntro.\n\n## Part 0\n\nA\n\n## Part 1\n\nB\n\n## Part 2\n';

  it('`unitOfLine` gives the unit the line lies in (the opener line included), -1 before the first', () => {
    expect(unitOfLine(source, 1)).toBe(-1);
    expect(unitOfLine(source, 4)).toBe(-1);
    expect(unitOfLine(source, 5)).toBe(0);
    expect(unitOfLine(source, 7)).toBe(0);
    expect(unitOfLine(source, 9)).toBe(1);
    expect(unitOfLine(source, 13)).toBe(2);
  });

  const page = (text: string) => ({text});
  const units = [
    unit({inn: 3}),
    unit({src: 'heading', inn: 2}),
    unit({inside: 'pic', inn: 2}),
  ];

  it('`splitCtx` reads the first and the last text of a region: marker lines start at the first paragraph, a heading at its title, a picture block ends at its closing line; one spread is `floor(page / 2)`', () => {
    // pages 1..6: unit 0 on pages 2-3 (one spread), unit 1 on pages 3-4 (two spreads), unit 2 on pages 4-5.
    const pages = [
      page('intro'),
      page('S0- 0 lorem'),
      page('S0- 2 lorem Skill 1'),
      page('S1- 1 lorem S2- 0 lorem'),
      page('After picture S2-.'),
      page('end'),
    ];
    expect(splitCtx(pages, units)).toEqual([1]);
  });

  it('a text that is not found counts as split (no vacuous pass)', () => {
    expect(splitCtx([page('S0- 0 lorem')], [unit({inn: 3})])).toEqual([0]);
    expect(splitCtx([], [unit()])).toEqual([0]);
  });

  it('the last text of a region of `inn` paragraphs is paragraph `inn - 1`, so a region of one paragraph starts and ends at the same text', () => {
    expect(
      splitCtx([page('S0- 0 lorem')], [unit({inn: 1, inside: 'p'})]),
    ).toEqual([]);
  });
});
