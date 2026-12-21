// Test support for RPG Publisher US-021 AC-9 (#100), the PDF side: the books
// the tests compile (each section on a page of its own, one short body line
// `Body<Name>.` by which its page is found) and the reader of a page's
// footer. The reader is checked on known pages in
// integration/rpgp-issue-100-marginalia-levels-pdf-followup.test.ts (F4,
// SCAR-028). Invented text only (SCAR-035).
import {expect} from 'vitest';
import {pageOf, type BookOptions, type CompiledBook} from './book';
import {mark} from './rpgp-issue-100';
import type {PdfPage} from './pdf';

/** One compile takes about 0.3 s alone; a few dozen run in a file (SCAR-030). */
export const HEAVY = {timeout: 300_000};

export const PAGES = {h1: 'page', h2: 'page', h3: 'page', h4: 'page'} as const;
export const SIDES: [string, BookOptions][] = [
  ['facing', {facingPages: true, extra: {breakBefore: PAGES}}],
  ['single', {facingPages: false, extra: {breakBefore: PAGES}}],
];

/** One section: its level, name, declaration (undefined: none; '': empty). */
export type Section = [level: number, name: string, text?: string];
export const body = (name: string): string => `Body${name}.`;
export const book = (sections: readonly Section[]): string =>
  sections
    .map(
      ([level, name, text]) =>
        `${'#'.repeat(level)} ${name}\n\n${
          text === undefined ? '' : `${mark(text)}\n\n`
        }${body(name)}`,
    )
    .join('\n\n');

/**
 * The text of a page's footer less its folio. The page must have a folio
 * (a number in its footer, or with `roman` a roman numeral standing alone):
 * "nothing" is only read where the footer is there (F4 i, SCAR-015,
 * SCAR-023).
 */
export function footerText(
  page: PdfPage,
  label = 'the page',
  roman = false,
): string {
  if (!roman) {
    expect(page.footer, `${label} has its folio`).toMatch(/\d/);
    return page.footer.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const words = page.footer.split(/\s+/).filter((w) => w !== '');
  const folios = words.filter((w) => /^[ivxlc]+$/.test(w));
  expect(folios, `${label} has its roman folio`).toHaveLength(1);
  return words.filter((w) => !/^[ivxlc]+$/.test(w)).join(' ');
}

/** The footer of the page that holds `Body<name>.`, less its folio. */
export function footerOf(pages: CompiledBook['pages'], name: string): string {
  const at = pageOf(pages, body(name));
  expect(at, `the page of ${name} exists`).toBeGreaterThan(0);
  const page = pages[at - 1]!;
  expect(page.text, `${name} is on its page`).toContain(body(name));
  return footerText(page, `the page of ${name}`);
}
/** `name → expected text` ('' for none), checked on `pages`. */
export function expectFooters(
  pages: CompiledBook['pages'],
  expected: Record<string, string>,
): void {
  const found = Object.fromEntries(
    Object.keys(expected).map((name) => [name, footerOf(pages, name)]),
  );
  expect(found).toEqual(expected);
}

/** Only the marginalia lines of AC-9 in a report or a list of warnings. */
export const ignoredOf = <T extends {code: string}>(
  warnings: readonly T[],
): T[] => warnings.filter((w) => w.code === 'MARGINALIA_IGNORED');
