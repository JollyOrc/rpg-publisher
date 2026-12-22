// RPG Publisher US-023 (#110, G4) AC-11, AC-13, AC-18: where the glossary's
// range ends, measured on real compiled output (2026-12-22, role book, A5, the
// `glossary` and `addedBlank` overrides each with a text of its own) and pinned
// here by the PDF criterion: the glossary's pages run from its heading's page
// to the page of its last section's last text; the blank page a break adds
// after it is `addedBlank` (G2-1); a glossary that is the last chapter before
// the back notes ends the same way. Invented text only (SCAR-035).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  GLOSSARY_BLANK_SOURCE,
  HEAVY,
  ROLE_SOURCE,
  roleBook,
  ROLES,
  textsOf,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const GLOSSARY = /# Glossary[\s\S]*?(?=# Pier)/;
/** The role book with its glossary moved to the end, before the back notes. */
const lastChapter = (source: string): string =>
  source
    .replace(GLOSSARY, '')
    .replace('# Notes', `${GLOSSARY.exec(source)![0]}# Notes`);

const body = (): string =>
  'parts:\n' +
  ['glossary', 'addedBlank']
    .map(
      (n) =>
        `  ${n}:\n    header:\n      centre: [{text: "ZqH${n}"}]\n    footer:\n      centre: [{text: "ZqF${n}"}]`,
    )
    .join('\n');
const printed = (page: PdfPage, name: string): boolean =>
  textsOf(page.headerRuns).includes(`ZqH${name}`) &&
  textsOf(page.footerRuns).includes(`ZqF${name}`);

/** The 0-based pages that print `glossary`'s text, and the first blank after them that prints `addedBlank`'s. */
const MEASURED = [
  // source, facing, glossary pages, the blank after (null: none; the pages after a last glossary are the padding's, which keep the global slots)
  ['between two chapters', ROLE_SOURCE, true, [10, 11], null],
  ['between two chapters', ROLE_SOURCE, false, [8, 9], null],
  ['a one-page glossary', GLOSSARY_BLANK_SOURCE, true, [10], 11],
  ['a one-page glossary', GLOSSARY_BLANK_SOURCE, false, [8], null],
  ['the last chapter', lastChapter(ROLE_SOURCE), true, [20, 21], null],
  ['the last chapter', lastChapter(ROLE_SOURCE), false, [16, 17], null],
  ['one page, the last', lastChapter(GLOSSARY_BLANK_SOURCE), true, [20], null],
  ['one page, the last', lastChapter(GLOSSARY_BLANK_SOURCE), false, [16], null],
] as const;

describe(
  'US-023 AC-11, AC-13 (G4) the end of the glossary’s range, measured',
  HEAVY,
  () => {
    it.each(MEASURED)(
      '%s, facing %s: `glossary` prints on the glossary’s pages only; the blank after it prints `addedBlank`’s',
      async (_name, source, facing, glossary, blank) => {
        const {pages} = await roleBook(body(), {facing, source});
        const got = pages.flatMap((p, i) =>
          printed(p, 'glossary') ? [i] : [],
        );
        expect(got).toEqual([...glossary]);
        if (blank !== null) {
          expect(printed(pages[blank]!, 'addedBlank')).toBe(true);
          expect(printed(pages[blank]!, 'glossary')).toBe(false);
        }
        if (blank === null)
          expect(
            printed(pages[glossary.at(-1)! + 1]!, 'addedBlank'),
            'the page after the glossary is not an added blank',
          ).toBe(false);
      },
    );
  },
);

describe(
  'US-023 AC-11, AC-13 (G4 follow-up) the padding is not an added blank',
  HEAVY,
  () => {
    it.each([true, false])(
      'facing %s: with only `addedBlank` overridden the padding pages print the global header, not `addedBlank`’s',
      async (facing) => {
        const {pages} = await roleBook(
          `header:\n  centre: [{text: "GH"}]\nparts:\n  addedBlank:\n    header:\n      centre: [{text: "ZqHaddedBlank"}]`,
          {facing},
        );
        const padding = ROLES[facing ? 'facing' : 'single'].padding;
        for (const i of padding) {
          expect(textsOf(pages[i]!.headerRuns), `page ${i + 1}`).toEqual([
            'GH',
          ]);
        }
      },
    );
  },
);
