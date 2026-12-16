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

it('AC-7: unmarked fixtures stay byte-for-byte unchanged (guard)', async () => {
  const ordinary = harbourBook(undefined, '');
  const columns = [
    '## Harbour %% columns %%',
    'First, there is a harbour.',
    harbourTable(),
    'Then the tide turns.',
  ].join('\n\n');
  const results = await Promise.all(
    [ordinary, columns].map((source) => convertBook(source)),
  );
  expect(results.map(({typ}) => createHash('sha256').update(typ).digest('hex')))
    .toMatchInlineSnapshot(`
    [
      "d3d4c0557f7ac3ba675026633319ee4b59d4c1f5673d01700d2918ce1bc9fe13",
      "08559b1d99915308c4dba17db5bb02b44c5a3fe14b114ecb80024eb77140bb1b",
    ]
  `);
});
