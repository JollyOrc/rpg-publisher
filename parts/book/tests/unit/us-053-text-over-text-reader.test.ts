// RPG Publisher #119, US-053 AC-25 (SCAR-028): the reader of "text printed over
// text" (tests/support/text-over-text.ts) is tried on real PDFs of known pages
// before the integration tests trust it: a page on which two lines are placed
// on top of each other (overlapping), a page with two columns and a heading
// beside a paragraph (not overlapping), and runs that are constructed. Typst
// 0.14.2; invented words.
import {afterAll, describe, expect, it} from 'vitest';
import {compileSource, disposeBookCompiler} from '../support/book';
import {readPdfPages} from '../support/pdf';
import {textOverTextPages} from '../support/text-over-text';

afterAll(() => disposeBookCompiler());

const TEXT = 'Lanterns burn low over the harbour wall tonight';
const page = (body: string) =>
  `#set page(width: 148mm, height: 210mm, margin: 15mm)\n#set text(size: 10pt)\n${body}`;

describe('US-053 AC-25 (SCAR-028): the reader of text over text, on known pages', () => {
  it('a real page with two lines placed on top of each other is read as overlapping, and only that page', async () => {
    const pdf = await compileSource(
      page(
        `#place(top + left, dy: 40pt)[${TEXT}]\n#place(top + left, dy: 41pt, dx: 30pt)[Ropes creak under the old bridge]\n#pagebreak()\nA page with one plain paragraph that nothing lies on.`,
      ),
    );
    expect(textOverTextPages(readPdfPages(pdf))).toEqual([1]);
  });

  it('a real page with two columns of text and a heading above them is not read as overlapping', async () => {
    const words = Array.from({length: 40}, (_, i) => `word${i}`).join(' ');
    const pdf = await compileSource(
      page(
        `= A heading over the columns\n#columns(2, gutter: 10mm)[${words}\n\n${words}]\n#pagebreak()\n#grid(columns: (1fr, 1fr), gutter: 10mm)[Left cell with some words in it][Right cell with other words]`,
      ),
    );
    expect(textOverTextPages(readPdfPages(pdf))).toEqual([]);
  });

  it('constructed runs: the same line and an overlap of more than 20 pt count; another line, a small overlap, folios and short runs do not', () => {
    const run = (text: string, x: number, top: number) => ({text, x, top});
    const p = (runs: ReturnType<typeof run>[]) =>
      ({runs}) as unknown as Parameters<typeof textOverTextPages>[0][number];
    const same = p([
      run('Some words here', 50, 100),
      run('Other words here', 60, 103),
    ]);
    const apart = p([
      run('Some words here', 50, 100),
      run('Other words here', 60, 112),
    ]);
    const beside = p([
      run('Some words here', 50, 100),
      run('Other words here', 150, 100),
    ]);
    const slight = p([
      run('Some words here', 50, 100),
      run('Other words here', 100, 100),
    ]);
    const folio = p([run('12', 50, 100), run('13', 50, 100)]);
    expect(textOverTextPages([apart, same, beside, slight, folio])).toEqual([
      2,
    ]);
  });
});
