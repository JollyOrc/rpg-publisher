// RPG Publisher US-023 (#109, T2) — cases added with the code (G4, 2026-12-22):
// the file name of a header or footer picture reaches Typst as a string, never
// as markup or code (SCAR-017, user text escaped), for the characters that
// would break a string or a path: `"`, `\`, `#`, `$`, `@` and a name in NFD.
// The picture is drawn at the size of its picture, once, and the page prints
// its other items. A text check: the new drawing reads no old key. Invented
// text only (SCAR-035).
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterAll, describe, expect, it} from 'vitest';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {disposeBookCompiler} from '../support/book';
import {png} from '../support/images';
import {
  A5,
  expectToday,
  headerBaseline,
  headerDrawn,
  HEAVY,
  mark,
  readGolden,
  reachAt,
  roleBook,
  slotBook,
  snapshot,
  type RowAlign,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const NAMES: [label: string, name: string][] = [
  ['a quote', 'Sample/assets/lamp"light.png'],
  ['a backslash', 'Sample/assets/lamp\\light.png'],
  ['a hash', 'Sample/assets/#lamp.png'],
  ['a dollar', 'Sample/assets/$lamp.png'],
  ['an at sign', 'Sample/assets/@lamp.png'],
  ['NFD (e + combining acute)', 'Sample/assets/Lampe\u0301.png'],
];

describe(
  'US-023 AC-9 the file name of a header picture is text, not code',
  HEAVY,
  () => {
    it.each(NAMES)(
      'AC-9: %s in the file name: the picture is drawn once, the footer text is too, nothing is warned as missing',
      async (_label, name) => {
        const out = await slotBook(
          `header:\n  right: [{picture: {path: ${JSON.stringify(name)}}}]\nfooter:\n  centre: [{text: "Lamp"}]`,
          {images: {[name]: png(300, 200)}},
        );
        const page = out.pages[1]!;
        expect(page.headerImages, 'the header picture').toHaveLength(1);
        expect(
          page.footerRuns.some((r) => r.text.includes('Lamp')),
          'the footer text',
        ).toBe(true);
        expect(
          out.result.warnings.filter((w) => w.code === 'PAGE_PICTURE_MISSING'),
          'not missing',
        ).toHaveLength(0);
      },
    );
  },
);

describe('US-023 SCAR-017 one reading of the old keys', () => {
  it('AC-4, AC-16 text check (G4 follow-up): no file of `src/core` outside `presets` reads `folios`, `runningHeader` or `marginaliaAlign` of the page furniture: the drawing reads the model', () => {
    const root = fileURLToPath(new URL('../../src/core', import.meta.url));
    const reads: string[] = [];
    for (const name of readdirSync(root, {recursive: true}).map(String)) {
      if (!name.endsWith('.ts') || name.startsWith('presets')) continue;
      const text = readFileSync(join(root, name), 'utf8');
      for (const line of text.split('\n')) {
        const code = line.trim();
        if (code.startsWith('//') || code.startsWith('*')) continue;
        if (
          /\b(?:pageFurniture|furniture)\??\.(?:folios|runningHeader\b|marginaliaAlign)/.test(
            code,
          ) ||
          /const \{[^}]*\b(?:folios|runningHeader|marginaliaAlign)\b[^}]*\} = furniture/.test(
            code,
          )
        )
          reads.push(`${name}: ${code}`);
      }
    }
    expect(reads).toEqual([]);
  });

  it('AC-16 text check: the row of a half is defined in one file of `src` only (`#let o2t-folio-row(`)', () => {
    const root = fileURLToPath(new URL('../../src', import.meta.url));
    const writers = readdirSync(root, {recursive: true})
      .map(String)
      .filter(
        (name) =>
          name.endsWith('.ts') &&
          readFileSync(join(root, name), 'utf8').includes(
            '#let o2t-folio-row(',
          ),
      );
    expect(writers).toEqual(['core/emit/furniture-slots.ts']);
  });
});

describe(
  'US-023 AC-9 the limit of a header picture, from where it is drawn',
  HEAVY,
  () => {
    it.each(['bottom', 'top', 'center'] as RowAlign[])(
      'AC-9: 3 lines under `%s` are drawn at the limit (3 mm kept clear of the cut) with the foot or top where the alignment puts them; read from the picture alone, not from a warning',
      async (align) => {
        const {pages} = await slotBook(
          `header:\n  right: [{picture: {path: "Sample/assets/lantern.png", lines: 3}}]\nrowVerticalAlign: ${align}`,
          {n: 3},
        );
        const i = pages[1]!.headerImages[0]!;
        const edge = A5.bleed + A5.slug;
        const drawn = headerDrawn(3, align, A5.top, edge);
        const base = headerBaseline(A5.top);
        const reach = reachAt(align, drawn);
        expect(Math.abs(i.bottom - i.top - drawn)).toBeLessThan(0.07);
        expect(Math.abs(base - i.top - reach.above)).toBeLessThan(0.07);
      },
    );
  },
);

describe(
  'US-023 AC-3 the built-in with `page.mirror: false` only',
  HEAVY,
  () => {
    it('AC-3: a single-page book prints the built-in pages (page numbers off where the book has none: the cover, its blank, the colophon) when only `mirror: false` is written', async () => {
      const {pages} = await roleBook('mirror: false', {facing: false});
      expectToday(
        snapshot(pages),
        readGolden().scenarios[
          'roles single roman=true fullImageHeader=false'
        ]!,
        'mirror false, single',
      );
    });

    it('AC-3: the same with no roman front matter (the front pages have no numbering): the marginalia of the built-in prints nowhere the page number does not', async () => {
      const {pages} = await roleBook('mirror: false', {
        facing: false,
        roman: false,
      });
      expectToday(
        snapshot(pages),
        readGolden().scenarios[
          'roles single roman=false fullImageHeader=false'
        ]!,
        'mirror false, single, no roman',
      );
    });
  },
);

describe(
  'US-023 AC-12 the built-in written by the model, over a page with no number',
  HEAVY,
  () => {
    it('AC-12: with only `page.mirror: false` the colophon of a book with no roman front matter prints nothing in the footer, as the built-in does (its marginalia is tied to the page number)', async () => {
      const source = `# Imprint\n\n${mark('Printed')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('Watch')}\n\nBodyHarbour.`;
      const extra = {
        headingRules: {Imprint: 'colophon'},
        book: {romanFrontMatter: false},
      };
      for (const body of ['folios: true', 'mirror: false']) {
        const {pages} = await slotBook(body, {source, extra, facing: false});
        const at = pages.findIndex((p) => p.text.includes('Printed by nobody'));
        expect(at, body).toBeGreaterThanOrEqual(0);
        expect(pages[at]!.footerRuns, body).toEqual([]);
      }
    });
  },
);
