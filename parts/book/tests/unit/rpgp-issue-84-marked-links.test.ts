// RPG Publisher US-018 AC-12 (#84), Book side: a direct export finds a heading
// with a `%% … %%` marker by the link Obsidian writes, where `%%` is a space:
// `[[#Pier columns]]` finds `## Pier %% columns %%`. A target that found a
// heading before finds the same heading; the marker's words are never printed.
import {describe, expect, it} from 'vitest';
import {indexHeadings, parse} from '../../src/core/parse';
import {run} from '../support/convert';

const book = (link: string, heading = 'Pier %% todo %%'): string =>
  `# Harbour\n\n${link}\n\n## ${heading}\n\nText.\n\n## Quay\n\nText.`;
const codes = async (source: string): Promise<string[]> =>
  (await run(source)).warnings
    .filter((w) => w.code.startsWith('LINK_'))
    .map((w) => w.code);
const target = async (source: string): Promise<string[]> =>
  [...(await run(source)).typ.matchAll(/#link\(<(h-[a-z0-9-]+)>\)/g)].map(
    (m) => m[1] ?? '',
  );

describe('RPG Publisher US-018 AC-12 links to a heading with a marker', () => {
  for (const link of [
    '[[#Pier todo]]',
    '[[#Pier todo|there]]',
    '[[#PIER   Todo]]',
    '[x](#Pier%20todo)',
    '[x](#Harbour#Pier%20todo)',
    '[[#Harbour#Pier todo]]',
    '[x](Ch.md#Pier%20todo)',
    '[[Ch#Pier todo]]',
    '[[Ch#Harbour#Pier todo]]',
  ]) {
    it(`finds ${link}`, async () => {
      expect(await codes(book(link))).toEqual([]);
      expect(await target(book(link))).toEqual(['h-pier']);
    });
  }

  it('the marker anywhere in the heading, several markers', async () => {
    for (const [heading, link] of [
      ['Pier %% todo %% and quay', '[[#Pier todo and quay]]'],
      ['%% todo %% Pier', '[[#todo Pier]]'],
      ['Pier%%todo%%', '[[#Pier todo]]'],
      ['Pier %% a %% x %% b %%', '[[#Pier a x b]]'],
      ['**Pier** %% todo %%', '[[#Pier todo]]'],
      ['Night: noon %% todo %%', '[[#Night noon todo]]'],
    ] as const) {
      expect(await codes(book(link, heading)), heading).toEqual([]);
      expect(await target(book(link, heading)), heading).toHaveLength(1);
    }
  });

  it('still finds what it found: the heading without its marker, and as written', async () => {
    for (const link of [
      '[[#Pier]]',
      '[x](#Pier)',
      '[[#Pier %% todo %%]]',
      '[x](#Pier%20%25%25%20todo%20%25%25)',
    ]) {
      expect(await codes(book(link)), link).toEqual([]);
      expect(await target(book(link)), link).toEqual(['h-pier']);
    }
  });

  it('a heading that already matches keeps the link, also with a marked one before it', async () => {
    const both = (link: string): string =>
      `# Harbour\n\n${link}\n\n## Pier %% todo %%\n\nA.\n\n## Pier todo\n\nB.\n`;
    expect(await target(both('[[#Pier todo]]'))).toEqual(['h-pier-todo']);
    expect(await codes(both('[[#Pier todo]]'))).toEqual([]);
    expect(await target(both('[[#Pier]]'))).toEqual(['h-pier']);
    expect(await target(both('[x](#Pier%20todo)'))).toEqual(['h-pier-todo']);
  });

  it('a link without text shows the heading as printed, without the marker', async () => {
    const {typ} = await run(book('[](#Pier%20todo)'));
    expect(typ).toMatch(/#link\(<h-pier>\)\[Pier\]/);
    expect(typ).not.toMatch(/todo/i);
  });

  it('two marked headings with the same words: the first, as for equal headings', async () => {
    const source = `# Harbour\n\n[[#Pier todo]]\n\n## Pier %% todo %%\n\nA.\n\n## Pier%%todo%%\n\nB.\n`;
    expect(await codes(source)).toEqual(['LINK_AMBIGUOUS']);
    expect(await target(source)).toEqual(['h-pier']);
  });

  it('a link to a marked heading with a marked parent', async () => {
    const source = `# Harbour %% todo %%\n\n[[#Harbour todo#Pier todo]]\n\n## Pier %% todo %%\n\nA.\n`;
    expect(await codes(source)).toEqual([]);
    expect(await target(source)).toEqual(['h-pier']);
  });

  it('the words of a marker are not printed, in the heading, the label or the link', async () => {
    for (const link of ['[[#Pier todo|there]]', '[x](#Pier%20todo)']) {
      const {typ} = await run(book(link));
      expect(typ).not.toMatch(/todo/i);
      expect(typ).toMatch(/<h-pier>/);
    }
    // A link without text of its own shows what it says, as every link does.
    const {typ} = await run(book('[[#Pier todo]]'));
    expect(typ).toMatch(/#link\(<h-pier>\)\[Pier todo\]/);
    expect(typ).toMatch(/^== Pier +<h-pier>$/m);
    expect(typ.match(/todo/gi)).toHaveLength(1);
  });

  it('guards: not found, as before', async () => {
    for (const link of [
      '[[#todo]]',
      '[[#Pier tod]]',
      '[[#Pier todo more]]',
      '[[#Pier todo todo]]',
      '[[#Gone todo]]',
      '[[#Harbour#Gone todo]]',
      '[[#Gone#Pier todo]]',
    ]) {
      expect(await codes(book(link)), link).toEqual(['LINK_UNRESOLVED']);
    }
  });

  it('guard: an HTML comment is a comment, not a space', async () => {
    const html = 'Pier <!-- todo -->';
    expect(await codes(book('[[#Pier todo]]', html))).toEqual([
      'LINK_UNRESOLVED',
    ]);
    expect(await codes(book('[[#Pier]]', html))).toEqual([]);
  });

  it('guard: a heading without a marker gains nothing', async () => {
    expect(await codes(book('[[#Pier todo]]', 'Pier'))).toEqual([
      'LINK_UNRESOLVED',
    ]);
  });
});

describe('RPG Publisher US-018 AC-12 the heading index', () => {
  it('keeps text and label without the marker and adds the words', () => {
    const {list} = indexHeadings(
      parse('# A\n\n## Pier %% todo %% now\n\n## Plain\n\n## Pier <!-- x -->')
        .root,
    );
    expect(list.map((h) => h.text)).toEqual(['A', 'Pier now', 'Plain', 'Pier']);
    expect(list.map((h) => h.label)).toEqual([
      'h-a',
      'h-pier-now',
      'h-plain',
      'h-pier',
    ]);
    expect(list.map((h) => h.withMarkers)).toEqual([
      null,
      'Pier todo now',
      null,
      null,
    ]);
  });
});

// Book takes its own markers out of a heading before it indexes the headings,
// so the ticket's example needs the real ones, not only `%% todo %%`.
describe('RPG Publisher US-018 AC-12 the markers Book reads itself', () => {
  for (const [marker, words] of [
    ['%% columns %%', 'columns'],
    ['%% keep %%', 'keep'],
    ['%% /keep %%', '/keep'],
    ['%% images page %%', 'images page'],
    ['%% spread %%', 'spread'],
    ['%% chapter-marginalia: Watch %%', 'chapter-marginalia Watch'],
    ['%% keep %% %% columns %%', 'keep columns'],
  ] as const) {
    it(`${marker}: wiki, markdown, path and plain links find the heading`, async () => {
      for (const link of [
        `[[#Pier ${words}]]`,
        `[[#Pier ${words}|there]]`,
        `[x](#Pier%20${words.replace(/ /g, '%20')})`,
        `[[#Harbour#Pier ${words}]]`,
        '[[#Pier]]',
      ]) {
        const source = book(link, `Pier ${marker}`);
        expect(await codes(source), link).toEqual([]);
        expect(await target(source), link).toEqual(['h-pier']);
      }
      expect(await codes(book('[[#Gone]]', `Pier ${marker}`))).toEqual([
        'LINK_UNRESOLVED',
      ]);
    });
  }

  it('the words of a marker are not printed', async () => {
    const {typ} = await run(book('[x](#Pier%20keep)', 'Pier %% keep %%'));
    expect(typ).not.toMatch(/Pier keep/);
  });
});

describe('RPG Publisher US-018 AC-10 a link that carries an HTML marker', () => {
  for (const heading of ['Pier <!-- columns -->', 'Pier <!-- todo -->']) {
    it(`finds ## ${heading}`, async () => {
      const inner = heading.slice('Pier '.length);
      for (const link of [
        `[x](#Pier%20${inner.replace(/ /g, '%20')})`,
        `[[#${heading}]]`,
      ]) {
        expect(await codes(book(link, heading)), link).toEqual([]);
        expect(await target(book(link, heading)), link).toEqual(['h-pier']);
      }
    });
  }
});
