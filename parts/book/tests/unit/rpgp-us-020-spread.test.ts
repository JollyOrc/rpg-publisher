import {createHash} from 'node:crypto';
import {afterAll, describe, expect, it} from 'vitest';
import {
  scanSpreadTables,
  planSpreadTables,
} from '../../src/core/markers/spread';
import {parse} from '../../src/core/parse';
import {compileBook, convertBook, disposeBookCompiler} from '../support/book';
import {
  SPREAD,
  expectPair,
  harbourBook,
  harbourTable,
} from '../support/rpgp-us-020-spread';

afterAll(disposeBookCompiler);

describe(
  'RPG Publisher US-020 spread marker and fallback',
  {timeout: 60_000},
  () => {
    it.each([
      ['adjacent', SPREAD + '\n' + harbourTable()],
      ['blank line', SPREAD + '\n\n' + harbourTable()],
      [
        'intervening text',
        SPREAD + '\n\nKeep this paragraph.\n\n' + harbourTable(),
      ],
      ['repeated marker', SPREAD + '\n\n' + SPREAD + '\n\n' + harbourTable()],
    ])(
      'AC-1: %s affects the next table once and leaves the following table ordinary',
      async (name, marked) => {
        const source = [
          '# Lantern Coast',
          'The harbour opens.',
          marked,
          harbourTable(4, 1, 'Ferry'),
        ].join('\n\n');
        const scan = scanSpreadTables(parse(source).root);
        const plan = planSpreadTables(scan.tables, scan.root, true, []);
        expect([...plan.tables.values()]).toEqual([5]);
        const [table] = plan.tables.keys();
        expect(table?.children[0]?.children[0]?.children[0]).toMatchObject({
          kind: 'text',
          value: 'DockHead1',
        });
        expect([...scan.warnings, ...plan.warnings]).toEqual([]);
        const {pages} = await compileBook(source);
        expectPair(pages, 2);
        expect(pages).toHaveLength(4);
        expect(pages[3]?.text).toContain(
          'FerryHead1 FerryHead2 FerryHead3 FerryHead4',
        );
        if (name === 'intervening text')
          expect(pages[0]?.text).toContain('Keep this paragraph.');
      },
    );

    it('AC-1: unmatched marker warns without adding body output or breaking the page', async () => {
      const source =
        '# Lantern Coast\n\n' + SPREAD + '\n\nKeep this paragraph.';
      const actual = await convertBook(source);
      const ordinary = await convertBook(source.replace(SPREAD, ''));
      expect(actual.typ).toBe(ordinary.typ);
      expect(actual.warnings).toEqual([
        expect.objectContaining({
          line: 3,
          message: expect.stringMatching(
            /no .*table|without .*table|missing .*table/i,
          ),
        }),
      ]);
    });

    it('AC-1: a fenced marker stays literal and the table remains ordinary (guard)', async () => {
      const fence = String.fromCharCode(96).repeat(3);
      const source = [fence, SPREAD, fence, '', harbourTable()].join('\n');
      const {pages, result} = await compileBook(source);
      expect(pages).toHaveLength(1);
      expect(pages[0]?.text).toContain(SPREAD);
      expect(pages[0]?.text).toContain(
        'DockHead1 DockHead2 DockHead3 DockHead4 DockHead5',
      );
      expect(result.warnings).toEqual([]);
    });

    it('AC-1/6: a marker in a container cannot mark a following top-level table', async () => {
      const source = ['> ' + SPREAD, harbourTable()].join('\n\n');
      const {pages, result} = await compileBook(source);
      expect(pages).toHaveLength(1);
      expect(pages[0]?.text).toContain(
        'DockHead1 DockHead2 DockHead3 DockHead4 DockHead5',
      );
      expect(result.warnings).toEqual([
        expect.objectContaining({
          line: 1,
          message: expect.stringMatching(/container|quote|top.level/i),
        }),
      ]);
    });

    it.each([
      {
        name: 'single-page preset',
        source: harbourBook(),
        facingPages: false,
        line: 5,
        reason: /facing|single.page/i,
      },
      {
        name: 'one column',
        source: harbourBook(harbourTable(1)),
        facingPages: true,
        line: 5,
        reason: /column/i,
      },
      {
        name: 'table inside a quote',
        source: [
          '# Lantern Coast',
          [SPREAD, '', harbourTable()]
            .join('\n')
            .split('\n')
            .map((line) => '> ' + line)
            .join('\n'),
        ].join('\n\n'),
        facingPages: true,
        line: 3,
        reason: /container|quote|top.level/i,
      },
      {
        // The image region copies the table node before keep planning.
        name: 'kept passage',
        source: [
          '# Lantern Coast',
          '%% keep %%',
          SPREAD,
          '%% images min 80% %%',
          harbourTable().replace('DockRow1Col1', '![](assets/map.png)'),
          '%% /images %%',
          '%% /keep %%',
        ].join('\n\n'),
        facingPages: true,
        line: 5,
        reason: /keep|kept/i,
      },
    ])(
      'AC-6: $name uses the ordinary output and warns',
      async ({source, facingPages, line, reason}) => {
        const actual = await convertBook(source, {facingPages});
        const ordinary = await convertBook(source.replace(SPREAD, ''), {
          facingPages,
        });
        expect(actual.typ).toBe(ordinary.typ);
        const [fallback, control] = await Promise.all([
          compileBook(source, {facingPages}),
          compileBook(source.replace(SPREAD, ''), {facingPages}),
        ]);
        const content = (book: typeof fallback) =>
          book.pages.map(({text, runs}) => ({text, runs}));
        expect(content(fallback)).toEqual(content(control));
        const tableLine =
          source.split('\n').findIndex((row) => row.includes('| DockHead1')) +
          1;
        expect(actual.warnings).toEqual([
          expect.objectContaining({
            message: expect.stringMatching(reason),
          }),
        ]);
        expect([line, tableLine]).toContain(actual.warnings[0]?.line);
      },
    );
  },
);

/** A PDF without the lines that change from one compile to the next. */
const stablePdf = (pdf: Uint8Array): string =>
  Buffer.from(pdf)
    .toString('latin1')
    .replace(/D:\d{14}Z/g, 'D:0Z')
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+00:00/g, '0')
    .replace(/\/ID \[\([^)]*\) \([^)]*\)\]/g, '/ID [() ()]')
    .replace(/(<xmpMM:(?:Document|Instance)ID>)[^<]*/g, '$1');

// G4 follow-up (2026-12-22), owner decision A. The built-in's furniture is
// now drawn from its slots (SCAR-017), so the Typst of an unmarked book changed
// (old guard: the sha256 of the Typst, d3d4c055… and 08559b1d…) while its PDF
// did not: the new guard is the sha256 of the PDF, whose values were measured
// on the code before the change (the two-path drawing) and are the same now.
it('AC-7: unmarked fixtures stay byte-for-byte unchanged (guard)', async () => {
  const ordinary = harbourBook(undefined, '');
  const columns = [
    '## Harbour %% columns %%',
    'First, there is a harbour.',
    harbourTable(),
    'Then the tide turns.',
  ].join('\n\n');
  const books = await Promise.all(
    [ordinary, columns].map((source) => compileBook(source)),
  );
  expect(
    books.map(({pdf}) =>
      createHash('sha256').update(stablePdf(pdf)).digest('hex'),
    ),
  ).toEqual([
    'cf85f2fb75e6cd8ea5a62e674dbd8e4fcc5740d9eb66d623c40405a42eb4b80b',
    '1e92c48162f499c625a8e740cbc009ba360dd2b1a17e94ec5bc7cc1cf4450f90',
  ]);
});
