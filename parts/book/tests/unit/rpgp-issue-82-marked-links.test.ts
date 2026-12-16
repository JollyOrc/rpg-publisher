// RPG Publisher US-018 AC-10 (#82), Book side: a link whose target carries a
// heading's `%% … %%` marker finds the heading, which Book reads without it.
// Compile writes such links (`#Ch%20%25%25%20columns%20%25%25`) because
// Obsidian compares the marker's words too.
import {describe, expect, it} from 'vitest';
import {run} from '../support/convert';

const book = (link: string): string =>
  `# Book\n\n${link}\n\n## Ch %% columns %%\n\nText.\n\n## South\n\n### Pier %% keep %%\n\nText.\n\n## Plain\n\nText.`;
const linkWarnings = async (source: string): Promise<string[]> =>
  (await run(source)).warnings
    .filter((w) => w.code.startsWith('LINK_'))
    .map((w) => w.code);

describe('RPG Publisher US-018 AC-10 links to a heading with a marker', () => {
  for (const link of [
    '[Ch](#Ch%20%25%25%20columns%20%25%25)',
    '[[#Ch %% columns %%]]',
    '[[#Ch %% columns %%|there]]',
    '[there](#South#Pier%20%25%25%20keep%20%25%25)',
    '[Ch](#Ch)',
  ]) {
    it(`finds ${link}`, async () => {
      expect(await linkWarnings(book(link))).toEqual([]);
      const {typ} = await run(book(link));
      expect(typ).toMatch(/#link\(/);
    });
  }

  it('guards: no such heading, and a target that is only a comment', async () => {
    expect(
      await linkWarnings(book('[x](#Gone%20%25%25%20columns%20%25%25)')),
    ).toEqual(['LINK_UNRESOLVED']);
    expect(
      await linkWarnings(book('[x](#%25%25%20columns%20%25%25)')),
    ).toEqual(['LINK_UNRESOLVED']);
  });
});
