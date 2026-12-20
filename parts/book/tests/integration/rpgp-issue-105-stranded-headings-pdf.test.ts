// RPG Publisher US-022 AC-12 (#105), through Book export and real Typst 0.14.2.
import {afterAll, describe, expect, it, vi} from 'vitest';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  bookCompiler,
  compileSource,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {
  blockSource,
  early,
  FACING,
  lineOf,
  lines,
  pageOf,
  placed,
  plain,
  SENTENCE,
  signature,
  SINGLE,
} from '../support/rpgp-issue-104';
import {exportBook} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);

const START = 'Sentence one';
const WARNING = /stranded|heading.*PDF page/i;
const BREAKS: BookOptions = {...SINGLE, extra: {breakBefore: {h1: 'page'}}};

function cove(
  lead: number,
  paragraph = `${START} lorem ipsum.^[Note one.] ${SENTENCE}`,
) {
  return ['# Rules', lines(lead), '### Cove', paragraph, 'Tail text.'].join(
    '\n\n',
  );
}

function position(pages: readonly PdfPage[], heading = 'Cove', start = START) {
  const title = pageOf(pages, heading);
  const prose = pageOf(pages, start);
  expect(title, heading).toBeGreaterThan(0);
  expect(prose, start).toBeGreaterThan(0);
  return {title, prose};
}

function expectWarning(
  report: string,
  source: string,
  heading: string,
  title: number,
  prose: number,
) {
  const rows = report
    .split('\n')
    .filter(
      (row) =>
        row.startsWith('|') && WARNING.test(row) && row.includes(heading),
    );
  expect(rows, 'one source-located warning row').toHaveLength(1);
  expect(rows[0]).toMatch(
    new RegExp(`PDF page ${title}\\b.*PDF page ${prose}\\b`, 'i'),
  );
  expect(rows[0]).toMatch(
    new RegExp(`\\| ${lineOf(source, '### ' + heading)} \\|$`),
  );
}

function controlledCompiler(compile: TypstCompiler['compile']): TypstCompiler {
  return {compile, dispose: () => undefined, fontInfo: async () => []};
}

describe('US-022 AC-12 #105', () => {
  it.each([
    ['single', SINGLE],
    ['facing', FACING],
  ] as const)(
    '%s page sweep repairs a stranded heading in one extra compile and ships the selected Typst',
    async (_name, options) => {
      const cases = [];
      for (let lead = 20; lead <= 25; lead++) {
        const source = cove(lead);
        const base = await plain(source, options);
        cases.push({source, base, ...position(base.pages)});
      }
      const stranded = cases.filter(({title, prose}) => title < prose);
      expect(
        stranded.length,
        'the real compiler reproduces the defect',
      ).toBeGreaterThan(0);
      expect(cases.some(({title, prose}) => title === prose)).toBe(true);
      for (const {source, base, title, prose} of cases) {
        const out = await exportBook(source, options);
        const at = position(out.pages);
        expect(at.title, 'heading joins the paragraph first line').toBe(
          at.prose,
        );
        expect(out.report).not.toMatch(WARNING);
        if (title < prose) {
          expect(base.early, 'a case #104 cannot catch').toEqual([]);
          expect(out.compiles).toBe(2);
          const rebuilt = readPdfPages(await compileSource(out.typ, out.files));
          expect(signature(rebuilt)).toEqual(signature(out.pages));
        } else if (base.early.length === 0) {
          expect(out.compiles).toBe(1);
          expect(signature(out.pages)).toEqual(signature(base.pages));
        }
      }
    },
  );

  it('uses the first line even when a late mark is on a different page', async () => {
    const source = cove(
      0,
      `${START} ${SENTENCE.repeat(55)} End of passage.^[Note one.]`,
    );
    const base = await plain(source, SINGLE);
    const {title, prose} = position(base.pages);
    expect(title).toBe(prose);
    expect(base.list[0]?.markPage).toBeGreaterThan(prose);
    expect(base.early).toEqual([]);
    const out = await exportBook(source, SINGLE);
    expect(out.compiles).toBe(1);
    expect(out.report).not.toMatch(WARNING);
    expect(signature(out.pages)).toEqual(signature(base.pages));
  });

  it('warns at the heading line when the paragraph is too tall for the repair', async () => {
    const source = cove(
      23,
      `${START} lorem ipsum.^[Note one.] ${SENTENCE.repeat(50)}`,
    );
    const base = await plain(source, SINGLE);
    const first = position(base.pages);
    expect(first.title).toBeLessThan(first.prose);
    expect(pageOf(base.pages, 'Tail text.')).toBeGreaterThan(first.prose);
    const out = await exportBook(source, SINGLE);
    expect(signature(out.pages)).toEqual(signature(base.pages));
    expectWarning(out.report, source, 'Cove', first.title, first.prose);
    expect(out.compiles).toBeLessThanOrEqual(2);
  });

  it('retains the first PDF and reports its pages if the repair compile fails', async () => {
    const source = cove(23);
    const base = await plain(source, SINGLE);
    const first = position(base.pages);
    expect(first.title).toBeLessThan(first.prose);
    const compile = vi
      .fn<TypstCompiler['compile']>()
      .mockImplementationOnce((req) => bookCompiler().compile(req))
      .mockResolvedValue({
        ok: false,
        kind: 'typst',
        error: 'Synthetic repair failure',
      });
    const out = await exportBook(source, SINGLE, {
      compiler: controlledCompiler(compile),
    });
    expect(signature(out.pages)).toEqual(signature(base.pages));
    expectWarning(out.report, source, 'Cove', first.title, first.prose);
    expect(compile).toHaveBeenCalledTimes(2);
    expect(
      signature(readPdfPages(await compileSource(out.typ, out.files))),
    ).toEqual(signature(out.pages));
  });

  it('repairs #104 and #105 in the same compile and distinguishes repeated unnumbered headings', async () => {
    const first = blockSource('paragraph', 'first', 22);
    const source = [first, cove(23).replace('# Rules', '# Harbour')].join(
      '\n\n',
    );
    const base = await plain(source, BREAKS);
    const repeated = base.pages.flatMap(({text}, i) =>
      text.includes('Cove') ? [i + 1] : [],
    );
    expect(repeated).toHaveLength(2);
    expect(base.early).toHaveLength(1);
    expect(repeated[1]).toBeLessThan(pageOf(base.pages, START));
    const out = await exportBook(source, BREAKS);
    const headings = out.pages.flatMap(({text}, i) =>
      text.includes('Cove') ? [i + 1] : [],
    );
    expect(headings).toEqual([
      pageOf(out.pages, 'First words here'),
      pageOf(out.pages, START),
    ]);
    expect(early(placed(out.pages))).toEqual([]);
    expect(out.report).not.toMatch(WARNING);
    expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
    expect(out.compiles).toBe(2);
  });

  it('respects a configured page break before consecutive headings', async () => {
    const source =
      '# Rules\n\nOpening section.\n\n### Cove\n\n#### Inland\n\nSentence one lorem ipsum.^[Note one.]';
    const options: BookOptions = {
      ...SINGLE,
      extra: {breakBefore: {h4: 'page'}},
    };
    const base = await plain(source, options);
    const at = position(base.pages);
    expect(pageOf(base.pages, 'Opening section.')).toBeLessThan(at.title);
    expect(at.title).toBe(at.prose);
    expect(pageOf(base.pages, 'Inland')).toBe(at.prose);
    const out = await exportBook(source, options);
    expect(signature(out.pages)).toEqual(signature(base.pages));
    expect(out.report).not.toMatch(WARNING);
    expect(out.compiles).toBe(1);
  });

  it.each([
    ['page', SINGLE],
    ['right', FACING],
  ] as const)(
    'a note-level %s break belongs to the next heading, across a footnoted paragraph',
    async (rule, options) => {
      // US-051 places the fence's break before Inland, not at the fence.
      // Cove and its paragraph are therefore eligible for repair.
      const source = [
        '# Rules',
        lines(23),
        '### Cove',
        ['```o2t-break', rule, '```'].join('\n'),
        `${START} lorem ipsum.^[Note one.] ${SENTENCE}`,
        '#### Inland',
        'The next section begins here.',
      ].join('\n\n');
      const base = await plain(source, options);
      const at = position(base.pages);
      expect(at.title).toBeLessThan(at.prose);
      expect(base.early).toEqual([]);
      const inland = pageOf(base.pages, 'Inland');
      expect(inland).toBeGreaterThan(at.prose);
      if (rule === 'right') expect(inland % 2).toBe(1);

      const out = await exportBook(source, options);
      const repaired = position(out.pages);
      const next = pageOf(out.pages, 'Inland');
      expect(next).toBeGreaterThan(repaired.prose);
      if (rule === 'right') expect(next % 2).toBe(1);
      expect(repaired.title).toBe(repaired.prose);
      expect(out.report).not.toMatch(WARNING);
      expect(out.compiles).toBe(2);
    },
  );

  it('keeps the first PDF when a heading repair introduces an early footnote', async () => {
    const later = blockSource('paragraph', 'first', 21)
      .replace('# Rules', '# Harbour')
      .replace('### Cove', '### Inlet')
      .replace('Line 20.', 'Last filler.');
    const source = [cove(23), later].join('\n\n');
    const base = await plain(source, BREAKS);
    const stranded = position(base.pages);
    expect(stranded.title).toBeLessThan(stranded.prose);
    expect(base.early).toEqual([]);

    const addFiller = (typ: string) =>
      typ.replace('Last filler.', 'Last filler. #parbreak() Added filler.');
    const wrapped = addFiller(base.typ).replace(
      /(=== Cove <h-cove>)\n\n([^\n]*#footnote\[[^\n]*)/,
      '#block(breakable: false)[\n$1\n\n$2\n]',
    );
    const forced = readPdfPages(await compileSource(wrapped, base.files));
    const repaired = position(forced);
    expect(repaired.title).toBe(repaired.prose);
    expect(early(placed(forced))).toHaveLength(1);

    // Force a later boundary shift in the real compiler on the repair
    // request. The source lines still match the original Markdown.
    const compile = vi
      .fn<TypstCompiler['compile']>()
      .mockImplementationOnce((req) => bookCompiler().compile(req))
      .mockImplementation((req) =>
        bookCompiler().compile({...req, source: addFiller(req.source)}),
      );
    const out = await exportBook(source, BREAKS, {
      compiler: controlledCompiler(compile),
    });
    expect(compile, 'a candidate was considered').toHaveBeenCalledTimes(2);
    expect(signature(out.pages)).toEqual(signature(base.pages));
    expect(
      signature(readPdfPages(await compileSource(out.typ, out.files))),
    ).toEqual(signature(base.pages));
    expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
    expectWarning(out.report, source, 'Cove', stranded.title, stranded.prose);
  });

  it('keeps an early-footnote repair even when it strands a heading in the candidate', async () => {
    const first = blockSource('paragraph', 'first', 22);
    const later = cove(21)
      .replace('# Rules', '# Harbour')
      .replace('### Cove', '### Inlet')
      .replace(START, 'Later passage')
      .replace('Line 20.', 'Last filler.');
    const source = [first, later].join('\n\n');
    const base = await plain(source, BREAKS);
    expect(base.early).toHaveLength(1);
    const before = position(base.pages, 'Inlet', 'Later passage');
    expect(before.title).toBe(before.prose);

    const compile = vi
      .fn<TypstCompiler['compile']>()
      .mockImplementationOnce((req) => bookCompiler().compile(req))
      .mockImplementation((req) =>
        bookCompiler().compile({
          ...req,
          source: req.source.replace(
            'Last filler.',
            'Last filler. #parbreak() Added filler. #parbreak() More filler.',
          ),
        }),
      );
    const out = await exportBook(source, BREAKS, {
      compiler: controlledCompiler(compile),
    });
    expect(compile).toHaveBeenCalledTimes(2);
    expect(early(placed(out.pages))).toEqual([]);
    expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
    const after = position(out.pages, 'Inlet', 'Later passage');
    expect(after.title).toBeLessThan(after.prose);
    expectWarning(out.report, source, 'Inlet', after.title, after.prose);
  });

  it('reports a new stranded heading on the second compile without a third compile', async () => {
    const first = cove(23);
    const later = cove(21)
      .replace('# Rules', '# Harbour')
      .replace('### Cove', '### Inlet')
      .replace(START, 'Later passage')
      .replace('Line 20.', 'Last filler.');
    const source = [first, later].join('\n\n');
    const base = await plain(source, BREAKS);
    expect(base.early).toEqual([]);
    const start = position(base.pages);
    const before = position(base.pages, 'Inlet', 'Later passage');
    expect(start.title).toBeLessThan(start.prose);
    expect(before.title).toBe(before.prose);

    // Advance the later boundary on the second request while preserving its
    // source-line mapping. The real compiler still measures both placements.
    const extraFiller = (typ: string) =>
      typ.replace(
        'Last filler.',
        'Last filler. #parbreak() Added filler. #parbreak() More filler.',
      );
    const forcedPages = readPdfPages(
      await compileSource(extraFiller(base.typ), base.files),
    );
    const forced = position(forcedPages, 'Inlet', 'Later passage');
    expect(forced.title).toBeLessThan(forced.prose);
    const compile = vi
      .fn<TypstCompiler['compile']>()
      .mockImplementationOnce((req) => bookCompiler().compile(req))
      .mockImplementation((req) =>
        bookCompiler().compile({
          ...req,
          source: extraFiller(req.source),
        }),
      );
    const out = await exportBook(source, BREAKS, {
      compiler: controlledCompiler(compile),
    });
    const after = position(out.pages, 'Inlet', 'Later passage');
    expectWarning(out.report, source, 'Inlet', after.title, after.prose);
    const repaired = position(out.pages);
    expect(repaired.title).toBe(repaired.prose);
    expect(after.title).toBeLessThan(after.prose);
    expect(compile).toHaveBeenCalledTimes(2);
  });
});
