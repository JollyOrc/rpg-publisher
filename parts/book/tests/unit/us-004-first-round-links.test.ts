// US-004 AC-11 (#126): the preamble rule `first-round-links`, written when the
// body holds an internal link. The layouts with the real compiler:
// tests/integration/us-004-first-round-links-pdf.test.ts. Source of truth:
// docs/user-stories/US-004-links-and-references.md.
import {describe, expect, it} from 'vitest';
import {PREAMBLE_RULES} from '../../src/core/convert/preamble';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {convertBook} from '../support/book';
import {FIRST_ROUND_LINES} from '../support/first-round-links';

const OFF = {extra: {linkPageNumbers: false}};
const typOf = async (source: string, options = OFF) =>
  (await convertBook(source, options)).typ;

describe('US-004 AC-11 a link has its text from the first round', () => {
  it('US-004 AC-11: the rule is registered as first-round-links, order 46', () => {
    expect(
      PREAMBLE_RULES.find((r) => r.id === 'first-round-links')?.order,
    ).toBe(46);
  });

  it('US-004 AC-11: PLUGIN_NAMES hold first-round', () => {
    expect(PLUGIN_NAMES).toContain('first-round');
  });

  it('US-004 AC-11: an internal link brings the two lines, once, and is itself unchanged; no page numbers needed', async () => {
    const typ = await typOf(
      '# Lantern\n\nSee [Lantern](#lantern). Again [[#Lantern]].',
    );
    expect(typ.split(FIRST_ROUND_LINES)).toHaveLength(2);
    expect(typ).toContain('See #link(<h-lantern>)[Lantern];.');
    expect(typ).not.toContain('page-ref');
  });

  it('US-004 AC-11: the rule stands before the page-ref helper that uses it', async () => {
    const typ = await typOf('# Lantern\n\nSee [Lantern](#lantern).', {
      extra: {linkPageNumbers: true},
    });
    expect(typ.indexOf(FIRST_ROUND_LINES)).toBeGreaterThan(0);
    expect(typ.indexOf('#let page-ref')).toBeGreaterThan(
      typ.indexOf(FIRST_ROUND_LINES),
    );
  });

  const places: [string, string][] = [
    ['a table cell', '| A |\n| --- |\n| [L](#lantern) |'],
    ['a list', '- [L](#lantern)'],
    ['a callout', '> [!note] T\n> [L](#lantern)'],
    ['a footnote', 'Text.[^1]\n\n[^1]: See [L](#lantern).'],
    ['a heading', '## See [L](#lantern)'],
  ];
  it.each(places)('US-004 AC-11: also for a link in %s', async (_, body) => {
    expect(await typOf(`# Lantern\n\n${body}`)).toContain(FIRST_ROUND_LINES);
  });

  it('US-004 AC-11 guard: neither line without an internal link (web link, unresolved link, no link)', async () => {
    for (const body of [
      'Plain.',
      '[web](https://example.org)',
      '[gone](#nowhere)',
    ]) {
      expect(await typOf(`# Lantern\n\n${body}`), body).not.toContain(
        'first-round',
      );
    }
  });
});
