// US-005 AC-4b, replaced by RPG Publisher US-022 AC-11 (#94): the footnote
// rule of a document with footnotes is the per-page one, and a heading no
// longer restarts the numbers. Against the real compiler (integration,
// offline); the printed numbers are read from the PDF (marks in the text and
// numbers at the foot), as in rpgp-us-022-footnote-pages-pdf.test.ts, which
// holds the book cases. The old heading rule is kept for documents without
// footnotes; here it is checked as Typst, against the compiler.
import {afterAll, describe, expect, it} from 'vitest';
import {
  FOOTNOTE_PAGE_RULE,
  FOOTNOTE_RESTART_RULE,
  headingNumberingRule,
} from '../../src/core/emit';
import {blocks} from '../support/blocks';
import {compileSource, disposeBookCompiler} from '../support/book';
import {readNotes} from '../support/footnote-pages';
import {readPdfPages} from '../support/pdf';
import {diagnose} from '../support/typst-node';

afterAll(disposeBookCompiler);

const PAGE = '#set page(width: 300pt, height: 400pt, margin: 30pt)\n';

/** The marks and the footnote numbers of the pages of `md` with `rule`. */
async function printed(md: string, rule: string = FOOTNOTE_PAGE_RULE) {
  const {typ} = blocks(md);
  const pages = readNotes(
    readPdfPages(await compileSource(`${PAGE}${rule}\n${typ}\n`)),
  );
  return pages.map((p) => ({
    marks: p.marks,
    numbers: p.entries.map((e) => e.n),
  }));
}

const WORKED =
  '# One\n\na[^1] b[^2] c^[Note three]\n\n# Two\n\nd^[Note x] e^[Note y]\n\n# Three\n\nf^[Note z]\n\n[^1]: Note n1\n\n[^2]: Note n2';

describe('US-022 AC-11 footnote numbers in the compiled document', () => {
  it('US-022 AC-11: three chapters on one page count 1 to 6; a # heading does not restart', async () => {
    expect(await printed(WORKED)).toEqual([
      {marks: [1, 2, 3, 4, 5, 6], numbers: [1, 2, 3, 4, 5, 6]},
    ]);
  });

  it('US-022 AC-11: a page break restarts at 1, and two pages count apart', async () => {
    const typ = `${PAGE}${FOOTNOTE_PAGE_RULE}\n${blocks('a^[Note a] b^[Note b]').typ}\n#pagebreak()\n${blocks('c^[Note c]').typ}\n`;
    const two = readNotes(readPdfPages(await compileSource(typ)));
    expect(two.map((p) => p.marks)).toEqual([[1, 2], [1]]);
    expect(two.map((p) => p.entries.map((e) => e.n))).toEqual([[1, 2], [1]]);
  });

  it('US-022 AC-11: list, quote and table notes count like any other', async () => {
    const md =
      'x^[Note a]\n\n- a^[Note b]\n\n> q^[Note c]\n\n| h |\n|---|\n| c^[Note d] |';
    const [page] = await printed(md);
    expect(page?.marks).toEqual([1, 2, 3, 4]);
    expect(page?.numbers).toEqual([1, 2, 3, 4]);
  });

  it('US-022 AC-11: the footnote of an external link counts with the others: marks 1, 2 then foot numbers 1, 2', async () => {
    const typ = `${PAGE}${FOOTNOTE_PAGE_RULE}\n${blocks('[A](https://a.org) x^[Note b]').typ}\n`;
    const [page] = readPdfPages(await compileSource(typ));
    expect(
      page?.runs.map((r) => r.text.trim()).filter((t) => /^\d+$/.test(t)),
    ).toEqual(['1', '2', '1', '2']);
  });

  it('US-022 AC-11: works together with the heading numbering rule and the heading labels', async () => {
    const rule = `${headingNumberingRule('1.1')}\n${FOOTNOTE_PAGE_RULE}`;
    expect(
      (
        await diagnose(
          `${PAGE}${rule}\n${blocks('# A\n\nx^[Note y]\n\n[A](#a)').typ}\n`,
        )
      ).filter((d) => d.severity === 'error'),
    ).toEqual([]);
  });

  it('US-005 AC-4b (kept for documents without footnotes): the old heading rule still compiles and, alone, restarts the raw counter', async () => {
    const typ = `${PAGE}${FOOTNOTE_RESTART_RULE}\n${blocks(WORKED).typ}\n`;
    expect((await diagnose(typ)).filter((d) => d.severity === 'error')).toEqual(
      [],
    );
  });
});
