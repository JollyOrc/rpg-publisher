// RPG Publisher US-018 (#40) AC-1, AC-4 to AC-8, D2, D5 — two-column sections
// in the PDF, through `runExport` with the real compiler (the balancing
// compiles are the export's, D4). Positions come from `PdfPage.runs`, proven
// on known pages first (rpgp-us-018-pdf-runs.test.ts, SCAR-028).
// The Typst structure and the warnings: rpgp-us-018-columns-convert.test.ts.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
// Test plan: docs/technical/tests.md, "US-018 (#40)". Red until the code
// (G2, 2026-12-15). New settings are read by their expected names
// (`page.columnGap`; the run option `columnCompileLimit`).
// Time limits (SCAR-030): 120 s per export test, 600 s for the sweeps; to be
// set from the first full parallel run at G4.
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  FURNITURE_ON,
  compileBook,
  compileSource,
  convertBook,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {withColumnsUnbalanced} from '../../src/core/compile';
import {readPdfPages, type PdfPage, type PdfRun} from '../support/pdf';
import {
  LINE_PT,
  PT_PER_MM,
  TEXT_BOTTOM_PT,
  TEXT_WIDTH_PT,
  allText,
  columnOfRun,
  columnsBetween,
  exportBook as exportWith,
  find,
  leftEdge,
  lineCount,
  lowest,
  sweepBook,
  type Exported,
} from '../support/rpgp-us-018';

afterAll(() => disposeBookCompiler());

/**
 * `exportBook` without page furniture unless asked: folios and running heads
 * lie outside the text area and would spoil the edge and bottom checks.
 */
const exportBook = (
  source: string,
  options: BookOptions = {},
  more: Record<string, unknown> = {},
): Promise<Exported> => exportWith(source, {furniture: null, ...options}, more);

const HEAVY = {timeout: 120_000};
const SWEEP = {timeout: 600_000};

/** Single pages, furniture on, an optional gap and more settings. */
const single = (
  more: Record<string, unknown> = {},
  gap?: number,
): BookOptions => ({
  facingPages: false,
  over: {
    page: {
      ...A5_PRINT,
      facingPages: false,
      ...(gap === undefined ? {} : {columnGap: gap}),
    },
    ...more,
  },
});

/** The page and the run of `needle`; fails when it is missing. */
function at(pages: readonly PdfPage[], needle: string) {
  const hit = find(pages, needle);
  expect(hit, `"${needle}" in the PDF`).not.toBeNull();
  return hit as NonNullable<typeof hit>;
}

/** A full-width line: starts at the left edge and holds more than a column line can (> 60 characters at 10 pt over 113 mm; a 54 mm column holds about 40). */
const fullWidth = (page: PdfPage, run: PdfRun): boolean =>
  Math.abs(run.x - leftEdge(page)) < 1 && run.text.length > 60;

/** The x where the line of `run` starts (a heading's number run comes first). */
const lineStart = (page: PdfPage, run: PdfRun): number =>
  Math.min(
    ...page.runs.filter((r) => Math.abs(r.top - run.top) < 1).map((r) => r.x),
  );

/** (page, top) order. */
const before = (
  a: {page: number; run: PdfRun},
  b: {page: number; run: PdfRun},
): boolean => a.page < b.page || (a.page === b.page && a.run.top < b.run.top);

/**
 * The columns of the stretch that ends on `page` between `from` and `to`
 * are balanced: both columns hold text and their last lines lie within two
 * lines of each other (AC-5).
 */
function balanced(page: PdfPage, from: number, to: number): boolean {
  const {left, right} = columnsBetween(page, from, to);
  if (right.length === 0) return left.length <= 1;
  return Math.abs(lowest(left) - lowest(right)) <= 2 * LINE_PT;
}

describe('RPG Publisher US-018 AC-1 a marked section in the PDF', HEAVY, () => {
  const source = [
    '# Book',
    '',
    'Intro text.',
    '',
    '## Rules %% columns %%',
    '',
    filler(3, 'Mv'),
    '',
    '### Gear',
    '',
    filler(3, 'Gr'),
    '',
    '## Tides',
    '',
    filler(2, 'Td'),
  ].join('\n');

  it('AC-1: the heading spans the page; the text under it is in two columns, left before right; the next same-level heading and its text are full width below both', async () => {
    const run = await exportBook(source, single());
    expect(run.pages.length).toBeGreaterThan(0);
    const rules = at(run.pages, 'Rules');
    const page = run.pages[rules.page - 1] as PdfPage;
    expect(lineStart(page, rules.run)).toBeCloseTo(leftEdge(page), 0);
    const tides = at(run.pages, 'Tides');
    const {left, right} = columnsBetween(
      page,
      rules.run.top,
      tides.page === rules.page ? tides.run.top : Infinity,
    );
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    // Reading order: every paragraph number in the left column comes before every one in the right.
    const numbers = (runs: PdfRun[]) =>
      runs.flatMap((r) =>
        [...r.text.matchAll(/(Mv|Gr) (\d)/g)].map(
          (m) => (m[1] === 'Mv' ? 0 : 10) + Number(m[2]),
        ),
      );
    expect(Math.max(...numbers(left))).toBeLessThan(
      Math.min(...numbers(right)),
    );
    // Below both columns, full width.
    const td = at(run.pages, 'Td 0');
    const columnsEnd = {
      page: rules.page,
      run: {...rules.run, top: Math.max(lowest(left), lowest(right))},
    };
    expect(before(columnsEnd, td)).toBe(true);
    expect(fullWidth(run.pages[td.page - 1] as PdfPage, td.run)).toBe(true);
    expect(allText(run.pages)).not.toContain('%%');
  });

  it('AC-1 control: without the marker the same text is all full width (no run in a right column)', async () => {
    const run = await exportBook(
      source.replace(' %% columns %%', ''),
      single(),
    );
    for (const page of run.pages) {
      expect(
        page.runs.filter(
          (r) => columnOfRun(page, r) === 2 && !fullWidth(page, r),
        ),
      ).toEqual([]);
    }
  });
});

describe('RPG Publisher US-018 AC-4 the gap in the PDF', HEAVY, () => {
  // The A5 test book on single pages: 154 − 3 − 3 bleed − 15 − 15 − 5 gutter = 113 mm of text (measured: left edge 65.2 pt).
  const textMm = TEXT_WIDTH_PT / PT_PER_MM;
  for (const gap of [0, 5, 8, 73] as const) {
    it(`AC-4: gap ${gap} mm — the right column starts (113 + ${gap}) / 2 mm right of the left one`, async () => {
      const src = `# Book\n\n## Rules %% columns %%\n\n${filler(6, 'Gp')}`;
      const run = await exportBook(src, single({}, gap));
      const page = run.pages[0] as PdfPage;
      const {left, right} = columnsBetween(
        page,
        at(run.pages, 'Rules').run.top,
        Infinity,
      );
      expect(right.length).toBeGreaterThan(0);
      const dx =
        Math.min(...right.map((r) => r.x)) - Math.min(...left.map((r) => r.x));
      expect(dx / PT_PER_MM).toBeCloseTo((textMm + gap) / 2, 0);
    });
  }
});

describe('RPG Publisher US-018 AC-5 balancing', () => {
  it(
    'AC-5: the example — two paragraphs of 4 column lines each, mid-page → 4 lines in each column',
    async () => {
      const src = `# Book\n\n${filler(4, 'Lead')}\n\n## Section 0 %% columns %%\n\n${filler(2, 'Two')}\n\n## After\n\nAfter text.`;
      const run = await exportBook(src);
      const head = at(run.pages, 'Section 0');
      // #62: up to the heading "After", not its text — the heading line
      // stands in the left column and was counted as a fifth line (G4).
      const after = at(run.pages, 'After');
      expect(after.page).toBe(head.page);
      const page = run.pages[head.page - 1] as PdfPage;
      const {left, right} = columnsBetween(page, head.run.top, after.run.top);
      expect(lineCount(left)).toBe(4);
      expect(lineCount(right)).toBe(4);
    },
    HEAVY.timeout,
  );

  // SCAR-021: the sweep. Three sections (2, 9, 26 paragraphs) per book, the
  // first section moved down by 0–10 lead paragraphs, with and without a
  // sub-heading, a list, a callout and the map picture. Invariants on every
  // section of every case (SCAR-023: not only on the first).
  const LEADS = [0, 2, 4, 6, 8, 10];
  const SECTIONS = (extras: boolean): [number, boolean][] => [
    [2, extras],
    [9, extras],
    [26, extras],
  ];

  /**
   * The invariants of every section; `preview` (#63, AC-8 amended): the
   * sections are unbalanced, so a short one may stay in the left column, and
   * a right column on a page means the left one is filled to the page's end.
   */
  const checkSections = (
    run: Exported,
    extras: boolean,
    label: string,
    preview = false,
  ) => {
    const text = allText(run.pages);
    const results: boolean[] = [];
    SECTIONS(extras).forEach(([n], i) => {
      // SCAR-015: every word reaches the PDF.
      for (let j = 0; j < n; j++)
        expect(text, `${label} S${i}w ${j}`).toContain(`S${i}w ${j} lorem`);
      expect(text).toContain(`LAST${i}`);
      // The section is set in columns: some run between its heading and the
      // text after it lies in the right column.
      const head0 = at(run.pages, `Section ${i}`);
      const next0 = at(run.pages, `After${i} text`);
      let inRight = false;
      for (let p = head0.page; p <= next0.page; p++) {
        const page = run.pages[p - 1] as PdfPage;
        const from = p === head0.page ? head0.run.top : 0;
        const to = p === next0.page ? next0.run.top : Infinity;
        const {left, right} = columnsBetween(page, from, to);
        if (right.length > 0) inRight = true;
        // Three lines: a paragraph whose first line alone would fit moves
        // whole (orphan rule), measured at plain lead 0, p. 3 (#63 G4).
        // Plain text only: with extras the 102 pt map that does not fit
        // below the callout starts the right column (extras lead 3, p. 1).
        if (preview && !extras && right.length > 0)
          expect(
            lowest(left),
            `${label} s${i} p${p} left column filled first`,
          ).toBeGreaterThan(TEXT_BOTTOM_PT - 3 * LINE_PT);
      }
      if (!preview || n >= 9)
        expect(inRight, `${label} s${i} in two columns`).toBe(true);
      const last = at(run.pages, `LAST${i}`);
      const next = at(run.pages, `After${i} text`);
      // Nothing below the text area.
      for (const page of run.pages) {
        for (const r of page.runs)
          expect(r.top, `${label} below the text area`).toBeLessThanOrEqual(
            TEXT_BOTTOM_PT + 1,
          );
      }
      // The section's last line ends at least a line above the following text (no overlap beside it either).
      expect(before(last, next), `${label} s${i} order`).toBe(true);
      if (last.page === next.page) {
        const page = run.pages[next.page - 1] as PdfPage;
        const beside = page.runs.filter(
          (r) =>
            columnOfRun(page, r) === 2 &&
            Math.abs(r.top - next.run.top) < LINE_PT - 1 &&
            !r.text.includes(`After${i}`),
        );
        expect(beside, `${label} s${i} beside the following text`).toEqual([]);
        expect(next.run.top - last.run.top).toBeGreaterThanOrEqual(LINE_PT - 1);
      }
      // Balance on the stretch's last page (plain text only: a picture may prevent it).
      // #62: measured up to the heading "After i", not its text — the
      // heading line stands in the left column (G4).
      const page = run.pages[last.page - 1] as PdfPage;
      const head = at(run.pages, `Section ${i}`);
      const below = at(run.pages, `After ${i}`);
      const from = head.page === last.page ? head.run.top : 0;
      const to = below.page === last.page ? below.run.top : Infinity;
      results.push(balanced(page, from, to));
    });
    return results;
  };

  for (const extras of [false, true]) {
    it(
      `AC-5 (SCAR-015, SCAR-021, D4): sweep ${extras ? 'with sub-heading, list, callout, picture' : 'plain text'} — every word, no overlap, ${extras ? '' : 'balanced within two lines, '}at most 3 extra compiles`,
      async () => {
        // #62 (SCAR-023): balancing must work, not only be reported — with
        // repairs switched off every overflowing section was printed
        // unbalanced and reported, and the sweep still passed. G1 measured
        // 23 of 24 exports balanced within D4's budget: at most one export
        // of the plain sweep may print a section unbalanced.
        let exportsUnbalanced = 0;
        for (const lead of LEADS) {
          const src = sweepBook(lead, SECTIONS(extras));
          const run = await exportBook(src);
          const control = await exportBook(
            src.replaceAll(' %% columns %%', ''),
          );
          const label = `lead ${lead}`;
          const ok = checkSections(run, extras, label);
          expect(run.compiles, `${label} compiles`).toBeLessThanOrEqual(
            control.compiles + 3,
          );
          const unbalanced = ok.filter((b) => !b).length;
          if (!extras) {
            // A section left unbalanced must be reported, once per section.
            const reported = Number(
              /\| COLUMNS_UNBALANCED \| (\d+) \|/.exec(run.report)?.[1] ?? 0,
            );
            expect(reported, `${label} COLUMNS_UNBALANCED count`).toBe(
              unbalanced,
            );
            if (reported > 0) exportsUnbalanced++;
          }
        }
        expect(exportsUnbalanced).toBeLessThanOrEqual(1);
      },
      SWEEP.timeout,
    );
  }

  // #63, AC-8 amended (owner, 2026-12-15): the preview compiles once with
  // balancing switched off. Measured: a single compile with balancing on
  // overflows at least one section in 19 of 24 sweep books (#63 G4); the
  // control below shows these cases are among them (SCAR-023).
  it(
    'AC-8 (amended): the one-compile preview sets every section in two columns, left column first — every word, nothing below its columns or beside the following text',
    async () => {
      let overflowing = 0;
      for (const extras of [false, true]) {
        for (const lead of [0, 3, 8, 11]) {
          const src = sweepBook(lead, SECTIONS(extras));
          const converted = await convertBook(src, {furniture: null});
          const files: Record<string, Uint8Array> = {};
          for (const use of converted.assets)
            files[use.to] = BOOK_IMAGES[use.from] as Uint8Array;
          const typ = withColumnsUnbalanced(converted.typ);
          expect(typ).not.toBe(converted.typ);
          const pages = readPdfPages(await compileSource(typ, files));
          const label = `preview ${extras ? 'extras' : 'plain'} lead ${lead}`;
          checkSections(
            {typ, pages, report: '', compiles: 1, files},
            extras,
            label,
            true,
          );
          // Control: the export, allowed no balancing compile, reports the
          // sections its first compile overflowed.
          const control = await exportBook(src, {}, {columnCompileLimit: 0});
          if (/\| COLUMNS_UNBALANCED \| [1-9]/.test(control.report))
            overflowing++;
        }
      }
      expect(overflowing, 'cases whose single compile overflows').toBeGreaterThan(0);
    },
    SWEEP.timeout,
  );

  it(
    'AC-5: with no balancing compile allowed, nothing is lost or overlapped, and every unbalanced section is reported',
    async () => {
      for (const lead of [2, 8]) {
        const src = sweepBook(lead, SECTIONS(false));
        const run = await exportBook(src, {}, {columnCompileLimit: 0});
        const ok = checkSections(run, false, `limit 0 lead ${lead}`);
        const unbalanced = ok.filter((b) => !b).length;
        const reported = Number(
          /\| COLUMNS_UNBALANCED \| (\d+) \|/.exec(run.report)?.[1] ?? 0,
        );
        expect(reported).toBe(unbalanced);
        if (unbalanced === 0)
          expect(run.report).not.toContain('COLUMNS_UNBALANCED');
      }
    },
    SWEEP.timeout,
  );
});

describe(
  'RPG Publisher US-018 AC-6 full-width elements interrupt the columns',
  HEAVY,
  () => {
    it('AC-6: an entry — columns above it, the entry full width, columns again below, in reading order', async () => {
      const src = [
        '# Book',
        '',
        '## Rules %% columns %%',
        '',
        filler(3, 'Bef'),
        '',
        entry('### Fen Hare', ['might: 4', 'wits: 2', 'speed: 5']),
        '',
        '### Shore',
        '',
        filler(6, 'Shr'),
      ].join('\n');
      const run = await exportBook(src, {...single({entries: ENTRIES})});
      const bef = at(run.pages, 'Bef 0');
      const hare = at(run.pages, 'Fen Hare');
      const body = at(run.pages, 'Fen hares are quick');
      const shore = at(run.pages, 'Shr 0');
      expect(before(bef, hare)).toBe(true);
      expect(before(hare, shore)).toBe(true);
      // The entry spans: its heading line starts at the left edge and its
      // statblock lies right of where column 1 ends (in a column it could not).
      const entryPage = run.pages[hare.page - 1] as PdfPage;
      expect(lineStart(entryPage, hare.run)).toBeCloseTo(
        leftEdge(entryPage),
        0,
      );
      const stats = at(run.pages, 'Might 4');
      expect(stats.page).toBe(hare.page);
      expect(stats.run.x).toBeGreaterThan(
        leftEdge(entryPage) + (TEXT_WIDTH_PT - 5 * PT_PER_MM) / 2,
      );
      expect(body.page).toBe(hare.page);
      // Above the entry: both columns used, ending above the entry heading.
      const above = run.pages[hare.page - 1] as PdfPage;
      if (bef.page === hare.page) {
        const {right} = columnsBetween(above, bef.run.top - 1, hare.run.top);
        expect(right.length).toBeGreaterThan(0);
      }
      // Below it: the Shore text uses both columns again.
      const shorePage = run.pages[shore.page - 1] as PdfPage;
      const {right: resumed} = columnsBetween(
        shorePage,
        shore.run.top - 1,
        Infinity,
      );
      expect(resumed.length).toBeGreaterThan(0);
    });

    const table = (cols: string[], row: string[]) =>
      `| ${cols.join(' | ')} |\n|${cols.map(() => '---').join('|')}|\n| ${row.join(' | ')} |`;

    it('AC-6, D1: a six-column table wider than a column spans both columns', async () => {
      const wide = table(
        [
          'Item',
          'Cost',
          'Weight',
          'Range',
          'Damage',
          'Notes on use at the quay',
        ],
        [
          'Lantern hook with chain',
          '2 silver',
          '3 lb',
          '10 ft',
          '1d4',
          'Swings over the harbour wall',
        ],
      );
      const src = `# Book\n\n## Rules %% columns %%\n\n${filler(3, 'Tb')}\n\n${wide}\n\n${filler(3, 'Ta')}`;
      const run = await exportBook(src, single());
      const item = at(run.pages, 'Item');
      const notes = at(run.pages, 'Notes on use');
      const page = run.pages[item.page - 1] as PdfPage;
      // The first cell starts within the cell inset (5 pt) of the left edge.
      expect(item.run.x - leftEdge(page)).toBeLessThan(8);
      expect(notes.run.top).toBeCloseTo(item.run.top, 0);
      expect(notes.run.x).toBeGreaterThan(leftEdge(page) + TEXT_WIDTH_PT / 2);
      expect(before(at(run.pages, 'Tb 0'), item)).toBe(true);
      expect(before(item, at(run.pages, 'Ta 0'))).toBe(true);
    });

    it('AC-6, D1: a two-column table narrower than a column stays in its column', async () => {
      const narrow = table(['Item', 'Cost'], ['Lantern', '2']);
      const src = `# Book\n\n## Rules %% columns %%\n\n${narrow}\n\n${filler(6, 'Nt')}`;
      const run = await exportBook(src, single());
      const cost = at(run.pages, 'Cost');
      const page = run.pages[cost.page - 1] as PdfPage;
      expect(cost.run.x).toBeLessThan(leftEdge(page) + TEXT_WIDTH_PT / 2 - 2);
    });
  },
);

describe(
  'RPG Publisher US-018 D5 page breaks inside a column section are honoured',
  HEAVY,
  () => {
    const src = `# Book\n\n## Rules %% columns %%\n\n${filler(5, 'Pre')}\n\n### Gear\n\n${filler(8, 'Gw')}`;

    it('D5: an h3 page rule — Gear starts a new page, the text before it is balanced, Gear continues in two columns', async () => {
      const run = await exportBook(src, single({breakBefore: {h3: 'page'}}));
      expect(run.pages.length).toBeGreaterThan(1);
      const gear = at(run.pages, 'Gear');
      const pre = at(run.pages, 'Pre 0');
      expect(gear.page).toBeGreaterThan(pre.page);
      const gearPage = run.pages[gear.page - 1] as PdfPage;
      expect(Math.min(...gearPage.runs.map((r) => r.top))).toBeCloseTo(
        gear.run.top,
        0,
      );
      const prePage = run.pages[pre.page - 1] as PdfPage;
      expect(balanced(prePage, pre.run.top - 1, Infinity)).toBe(true);
      expect(
        columnsBetween(gearPage, gear.run.top, Infinity).right.length,
      ).toBeGreaterThan(0);
    });

    it("D5: a note's o2t-break right, facing pages — Gear opens a right-hand (odd) page", async () => {
      const withBreak = src.replace(
        '### Gear',
        '```o2t-break\nright\n```\n### Gear',
      );
      const run = await exportBook(withBreak, {facingPages: true});
      const gear = at(run.pages, 'Gear');
      expect(gear.page % 2).toBe(1);
      expect(
        columnsBetween(
          run.pages[gear.page - 1] as PdfPage,
          gear.run.top,
          Infinity,
        ).right.length,
      ).toBeGreaterThan(0);
    });
  },
);

describe('RPG Publisher US-018 AC-7 content inside the columns', () => {
  const colPt = (gapMm = 5) => (TEXT_WIDTH_PT - gapMm * PT_PER_MM) / 2;

  it(
    'AC-7: a sized image asking for 600 pt is capped at the column width (54.0 mm) with IMAGE_WIDTH_CAPPED',
    async () => {
      const run = await exportBook(
        `# Book\n\n## Rules %% columns %%\n\nOpening.\n\n![[wide.png|800]]\n\n${filler(4, 'Im')}`,
      );
      const images = run.pages.flatMap((p) => p.images);
      expect(images).toHaveLength(1);
      expect(images[0]?.width).toBeCloseTo(colPt(), 0);
      expect(images[0]!.width / PT_PER_MM).toBeCloseTo(54.0, 0);
      expect(run.report).toContain('| IMAGE_WIDTH_CAPPED | 1 |');
    },
    HEAVY.timeout,
  );

  it(
    'AC-7: an unsized picture fits the column',
    async () => {
      const run = await exportBook(
        `# Book\n\n## Rules %% columns %%\n\nOpening.\n\n![[wide.png]]\n\n${filler(4, 'Iu')}`,
      );
      const images = run.pages.flatMap((p) => p.images);
      expect(images).toHaveLength(1);
      expect(images[0]!.width).toBeLessThanOrEqual(colPt() + 0.5);
    },
    HEAVY.timeout,
  );

  // D2 with SCAR-023: the keep region must split without the rule in at
  // least one case of the sweep, and never with it.
  const keptSource = (lead: number, keep: boolean) =>
    `# Book\n\n## Rules %% columns %%\n\n${filler(lead, 'Kl')}\n\n${keep ? '%% keep %%\n\n' : ''}KeptStart ${filler(3, 'Kp')} KeptEnd\n\n${keep ? '%% /keep %%\n\n' : ''}${filler(6, 'Kz')}`;

  const sameColumn = (pages: PdfPage[]) => {
    const a = at(pages, 'KeptStart');
    const b = at(pages, 'KeptEnd');
    return a.page === b.page && a.column === b.column;
  };

  it(
    'D2: a keep region in a column section stays within one column, on facing pages too; without the keep it splits somewhere in the sweep',
    async () => {
      let splitWithout = 0;
      for (const lead of [6, 8, 10, 12, 14, 16]) {
        for (const facing of [false, true]) {
          const opts: BookOptions = {facingPages: facing};
          const kept = await exportBook(keptSource(lead, true), opts);
          expect(
            kept.pages.length,
            `lead ${lead} facing ${facing}: the export compiles`,
          ).toBeGreaterThan(0);
          expect(sameColumn(kept.pages), `lead ${lead} facing ${facing}`).toBe(
            true,
          );
          const loose = await exportBook(keptSource(lead, false), opts);
          if (!sameColumn(loose.pages)) splitWithout++;
        }
      }
      expect(splitWithout).toBeGreaterThan(0);
    },
    SWEEP.timeout,
  );

  it(
    'D2: a keep region taller than a column but not than a page → KEEP_TOO_LONG, every word printed; without the marker no warning',
    async () => {
      const src = `# Book\n\n## Rules %% columns %%\n\n%% keep %%\n\n${filler(10, 'Lg')}\n\n%% /keep %%\n\nAfterLong.`;
      // 10 paragraphs: about 316 pt at full width (fits a page, measured), about 700 pt at column width (over a 481 pt column). Single pages: no spread rule.
      const run = await exportBook(src, single());
      const control = await exportBook(
        src.replace(' %% columns %%', ''),
        single(),
      );
      expect(control.report).not.toContain('KEEP_TOO_LONG');
      expect(run.report).toContain('KEEP_TOO_LONG');
      const text = allText(run.pages);
      for (let j = 0; j < 10; j++) expect(text).toContain(`Lg ${j} lorem`);
      expect(text).toContain('AfterLong.');
    },
    HEAVY.timeout,
  );

  it(
    'D2: keepWithPrevious (US-017) in a column section keeps the paragraph and the example in one column; without it they split somewhere in the sweep',
    async () => {
      const anchor = 'LanternAnchor stands beside the harbour.';
      const source = (lead: number) =>
        `# Book\n\n## Rules %% columns %%\n\n${filler(lead, 'Wl')}\n\n${anchor}\n\n> [!example] LanternBox\n> ![](assets/map.png)\n\nNext paragraph.`;
      const preset = (on: boolean): BookOptions => ({
        facingPages: false,
        extra: {
          images: {minScale: 70},
          callouts: {example: {keepWithPrevious: on}},
        },
      });
      const together = (pages: PdfPage[]) => {
        const a = at(pages, 'LanternAnchor');
        const b = at(pages, 'LanternBox');
        return a.page === b.page && a.column === b.column;
      };
      let splitWithout = 0;
      // #61 (SCAR-023): every lead from 2 to 14. The first sweep (4, 6 … 14)
      // never split the control; unbalanced, lead 7 ends the left column
      // with the paragraph; balanced (#62), lead 2 does (measured
      // 2026-12-15).
      for (let lead = 2; lead <= 14; lead++) {
        const on = await exportBook(source(lead), preset(true));
        expect(together(on.pages), `lead ${lead}`).toBe(true);
        const off = await exportBook(source(lead), preset(false));
        if (!together(off.pages)) splitWithout++;
      }
      expect(splitWithout).toBeGreaterThan(0);
    },
    SWEEP.timeout,
  );
});

describe(
  'RPG Publisher US-018 AC-8 the exported Typst recompiles to the same placement',
  HEAVY,
  () => {
    it('AC-8 (SCAR-046): recompiling the written .typ with its assets gives the same pages, runs and picture sizes', async () => {
      const src = sweepBook(4, [
        [3, true],
        [12, false],
      ]);
      const run = await exportBook(src);
      expect(run.typ).toContain('#o2t-columns(');
      const files: Record<string, Uint8Array> = {...run.files};
      for (const [path, bytes] of Object.entries(BOOK_IMAGES))
        files[path] ??= bytes;
      const again = readPdfPages(await compileSource(run.typ, files));
      const shape = (pages: PdfPage[]) =>
        pages.map((p) => ({
          runs: p.runs.map(
            (r) => `${r.text}@${r.x.toFixed(1)},${r.top.toFixed(1)}`,
          ),
          images: p.images.map(
            (i) => `${i.width.toFixed(1)}x${i.height.toFixed(1)}`,
          ),
        }));
      expect(shape(again)).toEqual(shape(run.pages));
    });
  },
);

describe(
  'RPG Publisher US-018 AC-1 the marker in contents, bookmarks and running header',
  HEAVY,
  () => {
    // A guard: today the comment is dropped from the heading (with a
    // COMMENT_DROPPED warning), so this may pass before the code; it must stay
    // green once the marker is read.
    it('AC-1: contents, bookmarks and running header show "Rules" without the marker', async () => {
      const source = [
        '# Book',
        '',
        '## Rules %% columns %%',
        '',
        filler(40, 'Hd'),
        '',
        '## Tides',
        '',
        'Tide text.',
      ].join('\n');
      const {pages, bookmarks} = await compileBook(source, {
        facingPages: false,
        furniture: FURNITURE_ON,
        extra: {toc: {depth: 2}},
      });
      const contents = pages.find((p) => p.text.includes('Contents'));
      expect(contents?.text).toMatch(/1\.1 Rules/);
      expect(bookmarks.map((b) => b.title)).toContain('1.1 Rules');
      // Running header (level 2) on a page after the section's first.
      const later = pages.filter(
        (p) => p.text.includes('Hd ') && !p.text.includes('1.1 Rules') && !p.text.includes('Tides'),
      );
      expect(later.length).toBeGreaterThan(0);
      for (const page of later) expect(page.header).toMatch(/Rules/);
      for (const page of pages) expect(page.header).not.toMatch(/%%|columns/);
      for (const page of pages) {
        expect(page.text).not.toContain('%%');
        expect(page.text).not.toMatch(/\bcolumns\b/);
      }
      for (const b of bookmarks) expect(b.title).not.toMatch(/%%|columns/);
    });
  },
);

describe('RPG Publisher US-018 AC-7 image fitting inside a column', () => {
  // US-028: with images.minScale below 100 a picture that would not fit the
  // space left shrinks (down to minScale) instead of moving on. In a column
  // the space left is the column's. Sweep the picture's position; in at
  // least one case the minScale 70 picture must be smaller than at 100, and
  // in every case it must fit the column width (SCAR-023: a control that
  // shows the effect).
  it(
    'AC-7: minScale 70 shrinks a picture to the column space somewhere in the sweep; it never exceeds the column width',
    async () => {
      const colPt = (TEXT_WIDTH_PT - 5 * PT_PER_MM) / 2;
      let shrunk = 0;
      for (const lead of [2, 4, 6, 8, 10, 12]) {
        const src = `# Book\n\n## Rules %% columns %%\n\n${filler(lead, 'Fi')}\n\n![[tall.png]]\n\n${filler(4, 'Fz')}`;
        const at = (minScale: number) =>
          exportBook(src, {facingPages: false, extra: {images: {minScale}}});
        const fit = await at(70);
        const full = await at(100);
        const fitted = fit.pages.flatMap((p) => p.images);
        const whole = full.pages.flatMap((p) => p.images);
        expect(fitted, `lead ${lead}`).toHaveLength(1);
        expect(whole, `lead ${lead}`).toHaveLength(1);
        expect(fitted[0]!.width, `lead ${lead}`).toBeLessThanOrEqual(
          colPt + 0.5,
        );
        expect(whole[0]!.width, `lead ${lead}`).toBeLessThanOrEqual(
          colPt + 0.5,
        );
        if (fitted[0]!.height < whole[0]!.height - 1) shrunk++;
        const text = allText(fit.pages);
        for (let j = 0; j < lead; j++) expect(text).toContain(`Fi ${j} lorem`);
      }
      expect(shrunk).toBeGreaterThan(0);
    },
    SWEEP.timeout,
  );
});
