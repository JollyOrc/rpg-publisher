// RPG Publisher US-022 AC-11 (#94) with the real compiler (Typst 0.14.2,
// SCAR-040): footnotes are numbered from 1 on every page, in the order of
// their marks on the page, whatever heading comes before them. The PDF is
// read per page (SCAR-015, SCAR-028): the marks in the body and the numbers
// of the footnote texts at the foot, so a number that only the counter holds
// does not pass. Footnote texts start with "Note" so that a text run is told
// from a mark; no body text uses the word.
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
// root), AC-11. Red until #94 is implemented; the cases named "control"
// describe behaviour that exists today and are green now.
// SCAR-030: each compile takes well under a second; 120 s for a loaded
// machine, 600 s for the sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {readNotes, type PageNotes} from '../support/footnote-pages';
import {exportBook as exportWith} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);
const HEAVY = {timeout: 120_000};
const SWEEP = {timeout: 600_000};

const upTo = (k: number): number[] => Array.from({length: k}, (_, i) => i + 1);

/**
 * AC-11, SCAR-021: on every page the marks read 1..k and the footnote texts
 * printed on that page read 1..k, so the number of a footnote is the one of
 * the page where its text prints. Returns the notes for further checks.
 */
function expectPerPage(pages: readonly PdfPage[]): PageNotes[] {
  const notes = readNotes(pages);
  notes.forEach((page, i) => {
    const label = `page ${i + 1}`;
    expect(page.marks, `${label} marks`).toEqual(upTo(page.marks.length));
    expect(
      page.entries.map((e) => e.n),
      `${label} footnote numbers`,
    ).toEqual(upTo(page.entries.length));
  });
  return notes;
}

const total = (notes: readonly PageNotes[], what: 'marks' | 'entries') =>
  notes.reduce((sum, page) => sum + page[what].length, 0);

/** Headings without numbers: a heading number would read as a mark. */
const PLAIN: BookOptions = {over: {headingNumbering: 'none'}};
const SINGLE_AND_FACING: Array<[string, BookOptions]> = [
  ['facing pages', {...PLAIN, facingPages: true}],
  ['single pages', {...PLAIN, facingPages: false}],
];

describe('RPG Publisher US-022 AC-11 reader guard (SCAR-028)', HEAVY, () => {
  it('reads known marks and footnote texts: 1, 2 and then 1 on the next page', async () => {
    const pdf = await compileSource(
      [
        '#set page(width: 200pt, height: 100pt, margin: 20pt)',
        '#set footnote(numbering: "1")',
        'Alpha#footnote[Note one] beta#footnote[Note two]',
        '#pagebreak()',
        'Gamma#footnote[Note three]',
      ].join('\n'),
    );
    expect(readNotes(readPdfPages(pdf)).map((p) => p.marks)).toEqual([
      [1, 2],
      [3],
    ]);
    expect(
      readNotes(readPdfPages(pdf)).map((p) => p.entries.map((e) => e.n)),
    ).toEqual([[1, 2], [3]]);
  });
});

describe('RPG Publisher US-022 AC-11 the story example', HEAVY, () => {
  const EXAMPLE = [
    '# Harbour',
    'The lamp hangs over the quay.[^a]',
    '# Glossary',
    '## Lamplighter',
    'A keeper of lamps.[^b]',
    '# Tides',
    `${filler(28, 'Tide')} Late.[^c]`,
    '[^a]: Note cast in bronze.',
    '[^b]: Note said of a lamplighter.',
    '[^c]: Note third.',
  ].join('\n\n');

  for (const [label, options] of SINGLE_AND_FACING) {
    it(`AC-11: ${label}: Harbour and the glossary share a page and print footnotes 1 and 2; a footnote on a later page is 1`, async () => {
      const {pages} = await compileBook(EXAMPLE, options);
      const notes = expectPerPage(pages);
      const first = notes.findIndex((p) => p.marks.length > 0);
      expect(notes[first]?.marks).toEqual([1, 2]);
      expect(notes[first]?.entries).toEqual([
        {n: 1, text: 'Note cast in bronze.'},
        {n: 2, text: 'Note said of a lamplighter.'},
      ]);
      const later = notes.slice(first + 1).find((p) => p.marks.length > 0);
      expect(later?.marks).toEqual([1]);
      expect(later?.entries).toEqual([{n: 1, text: 'Note third.'}]);
      expect(total(notes, 'marks')).toBe(3);
    });
  }
});

describe('RPG Publisher US-022 AC-11 long chapters', HEAVY, () => {
  it('AC-11: a chapter whose footnotes run over three pages starts every page at 1', async () => {
    const paragraphs = Array.from(
      {length: 60},
      (_, i) =>
        `Item ${i} lorem ipsum dolor sit amet, consectetur adipiscing elit.${i % 4 === 0 ? `^[Note ${i}.]` : ''}`,
    );
    const {pages} = await compileBook(
      `# Long\n\n${paragraphs.join('\n\n')}`,
      PLAIN,
    );
    const notes = expectPerPage(pages);
    expect(notes.filter((p) => p.marks.length > 0).length).toBeGreaterThan(2);
    expect(total(notes, 'marks')).toBe(15);
    expect(total(notes, 'entries')).toBe(15);
  });

  it('AC-11 (control): one footnote per chapter, each chapter on its own page, prints 1 on every page as before', async () => {
    const source = [1, 2, 3]
      .map((i) => `# Chapter ${i}\n\nText ${i}.^[Note ${i}.]`)
      .join('\n\n');
    const {pages} = await compileBook(source, {
      ...PLAIN,
      extra: {breakBefore: {h1: 'page'}},
    });
    const notes = readNotes(pages).filter((p) => p.marks.length > 0);
    expect(notes.map((p) => p.marks)).toEqual([[1], [1], [1]]);
    expect(notes.map((p) => p.entries.map((e) => e.n))).toEqual([
      [1],
      [1],
      [1],
    ]);
  });
});

describe('RPG Publisher US-022 AC-11 two columns', HEAVY, () => {
  // A short two-column stretch (balanced into two short columns, notes in
  // both), then full-width text that runs onto the next page and ends in a
  // note. A footnote text that does not fit under a full column goes to the
  // next page under the number of its mark; this fixture keeps clear of it.
  const NOTED = [0, 2, 6, 8];
  const SOURCE = [
    '# Book',
    '## Rules %% columns %%',
    ...Array.from(
      {length: 10},
      (_, i) =>
        `Rule ${i} lorem ipsum dolor sit amet, consectetur adipiscing elit.${NOTED.includes(i) ? `^[Note ${i}.]` : ''}`,
    ),
    '## After',
    filler(24, 'After'),
    'The end.^[Note end.]',
  ].join('\n\n');

  it('AC-11: marks in both columns of a page number 1, 2, 3, 4 in mark order; the next page starts at 1; exported Typst compiled again gives the same', async () => {
    const exported = await exportWith(SOURCE, {...PLAIN, furniture: null});
    const notes = expectPerPage(exported.pages);
    const first = notes.find((p) => p.marks.length > 0);
    expect(first?.marks).toEqual([1, 2, 3, 4]);
    expect(first?.columns).toContain(1);
    expect(first?.columns).toContain(2);
    const last = notes.filter((p) => p.marks.length > 0).at(-1);
    expect(last?.marks).toEqual([1]);
    expect(last).not.toBe(first);
    expect(total(notes, 'marks')).toBe(5);
    // The exported Typst, compiled again (AC-11: same numbers).
    const again = readPdfPages(
      await compileSource(exported.typ, exported.files),
    );
    expect(readNotes(again)).toEqual(notes);
  });
});

describe('RPG Publisher US-022 AC-11 a mark at a page break (SCAR-021)', () => {
  it(
    'AC-11: sweeping a footnote across the break keeps the number with the page where its text prints',
    SWEEP,
    async () => {
      const seen = new Set<number>();
      for (let before = 24; before <= 52; before++) {
        const lines = Array.from(
          {length: 60},
          (_, i) =>
            `Line ${i}${i === before || i === before + 1 ? `^[Note ${i}.]` : ''}`,
        );
        const {pages} = await compileBook(`# Sweep\n\n${lines.join('\n\n')}`, {
          ...PLAIN,
          furniture: null,
        });
        const notes = expectPerPage(pages);
        expect(total(notes, 'marks'), `before ${before}`).toBe(2);
        expect(total(notes, 'entries'), `before ${before}`).toBe(2);
        // The two notes on one page read 1, 2; on two pages, 1 and 1.
        const holding = notes
          .map((p, i) => (p.marks.length > 0 ? i : -1))
          .filter((i) => i >= 0);
        seen.add(holding.length);
      }
      // The sweep crossed a break: both situations occurred.
      expect([...seen].sort()).toEqual([1, 2]);
    },
  );
});
