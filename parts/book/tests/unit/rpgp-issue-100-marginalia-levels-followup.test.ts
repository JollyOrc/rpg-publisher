// RPG Publisher US-021 (#49, #100) AC-9 — the G3 follow-up of the unit tests
// (findings F4, F7, F8, F9, F10, F13 of the G3 review): the readers checked on
// a known fixture (SCAR-028), the planned footer lookup, the exact
// `MARGINALIA_IGNORED` texts, the positions of a comment at levels 2 and 3,
// composed cases, glossary terms, one report per declaration, and pictures.
// Red until #100 is implemented; the controls pass today. Invented text only
// (SCAR-035). The folios are the PDF tests' (…-pdf-followup.test.ts).
import {describe, expect, it} from 'vitest';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {run, SETTINGS} from '../support/convert';
import {
  carried,
  down,
  FOLIOS,
  lineOf,
  mark,
  MESSAGES,
  read,
  stops,
  valueAt,
} from '../support/rpgp-issue-100';

const level = (n: number): string => '#'.repeat(n);

describe('RPG Publisher US-021 AC-9 the readers, on a known fixture (F4, SCAR-028; controls, pass today)', () => {
  const FIXTURE = [
    '= Top <a>',
    '#metadata((line: 3, body: [Watch])) <o2t-marginalia>',
    'Text.',
    '== Mid <b>',
    '#metadata(none) <o2t-marginalia>',
    'Text.',
    // A run-in term's mark opens its paragraph (AC-9, F7).
    '#metadata((line: 9, body: [Own])) <o2t-marginalia>',
    '#glossary-term[Term] <c> BodyTerm. text',
    '#block(sticky: true)[#glossary-term(run-in: false)[Lone] <d>]',
    '#heading(level: 3, numbering: none, outlined: false)[Deep] <e>',
    '#metadata(none) <o2t-part-start>',
    '= Notes <f>',
    '#metadata((line: 12, body: [Last])) <o2t-marginalia>',
  ].join('\n');

  it('stops: each heading and term with the value in force at its end', () => {
    expect(stops(FIXTURE)).toEqual([
      {level: 1, title: 'Top', value: 'Watch'},
      {level: 2, title: 'Mid', value: null},
      {level: 0, title: 'Term', value: 'Own'},
      {level: 0, title: 'Lone', value: 'Own'},
      {level: 3, title: 'Deep', value: null},
      {level: 1, title: 'Notes', value: 'Last'},
    ]);
  });

  it('valueAt: the value at the place of a text, whatever line a mark is on', () => {
    expect(valueAt(FIXTURE, 'Text.')).toBe('Watch');
    expect(valueAt(FIXTURE, 'BodyTerm.')).toBe('Own');
    expect(valueAt(FIXTURE, 'Lone')).toBe('Own');
    expect(valueAt(FIXTURE, 'Deep]')).toBe('Own');
    expect(valueAt(FIXTURE, 'Notes <f>')).toBeNull();
    expect(valueAt(FIXTURE, 'not there')).toBeUndefined();
  });

  it.each([
    '#metadata((line: x, body: [Y])) <o2t-marginalia>',
    '#metadata(oops) <o2t-marginalia>',
    '#metadata((line: 3, body: [Y]) <o2t-marginalia>',
    ' #metadata(none) <o2t-marginalia>',
  ])('stops throws on a mark that does not read: %s', (line) => {
    expect(() => stops(`= A <a>\n${line}\nText.`)).toThrow(/not read/);
  });

  it('every line the converter ends with the label is read as a mark (marks written = marks read)', async () => {
    const {typ} = await read(
      `# A\n\n${mark('Watch ◆')}\n\nText.\n\n# B\n\n${mark('')}\n\nText.\n\n# C\n\nText.`,
    );
    const written = typ
      .split('\n')
      .filter((l) => l.endsWith('<o2t-marginalia>'));
    expect(written).toHaveLength(3);
    expect(stops(typ).map((s) => s.value)).toEqual(['Watch ◆', null, null]);
  });
});

describe('RPG Publisher US-021 AC-9 the planned footer lookup (F4 iii)', () => {
  it('reads the marks and the part starts before the place of the footer, in one query', async () => {
    const {typ} = await read(`# A\n\n${mark('X')}\n\nText.`);
    const lookups = typ
      .split('\n')
      .filter((l) => l.includes('query(selector(<o2t-marginalia>'));
    expect(lookups).toHaveLength(1);
    expect(lookups[0]).toContain(
      'query(selector(<o2t-marginalia>).or(<o2t-part-start>).before(here()))',
    );
    expect(lookups[0]).not.toContain('location().page() <= p');
  });
});

describe('RPG Publisher US-021 AC-9 the texts of MARGINALIA_IGNORED (F10, SCAR-023)', () => {
  it.each([2, 3, 4])(
    'a comment in a quote below a level-%i heading says "a heading of level 1 to 3"',
    async (n) => {
      const {ignored} = await read(
        `${down(n)}\n\nText.\n\n${level(n)} Own\n\n> Quote.\n>\n> ${mark('X')}`,
      );
      expect(ignored.map((w) => w.message)).toEqual([MESSAGES.misplaced]);
    },
  );

  it('a comment in the middle of a section, and one on a heading line, say it too', async () => {
    const {ignored} = await read(
      `# A ${mark('X')}\n\nText.\n\n${mark('Y')}\n\nText.`,
    );
    expect(ignored.map((w) => w.message)).toEqual([
      MESSAGES.misplaced,
      MESSAGES.misplaced,
    ]);
  });

  it('a carried block that lands at level 4, 5 or 6 says the heading is not of level 1 to 3', async () => {
    for (const n of [4, 5, 6]) {
      const {ignored} = await read(
        `${down(n)}\n\nText.\n\n${carried('X')}\n\n${level(n)} Deep\n\nText.`,
      );
      expect(
        ignored.map((w) => w.message),
        `level ${n}`,
      ).toEqual([MESSAGES.notAChapter]);
    }
  });

  it('a carried block with no heading after it says it too', async () => {
    const {ignored} = await read(`# A\n\nText.\n\n${carried('X')}`);
    expect(ignored.map((w) => w.message)).toEqual([MESSAGES.notAChapter]);
  });

  it.each([
    ['no heading at all', '---\nchapter-marginalia: X\n---\nText.'],
    [
      'only headings of level 4 to 6',
      '---\nchapter-marginalia: X\n---\n#### Deep\n\nText.\n\n##### Deeper\n\nText.',
    ],
  ])(
    'the property of a note with %s says there is no heading of level 1 to 3',
    async (_, source) => {
      const {ignored} = await read(source);
      expect(ignored.map((w) => w.message)).toEqual([MESSAGES.noHeading]);
    },
  );

  it('the second comment at one heading says what it said, at levels 1 and 2', async () => {
    for (const hashes of ['#', '##']) {
      const {ignored} = await read(
        `# A\n\n${hashes === '#' ? '' : '## B\n\n'}${mark('X')}\n\n${mark('Y')}\n\nText.`,
      );
      expect(
        ignored.map((w) => w.message),
        hashes,
      ).toEqual([MESSAGES.second]);
    }
  });
});

describe('RPG Publisher US-021 AC-9 where a comment may stand, at levels 2 and 3 (F13 i)', () => {
  it.each([2, 3])(
    'the position table of level 1 holds at level %i: above, below, directly below, HTML, any case, beside markers',
    async (n) => {
      const h = `${down(n)}\n\nText.\n\n${level(n)} Own`;
      const after = `\n\nText.\n\n${level(n)} Next\n\nText.`;
      const cases: [string, string][] = [
        ['below the heading', `${h}\n\n${mark('X')}\n\nText.${after}`],
        ['directly below it', `${h}\n${mark('X')}\nText.${after}`],
        [
          'above the heading',
          `${down(n)}\n\nText.\n\n${mark('X')}\n\n${level(n)} Own\n\nText.${after}`,
        ],
        [
          'as an HTML comment',
          `${h}\n\n<!-- chapter-marginalia: X -->\n\nText.${after}`,
        ],
        ['in any case', `${h}\n\n%%Chapter-Marginalia:X%%\n\nText.${after}`],
        [
          'beside other markers',
          `${h}\n\n%% keep %%\n\n${mark('X')}\n\nText.\n\n%% /keep %%${after}`,
        ],
        [
          'past an o2t block',
          `${down(n)}\n\nText.\n\n${mark('X')}\n\n\`\`\`o2t-columns\n\`\`\`\n\n${level(n)} Own\n\nText.${after}`,
        ],
        [
          'between two headings',
          `${h}\n\n${mark('X')}\n\n${level(n)} Next\n\nText.`,
        ],
      ];
      for (const [label, source] of cases) {
        const {stops: found, ignored, others} = await read(source);
        const own = found.find((s) => s.title === 'Own');
        const next = found.find((s) => s.title === 'Next');
        // Where there are two headings the one above comes first, so `Next`
        // is clear in every case: it returns to `Top`, which declares none.
        expect(own?.value, label).toBe('X');
        expect(next === undefined ? null : next.value, label).toBeNull();
        expect(ignored, label).toEqual([]);
        expect(others, label).toEqual([]);
      }
    },
  );

  it.each([2, 3])(
    'a comment directly under the text before a level-%i heading belongs to the heading below it',
    async (n) => {
      const {stops: found, ignored} = await read(
        `${down(n)}\n\nText.\n${mark('X')}\n${level(n)} Own\n\nText.`,
      );
      expect(found.find((s) => s.title === 'Own')?.value).toBe('X');
      expect(ignored).toEqual([]);
    },
  );

  it.each([2, 3])(
    'in a callout, in a quote in a list and in a list in a quote below a level-%i heading: warns once at its line, prints nothing',
    async (n) => {
      const cases: [string, string][] = [
        ['a callout', `> [!note] Title\n> Text.\n> ${mark('X')}`],
        ['a quote in a list', `- Item.\n\n  > Quote.\n  >\n  > ${mark('X')}`],
        ['a list in a quote', `> - Item\n>   ${mark('X')}`],
        ['a callout in a quote', `> > [!tip]\n> > ${mark('X')}`],
      ];
      for (const [label, body] of cases) {
        const source = `${down(n)}\n\nText.\n\n${level(n)} Own\n\n${body}`;
        const {values, ignored, others, typ} = await read(source);
        expect(
          ignored.map((w) => [w.line, w.message]),
          label,
        ).toEqual([[lineOf(source, mark('X')), MESSAGES.misplaced]]);
        expect(others, label).toEqual([]);
        expect(typ, label).not.toContain('body: [X]');
        expect(
          values.every((v) => v.endsWith(': -')),
          label,
        ).toBe(true);
      }
    },
  );
});

describe('RPG Publisher US-021 AC-9 text at the edge of a declaration is written as at level 1 (F13 iii, SCAR-001)', () => {
  it.each([
    '- x',
    '= y',
    '#z',
    '1. a',
    '*b*',
    '@c',
    '+ d',
    '/ e',
    '$f$',
    '`g`',
    '<h>',
    'end \\',
    'a_b *c',
  ])('"%s" is the same mark at level 1, 2 and 3', async (text) => {
    const at1 = await read(`# A\n\n${mark(text)}\n\nText.`);
    const at2 = await read(`# A\n\n## B\n\n${mark(text)}\n\nText.`);
    const at3 = await read(`# A\n\n### B\n\n${mark(text)}\n\nText.`);
    const body1 = at1.stops[0]!.value;
    expect(body1, 'the control at level 1 writes a mark').not.toBeNull();
    expect(at2.stops.find((s) => s.title === 'B')?.value).toBe(body1);
    expect(at3.stops.find((s) => s.title === 'B')?.value).toBe(body1);
  });
});

describe('RPG Publisher US-021 AC-9 composed structures (F13 iv)', () => {
  it('a skipped level: an H3 under an H1 inherits, declares, and ends at the next H2', async () => {
    const {values, ignored} = await read(
      [
        '# A',
        mark('Watch'),
        '### C',
        'Text.',
        '### D',
        mark('Bow'),
        'Text.',
        '## E',
        'Text.',
        '# F',
        'Text.',
      ].join('\n\n'),
    );
    expect(values).toEqual([
      'A: Watch',
      'C: Watch',
      'D: Bow',
      'E: Watch',
      'F: -',
    ]);
    expect(ignored).toEqual([]);
  });

  it.each([
    [2, '##', '###', ['A: Watch', 'B: Watch', 'C: -']],
    [3, '###', '####', ['A: Watch', 'C: -']],
  ])(
    'a book that starts at level %i with no H1 above: the declaration works, its subsection inherits, a sibling is clear',
    async (_, top, sub, expected) => {
      const {values, ignored} = await read(
        [
          `${top} A`,
          mark('Watch'),
          `${sub} B`,
          'Text.',
          `${top} C`,
          'Text.',
        ].join('\n\n'),
      );
      expect(values).toEqual(expected);
      expect(ignored).toEqual([]);
    },
  );

  it.each([
    [2, '##'],
    [3, '###'],
  ])(
    'a book that starts at level %i with no declaration anywhere writes no mark and no warning',
    async (_, top) => {
      const {typ, ignored} = await read(
        `${top} A\n\nText.\n\n${top} B\n\nText.`,
      );
      expect(
        typ.split('\n').filter((l) => l.endsWith('<o2t-marginalia>')),
      ).toEqual([]);
      expect(ignored).toEqual([]);
    },
  );

  it('front matter: a colophon at level 2 (printed with roman folios) has its own text, the note property goes to the first heading after it', async () => {
    const {
      typ,
      stops: found,
      ignored,
    } = await read(
      `---\nchapter-marginalia: Prop\n---\n## Imprint\n\n${mark('Printer')}\n\nPrinted by nobody.\n\n## Harbour\n\nText.\n\n## Pier\n\nText.`,
      {
        settings: {
          ...FOLIOS.settings,
          headingRules: {Imprint: 'colophon'},
          book: {romanFrontMatter: true},
        },
      },
    );
    // The part's heading is hidden: its text is read at its own words.
    expect(valueAt(typ, 'Printed by nobody.')).toBe('Printer');
    expect(found.map((s) => `${s.title}: ${s.value ?? '-'}`)).toEqual([
      'Harbour: Prop',
      'Pier: -',
    ]);
    expect(ignored).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-9 folios off: no marks, no copies, the warnings of level 1 (F13 v)', () => {
  const off = (source: string) => run(source, {settings: SETTINGS});
  const codes = (r: Awaited<ReturnType<typeof off>>): string[] =>
    r.warnings.map((w) => `${w.code}@${w.line}`);

  it.each([2, 3])(
    'a declaration with a picture below a level-%i heading: nothing written, nothing copied, the warnings as at level 1',
    async (n) => {
      const control = await off(
        `# A\n\n${mark('Pier ![](assets/map.png) ![[gone.png]]')}\n\nText.`,
      );
      const r = await off(
        `${down(n)}\n\nText.\n\n${level(n)} Own\n\n${mark('Pier ![](assets/map.png) ![[gone.png]]')}\n\nText.`,
      );
      expect(r.typ).not.toContain('marginalia');
      expect(r.assets).toHaveLength(0);
      expect(control.assets).toHaveLength(0);
      expect(codes(r).map((c) => c.split('@')[0])).toEqual(
        codes(control).map((c) => c.split('@')[0]),
      );
    },
  );

  it.each([2, 3])(
    'a property carried to a level-%i heading: nothing written, nothing copied',
    async (n) => {
      const r = await off(
        `${down(n)}\n\nText.\n\n${carried('Pier ![](assets/map.png)')}\n\n${level(n)} Own\n\nText.`,
      );
      expect(r.typ).not.toContain('marginalia');
      expect(r.assets).toHaveLength(0);
      expect(r.warnings.map((w) => w.code)).not.toContain('MARGINALIA_IGNORED');
    },
  );
});

describe('RPG Publisher US-021 AC-9 glossary terms and entries at levels 2 and 3 (F7)', () => {
  const HASH = {2: '##', 3: '###'} as const;

  // Terms are one level below the glossary: only a glossary at level 2 has
  // terms that are sections (level 3); at level 3 see the next test.
  it.each([2] as const)(
    'a glossary at level %i: its terms inherit its text, a term with its own comment keeps it, the next term is back to the glossary’s',
    async (n) => {
      const h = HASH[n];
      const t = n === 2 ? '###' : '####';
      const {typ, ignored, others} = await read(
        [
          n === 2 ? '# Lore' : '# Lore\n\n## Part',
          `${h} Glossary`,
          mark('Words'),
          'Intro.',
          `${t} Anchor`,
          mark('Own'),
          'BodyAnchor. A short explanation.',
          `${t} Tidal`,
          'BodyTidal. Another explanation.',
          `${t} Zephyr`,
          mark(''),
          'BodyZephyr. A third one.',
        ].join('\n\n'),
      );
      expect(typ, 'the terms are glossary terms').toContain('#glossary-term[');
      expect(valueAt(typ, 'Intro.')).toBe('Words');
      expect(valueAt(typ, 'BodyAnchor.')).toBe('Own');
      expect(valueAt(typ, 'BodyTidal.')).toBe('Words');
      expect(valueAt(typ, 'BodyZephyr.')).toBeNull();
      expect(ignored).toEqual([]);
      expect(others.map((w) => w.code)).not.toContain('HEADING_RULE_NO_TERMS');
    },
  );

  it('a glossary at level 3 whose terms are level 4 starts nothing at the terms: a comment at a term warns', async () => {
    const source = [
      '# Lore',
      '## Part',
      '### Glossary',
      mark('Words'),
      '#### Anchor',
      mark('Own'),
      'BodyAnchor. A short explanation.',
    ].join('\n\n');
    const {typ, ignored} = await read(source);
    expect(valueAt(typ, 'BodyAnchor.')).toBe('Words');
    expect(ignored.map((w) => [w.line, w.message])).toEqual([
      [lineOf(source, 'Own %%'), MESSAGES.misplaced],
    ]);
  });

  it('the glossary at level 1: a term at level 2 declares its own text, the others return to the glossary’s', async () => {
    const {typ, ignored} = await read(
      [
        '# Glossary',
        mark('Words'),
        '## Anchor',
        mark('Own'),
        'BodyAnchor. A short explanation.',
        '## Tidal',
        'BodyTidal. Another.',
      ].join('\n\n'),
    );
    expect(valueAt(typ, 'BodyAnchor.')).toBe('Own');
    expect(valueAt(typ, 'BodyTidal.')).toBe('Words');
    expect(ignored).toEqual([]);
  });

  it('a term with no paragraph (alone, in a sticky block) declares too, and the next term returns', async () => {
    const {
      typ,
      stops: found,
      ignored,
    } = await read(
      [
        '# Glossary',
        mark('Words'),
        '## Lone',
        mark('Own'),
        '- a list, not a paragraph',
        '## Tidal',
        'BodyTidal. Another.',
      ].join('\n\n'),
    );
    expect(typ, 'the term is alone').toContain(
      '#glossary-term(run-in: false)[Lone]',
    );
    expect(found.find((s) => s.title === 'Lone')?.value).toBe('Own');
    expect(valueAt(typ, 'a list, not a paragraph')).toBe('Own');
    expect(valueAt(typ, 'BodyTidal.')).toBe('Words');
    expect(ignored).toEqual([]);
  });

  it('a heading inside a term (printed without number) with a declaration is a heading of its level: it declares, and the term’s text returns at the next term', async () => {
    const {
      typ,
      stops: found,
      ignored,
    } = await read(
      [
        '# Glossary',
        mark('Words'),
        '## Anchor',
        'BodyAnchor. A short explanation.',
        '### Detail',
        mark('Det'),
        'BodyDetail. More.',
        '## Tidal',
        'BodyTidal. Another.',
      ].join('\n\n'),
    );
    expect(found.find((s) => s.title === 'Detail')?.value).toBe('Det');
    expect(valueAt(typ, 'BodyDetail.')).toBe('Det');
    expect(valueAt(typ, 'BodyTidal.')).toBe('Words');
    expect(ignored).toEqual([]);
  });

  it('assembled entries at level 3 inherit the glossary’s text, and one with a hand-written term before it is not mistaken for it', async () => {
    const entries = `\`\`\`o2t-glossary-entries\n${[
      ['Gambit', 'BodyGambit. A move.'],
      ['Eclat', 'BodyEclat. A flourish.'],
    ]
      .map(([term, text]) => JSON.stringify({term, file: `${term}.md`, text}))
      .join('\n')}\n\`\`\``;
    const {typ, ignored} = await read(
      [
        '# Lore',
        '## Glossary',
        mark('Words'),
        '### Anchor',
        mark('Own'),
        'BodyAnchor. A short explanation.',
        '### Zephyr',
        mark('Last'),
        'BodyZephyr. Last.',
        entries,
      ].join('\n\n'),
    );
    expect(valueAt(typ, 'BodyAnchor.')).toBe('Own');
    expect(valueAt(typ, 'BodyEclat.')).toBe('Words');
    expect(valueAt(typ, 'BodyGambit.')).toBe('Words');
    expect(valueAt(typ, 'BodyZephyr.')).toBe('Last');
    expect(ignored).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-9 one report per declaration, whatever the number of marks (F8, SCAR-038)', () => {
  const lacks = {hasGlyph: (_family: string, code: number) => code !== 0x25c6};
  const settings = {...FOLIOS.settings, fonts: DEFAULT_FONTS};

  it('a missing picture and a missing glyph of H1 are reported once each, at the declaration, though an unmarked H2 and H3 return to it', async () => {
    const source = [
      '# A',
      mark('Watch ◆ ![[gone.png]]'),
      'Text.',
      '## B',
      mark('Other'),
      'Text.',
      '## C',
      'Text.',
      '### D',
      'Text.',
      '# E',
      'Text.',
    ].join('\n\n');
    const r = await run(source, {settings, fonts: lacks});
    const at = lineOf(source, 'Watch ◆');
    expect(
      r.warnings.filter((w) => w.code === 'ASSET_MISSING').map((w) => w.line),
    ).toEqual([at]);
    expect(
      r.warnings
        .filter((w) => w.code === 'FONT_GLYPH_MISSING')
        .map((w) => w.line),
    ).toEqual([at]);
    // The feature: B is declared, C and D return to A's text.
    expect(stops(r.typ).map((s) => `${s.title}: ${s.value ?? '-'}`)).toEqual([
      'A: Watch ◆',
      'B: Other',
      'C: Watch ◆',
      'D: Watch ◆',
      'E: -',
    ]);
  });

  it('a glyph that H2 lacks is reported once, at the first declaration that has it; the returning H3 does not report it again', async () => {
    const source = [
      '# A',
      '## B',
      mark('Gem ◆'),
      'Text.',
      '### C',
      'Text.',
      '## D',
      mark('Jewel ◆'),
      'Text.',
    ].join('\n\n');
    const r = await run(source, {settings, fonts: lacks});
    expect(
      r.warnings
        .filter((w) => w.code === 'FONT_GLYPH_MISSING')
        .map((w) => w.line),
      // FONT_GLYPH_MISSING names a family's missing characters once, at the
      // first line where one occurs (core/fonts/glyphs.ts), as at level 1.
    ).toEqual([lineOf(source, 'Gem ◆')]);
    expect(r.warnings.filter((w) => w.code === 'MARGINALIA_IGNORED')).toEqual(
      [],
    );
  });
});

describe('RPG Publisher US-021 AC-9 pictures in a declaration at levels 2 and 3 (F9)', () => {
  it.each([2, 3])(
    'a picture in the comment below a level-%i heading is written and copied, once',
    async (n) => {
      const {typ, assets, ignored, others} = await read(
        `${down(n)}\n\nText.\n\n${level(n)} Own\n\n${mark('Pier ![](assets/map.png)')}\n\nText.`,
      );
      expect(typ).toContain('Pier #o2t-marginalia-image("assets/map.png");');
      expect(assets).toHaveLength(1);
      expect([...ignored, ...others]).toEqual([]);
    },
  );

  it.each([2, 3])(
    'a picture in the property carried to a level-%i heading is written and copied',
    async (n) => {
      const {typ, assets, ignored} = await read(
        `${down(n)}\n\nText.\n\n${carried('Pier ![](assets/map.png)')}\n\n${level(n)} Own\n\nText.`,
      );
      expect(typ).toContain('Pier #o2t-marginalia-image("assets/map.png");');
      expect(assets).toHaveLength(1);
      expect(ignored).toEqual([]);
    },
  );

  it.each([4, 5, 6])(
    'a picture in a declaration that lands at level %i is not printed and so not copied',
    async (n) => {
      const comment = await read(
        `${down(n)}\n\nText.\n\n${level(n)} Deep\n\n${mark('Pier ![](assets/map.png)')}\n\nText.`,
      );
      expect(comment.assets).toHaveLength(0);
      expect(comment.ignored).toHaveLength(1);
      const block = await read(
        `${down(n)}\n\nText.\n\n${carried('Pier ![](assets/map.png)')}\n\n${level(n)} Deep\n\nText.`,
      );
      expect(block.assets).toHaveLength(0);
      expect(block.ignored).toHaveLength(1);
    },
  );

  it('the same picture in H1 and H3 is copied once; two pictures are two copies', async () => {
    const same = await read(
      `# A\n\n${mark('![[map.png]]')}\n\nText.\n\n### B\n\n${mark('![[map.png]] x')}\n\nText.`,
    );
    expect(same.assets).toHaveLength(1);
    expect(
      same.typ.split('o2t-marginalia-image("assets/map.png")'),
    ).toHaveLength(3);
    const two = await read(
      `# A\n\n${mark('![[map.png]]')}\n\nText.\n\n### B\n\n${mark('![[other.png]]')}\n\nText.`,
    );
    expect(two.assets).toHaveLength(2);
  });
});
