// US-009 AC-15 (RPG Publisher #118, G4, SCAR-017): the structure that keeps a
// new reader of the page margins from missing a shape Typst gives back.
// `page.margin` is read in one place only, the shared helper `o2t-margin`
// (D1): not in any other source file, and not in the Typst text of a book,
// where it stands exactly once (the helper's own definition) when a reader is
// written and not at all otherwise. Every reader in the text comes after the
// helper's definition (Typst closures see only what is defined above them),
// and each reader alone makes the preamble write the helper (the predicate
// `needsMargin`). Conversion only: no compiler. Invented text only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  A4_DIGITAL,
  COLUMNS_BOOK,
  FURNITURE_BOOK,
  FURNITURE_YAML,
  allThreeBook,
  fitBook,
  filler,
  optionsOf,
  pagePictureBook,
  type Setup,
} from '../support/equal-margins';
import {convertBook} from '../support/book';
import {png} from '../support/images';
import {GRID} from '../support/keep-last-check';
import {harbourBook} from '../support/rpgp-us-020-spread';

const HELPER = '#let o2t-margin(';
const KEEP = `# Rules Chapter\n\n${filler(3, 'Lead')}\n\n### Kept Part %% keep %%\n\n${filler(2, 'Kept')}`;
const FOOTNOTE = `# Rules Chapter\n\nA note follows.[^1]\n\n[^1]: The note.\n\n${filler(2, 'Tail')}`;

/** The Typst of `source` on `setup` (single pages unless the setup says otherwise). */
async function typOf(source: string, setup: Setup): Promise<string> {
  const options = optionsOf(setup);
  const images = {[GRID]: png(800, 800), ...options.images};
  return (await convertBook(source, {...options, images})).typ;
}

/** How many times `page.margin` is read in `typ`. */
const reads = (typ: string): number =>
  (typ.match(/page\.margin\b/g) ?? []).length;

/** The calls of the helper in `typ` that stand before its definition. */
function callsBeforeDefinition(typ: string): number[] {
  const at = typ.indexOf(HELPER);
  return [...typ.matchAll(/o2t-margin\(/g)]
    .map((hit) => hit.index ?? 0)
    .filter((index) => index < at);
}

/** The source files of `core` under `dir`, as paths. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

describe('US-009 AC-15 structure: one reader of the page margins', () => {
  it('AC-15 (structure): `page.margin` stands in no source file but the helper `core/emit/margin.ts`', () => {
    const root = join(__dirname, '..', '..', 'src');
    const found = sources(root)
      .filter((path) => /page\.margin\b/.test(readFileSync(path, 'utf8')))
      .map((path) => path.slice(root.length + 1));
    expect(found).toEqual(['core/emit/margin.ts']);
  });

  it('AC-15 (structure): a book that uses every part reads `page.margin` once, in the helper, and every call comes after the definition', async () => {
    const source = `${allThreeBook(14)}\n\n${KEEP}\n\n${FOOTNOTE}`;
    const typ = await typOf(source, {
      page: A4_DIGITAL,
      minScale: 60,
      pageYaml: FURNITURE_YAML,
    });
    // premise (SCAR-023): the book really has the readers it claims
    for (const part of [
      'o2t-place(',
      'fit-flow(',
      'o2t-columns(',
      'o2t-keep-over',
      'o2t-folio-row(',
      '#footnote',
    ]) {
      expect(typ, `the book has no ${part}`).toContain(part);
    }
    expect(typ.split(HELPER).length - 1).toBe(1);
    expect(reads(typ)).toBe(1);
    expect(callsBeforeDefinition(typ)).toEqual([]);
  });

  it('AC-15 (structure): the spread table check (facing pages) reads the margins through the helper, defined before it', async () => {
    const typ = await typOf(harbourBook(), {
      page: {...A4_DIGITAL, facingPages: true},
    });
    expect(typ).toContain('o2t-spread-layout(');
    expect(typ.split(HELPER).length - 1).toBe(1);
    expect(reads(typ)).toBe(1);
    expect(callsBeforeDefinition(typ)).toEqual([]);
  });

  const alone: [string, string, Setup, string][] = [
    [
      'a picture on a page of its own',
      pagePictureBook('page'),
      {page: A4_DIGITAL},
      'o2t-place(',
    ],
    [
      'the image fit',
      fitBook(14),
      {page: A4_DIGITAL, minScale: 60},
      'fit-flow(',
    ],
    ['columns', COLUMNS_BOOK, {page: A4_DIGITAL}, 'o2t-columns('],
    ['keep-together', KEEP, {page: A4_DIGITAL}, 'o2t-keep-over'],
    ['the footnote repair', FOOTNOTE, {page: A4_DIGITAL}, '#footnote'],
    [
      'the picture room of header and footer rows',
      FURNITURE_BOOK,
      {page: A4_DIGITAL, pageYaml: FURNITURE_YAML},
      'o2t-folio-row(',
    ],
  ];
  for (const [name, source, setup, part] of alone) {
    it(`AC-15 (structure): ${name} alone makes the preamble write the helper, once, before its first call, and nothing else reads \`page.margin\``, async () => {
      const typ = await typOf(source, setup);
      expect(typ, `the book has no ${part}`).toContain(part);
      expect(typ.split(HELPER).length - 1).toBe(1);
      expect(reads(typ)).toBe(1);
      expect(callsBeforeDefinition(typ)).toEqual([]);
    });
  }

  it('AC-15 (structure): a book without a reader keeps its text: no helper, no read of `page.margin`', async () => {
    const typ = await typOf(`# Rules Chapter\n\n${filler(5, 'Plain')}`, {
      page: A4_DIGITAL,
    });
    expect(typ).not.toContain('o2t-margin');
    expect(reads(typ)).toBe(0);
  });
});
