// RPG Publisher US-018 (#40) — the test reader first (SCAR-028): `PdfPage.runs`
// reports where each text run starts, checked on pages whose positions are
// known from the Typst source, before any column test relies on it. Green
// at G2 (the reader is test support); the column tests are in
// rpgp-us-018-columns-pdf.test.ts.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
import {afterAll, describe, expect, it} from 'vitest';
import {compileSource, disposeBookCompiler} from '../support/book';
import {readPdfPages} from '../support/pdf';
import {columnOfRun, runOf} from '../support/rpgp-us-018';

afterAll(() => disposeBookCompiler());

// A5, 15 mm margins (42.52 pt), text width 334.49 pt.
const PAGE = '#set page(paper: "a5", margin: 15mm)\n#set text(size: 10pt)\n';

describe('RPG Publisher US-018: the run reader on known pages', {timeout: 60_000}, () => {
  it('a placed word starts where it was placed; a second word on the same line starts right of it', async () => {
    const pdf = await compileSource(
      `${PAGE}#place(top + left, dx: 100pt, dy: 200pt)[Placed]\n#place(top + left, dx: 200pt, dy: 200pt)[Second]\nBody first line.`,
    );
    const [page] = readPdfPages(pdf);
    const placed = runOf(page!, 'Placed');
    const second = runOf(page!, 'Second');
    const body = runOf(page!, 'Body first line.');
    expect(placed?.x).toBeCloseTo(142.52, 1);
    expect(second?.x).toBeCloseTo(242.52, 1);
    // The baseline lies below the box's top by about the ascent (< 12 pt).
    expect(placed!.top).toBeGreaterThan(242.52);
    expect(placed!.top).toBeLessThan(254.52);
    expect(second!.top).toBeCloseTo(placed!.top, 1);
    expect(body?.x).toBeCloseTo(42.52, 1);
    expect(body!.top).toBeLessThan(placed!.top);
  });

  it('two columns with a 10 pt gutter: the right column starts at 42.52 + (334.49 + 10) / 2', async () => {
    const pdf = await compileSource(
      `${PAGE}#columns(2, gutter: 10pt)[Left words here. #colbreak() Right *bold* words here.]`,
    );
    const [page] = readPdfPages(pdf);
    const left = runOf(page!, 'Left words');
    const right = runOf(page!, 'Right');
    const bold = runOf(page!, 'bold');
    expect(left?.x).toBeCloseTo(42.52, 1);
    expect(right?.x).toBeCloseTo(214.77, 1);
    expect(bold!.x).toBeGreaterThan(right!.x);
    expect(right!.top).toBeCloseTo(left!.top, 1);
    expect(columnOfRun(page!, left!)).toBe(1);
    expect(columnOfRun(page!, right!)).toBe(2);
  });

  it('a run inside a transformed group (a moved box) reports the composed position', async () => {
    const pdf = await compileSource(
      `${PAGE}#move(dx: 30pt, dy: 40pt)[#box(inset: 5pt)[Moved]]`,
    );
    const [page] = readPdfPages(pdf);
    const moved = runOf(page!, 'Moved');
    expect(moved?.x).toBeCloseTo(42.52 + 30 + 5, 1);
    expect(moved!.top).toBeGreaterThan(42.52 + 40 + 5);
    expect(moved!.top).toBeLessThan(42.52 + 40 + 5 + 12);
  });
});
