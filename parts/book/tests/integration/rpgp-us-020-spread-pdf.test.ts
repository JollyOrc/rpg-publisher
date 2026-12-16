// US-020 (#41): check the rendered content and geometry with bundled Typst.
import {afterAll, describe, expect, it} from 'vitest';
import {
  resolvePageSetup,
  BUILTIN_PAGE_PRESETS,
} from '../../src/core/layout/page-setup';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
} from '../support/book';
import {readPdfPages, readPdfPaint, type PdfPage} from '../support/pdf';
import {find, exportBook, PT_PER_MM} from '../support/rpgp-us-018';
import {
  AFTER,
  BEFORE,
  SPREAD,
  expectPair,
  harbourBook,
  harbourTable,
  warningReason,
} from '../support/rpgp-us-020-spread';

afterAll(disposeBookCompiler);
const HEAVY = {timeout: 60_000};
const labels = (pages: readonly PdfPage[]) =>
  pages.map(({text, footer, runs}) => ({text, footer, runs}));

function pageSetup(
  input: Parameters<typeof resolvePageSetup>[0] = BUILTIN_PAGE_PRESETS[
    'A5 print'
  ],
) {
  const page = resolvePageSetup(input);
  if (!page.ok) throw new Error('Invalid synthetic page setup');
  return page.value;
}

function safeFold(
  painted: ReturnType<typeof readPdfPaint>,
  pages: readonly PdfPage[],
  pair: number,
  inside: number,
) {
  const left = painted[pair - 1]!;
  const right = painted[pair]!;
  const fold = inside * PT_PER_MM;
  expect(left.length).toBeGreaterThan(0);
  expect(right.length).toBeGreaterThan(0);
  expect(Math.max(...left.map((path) => path.right))).toBeLessThanOrEqual(
    pages[pair - 1]!.width - fold + 0.6,
  );
  expect(Math.min(...right.map((path) => path.left))).toBeGreaterThanOrEqual(
    fold - 0.6,
  );
  expect(Math.max(...left.map((path) => path.bottom))).toBeCloseTo(
    Math.max(...right.map((path) => path.bottom)),
    0,
  );
}

describe('RPG Publisher US-020 PDF spread', HEAVY, () => {
  it('AC-3 reader guard: reads a known table edge, an intrusive rule and a fill', async () => {
    const pdf = await compileSource(
      [
        '#set page(width: 200pt, height: 200pt, margin: (left: 20pt, right: 20pt, top: 20pt, bottom: 20pt))',
        '#table(columns: (60pt, 60pt), fill: luma(200), [Harbour], [Distance])',
        '#move(dx: 135pt, line(length: 35pt))',
      ].join('\n'),
    );
    const [paths] = readPdfPaint(pdf);
    expect(paths?.some((path) => Math.abs(path.right - 140) < 0.1)).toBe(true);
    expect(paths?.some((path) => path.right > 180)).toBe(true);
    expect(
      paths?.some((path) => path.right > path.left && path.bottom > path.top),
    ).toBe(true);
  });

  it('AC-2 reader guard: hand-built paired rows satisfy the cell and baseline checks', async () => {
    const half = (first: number, last: number) => {
      const cols = [first, last];
      const cells = [
        ...cols.map((col) => '[DockHead' + col + ']'),
        ...[1, 2, 3].flatMap((row) =>
          cols.map((col) => '[DockRow' + row + 'Col' + col + ']'),
        ),
      ];
      return (
        '#table(columns: (70pt, 70pt), rows: (20pt, 40pt, 30pt, 20pt), ' +
        cells.join(', ') +
        ')'
      );
    };
    const source = [
      '#set page(paper: "a5")',
      'Before',
      '#pagebreak(to: "even")',
      half(1, 2),
      '#pagebreak()',
      half(3, 4),
    ].join('\n');
    expectPair(readPdfPages(await compileSource(source)), 2, 4);

    const uneven = source.replace(
      half(3, 4),
      half(3, 4).replace('40pt', '52pt'),
    );
    const unaligned = readPdfPages(await compileSource(uneven));
    expect(() => expectPair(unaligned, 2, 4)).toThrow(/close to/);
  });

  it.each([4, 5])(
    'AC-2: %i columns keep all cells and aligned rows in the PDF',
    async (columns) => {
      const {pages} = await compileBook(harbourBook(harbourTable(columns)));
      expectPair(pages, 2, columns);
    },
  );

  it('AC-2: formatted labels, aligned text and an empty cell survive the split', async () => {
    const table = [
      '| HLeft | HMiddle | HRight |',
      '| :--- | ---: | :---: |',
      '| **BoldHarbour** | Port | Note |',
      '| Quay | Port | |',
    ].join('\n');
    const {pages} = await compileBook(harbourBook(table));
    expect(pages[1]?.text).toBe('HLeft HMiddle BoldHarbour Port Quay Port');
    expect(pages[2]?.text).toBe('HRight Note');
    const left = pages[1]!;
    expect(left.runs.find((run) => run.text === 'Port')!.x).toBeGreaterThan(
      left.runs.find((run) => run.text === 'BoldHarbour')!.x,
    );
    expect(
      left.runs.find((run) => run.text === 'BoldHarbour')!.top,
    ).toBeCloseTo(pages[2]!.runs.find((run) => run.text === 'Note')!.top, 0);
  });

  it.each([
    BUILTIN_PAGE_PRESETS['A5 print'],
    {
      ...BUILTIN_PAGE_PRESETS['A5 print'],
      trimSize: 'A4',
      margins: {top: 22, bottom: 24, inside: 22, outside: 16},
      gutter: 9,
    },
  ] as const)(
    'AC-3: uses the resolved inside margins and normal furniture (%j)',
    async (preset) => {
      const page = pageSetup(preset);
      const book = await compileBook(
        harbourBook().replace(
          '# Lantern Coast',
          '# Lantern Coast\n\n## Harbour rules',
        ),
        {over: {page}},
      );
      expectPair(book.pages, 2);
      safeFold(readPdfPaint(book.pdf), book.pages, 2, page.margins.inside);
      expect(book.pages.slice(1, 3).map((p) => p.footer)).toEqual(['2', '3']);
      expect(book.pages.slice(1, 3).map((p) => p.header)).toEqual([
        'Harbour rules',
        'Harbour rules',
      ]);
    },
  );

  it.each([1, 2])(
    'AC-4: after text on page %i, reserve the next even–odd pair',
    async (previous) => {
      const source =
        previous === 1
          ? harbourBook()
          : harbourBook().replace(
              BEFORE,
              'Earlier text.\n\n## Second\n\n' + BEFORE,
            );
      const {pages} = await compileBook(
        source,
        previous === 1 ? {} : {over: {breakBefore: {h2: 'page'}} as never},
      );
      expect(find(pages, BEFORE)?.page).toBe(previous);
      const left = previous === 1 ? 2 : 4;
      expectPair(pages, left);
      expect(find(pages, AFTER)?.page).toBe(left + 2);
      if (previous === 2) expect(pages[2]?.text).toBe('');
      expect(pages).toHaveLength(left + 2);
    },
  );

  it('AC-4: table first and another table last use consecutive pairs', async () => {
    const {pages} = await compileBook(
      [SPREAD, harbourTable(), SPREAD, harbourTable(4, 3, 'Ferry')].join(
        '\n\n',
      ),
    );
    expect(pages[0]?.text).toBe('');
    expectPair(pages, 2);
    expectPair(pages, 4, 4, 3, 'Ferry');
    expect(pages).toHaveLength(5);
  });

  it('AC-5: closes columns before the table and resumes them before the next heading', async () => {
    const source = [
      '## Harbour %% columns %%',
      filler(6, 'BeforeColumn'),
      SPREAD,
      harbourTable(),
      filler(6, 'AfterColumn'),
      '## Tides',
      'Ordinary full width.',
    ].join('\n\n');
    const {pages} = await exportBook(source);
    expectPair(pages, 2);
    for (const [name, page] of [
      ['BeforeColumn', 1],
      ['AfterColumn', 4],
    ] as const) {
      const paragraphs = Array.from({length: 6}, (_, i) =>
        find(pages, name + ' ' + i),
      );
      expect(paragraphs.map((run) => run?.page)).toEqual(Array(6).fill(page));
      expect(new Set(paragraphs.map((run) => run?.column))).toEqual(
        new Set([1, 2]),
      );
    }
    expect(find(pages, 'Ordinary full width.')?.column).toBe(1);
  });

  it.each([2, 5])(
    'AC-5/6: fallback under columns retains the ordinary %i-column table and following text',
    async (columns) => {
      const source = [
        '## Harbour %% columns %%',
        filler(4),
        SPREAD,
        harbourTable(columns, 45),
        '## Tides',
        'Ordinary full width.',
      ].join('\n\n');
      const actual = await exportBook(source);
      const ordinary = await exportBook(source.replace(SPREAD, ''));
      expect(labels(actual.pages)).toEqual(labels(ordinary.pages));
      expect(actual.report).toMatch(/too tall|height|fit/i);
    },
  );

  it('AC-6: an overheight table warns at its marker and retains every cell and the ordinary page order', async () => {
    const source = harbourBook(harbourTable(5, 45));
    const ordinary = await exportBook(source.replace(SPREAD, ''));
    const actual = await exportBook(source);
    expect(labels(actual.pages)).toEqual(labels(ordinary.pages));
    expect(actual.pages.map((page) => page.text).join(' ')).toContain(
      'DockRow45Col5',
    );
    warningReason(actual.report, /height|too tall|fit/i, 5, 7);
  });

  it('AC-6: exact usable height fits and reducing it just below the table falls back', async () => {
    const baseline = pageSetup();
    const source = harbourBook();
    const roomy = await compileBook(source);
    expectPair(roomy.pages, 2);
    const bottom = Math.max(
      ...readPdfPaint(roomy.pdf)[1]!.map((path) => path.bottom),
    );
    // PDF coordinates are rounded. Round the margin towards available space.
    const exactBottom =
      Math.floor((baseline.pageHeight - bottom / PT_PER_MM) * 1000) / 1000;
    const withBottom = (bottom: number) => ({
      over: {page: {...baseline, margins: {...baseline.margins, bottom}}},
    });
    const exact = await exportBook(source, withBottom(exactBottom));
    expectPair(exact.pages, 2);
    const reduced = withBottom(exactBottom + 0.5);
    const overflow = await exportBook(source, reduced);
    const ordinary = await exportBook(source.replace(SPREAD, ''), reduced);
    expect(labels(overflow.pages)).toEqual(labels(ordinary.pages));
    warningReason(overflow.report, /height|too tall|fit/i, 5, 7);
  });

  it('AC-5/6: a fitting table and an overheight table independently choose their layout in one column section', async () => {
    const source = [
      '## Harbour %% columns %%',
      filler(6, 'BeforeColumn'),
      SPREAD,
      harbourTable(),
      'A sentence between the two tables.',
      SPREAD,
      harbourTable(2, 45, 'Ferry'),
      'A sentence after the tall table.',
      '## Tides',
      'Ordinary full width.',
    ].join('\n\n');
    const actual = await exportBook(source);
    expectPair(actual.pages, 2);
    const tall = actual.pages.flatMap(({runs}) =>
      runs.filter((run) => run.text.startsWith('FerryRow')),
    );
    expect(tall).toHaveLength(90);
    expect(find(actual.pages, 'A sentence between the two tables.')?.page).toBe(
      4,
    );
    expect(
      find(actual.pages, 'A sentence after the tall table.')?.page,
    ).toBeGreaterThanOrEqual(4);
    const marker = source.split('\n').lastIndexOf(SPREAD) + 1;
    warningReason(actual.report, /height|too tall|fit/i, marker, marker + 2);
    expect(
      labels(readPdfPages(await compileSource(actual.typ, actual.files))),
    ).toEqual(labels(actual.pages));
  });

  it('AC-7: recompile the written Typst with the same cells, rules, folios and page order', async () => {
    const output = await exportBook(harbourBook());
    expectPair(output.pages, 2);
    const pdf = await compileSource(output.typ, output.files);
    expect(labels(readPdfPages(pdf))).toEqual(labels(output.pages));
    safeFold(readPdfPaint(pdf), output.pages, 2, pageSetup().margins.inside);
  });
});
