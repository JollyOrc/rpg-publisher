// US-006 AC-2 (D7 as decided 2026-12-10): release and vault-copy names from
// four templates; every placeholder optional, any order (SCAR-019: tested at
// non-default values too).
import {describe, expect, it} from 'vitest';
import {
  DEFAULT_TEMPLATES,
  checkTemplate,
  fillTemplate,
} from '../../src/core/publish/names';

const LC = {title: 'Lantern Coast', version: '1.2.0'};

describe('US-006 AC-2: defaults', () => {
  it('has the four default templates of the story', () => {
    expect(DEFAULT_TEMPLATES).toEqual({
      releaseBookName: '<title> <version> - <preset>',
      releaseCardsName: '<title> <version> - <deck> cards',
      vaultBookName: '<title> - <preset>',
      vaultCardsName: '<deck> cards',
    });
  });

  it.each([
    [
      'releaseBookName',
      {preset: 'A5 Lantern Print'},
      'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
    ],
    [
      'releaseBookName',
      {preset: 'A4 Lantern Screen'},
      'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf',
    ],
    [
      'releaseCardsName',
      {deck: 'Spell Deck'},
      'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
    ],
    [
      'releaseCardsName',
      {deck: 'Creatures'},
      'Lantern Coast 1.2.0 - Creatures cards.pdf',
    ],
    [
      'vaultBookName',
      {preset: 'A5 Lantern Print'},
      'Lantern Coast - A5 Lantern Print.pdf',
    ],
    ['vaultCardsName', {deck: 'Spell Deck'}, 'Spell Deck cards.pdf'],
  ] as const)('%s with %o gives %s', (key, extra, expected) => {
    expect(fillTemplate(DEFAULT_TEMPLATES[key], {...LC, ...extra})).toBe(
      expected,
    );
  });
});

describe('US-006 AC-2: non-default templates', () => {
  it.each([
    [
      '<version> <title> - <preset>',
      '1.2.0 Lantern Coast - A5 Lantern Print.pdf',
    ],
    ['<title> - <preset>', 'Lantern Coast - A5 Lantern Print.pdf'],
    ['<preset>', 'A5 Lantern Print.pdf'],
    ['<title> <version>', 'Lantern Coast 1.2.0.pdf'],
    ['Book <preset> (<version>)', 'Book A5 Lantern Print (1.2.0).pdf'],
  ])('book template %s', (template, expected) => {
    expect(fillTemplate(template, {...LC, preset: 'A5 Lantern Print'})).toBe(
      expected,
    );
  });

  it('vault cards template with the version', () => {
    expect(
      fillTemplate('<deck> cards <version>', {...LC, deck: 'Spell Deck'}),
    ).toBe('Spell Deck cards 1.2.0.pdf');
  });

  it('a placeholder used twice is filled twice', () => {
    expect(fillTemplate('<title>-<title>', {...LC})).toBe(
      'Lantern Coast-Lantern Coast.pdf',
    );
  });
});

describe('US-006 AC-2/AC-1: cleaning the result', () => {
  it('removes / \\ : * ? " < > | from filled values', () => {
    expect(
      fillTemplate('<title> <version>', {
        title: 'A/B\\C:D*E?F"G<H>I|J',
        version: '1',
      }),
    ).toBe('ABCDEFGHIJ 1.pdf');
  });

  it('removes leading dots', () => {
    expect(fillTemplate('<title>', {title: '..hidden', version: '1'})).toBe(
      'hidden.pdf',
    );
  });

  it('turns runs of spaces into one and trims the ends', () => {
    expect(
      fillTemplate('  <title>   - <preset>  ', {...LC, preset: ' A5 '}),
    ).toBe('Lantern Coast - A5.pdf');
  });

  it('a value with angle brackets is not read as a placeholder', () => {
    expect(fillTemplate('<title> <preset>', {...LC, preset: '<version>'})).toBe(
      'Lantern Coast version.pdf',
    );
  });
});

describe('US-006 AC-2: template checks when the field is saved', () => {
  it.each([
    ['<title> <version> - <preset>', 'book'],
    ['<preset>', 'book'],
    ['plain text', 'book'],
    ['<deck> cards', 'cards'],
    ['<version> <title> <deck>', 'cards'],
  ] as const)('accepts %s (%s)', (template, kind) => {
    expect(checkTemplate(template, kind)).toBeNull();
  });

  it('refuses an unknown placeholder in a book template, naming the allowed ones', () => {
    expect(checkTemplate('<titel> <preset>', 'book')).toBe(
      'unknown placeholder <titel>; use <title>, <version>, <preset>',
    );
  });

  it('refuses <deck> in a book template and <preset> in a cards template', () => {
    expect(checkTemplate('<title> <deck>', 'book')).toBe(
      'unknown placeholder <deck>; use <title>, <version>, <preset>',
    );
    expect(checkTemplate('<title> <preset>', 'cards')).toBe(
      'unknown placeholder <preset>; use <title>, <version>, <deck>',
    );
  });

  it.each(['', '   '])('refuses an empty template %j', (template) => {
    expect(checkTemplate(template, 'book')).toBe('name template is empty');
  });

  it('refuses a template that is only characters that get removed', () => {
    expect(checkTemplate('///', 'cards')).toBe('name template is empty');
  });
});
