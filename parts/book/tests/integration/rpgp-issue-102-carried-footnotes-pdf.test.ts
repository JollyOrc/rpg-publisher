// RPG Publisher US-022 AC-11, carried footnotes (#102), with the real
// compiler (Typst 0.14.2, SCAR-040). When a footnote's text does not fit
// under its page, Typst prints it on a later page while its mark stays
// (measured 2026-12-19: a mark in a list item). The carried footnote keeps
// the number of its mark; the page that receives it numbers its own marks
// after the highest carried number. The PDF is read per page (SCAR-015,
// SCAR-028): marks in the body and numbers of the footnote texts at the foot.
// Footnote texts start with "Note" so a text run is told from a mark.
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
// root), AC-11 "Carried footnotes". Red until #102 is implemented wherever a
// sweep produces a carried footnote; the rest are controls.
// SCAR-021: the positions are swept, so the case occurs whatever the exact
// line breaks; each sweep also asserts that the carried case was seen.
// SCAR-030: each compile takes well under a second; 600 s per sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {readNotes, type PageNotes} from '../support/footnote-pages';
import {exportBook as exportWith} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);
const SWEEP = {timeout: 600_000};

/** Headings without numbers (a heading number would read as a mark), no folios. */
const PLAIN: BookOptions = {
  over: {headingNumbering: 'none'},
  furniture: null,
};
const FACING: BookOptions = {...PLAIN, facingPages: true};
const SINGLE: BookOptions = {...PLAIN, facingPages: false};

/** A footnote text of about six lines on A5: too long for a nearly full page. */
const LONG =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(
    5,
  );

/** `n` one-line paragraphs: the sweep's step is one line. */
const lines = (n: number, word = 'Line'): string =>
  Array.from({length: n}, (_, i) => `${word} ${i}.`).join('\n\n');

/** What one compiled book shows about its footnotes. */
interface Reading {
  notes: PageNotes[];
  /** Footnotes whose text prints on a later page than their mark. */
  carried: number;
  /** Largest number of carried footnotes received by one page. */
  carriedOnOnePage: number;
  /** Footnotes whose text prints on an earlier page than their mark. */
  early: number;
}

/**
 * AC-11 with #102, on every page of `pages`:
 * - every mark has the number of its footnote text (marks and texts in
 *   document order);
 * - the numbers of the footnote texts on a page are distinct and rising;
 * - the marks of a page read b+1..b+k, where b is the highest number of a
 *   text carried onto that page from an earlier one (0 if none).
 * Without carried footnotes this is the rule of #94 (every page 1..k).
 */
function expectCarriedRule(pages: readonly PdfPage[], label: string): Reading {
  const notes = readNotes(pages);
  const marks = notes.flatMap((p, page) => p.marks.map((n) => ({page, n})));
  const texts = notes.flatMap((p, page) =>
    p.entries.map((e) => ({page, n: e.n, text: e.text})),
  );
  expect(texts.length, `${label}: footnote texts`).toBe(marks.length);
  const receivedBy = new Map<number, number[]>();
  let early = 0;
  marks.forEach((mark, i) => {
    const text = texts[i];
    expect(text, `${label}: text of mark ${i}`).toBeDefined();
    if (text === undefined) return;
    expect(text.n, `${label}: mark ${i} vs its text "${text.text}"`).toBe(
      mark.n,
    );
    // A text printed before its mark (measured 2026-12-19 in a callout and in
    // two columns: the box moves on, its footnote stays) is a separate
    // defect, counted here and not judged by this rule.
    if (text.page < mark.page) early++;
    if (text.page > mark.page) {
      receivedBy.set(text.page, [...(receivedBy.get(text.page) ?? []), text.n]);
    }
  });
  notes.forEach((page, i) => {
    const numbers = page.entries.map((e) => e.n);
    expect(
      new Set(numbers).size,
      `${label}: page ${i + 1} repeats a footnote number ${JSON.stringify(numbers)}`,
    ).toBe(numbers.length);
    expect(
      [...numbers].sort((a, b) => a - b),
      `${label}: page ${i + 1} footnote order`,
    ).toEqual(numbers);
    const base = Math.max(0, ...(receivedBy.get(i) ?? []));
    expect(page.marks, `${label}: page ${i + 1} marks`).toEqual(
      page.marks.map((_, k) => base + k + 1),
    );
  });
  const carriedOnOnePage = Math.max(
    0,
    ...[...receivedBy.values()].map((v) => v.length),
  );
  const carried = [...receivedBy.values()].reduce((s, v) => s + v.length, 0);
  return {notes, carried, carriedOnOnePage, early};
}

/**
 * Compiles `make(before)` for every `before` in [from, to] and checks the
 * rule on each; returns the readings by `before`.
 */
async function sweep(
  from: number,
  to: number,
  make: (before: number) => string,
  options: BookOptions,
): Promise<Map<number, Reading>> {
  const out = new Map<number, Reading>();
  for (let before = from; before <= to; before++) {
    const {pages} = await compileBook(make(before), options);
    out.set(before, expectCarriedRule(pages, `before ${before}`));
  }
  return out;
}

const seenCarried = (readings: Map<number, Reading>): boolean =>
  [...readings.values()].some((r) => r.carried > 0);

/** The owner's case: a list at the foot of a page, its last item marked. */
const listCase = (before: number, early = false): string =>
  [
    '# Rules',
    early ? 'Early.^[Note early.]' : '',
    lines(before),
    '- First item lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    `- Second item lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
    'After the list.^[Note own.]',
    lines(30, 'Tail'),
  ]
    .filter((s) => s !== '')
    .join('\n\n');

describe("RPG Publisher #102 the owner's case: a mark in a list item", () => {
  for (const [label, options] of [
    ['facing pages', FACING],
    ['single pages', SINGLE],
  ] as const) {
    it(
      `AC-11 #102: ${label}: the carried footnote keeps its number, the receiving page's own footnote follows it (1, then 2)`,
      SWEEP,
      async () => {
        const readings = await sweep(10, 45, (b) => listCase(b), options);
        expect(
          seenCarried(readings),
          'the sweep produced a carried footnote',
        ).toBe(true);
        for (const [before, r] of readings) {
          if (r.carried === 0) continue;
          const receiving = r.notes.find(
            (p) =>
              p.entries.some((e) => e.text.startsWith('Note carried')) &&
              p.marks.length > 0,
          );
          if (receiving === undefined) continue;
          expect(
            receiving.entries.map((e) => e.n),
            `before ${before}`,
          ).toEqual([1, 2]);
          expect(receiving.marks, `before ${before}`).toEqual([2]);
        }
      },
    );
  }

  it(
    "AC-11 #102: the mark's page keeps a footnote of its own: marks 1 and 2 there; the next page shows 2 (carried) and 3",
    SWEEP,
    async () => {
      const readings = await sweep(10, 45, (b) => listCase(b, true), FACING);
      expect(
        seenCarried(readings),
        'the sweep produced a carried footnote',
      ).toBe(true);
      for (const [before, r] of readings) {
        if (r.carried === 0) continue;
        const first = r.notes.findIndex((p) => p.marks.length > 0);
        expect(r.notes[first]?.marks, `before ${before}`).toEqual([1, 2]);
        expect(
          r.notes[first]?.entries.map((e) => e.n),
          `before ${before}`,
        ).toEqual([1]);
        const next = r.notes[first + 1];
        expect(
          next?.entries.map((e) => e.n),
          `before ${before}`,
        ).toEqual([2, 3]);
        expect(next?.marks, `before ${before}`).toEqual([3]);
      }
    },
  );

  it(
    "AC-11 #102: two footnotes carried onto one page, then the page's own",
    SWEEP,
    async () => {
      const make = (before: number): string =>
        [
          '# Rules',
          lines(before),
          `- First item lorem ipsum dolor sit amet.^[Note first ${LONG}]`,
          `- Second item lorem ipsum dolor sit amet.^[Note second ${LONG}]`,
          'After the list.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n');
      const readings = await sweep(5, 45, make, FACING);
      expect(
        [...readings.values()].some((r) => r.carriedOnOnePage >= 2),
        'the sweep carried two footnotes onto one page',
      ).toBe(true);
    },
  );

  it(
    'AC-11 #102: a footnote too long for one page runs on; numbers stay unique',
    SWEEP,
    async () => {
      const make = (before: number): string =>
        [
          '# Rules',
          lines(before),
          `- Item lorem ipsum dolor sit amet.^[Note very long ${LONG.repeat(5)}]`,
          'After the list.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n');
      await sweep(10, 40, make, FACING);
    },
  );
});

describe('RPG Publisher #102 other places a mark can stay behind (SCAR-017)', () => {
  // Which of these carry is measured by the sweep; the rule must hold in all.
  const CONTAINERS: Array<[string, (before: number) => string]> = [
    [
      'a quote',
      (b) =>
        [
          '# Rules',
          lines(b),
          `> Quoted lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
    [
      'a callout',
      (b) =>
        [
          '# Rules',
          lines(b),
          `> [!note] Box\n> Boxed lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
    [
      'a numbered list',
      (b) =>
        [
          '# Rules',
          lines(b),
          `1. Numbered lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
    [
      'two columns',
      (b) =>
        [
          '# Book',
          '## Rules %% columns %%',
          lines(b * 2),
          `- Column item lorem ipsum.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
          '## After',
          'Done.',
        ].join('\n\n'),
    ],
    [
      'a glossary entry',
      (b) =>
        [
          '# Rules',
          lines(b),
          '# Glossary',
          '## Lamplighter',
          `- A keeper of lamps.^[Note carried ${LONG}]`,
          '## Quay',
          'A landing place.^[Note own.]',
        ].join('\n\n'),
    ],
  ];

  for (const [label, make] of CONTAINERS) {
    for (const [side, options] of [
      ['facing pages', FACING],
      ['single pages', SINGLE],
    ] as const) {
      it(
        `AC-11 #102: ${label}, ${side}: numbers unique per page, every mark has its text's number`,
        SWEEP,
        async () => {
          await sweep(10, 45, make, options);
        },
      );
    }
  }

  it(
    'AC-11 #102: a carried footnote from a left page to a right page and from a right page to a left page',
    SWEEP,
    async () => {
      const sides = new Set<string>();
      // One sweep over two page breaks: page 1 to 2 and page 2 to 3.
      const readings = await sweep(10, 90, (b) => listCase(b), FACING);
      for (const r of readings.values()) {
        if (r.carried === 0) continue;
        const i = r.notes.findIndex((p) =>
          p.entries.some((e) => e.text.startsWith('Note carried')),
        );
        // Page i + 1 received the carried text; odd = right page.
        sides.add((i + 1) % 2 === 1 ? 'onto right' : 'onto left');
      }
      expect([...sides].sort()).toEqual(['onto left', 'onto right']);
    },
  );
});

describe('RPG Publisher #102 the exported Typst', () => {
  it(
    'AC-11 #102: the exported Typst compiled again prints the same numbers',
    SWEEP,
    async () => {
      let checked = 0;
      for (let before = 10; before <= 45 && checked === 0; before++) {
        const exported = await exportWith(listCase(before), FACING);
        const r = expectCarriedRule(exported.pages, `export ${before}`);
        if (r.carried === 0) continue;
        const again = readPdfPages(
          await compileSource(exported.typ, exported.files),
        );
        expect(readNotes(again)).toEqual(r.notes);
        checked++;
      }
      expect(checked, 'an exported book with a carried footnote').toBe(1);
    },
  );
});
