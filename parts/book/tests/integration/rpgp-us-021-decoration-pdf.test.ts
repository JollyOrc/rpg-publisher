import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {readPdfPaint, readPdfPages} from '../support/pdf';
import {footerSize, pictureHeight} from '../support/rpgp-issue-101';
import {exportBook} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);

const chapter = '# Harbour Watch\n\n';
const line =
  'The harbour bell rings as the watch comes down to the sea. Lanterns swing along the waterfront while the tide turns slowly by the stone steps. A keeper checks the boats and walks back along the wall.';
const headingDecoration = {
  decoration: {headings: {1: {ornament: '◆', rule: true}}},
};
const dropCaps = {decoration: {dropCaps: {levels: [2]}}};
const calloutIcons = {callouts: {note: {marginIcon: '◆'}}};
const mark = (value: string): string => `%% chapter-marginalia: ${value} %%`;
const unbroken = (text: string): string => text.replace(/\s/g, '');

describe('RPG Publisher US-021', () => {
  it('AC-1 control: an undecorated heading retains its PDF bookmark', async () => {
    const book = await compileBook(chapter + line);
    expect(book.pages[0]?.text).toContain('Harbour Watch');
    expect(book.pages[0]?.text).not.toContain('◆');
    expect(book.bookmarks.map(({title}) => title)).toContain('1 Harbour Watch');
  });

  it('AC-1: the ornament appears in the heading but leaves its bookmark alone', async () => {
    const book = await compileBook(
      chapter + line + '\n\n## East Pier\n\n' + line,
      {extra: headingDecoration},
    );
    expect(book.bookmarks.map(({title}) => title)).toContain('1 Harbour Watch');
    expect(book.pages[0]?.text.match(/◆/gu)).toHaveLength(1);
    expect(book.pages[0]?.text).toMatch(/Harbour Watch\s*◆/u);
    const rule = readPdfPaint(book.pdf)[0]?.find(
      (path) => path.bottom - path.top < 1 && path.right - path.left > 200,
    );
    expect(rule).toBeDefined();
  });

  it('AC-2: a chapter comment takes precedence and an unmarked chapter clears it', async () => {
    const source = `---\nchapter-marginalia: FrontMatterOnly\n---\n${chapter}${mark('CommentWins')}\n\n${filler(34)}\n\n# Eastern Pier\n\n${filler(25, 'EasternBody')}`;
    const {pages} = await compileBook(source);
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.map((page) => page.text).join(' ')).not.toMatch(
      /CommentWins|FrontMatterOnly/,
    );
    expect(pages[0]?.footer).toContain('CommentWins');
    expect(pages[1]?.footer).toContain('CommentWins');
    expect(pages.at(-1)?.footer).not.toMatch(/CommentWins|FrontMatterOnly/);
  });

  it('AC-2: the last chapter starting on a shared page supplies its marginalia', async () => {
    const {pages} = await compileBook(
      `${chapter}${mark('WatchMark')}\n\nWatch prose.\n\n# East Pier\n\n${mark('PierMark')}\n\nPier prose.`,
    );
    expect(pages).toHaveLength(1);
    expect(pages[0]?.text).toContain('Watch prose.');
    expect(pages[0]?.text).toContain('Pier prose.');
    expect(pages[0]?.footer).toContain('PierMark');
    expect(pages[0]?.footer).not.toContain('WatchMark');
  });

  it.each([true, false])(
    'AC-3: long marginalia retains the folio and image proportions (facing=%s)',
    async (facingPages) => {
      const options: BookOptions = {facingPages};
      const body = filler(30);
      const plain = await compileBook(chapter + body, options);
      const words =
        'Lantern symbols from the old sea watch along the eastern harbour wall';
      const decorated = await compileBook(
        `${chapter}${mark(words + ' ◆ ![](assets/map.png)')}\n\n${body}`,
        options,
      );
      expect(decorated.pages).toHaveLength(plain.pages.length);
      for (const [index, page] of decorated.pages.entries()) {
        const baseline = plain.pages[index]!;
        expect(page.footer).toContain(baseline.footer);
        expect(page.footer).toContain(words);
        expect(page.footer).toContain('◆');
        expect(page.images).toHaveLength(1);
        const image = page.images[0]!;
        expect(image.width / image.height).toBeCloseTo(1.5, 1);
        // RPG Publisher US-021 AC-10 (#101): 2 lines high at the footer's
        // size (was 1 em, under 12 pt), whatever scale the long row gets.
        const drawn = page.footerImages[0]!;
        const label = page.footerRuns.find((r) => r.text.includes('Lantern'))!;
        expect((drawn.bottom - drawn.top) / label.size).toBeCloseTo(
          pictureHeight(2) / footerSize(),
          2,
        );
        expect(image.x).toBeGreaterThan(0);
        expect(image.x + image.width).toBeLessThan(page.width);
      }
    },
  );

  it('AC-3 control: disabling Book folios leaves the custom footer in charge', async () => {
    const source = `${chapter}${mark('HiddenMark')}\n\n${line}`;
    const customFooter =
      '#let template(doc) = { set page(footer: [TemplateFooter]); doc }\n';
    const {pages} = await compileBook(source, {
      furniture: null,
      over: {template: true, templateHook: true},
      files: {'template.typ': new TextEncoder().encode(customFooter)},
    });
    expect(pages[0]?.footer).toBe('TemplateFooter');
    expect(pages[0]?.text).not.toContain('HiddenMark');
  });

  it('AC-4: an image used only in marginalia ships beside the Typst and recompiles', async () => {
    const exported = await exportBook(
      `${chapter}${mark('Watch ◆ ![[map.png]]')}\n\n${line}`,
    );
    expect(Object.keys(exported.files)).toContain('assets/map.png');
    const pages = readPdfPages(
      await compileSource(exported.typ, exported.files),
    );
    expect(pages[0]?.footer).toContain('Watch');
    expect(pages[0]?.images).toHaveLength(1);
  });

  it('AC-4: a missing footer image warns and preserves the folio and valid text', async () => {
    const result = await exportBook(
      `${chapter}${mark('Watch ◆ ![[missing-footer.png]]')}\n\n${line}`,
    );
    expect(result.pages[0]?.footer).toMatch(/1.*Watch|Watch.*1/u);
    expect(result.report).toMatch(/missing.footer\.png.*\| 3 \|/i);
  });

  it.each([false, true])(
    'AC-5: two lines are indented beside the cap and the rest resumes full width (columns=%s)',
    async (columns) => {
      const heading = columns ? '## East Pier %% columns %%' : '## East Pier';
      const {pages} = await compileBook(`${chapter}${heading}\n\n${line}`, {
        extra: dropCaps,
      });
      const runs = pages.flatMap((page) => page.runs);
      const index = runs.findIndex((run) => run.text === 'T');
      expect(index).toBeGreaterThan(-1);
      const [cap, first, second, ...tail] = runs.slice(index);
      expect(first?.text).toMatch(/^he harbour/u);
      expect(first!.x).toBeGreaterThan(cap!.x + 5);
      expect(second!.x).toBeCloseTo(first!.x, 0);
      expect(tail[0]?.x).toBeCloseTo(cap!.x, 0);
      expect(
        unbroken(
          [cap, first, second, ...tail].map((run) => run?.text).join(''),
        ),
      ).toBe(unbroken(line));
    },
  );

  it('AC-5 control: a callout opening retains its ordinary text', async () => {
    const source = `${chapter}## East Pier\n\n> [!note] Tide watch\n> ${line}`;
    const baseline = await compileBook(source);
    const decorated = await compileBook(source, {extra: dropCaps});
    expect(decorated.pages[0]?.text).toBe(baseline.pages[0]?.text);
    expect(decorated.pages[0]?.text).toContain('The harbour bell');
  });

  it('AC-6: the outer glyph stays outside the prose and aligned with its opening', async () => {
    const {pages} = await compileBook(
      `${chapter}> [!note] Tide watch\n> Keep the east lantern lit.\n`,
      {extra: calloutIcons},
    );
    const runs = pages[0]!.runs;
    const glyph = runs.find((run) => run.text.includes('◆'));
    const title = runs.find((run) => run.text.includes('Tide watch'));
    expect(title).toBeDefined();
    expect(glyph).toBeDefined();
    // Beyond the text area and inside the trimmed page (bleed 3 mm); the glyph
    // is narrower than 1em of the 10 pt text.
    const perMm = 72 / 25.4;
    const {width} = pages[0]!;
    expect(glyph!.x).toBeGreaterThan(width - A5_PRINT.margins.outside * perMm);
    expect(glyph!.x + 10).toBeLessThan(width - 3 * perMm);
    expect(glyph!.top).toBeCloseTo(title!.top, 0);
    expect(pages[0]?.text).toContain('Keep the east lantern lit.');
  });

  it('AC-2: direct Book reads a frontmatter-only chapter declaration', async () => {
    const {pages} = await compileBook(
      `---\nchapter-marginalia: HarbourMark\n---\n${chapter}${line}`,
    );
    expect(pages[0]?.text).toContain('The harbour bell rings');
    expect(pages[0]?.text).not.toContain('HarbourMark');
    expect(pages[0]?.footer).toContain('HarbourMark');
  });

  it('AC-3: cover and inserted blank keep their footer clear', async () => {
    const {pages} = await compileBook(
      `${chapter}${mark('HarbourMark')}\n\n${line}`,
      {cover: 'blank'},
    );
    expect(pages).toHaveLength(3);
    expect(pages.slice(0, 2).map((page) => page.footer)).toEqual(['', '']);
    expect(pages[2]?.footer).toContain('HarbourMark');
  });

  it('AC-6: an icon falls back inline when the outside margin cannot fit it', async () => {
    const source = `${chapter}> [!note] Tide watch\n> Keep the east lantern lit.\n`;
    const {pages} = await compileBook(source, {
      extra: calloutIcons,
      over: {page: {...A5_PRINT, margins: {...A5_PRINT.margins, outside: 1}}},
    });
    const runs = pages[0]!.runs;
    const glyph = runs.find((run) => run.text.includes('◆'));
    const title = runs.find((run) => run.text.includes('Tide watch'));
    expect(title).toBeDefined();
    expect(glyph).toBeDefined();
    expect(Math.abs(glyph!.x - title!.x)).toBeLessThan(20);
    expect(glyph!.top).toBeCloseTo(title!.top, 0);
    expect(pages[0]?.text).toContain('Keep the east lantern lit.');
  });
});
