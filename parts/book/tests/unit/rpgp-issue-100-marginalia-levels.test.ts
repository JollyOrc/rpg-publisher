// RPG Publisher US-021 (#49, #100) AC-9 — chapter marginalia at heading
// levels 2 and 3, in the Typst that `convert` writes and in its warnings. The
// folios are the PDF tests' (rpgp-issue-100-marginalia-levels-pdf.test.ts).
// Red until #100 is implemented (G2, 2026-12-21); the controls pass today.
// Invented text only (SCAR-035). Source of truth:
// docs/user-stories/US-021-book-decoration.md, AC-9 and G1 test plan item 8.
//
// What is read (SCAR-023): the Typst is walked in order; a `<o2t-marginalia>`
// mark sets the value in force, `<o2t-part-start>` ends it, and each heading
// is listed with the value in force when the next heading starts. So the
// tests do not depend on where the code writes a mark for a value that does
// not change, only on what the folio row would read.
import {describe, expect, it} from 'vitest';
import {
  carried,
  down,
  lineOf,
  mark,
  read,
} from '../support/rpgp-issue-100';

// The walker (`stops`), `read`, `down` and `lineOf` are in
// support/rpgp-issue-100.ts; their own checks are in
// rpgp-issue-100-marginalia-levels-followup.test.ts (F4, SCAR-028).

describe('RPG Publisher US-021 AC-9 the walker reads a book without declarations', () => {
  it('control: every heading reads nothing', async () => {
    const {values, ignored} = await read(
      '# A\n\nT.\n\n## B\n\nT.\n\n### C\n\nT.',
    );
    expect(values).toEqual(['A: -', 'B: -', 'C: -']);
    expect(ignored).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-9 inheriting', () => {
  it('the worked example: Watch, Watch, Bow, Watch, Rune, nothing', async () => {
    const {values, ignored, others} = await read(
      [
        '# Rules',
        mark('Watch'),
        'Text.',
        '## Combat',
        'Text.',
        '### Ranged',
        mark('Bow'),
        'Text.',
        '### Melee',
        'Text.',
        '## Magic',
        mark('Rune'),
        'Text.',
        '# Bestiary',
        'Text.',
      ].join('\n\n'),
    );
    expect(values).toEqual([
      'Rules: Watch',
      'Combat: Watch',
      'Ranged: Bow',
      'Melee: Watch',
      'Magic: Rune',
      'Bestiary: -',
    ]);
    expect(ignored).toEqual([]);
    expect(others).toEqual([]);
  });

  it('the clearing example: Watch, nothing, nothing, Map, Watch', async () => {
    const {values, ignored} = await read(
      [
        '# Rules',
        mark('Watch'),
        'Text.',
        '## Appendix',
        mark(''),
        'Text.',
        '### Tables',
        'Text.',
        '### Maps',
        mark('Map'),
        'Text.',
        '## Index',
        'Text.',
      ].join('\n\n'),
    );
    expect(values).toEqual([
      'Rules: Watch',
      'Appendix: -',
      'Tables: -',
      'Maps: Map',
      'Index: Watch',
    ]);
    expect(ignored).toEqual([]);
  });

  it('an empty H1 declaration clears for its H2 and H3 too, and a later one declares again', async () => {
    const {values} = await read(
      [
        '# A',
        mark('Watch'),
        '## B',
        '# C',
        mark(''),
        '## D',
        '### E',
        '## F',
        mark('Pier'),
        '### G',
        '# H',
      ].join('\n\n'),
    );
    expect(values).toEqual([
      'A: Watch',
      'B: Watch',
      'C: -',
      'D: -',
      'E: -',
      'F: Pier',
      'G: Pier',
      'H: -',
    ]);
  });

  it('headings of level 4 to 6 neither start nor end a section', async () => {
    const {stops: found, ignored} = await read(
      [
        '# Rules',
        mark('Watch'),
        '## Combat',
        mark('Bow'),
        '#### Detail',
        '##### Deeper',
        '###### Deepest',
        '### Melee',
        '#### More',
        '## Magic',
        '#### Other',
      ].join('\n\n'),
    );
    expect(found.map((s) => `${s.title}: ${s.value ?? '-'}`)).toEqual([
      'Rules: Watch',
      'Combat: Bow',
      'Detail: Bow',
      'Deeper: Bow',
      'Deepest: Bow',
      'Melee: Bow',
      'More: Bow',
      'Magic: Watch',
      'Other: Watch',
    ]);
    expect(ignored).toEqual([]);
  });

  it('a heading inside a quote is no section', async () => {
    const {values} = await read(
      `# A\n\n${mark('X')}\n\n> ## Q\n>\n> Text.\n\n## B\n\nText.`,
    );
    expect(values).toEqual(['A: X', 'B: X']);
  });
});

describe('RPG Publisher US-021 AC-9 declaring: which headings take a comment', () => {
  it.each([1, 2, 3])(
    'a comment below a level-%i heading belongs to it',
    async (level) => {
      const source = `${down(level)}\n\nText.\n\n${'#'.repeat(level)} Own\n\n${mark('X')}\n\nText.`;
      const {stops: found, ignored, others} = await read(source);
      expect(found.find((s) => s.title === 'Own')?.value).toBe('X');
      expect(ignored).toEqual([]);
      expect(others).toEqual([]);
    },
  );

  it.each([1, 2, 3])(
    'a comment above a level-%i heading belongs to it',
    async (level) => {
      const source = `${down(level)}\n\nText.\n\n${mark('X')}\n\n${'#'.repeat(level)} Own\n\nText.`;
      const {stops: found, ignored} = await read(source);
      expect(found.find((s) => s.title === 'Own')?.value).toBe('X');
      expect(ignored).toEqual([]);
    },
  );

  it.each([4, 5, 6])(
    'a comment next to a level-%i heading warns at its line and is not used',
    async (level) => {
      const source = `${mark('Top')}\n\n${down(level)}\n\nText.\n\n${'#'.repeat(level)} Deep\n\n${mark('X')}\n\nText.`;
      const {stops: found, ignored, typ} = await read(source);
      expect(ignored.map((w) => w.line)).toEqual([lineOf(source, 'X %%')]);
      expect(found.map((s) => s.value)).toEqual(found.map(() => 'Top'));
      expect(typ).not.toContain('body: [X]');
    },
  );

  it('with a heading above and one below, the one above comes first, then the one below', async () => {
    const source = [
      '# Reef',
      '## Harbour',
      mark('Pier'),
      '# Lighthouse',
      'Text.',
    ].join('\n\n');
    const {values, ignored} = await read(source);
    expect(values).toEqual(['Reef: -', 'Harbour: Pier', 'Lighthouse: -']);
    expect(ignored).toEqual([]);
  });

  it('D3: an empty H2, a comment, an H1: the comment belongs to the H2', async () => {
    const source = [
      '# Reef',
      mark('Reef'),
      'Text.',
      '## Harbour',
      '',
      mark('Pier'),
      '# Lighthouse',
      'Text.',
    ].join('\n');
    const {values, ignored} = await read(source);
    expect(values).toEqual(['Reef: Reef', 'Harbour: Pier', 'Lighthouse: -']);
    expect(ignored).toEqual([]);
  });

  it('two comments between an H1 and an H2: the first goes up, the second down', async () => {
    const source = `# A\n\n${mark('X')}\n\n${mark('Y')}\n\n## B\n\nText.`;
    const {values, ignored} = await read(source);
    expect(values).toEqual(['A: X', 'B: Y']);
    expect(ignored).toEqual([]);
  });

  it('a second comment for the same level-2 heading warns and the first is used', async () => {
    const source = `# A\n\n## B\n\n${mark('X')}\n\n${mark('Y')}\n\nText.`;
    const {values, ignored} = await read(source);
    expect(values).toEqual(['A: -', 'B: X']);
    expect(ignored.map((w) => w.line)).toEqual([lineOf(source, 'Y %%')]);
  });

  it('other comments and o2t blocks between the comment and its H3 do not separate them', async () => {
    const source = `# A\n\n${mark('X')}\n\n%% note %%\n\n\`\`\`o2t-columns\n\`\`\`\n\n### C\n\nText.`;
    const {stops: found, ignored} = await read(source);
    expect(found.find((s) => s.title === 'C')?.value).toBe('X');
    expect(ignored).toEqual([]);
  });

  it('an H2 declaration with images keeps its picture marks', async () => {
    const {typ, ignored, others} = await read(
      `# A\n\n## B\n\n${mark('Pier ![](assets/map.png)')}\n\nText.`,
    );
    expect(typ).toContain('Pier #o2t-marginalia-image("assets/map.png");');
    expect([...ignored, ...others]).toEqual([]);
  });

  it('the tag of the heading does not change what it is: a comment on the heading line warns at level 2', async () => {
    const source = `# A\n\n## B ${mark('X')}\n\nText.`;
    const {ignored, stops: found} = await read(source);
    expect(ignored.map((w) => w.line)).toEqual([3]);
    expect(found.map((s) => s.value)).toEqual([null, null]);
  });
});

describe('RPG Publisher US-021 AC-9 declaring: places that are no declaration (SCAR-002, SCAR-039, SCAR-041)', () => {
  it.each([2, 3])(
    'in a quote, a list, a line of text and a table below a level-%i heading: warns at its line, once, and prints nothing',
    async (level) => {
      const heading = `${'#'.repeat(level)} Own`;
      const cases: [string, string][] = [
        ['a quote', `> Quote.\n>\n> ${mark('X')}`],
        ['a list item', `- Item.\n\n  ${mark('X')}`],
        ['a line of text', `Text ${mark('X')} here.`],
        ['a table cell', `| K |\n| --- |\n| V ${mark('X')} |`],
        ['the middle of a section', `Text.\n\n${mark('X')}\n\nText.`],
      ];
      for (const [label, body] of cases) {
        const source = `${down(level)}\n\nText.\n\n${heading}\n\n${body}`;
        const {values, ignored, others, typ} = await read(source);
        expect(
          ignored.map((w) => w.line),
          label,
        ).toEqual([lineOf(source, mark('X'))]);
        expect(others, label).toEqual([]);
        expect(typ, label).not.toContain('body: [X]');
        expect(
          values.every((v) => v.endsWith(': -')),
          label,
        ).toBe(true);
      }
    },
  );

  it.each([2, 3])(
    'shown as code below a level-%i heading: code, without a warning',
    async (level) => {
      const {values, ignored, typ} = await read(
        `${down(level)}\n\nText.\n\n${'#'.repeat(level)} Own\n\n\`\`\`\n${mark('X')}\n\`\`\`\n\nInline \`${mark('Y')}\`.`,
      );
      expect(ignored).toEqual([]);
      expect(typ).toContain(mark('X'));
      expect(typ).toContain(mark('Y'));
      expect(values.every((v) => v.endsWith(': -'))).toBe(true);
    },
  );
});

describe('RPG Publisher US-021 AC-9 the property carried by Compile (D1)', () => {
  it.each([
    [1, '#'],
    [2, '##'],
    [3, '###'],
  ])('belongs to the level-%i heading after it', async (_, hashes) => {
    const source = `${down(hashes.length)}\n\nText.\n\n${carried('X')}\n\n${hashes} Own\n\nText.`;
    const {stops: found, ignored, others} = await read(source);
    expect(found.find((s) => s.title === 'Own')?.value).toBe('X');
    expect(ignored).toEqual([]);
    expect(others).toEqual([]);
  });

  it.each([4, 5, 6])(
    'D1: landing at a level-%i heading it warns at the block and is not used',
    async (level) => {
      const source = `${mark('Top')}\n\n${down(level)}\n\nText.\n\n${carried('X')}\n\n${'#'.repeat(level)} Deep\n\nText.`;
      const {stops: found, ignored, typ} = await read(source);
      expect(ignored.map((w) => w.line)).toEqual([
        lineOf(source, '```o2t-marginalia'),
      ]);
      expect(typ).not.toContain('body: [X]');
      // The section goes on with its own text: the heading is no section.
      expect(found.map((s) => s.value)).toEqual(found.map(() => 'Top'));
    },
  );

  it('D1: before a level-2 heading it is used, where it warned before', async () => {
    const source = `# A\n\n${carried('Rune')}\n\n## B\n\nText.\n\n### C\n\nText.`;
    const {values, ignored} = await read(source);
    expect(values).toEqual(['A: -', 'B: Rune', 'C: Rune']);
    expect(ignored).toEqual([]);
  });

  it('of several blocks before one heading the last counts, at level 2 too', async () => {
    const {stops: found, ignored} = await read(
      `# A\n\n${carried('Outer')}\n\n${carried('Inner')}\n\n## B\n\nText.`,
    );
    expect(found.find((s) => s.title === 'B')?.value).toBe('Inner');
    expect(ignored).toEqual([]);
  });

  it('a comment at the heading wins over the block, and the block over the note property', async () => {
    const source = `---\nchapter-marginalia: Note\n---\n# A\n\n${carried('Block')}\n\n## B\n\n${mark('Comment')}\n\nText.\n\n${carried('Block2')}\n\n## C\n\nText.`;
    const {values, ignored} = await read(source);
    expect(values).toEqual(['A: Note', 'B: Comment', 'C: Block2']);
    expect(ignored).toEqual([]);
  });

  it('a block with no heading after it still warns at the block', async () => {
    const source = `# A\n\nText.\n\n${carried('X')}`;
    const {ignored, typ} = await read(source);
    expect(ignored.map((w) => w.line)).toEqual([lineOf(source, '```o2t')]);
    expect(typ).not.toContain('marginalia');
  });
});

describe('RPG Publisher US-021 AC-9 the property of the exported note (D2)', () => {
  const property = '---\nchapter-marginalia: Prop\n---\n';

  it.each([
    ['H1', '# A\n\nT.\n\n## B\n\nT.', ['A: Prop', 'B: Prop']],
    ['H2', '## A\n\nT.\n\n## B\n\nT.', ['A: Prop', 'B: -']],
    ['H3', '### A\n\nT.\n\n### B\n\nT.', ['A: Prop', 'B: -']],
    ['H2 before an H1', '## A\n\nT.\n\n# B\n\nT.', ['A: Prop', 'B: -']],
    [
      'an H4 before the H2',
      '#### Deep\n\nT.\n\n## A\n\nT.\n\n## B\n\nT.',
      ['A: Prop', 'B: -'],
    ],
  ])(
    'D2: a body whose first heading is %s gives it to its first heading of level 1 to 3',
    async (_, body, expected) => {
      const {values, ignored} = await read(`${property}${body}`);
      expect(values).toEqual(expected);
      expect(ignored).toEqual([]);
    },
  );

  it.each([
    ['no heading', 'Text.'],
    ['only deeper headings', '#### Deep\n\nText.\n\n##### Deeper\n\nText.'],
  ])(
    'a body with %s warns at the property and prints nothing',
    async (_, body) => {
      const {ignored, typ} = await read(`${property}${body}`);
      expect(ignored.map((w) => w.line)).toEqual([2]);
      expect(typ).not.toContain('marginalia');
    },
  );

  it('a comment at the first heading wins over the property, an empty one clears it', async () => {
    const a = await read(`${property}## A\n\n${mark('Own')}\n\nT.\n\n## B`);
    expect(a.values).toEqual(['A: Own', 'B: -']);
    const b = await read(`${property}## A\n\n${mark('')}\n\nT.\n\n## B`);
    expect(b.values).toEqual(['A: -', 'B: -']);
    expect(b.typ).not.toContain('Prop');
  });
});

describe('RPG Publisher US-021 AC-9 unchanged books (control, passes today)', () => {
  const H1_ONLY = [
    '---',
    'chapter-marginalia: "Watch ◆"',
    '---',
    '# Harbour',
    '',
    'Text.',
    '',
    '## Pier',
    '',
    'Text.',
    '',
    '### Slip',
    '',
    'Text.',
    '',
    '#### Rope',
    '',
    'Text.',
    '',
    '# Lighthouse',
    '',
    mark('Beam'),
    '',
    'Text.',
    '',
    '## Stair',
    '',
    'Text.',
    '',
    '# Cellar',
    '',
    'Text.',
  ].join('\n');

  it('keeps one mark after every level-1 heading, with the text of today', async () => {
    const {typ} = await read(H1_ONLY);
    const lines = typ.split('\n');
    const h1 = lines.flatMap((line, i) => (/^= /.test(line) ? [i] : []));
    expect(h1).toHaveLength(3);
    const written = h1.map((i) => lines[i + 1]);
    expect(written).toEqual([
      '#metadata((line: 2, body: [Watch ◆])) <o2t-marginalia>',
      '#metadata((line: 22, body: [Beam])) <o2t-marginalia>',
      '#metadata(none) <o2t-marginalia>',
    ]);
    // No other mark: an H1-only book is written as before (SCAR-027).
    expect(lines.filter((l) => l.endsWith('<o2t-marginalia>'))).toHaveLength(3);
  });

  it('every heading below an H1 reads its chapter’s text, as it always did', async () => {
    const {stops: found} = await read(H1_ONLY);
    expect(found.map((s) => `${s.title}: ${s.value ?? '-'}`)).toEqual([
      'Harbour: Watch ◆',
      'Pier: Watch ◆',
      'Slip: Watch ◆',
      'Rope: Watch ◆',
      'Lighthouse: Beam',
      'Stair: Beam',
      'Cellar: -',
    ]);
  });

  it('a book with no declaration at all writes no mark, as before', async () => {
    const {typ} = await read('# A\n\nT.\n\n## B\n\nT.\n\n### C\n\nT.');
    expect(typ).not.toContain('<o2t-marginalia>)');
    expect(
      typ.split('\n').filter((l) => l.endsWith('<o2t-marginalia>')),
    ).toEqual([]);
  });

  it('cost guard: the footer lookup of a book with marks does not filter every mark for every page (the G0 timing finding)', async () => {
    // The G0 measurement (215 pages, 30/300/900 headings: 1.47 s against
    // 0.75 s) found the cost in `query(...).filter(page <= p)` on each page.
    // A time limit is flaky; this only pins that the lookup does not filter
    // the marks per page. It passes for any lookup that avoids that, so it
    // is a cost guard only: the planned form is pinned in the follow-up file
    // (F4 iii) and the values by the PDF tests (SCAR-023).
    const {typ} = await read(`# A\n\n${mark('X')}\n\nText.`);
    const lookup = typ
      .split('\n')
      .find((l) => l.includes('query(selector(<o2t-marginalia>'));
    expect(lookup).toBeDefined();
    expect(lookup).not.toContain('location().page() <= p');
  });
});
