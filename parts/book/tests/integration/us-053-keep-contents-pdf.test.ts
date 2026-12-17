// US-053 AC-19 (issue #96) against the real compiler: a heading in a keep
// region has the same contents line, bookmark and running header as the same
// note without the marker. Sources: heading marker, block markers, the
// `o2t-keep` block (what Compile writes for `typst-keep: true`); levels 1 to 3;
// facing pages on and off. The unit side (the Typst lines) is
// tests/unit/us-053-keep-contents.test.ts. Invented text only (SCAR-035).
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md AC-19.
// Red until #96 is fixed (2026-12-17).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  disposeBookCompiler,
  filler,
  pageOf,
  type CompiledBook,
} from '../support/book';

afterAll(() => disposeBookCompiler());

type Source = 'heading' | 'block' | 'o2t-keep';

/** Three chapters-or-sections, the middle one `Tides` (kept when asked). */
function book(level: 1 | 2 | 3, source: Source | null, long: boolean): string {
  const h = (n: number, text: string, mark = ''): string =>
    `${'#'.repeat(n)} ${text}${mark}`;
  const up = (n: number): string[] =>
    Array.from(
      {length: n},
      (_, i) => `${h(i + 1, `Up ${i + 1}`)}\n\n${filler(1)}`,
    );
  const tides = (): string => {
    const mark = source === 'heading' ? ' %% keep %%' : '';
    const head = `${h(level, 'Tides', mark)}\n\n${filler(3)}`;
    // Block markers keep only the head of the section; the long tail is
    // outside the region, so the pages after it show the running header.
    const tail = `\n\n${filler(30)}`;
    if (source === 'block')
      return `%% keep %%\n\n${head}\n\n%% /keep %%${tail}`;
    if (source === 'o2t-keep') return `\`\`\`o2t-keep\n\`\`\`\n\n${head}`;
    return long ? `${head}${tail}` : head;
  };
  return [
    ...up(level - 1),
    `${h(level, 'Alpha')}\n\n${filler(6)}`,
    tides(),
    `${h(level, 'Beta')}\n\n${filler(6)}`,
  ].join('\n\n');
}

/** The entries (number and title) on the contents page. */
const entries = (b: CompiledBook): string[] =>
  [
    ...(b.pages[0]?.text ?? '')
      .replace(/\s+/g, ' ')
      .matchAll(/((?:\d+(?:\.\d+)*\s)?[A-Z][a-z]+(?: \d)?) (?:\. )+/g),
  ].map((m) => m[1] as string);

/** The running headers in page order, one per run of equal headers. */
const headers = (b: CompiledBook): string[] =>
  b.pages
    .map((p) => p.header.trim())
    .filter((h, i, all) => h !== '' && h !== all[i - 1]?.trim());

const opts = (facingPages: boolean) => ({
  facingPages,
  extra: {toc: {depth: 3}},
});

describe(
  'US-053 AC-19 a kept heading is in the contents, the bookmarks and the running header',
  {
    timeout: 240_000,
  },
  () => {
    for (const facing of [false, true]) {
      for (const level of [1, 2, 3] as const) {
        for (const source of ['heading', 'block', 'o2t-keep'] as const) {
          it(`AC-19: ${source} on a level ${level} heading, facing ${facing ? 'on' : 'off'}: same contents entries, bookmarks and headers as without the marker`, async () => {
            const long = source === 'block';
            const kept = await compileBook(
              book(level, source, long),
              opts(facing),
            );
            const plain = await compileBook(
              book(level, null, long),
              opts(facing),
            );
            // The ticket: the contents line and the number agree with the text.
            expect(entries(plain).some((e) => e.endsWith('Tides'))).toBe(true);
            expect(
              entries(kept).some((e) => e.endsWith('Tides')),
              kept.pages[0]?.text,
            ).toBe(true);
            expect(entries(kept)).toEqual(entries(plain));
            expect(kept.bookmarks.map((x) => [x.title, x.depth])).toEqual(
              plain.bookmarks.map((x) => [x.title, x.depth]),
            );
            expect(kept.bookmarks.some((x) => x.title.endsWith('Tides'))).toBe(
              true,
            );
            // The running header after the kept heading reads it as before.
            const tides = pageOf(kept.pages, 'Tides');
            expect(tides).toBeGreaterThan(0);
            // A kept region may move to the next page and so change the page
            // count; the headers, in order and without repeats, are the same.
            // (The running header is set for levels 1 and 2 in these books.)
            if (long && level < 3) {
              expect(headers(kept)).toEqual(headers(plain));
              expect(headers(kept)).toContain('Tides');
            }
          });
        }
      }
    }

    it('AC-19: every contents line of a book with a kept heading links to its page, as without the marker', async () => {
      const kept = await compileBook(book(1, 'heading', false), opts(false));
      const plain = await compileBook(book(1, null, false), opts(false));
      const links = (b: CompiledBook): number =>
        b.links.filter((l) => l.page === 0 && l.target !== null).length;
      expect(links(plain)).toBe(3);
      expect(links(kept)).toBe(3);
    });
  },
);
