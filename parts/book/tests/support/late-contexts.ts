// Test support for RPG Publisher #117 (US-053 AC-23, late crossers), G3 set:
// the contexts of SCAR-009 (a late crosser whose region holds a list or a
// quote, or that follows one, or follows a picture the image fit shrinks) and
// SCAR-019 (the footnote repair on a page size other than A5). Pure: no
// compiler, no fonts, no file reads; the export harness is
// tests/support/keep-last-check.ts. Everything here is invented (SCAR-035):
// filler words, the generated picture `grid.png`.
//
// The books are written from parameters found by a seeded random search at G3
// (2026-12-23); the measured outcome of each (the late crossers' lines, the
// breaks the passes left, compiles and pages today, pages with the breaks) is
// stated beside it. A region of the text cannot sit inside a list or a quote
// (AC-4: `%% keep %%` there is `KEEP_IN_CONTAINER`, not read), so "in a list
// or a quote" means a region whose own paragraphs are a list or a quote, or a
// region that follows one.
import {
  columnHead,
  footnoteHead,
  COLUMN_EXTRA,
  FOOTNOTE_OPTIONS,
  type BlockKind,
  type BlockShape,
} from './late-crossers';
import {filler} from './keep-books';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';

/** The kind of a block of text before or inside a kept region. */
export type CtxKind = 'p' | 'list' | 'quote' | 'pic';

/** The page sizes of the books (A5 print margins on every one: SCAR-019). */
export type CtxPage = 'a5' | 'letter' | 'a6' | 'a4';

/** A kept unit: `## Part <label>`, a block before, the region (marker lines or a kept heading) and its block. */
export interface CtxUnit {
  src: 'heading' | 'marker';
  before: CtxKind;
  /** Paragraphs, list items or quote paragraphs before the region (with a picture: paragraphs before it). */
  bn: number;
  inside: CtxKind;
  inn: number;
  /** The width in px of a picture (`![[grid.png|w]]`) before or inside the region. */
  w: number;
}

/** Where the later pass comes from. */
export type CtxHead =
  | {kind: 'columns'; lead: number; sections: readonly number[]}
  | {kind: 'footnote'; block: BlockKind; shape: BlockShape; pos: number};

export interface CtxSpec {
  head: CtxHead;
  units: readonly CtxUnit[];
  page: CtxPage;
}

const ITEM =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor';

/** A block of `n` paragraphs, list items or quote paragraphs (`word` labels them), or paragraphs and a picture. */
export function ctxBlock(
  kind: CtxKind,
  n: number,
  word: string,
  width: number,
): string {
  if (kind === 'p') return filler(n, word);
  if (kind === 'list') {
    return Array.from({length: n}, (_, i) => `- ${word} ${i} ${ITEM}.`).join(
      '\n',
    );
  }
  if (kind === 'quote') {
    return Array.from(
      {length: n},
      (_, i) => `> ${word} ${i} ${ITEM} incididunt ut labore.`,
    ).join('\n>\n');
  }
  return `${filler(n, word)}\n\n![[grid.png|${width}]]\n\nAfter picture ${word}.`;
}

/** The text of unit `k`. */
export function ctxUnit(unit: CtxUnit, k: number): string {
  const open =
    unit.src === 'heading' ? `### Skill ${k} %% keep %%\n\n` : '%% keep %%\n\n';
  const close = unit.src === 'heading' ? '' : '\n\n%% /keep %%';
  return `## Part ${k}\n\n${ctxBlock(unit.before, unit.bn, `P${k}-`, unit.w)}\n\n${open}${ctxBlock(unit.inside, unit.inn, `S${k}-`, unit.w)}${close}`;
}

const TRIM: Partial<Record<CtxPage, string>> = {
  letter: 'US Letter',
  a6: 'A6',
  a4: 'A4',
};

/** The text and the export options of `spec` (the options of `exportBook` in tests/support/keep-last-check.ts). */
export function ctxBook(spec: CtxSpec): {
  source: string;
  options: Record<string, unknown>;
} {
  const h = spec.head;
  const options: Record<string, unknown> =
    h.kind === 'columns'
      ? {extra: COLUMN_EXTRA}
      : {...FOOTNOTE_OPTIONS, extra: COLUMN_EXTRA};
  const head =
    h.kind === 'columns'
      ? columnHead(h.lead, h.sections, 'note')
      : footnoteHead(h.block, h.shape, h.pos);
  const trim = TRIM[spec.page];
  if (trim !== undefined) {
    const page = resolvePageSetup({
      ...BUILTIN_PAGE_PRESETS['A5 print'],
      trimSize: trim,
    });
    if (!page.ok) throw new Error(`the test page ${trim} is invalid`);
    options.over = {...((options.over ?? {}) as object), page: page.value};
  }
  const body = spec.units.map((u, k) => ctxUnit(u, k)).join('\n\n');
  return {source: `${head}\n\n${body}`, options};
}

/** The label `k` of the unit (`## Part k`) that source line `line` (1-based) lies in; -1 before the first unit. */
export function unitOfLine(source: string, line: number): number {
  const at = source.split('\n');
  let k = -1;
  for (let i = 0; i < line && i < at.length; i++) {
    const m = /^## Part (\d+)$/.exec(at[i] ?? '');
    if (m !== null) k = Number(m[1]);
  }
  return k;
}

/** The texts at the start and at the end of unit `k`'s region in the PDF. */
function ends(unit: CtxUnit, k: number): [string, string] {
  const first = unit.src === 'heading' ? `Skill ${k}` : `S${k}- 0 lorem`;
  const last =
    unit.inside === 'pic'
      ? `After picture S${k}-.`
      : `S${k}- ${unit.inn - 1} lorem`;
  return [first, last];
}

/** The labels of the units whose region runs over a spread in `pages` (a missing text counts as split; AC-7: `floor(page / 2)`). */
export const splitCtx = (
  pages: readonly {text: string}[],
  units: readonly CtxUnit[],
): number[] =>
  units
    .map((unit, k) => ({unit, k}))
    .filter(({unit, k}) => {
      const [first, last] = ends(unit, k);
      const find = (needle: string): number =>
        pages.findIndex((p) => p.text.includes(needle)) + 1;
      const [a, b] = [find(first), find(last)];
      return a === 0 || b === 0 || Math.floor(a / 2) !== Math.floor(b / 2);
    })
    .map(({k}) => k);

/**
 * A book of this set with what was measured for it (2026-12-23, Typst 0.14.2,
 * A5 print margins, facing pages, `images.minScale: 60`): `late` the lines
 * that cross only in the layout the later pass leaves (no break, no warning),
 * `passBreaks` the breaks the passes left, `compilesToday` and `pagesToday`
 * the export today, `pagesFinal` the PDF with the late crossers' breaks added
 * (the G1 cure), `compilesSingle` and `pagesSingle` the same book without
 * facing pages. No book of this set needs a second compile (`pushed` empty).
 */
export interface CtxCase {
  name: string;
  /** What SCAR the case closes. */
  goal: 'list' | 'quote' | 'shrunk' | 'page size';
  spec: CtxSpec;
  late: readonly number[];
  passBreaks: readonly number[];
  compilesToday: number;
  pagesToday: number;
  pagesFinal: number;
  compilesSingle: number;
  pagesSingle: number;
  /** Body pages without text in the PDF, each reported by KEEP_PAGE_EMPTY (AC-20 item 8); none if left out. */
  empty?: readonly number[];
}

/**
 * The books of G3's search (2026-12-23, seeded random books, shrunk by dropping
 * units, invented words; counts in the G3 entry of docs/state/30_scar_checks.md
 * and in the ticket of #117): every one has its late crosser clean (the first
 * check compile settles it: no region pushed on, none taken out, no keep
 * warning) and settles (no `LAYOUT_NOT_SETTLED`).
 */
export const CTX_CASES: readonly CtxCase[] = [
  {
    name: 'marker lines holding a list (column balancing; late crosser at line 170)',
    goal: 'list',
    spec: {
      head: {kind: 'columns', lead: 8, sections: [4, 8, 25]},
      units: [
        {src: 'marker', before: 'p', bn: 5, inside: 'list', inn: 4, w: 491},
      ],
      page: 'a5',
    },
    late: [170],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 2,
    pagesSingle: 6,
  },
  {
    name: 'marker lines after a list (column balancing; late crosser at line 160)',
    goal: 'list',
    spec: {
      head: {kind: 'columns', lead: 4, sections: [3, 8, 25]},
      units: [
        {src: 'marker', before: 'list', bn: 9, inside: 'p', inn: 7, w: 314},
      ],
      page: 'a5',
    },
    late: [160],
    passBreaks: [],
    compilesToday: 3,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 3,
    pagesSingle: 6,
  },
  {
    name: 'marker lines after a list and holding a list (column balancing; late crosser at line 168)',
    goal: 'list',
    spec: {
      head: {kind: 'columns', lead: 6, sections: [4, 8, 27]},
      units: [
        {src: 'marker', before: 'list', bn: 7, inside: 'list', inn: 3, w: 505},
      ],
      page: 'a5',
    },
    late: [168],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 2,
    pagesSingle: 6,
  },
  {
    name: 'kept heading holding a list (column balancing; late crosser at line 172)',
    goal: 'list',
    spec: {
      head: {kind: 'columns', lead: 10, sections: [2, 8, 26]},
      units: [
        {src: 'heading', before: 'p', bn: 5, inside: 'list', inn: 2, w: 683},
      ],
      page: 'a5',
    },
    late: [172],
    passBreaks: [],
    compilesToday: 3,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 3,
    pagesSingle: 6,
  },
  {
    name: 'kept heading after a list and holding a quote (column balancing; late crosser at line 168)',
    goal: 'list',
    spec: {
      head: {kind: 'columns', lead: 6, sections: [4, 8, 28]},
      units: [
        {
          src: 'heading',
          before: 'list',
          bn: 5,
          inside: 'quote',
          inn: 3,
          w: 674,
        },
      ],
      page: 'a5',
    },
    late: [168],
    passBreaks: [],
    compilesToday: 3,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 3,
    pagesSingle: 6,
  },
  {
    name: 'marker lines holding a list (footnote repair: paragraph, mark in the last but one line, position 47; late crosser at line 115)',
    goal: 'list',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 47,
      },
      units: [
        {src: 'marker', before: 'p', bn: 5, inside: 'list', inn: 8, w: 543},
      ],
      page: 'a5',
    },
    late: [115],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'marker lines after a list (footnote repair: list item, mark in the last but one line, position 47; late crosser at line 113)',
    goal: 'list',
    spec: {
      head: {
        kind: 'footnote',
        block: 'list item',
        shape: 'lastButOne',
        pos: 47,
      },
      units: [
        {src: 'marker', before: 'list', bn: 7, inside: 'p', inn: 6, w: 353},
      ],
      page: 'a5',
    },
    late: [113],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'kept heading after a list and holding a quote (footnote repair: list item, mark in the last but one line, position 47; late crosser at line 111)',
    goal: 'list',
    spec: {
      head: {
        kind: 'footnote',
        block: 'list item',
        shape: 'lastButOne',
        pos: 47,
      },
      units: [
        {
          src: 'heading',
          before: 'list',
          bn: 5,
          inside: 'quote',
          inn: 7,
          w: 665,
        },
      ],
      page: 'a5',
    },
    late: [111],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'marker lines holding a quote (column balancing; late crosser at line 168)',
    goal: 'quote',
    spec: {
      head: {kind: 'columns', lead: 10, sections: [4, 8, 24]},
      units: [
        {src: 'marker', before: 'p', bn: 3, inside: 'quote', inn: 3, w: 464},
      ],
      page: 'a5',
    },
    late: [168],
    passBreaks: [],
    compilesToday: 3,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 3,
    pagesSingle: 6,
  },
  {
    name: 'marker lines after a quote (column balancing; late crosser at line 164)',
    goal: 'quote',
    spec: {
      head: {kind: 'columns', lead: 10, sections: [4, 8, 22]},
      units: [
        {src: 'marker', before: 'quote', bn: 3, inside: 'p', inn: 6, w: 467},
      ],
      page: 'a5',
    },
    late: [164],
    passBreaks: [],
    compilesToday: 4,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 4,
    pagesSingle: 6,
  },
  {
    name: 'kept heading after a quote and holding a quote (column balancing; late crosser at line 166)',
    goal: 'quote',
    spec: {
      head: {kind: 'columns', lead: 6, sections: [3, 8, 24]},
      units: [
        {
          src: 'heading',
          before: 'quote',
          bn: 7,
          inside: 'quote',
          inn: 4,
          w: 601,
        },
      ],
      page: 'a5',
    },
    late: [166],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 2,
    pagesSingle: 6,
  },
  {
    name: 'marker lines after a quote and holding a quote (footnote repair: paragraph, mark in the last but one line, position 99; late crosser at line 227)',
    goal: 'quote',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 99,
      },
      units: [
        {
          src: 'marker',
          before: 'quote',
          bn: 9,
          inside: 'quote',
          inn: 2,
          w: 525,
        },
      ],
      page: 'a5',
    },
    late: [227],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 2,
    pagesSingle: 6,
  },
  {
    name: 'kept heading after a quote (footnote repair: paragraph, mark in the last but one line, position 47; late crosser at line 115)',
    goal: 'quote',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 47,
      },
      units: [
        {src: 'heading', before: 'quote', bn: 5, inside: 'p', inn: 6, w: 372},
      ],
      page: 'a5',
    },
    late: [115],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'marker lines after a picture that the fit shrinks (column balancing; late crosser at line 182)',
    goal: 'shrunk',
    spec: {
      head: {kind: 'columns', lead: 6, sections: [4, 8, 24]},
      units: [
        {src: 'marker', before: 'pic', bn: 2, inside: 'p', inn: 4, w: 636},
        {src: 'marker', before: 'pic', bn: 1, inside: 'p', inn: 5, w: 668},
      ],
      page: 'a5',
    },
    late: [182],
    passBreaks: [],
    compilesToday: 4,
    pagesToday: 8,
    pagesFinal: 8,
    compilesSingle: 4,
    pagesSingle: 8,
  },
  {
    name: 'marker lines after a picture that the fit shrinks (column balancing; late crossers at line 190, 242)',
    goal: 'shrunk',
    spec: {
      head: {kind: 'columns', lead: 6, sections: [4, 8, 28]},
      units: [
        {src: 'marker', before: 'pic', bn: 1, inside: 'p', inn: 3, w: 385},
        {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 7, w: 352},
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 4, w: 566},
        {src: 'marker', before: 'pic', bn: 5, inside: 'p', inn: 8, w: 550},
      ],
      page: 'a5',
    },
    late: [190, 242],
    passBreaks: [],
    compilesToday: 5,
    pagesToday: 10,
    pagesFinal: 12,
    compilesSingle: 3,
    pagesSingle: 10,
    empty: [11],
  },
  {
    name: 'marker lines after a picture that the fit shrinks (column balancing; late crossers at line 170, 250)',
    goal: 'shrunk',
    spec: {
      head: {kind: 'columns', lead: 2, sections: [2, 8, 26]},
      units: [
        {src: 'marker', before: 'p', bn: 3, inside: 'p', inn: 5, w: 303},
        {src: 'marker', before: 'p', bn: 1, inside: 'p', inn: 6, w: 512},
        {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 3, w: 563},
        {src: 'marker', before: 'p', bn: 1, inside: 'p', inn: 5, w: 600},
        {src: 'marker', before: 'pic', bn: 9, inside: 'pic', inn: 5, w: 676},
      ],
      page: 'a5',
    },
    late: [170, 250],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 10,
    pagesFinal: 11,
    compilesSingle: 3,
    pagesSingle: 10,
  },
  {
    name: 'marker lines after a picture that the fit shrinks (footnote repair: list item, mark in the last but one line, position 21; late crosser at line 63)',
    goal: 'shrunk',
    spec: {
      head: {
        kind: 'footnote',
        block: 'list item',
        shape: 'lastButOne',
        pos: 21,
      },
      units: [
        {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 6, w: 391},
      ],
      page: 'a5',
    },
    late: [63],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'marker lines after a picture that the fit shrinks (footnote repair: list item, mark in the last but one line, position 73; late crosser at line 167)',
    goal: 'shrunk',
    spec: {
      head: {
        kind: 'footnote',
        block: 'list item',
        shape: 'lastButOne',
        pos: 73,
      },
      units: [
        {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 6, w: 627},
      ],
      page: 'a5',
    },
    late: [167],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 6,
    compilesSingle: 2,
    pagesSingle: 6,
  },
  {
    name: 'US Letter: kept heading, paragraph, mark in the last but one line, position 69 (late crosser at line 179)',
    goal: 'page size',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 69,
      },
      units: [
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 3, w: 344},
        {src: 'heading', before: 'p', bn: 7, inside: 'p', inn: 4, w: 377},
      ],
      page: 'letter',
    },
    late: [179],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'US Letter: kept heading, list item, mark in the last but one line, position 32 (late crosser at line 159)',
    goal: 'page size',
    spec: {
      head: {
        kind: 'footnote',
        block: 'list item',
        shape: 'lastButOne',
        pos: 32,
      },
      units: [
        {src: 'heading', before: 'p', bn: 7, inside: 'p', inn: 3, w: 312},
        {src: 'heading', before: 'p', bn: 7, inside: 'p', inn: 5, w: 618},
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 2, w: 506},
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 5, w: 314},
      ],
      page: 'letter',
    },
    late: [159],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'A4: kept heading, quote, mark in the last but one line, position 34 (late crosser at line 155)',
    goal: 'page size',
    spec: {
      head: {kind: 'footnote', block: 'quote', shape: 'lastButOne', pos: 34},
      units: [
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 5, w: 385},
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 3, w: 465},
        {src: 'heading', before: 'p', bn: 7, inside: 'p', inn: 4, w: 672},
        {src: 'heading', before: 'p', bn: 1, inside: 'p', inn: 7, w: 666},
      ],
      page: 'a4',
    },
    late: [155],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 3,
    pagesSingle: 4,
  },
  {
    name: 'A4: kept heading, paragraph, mark in the last but one line, position 74 (late crosser at line 381)',
    goal: 'page size',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 74,
      },
      units: [
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 5, w: 511},
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 8, w: 700},
        {src: 'heading', before: 'p', bn: 5, inside: 'p', inn: 3, w: 674},
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 7, w: 616},
        {src: 'heading', before: 'p', bn: 7, inside: 'p', inn: 8, w: 687},
        {src: 'heading', before: 'p', bn: 9, inside: 'p', inn: 7, w: 490},
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 5, w: 619},
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 7, w: 674},
      ],
      page: 'a4',
    },
    late: [381],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 8,
    pagesFinal: 8,
    compilesSingle: 3,
    pagesSingle: 8,
  },
  {
    name: 'A6: kept heading, paragraph, mark in the last but one line, position 10 (late crosser at line 41)',
    goal: 'page size',
    spec: {
      head: {
        kind: 'footnote',
        block: 'paragraph',
        shape: 'lastButOne',
        pos: 10,
      },
      units: [
        {src: 'heading', before: 'p', bn: 5, inside: 'p', inn: 5, w: 550},
      ],
      page: 'a6',
    },
    late: [41],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 4,
    pagesFinal: 4,
    compilesSingle: 2,
    pagesSingle: 4,
  },
  {
    name: 'A6: kept heading, list item, mark in the first line, position 47 (late crosser at line 111)',
    goal: 'page size',
    spec: {
      head: {kind: 'footnote', block: 'list item', shape: 'first', pos: 47},
      units: [
        {src: 'heading', before: 'p', bn: 3, inside: 'p', inn: 8, w: 495},
      ],
      page: 'a6',
    },
    late: [111],
    passBreaks: [],
    compilesToday: 2,
    pagesToday: 6,
    pagesFinal: 7,
    compilesSingle: 3,
    pagesSingle: 6,
    empty: [5],
  },
];

/**
 * An end-to-end book in which the passes leave an unneeded break and the later
 * pass makes two regions cross: the check takes the one out and adds the others
 * in one compile (AC-23 items 1, 4). Found at G3 by the search for a picture
 * that the fit shrinks (1 of 640 column books; 6 units, not reducible: every
 * smaller book lost the property). G2 had found no end-to-end input for
 * "removed and added together" (SCAR-032) and tested it with scripted
 * records only; this is one. Measured 2026-12-23 (Typst 0.14.2, A5 print,
 * facing pages, `images.minScale: 60`): today the export makes 9 compiles, the
 * last one is the check of AC-20 (it takes the break of line 268 out and
 * leaves lines 188 and 238 crossing a spread with no break and no warning);
 * with AC-23 the same compile also adds their breaks.
 */
export interface RemovedAndAdded {
  name: string;
  spec: CtxSpec;
  /** The breaks the passes left (the last of them, at the layout before the check). */
  passBreaks: readonly number[];
  /** The standing break that the fit test calls unneeded there. */
  unneeded: readonly number[];
  /** The regions that cross there with no break (late crossers). */
  late: readonly number[];
  /** The breaks that stand in the written `.typ`. */
  finalBreaks: readonly number[];
  /** Compiles before the check (the later passes included). */
  compilesBefore: number;
  /** Compiles of the export: the check makes one (today: the compile of AC-20). */
  compiles: number;
  /** Pages of the layout before the check (the unneeded break still standing, the late crossers across). */
  pagesBefore: number;
  /** Pages of the PDF today (the check of AC-20 has taken the unneeded break out). */
  pagesToday: number;
  pagesFinal: number;
  compilesSingle: number;
  pagesSingle: number;
}

export const REMOVED_AND_ADDED: RemovedAndAdded = {
  name: 'removed and added together: a standing break the fit test calls unneeded (line 268) and two late crossers (188, 238), column balancing, shrunk pictures',
  spec: {
    head: {kind: 'columns', lead: 10, sections: [3, 8, 20]},
    units: [
      {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 7, w: 399},
      {src: 'marker', before: 'pic', bn: 1, inside: 'p', inn: 7, w: 454},
      {src: 'marker', before: 'p', bn: 7, inside: 'p', inn: 2, w: 678},
      {src: 'marker', before: 'pic', bn: 1, inside: 'p', inn: 7, w: 518},
      {src: 'marker', before: 'p', bn: 5, inside: 'p', inn: 3, w: 441},
      {src: 'marker', before: 'pic', bn: 3, inside: 'p', inn: 6, w: 642},
    ],
    page: 'a5',
  },
  passBreaks: [268, 290],
  unneeded: [268],
  late: [188, 238],
  finalBreaks: [188, 238, 290],
  compilesBefore: 8,
  compiles: 9,
  pagesBefore: 14,
  pagesToday: 12,
  pagesFinal: 12,
  compilesSingle: 4,
  pagesSingle: 12,
};
