// RPG Publisher US-021 (#49, #76) AC-2, AC-3, AC-7 — reading the chapter
// declarations, the warnings of misplaced ones, and the Typst written; #77
// AC-4: the images in a declaration.
import {describe, expect, it} from 'vitest';
import {marginaliaSmallWarnings} from '../../src/core/emit';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {run, SETTINGS} from '../support/convert';

const FOLIOS = {
  settings: {
    ...SETTINGS,
    pageFurniture: {folios: true, runningHeader: true, runningHeaderLevel: 2},
  },
};
const mark = (value: string): string => `%% chapter-marginalia: ${value} %%`;
const read = async (source: string) => {
  const {typ, warnings} = await run(source, FOLIOS);
  return {
    typ,
    /** The value of each H1, in order; null for none. */
    values: [
      ...typ.matchAll(
        /^#metadata\((?:none|\(line: \d+, body: \[(.*)\]\))\) <o2t-marginalia>$/gm,
      ),
    ].map((m) => m[1] ?? null),
    ignored: warnings.filter((w) => w.code === 'MARGINALIA_IGNORED'),
    others: warnings.filter((w) => w.code !== 'MARGINALIA_IGNORED'),
  };
};

describe('RPG Publisher US-021 AC-2 chapter declarations', () => {
  it.each([
    ['below the heading', `# A\n\n${mark('X')}\n\nText.\n\n# B\n\nText.`],
    ['directly below it', `# A\n${mark('X')}\nText.\n\n# B\n\nText.`],
    ['above the heading', `${mark('X')}\n\n# A\n\nText.\n\n# B\n\nText.`],
    [
      'as an HTML comment',
      '# A\n\n<!-- chapter-marginalia: X -->\n\n# B\n\nT.',
    ],
    ['in any case', '# A\n\n%%Chapter-Marginalia:X%%\n\n# B\n\nText.'],
    [
      'beside other markers',
      `# A\n\n%% keep %%\n\n${mark('X')}\n\nText.\n\n%% /keep %%\n\n# B\n\nText.`,
    ],
    [
      'past an o2t block',
      `${mark('X')}\n\n\`\`\`o2t-columns\n\`\`\`\n\n# A\n\nText.\n\n# B\n\nText.`,
    ],
    ['between two headings', `# A\n\n${mark('X')}\n\n# B\n\nText.`],
  ])('reads a comment %s', async (_, source) => {
    const {values, ignored, others} = await read(source);
    expect(values).toEqual(['X', null]);
    expect(ignored).toEqual([]);
    expect(others).toEqual([]);
  });

  it('reads a comment directly under the text before the heading', async () => {
    const {values, ignored} = await read(
      `# A\n\nText.\n${mark('X')}\n# B\n\nText.`,
    );
    expect(values).toEqual([null, 'X']);
    expect(ignored).toEqual([]);
  });

  it.each([
    ['chapter-marginalia: "Watch ◆"', 'Watch ◆'],
    ['chapter-marginalia: Watch', 'Watch'],
    ['chapter-marginalia: 1.10', '1.10'],
  ])('reads the property %s for the first chapter', async (line, value) => {
    const {values} = await read(`---\n${line}\n---\n# A\n\nT.\n\n# B\n\nT.`);
    expect(values).toEqual([value, null]);
  });

  it('an empty comment switches the property off; nothing is then written', async () => {
    const {values, ignored, typ} = await read(
      '---\nchapter-marginalia: X\n---\n# A\n\n%% chapter-marginalia: %%\n\nText.',
    );
    expect(values).toEqual([]);
    expect(ignored).toEqual([]);
    expect(typ).not.toContain('o2t-marginalia');
  });

  it('the property of a note that starts with its imprint goes to the first chapter', async () => {
    const {typ} = await run(
      '---\nchapter-marginalia: X\n---\n# Imprint\n\nText.\n\n# A\n\nText.',
      {
        settings: {...FOLIOS.settings, headingRules: {Imprint: 'colophon'}},
      },
    );
    expect(typ).toMatch(
      /= A <[^>]*>\n#metadata\(\(line: 2, body: \[X\]\)\) <o2t-marginalia>/,
    );
  });

  it.each([
    ['a quote', `# A\n\n> Quote.\n>\n> ${mark('X')}`, 5],
    ['a list item', `# A\n\n- Item.\n\n  ${mark('X')}`, 5],
    ['a line of text', `# A\n\nText ${mark('X')} here.`, 3],
    ['the heading line', `# A ${mark('X')}\n\nText.`, 1],
    // AC-9 (#100): a level-2 heading takes a comment now; level 4 does not.
    [
      'a level-4 heading',
      `# A\n\n## B\n\n### C\n\n#### D\n\n${mark('X')}\n\nText.`,
      9,
    ],
    ['the middle of a chapter', `# A\n\nText.\n\n${mark('X')}\n\nText.`, 5],
    ['a table cell', `# A\n\n| K |\n| --- |\n| V ${mark('X')} |`, 5],
  ])('warns once in %s, at its line', async (_, source, line) => {
    const {values, ignored, others, typ} = await read(source);
    expect(values).toEqual([]);
    expect(ignored.map((w) => w.line)).toEqual([line]);
    expect(others).toEqual([]);
    expect(typ).not.toContain('marginalia');
  });

  it('AC-9 (#100): a comment below a level-2 heading is used, where it warned before', async () => {
    const {typ, ignored} = await read(
      `# A\n\nText.\n\n## B\n\n${mark('X')}\n\nText.`,
    );
    expect(ignored).toEqual([]);
    expect(typ).toMatch(
      /== B[^\n]*\n#metadata\(\(line: 7, body: \[X\]\)\) <o2t-marginalia>/,
    );
  });

  it('a second comment at the same heading warns and the first is used', async () => {
    const {values, ignored} = await read(
      `# A\n\n${mark('X')}\n\n${mark('Y')}\n\nText.`,
    );
    expect(values).toEqual(['X']);
    expect(ignored.map((w) => w.line)).toEqual([5]);
  });

  it('a declaration shown as code is code, without a warning', async () => {
    const {values, ignored, typ} = await read(
      `# A\n\n\`\`\`\n${mark('X')}\n\`\`\`\n\nInline \`${mark('Y')}\`.`,
    );
    expect(values).toEqual([]);
    expect(ignored).toEqual([]);
    expect(typ).toContain(mark('X'));
    expect(typ).toContain(mark('Y'));
  });

  it.each([
    ['a list', '---\ntitle: T\nchapter-marginalia: [X]\n---\n# A\n\nText.', 3],
    ['no chapter', '---\nchapter-marginalia: X\n---\nText.', 2],
  ])('warns at the property with %s', async (_, source, line) => {
    const {values, ignored} = await read(source);
    expect(values).toEqual([]);
    expect(ignored.map((w) => w.line)).toEqual([line]);
  });

  it('a heading inside a quote is no chapter', async () => {
    const {values} = await read(`# A\n\n${mark('X')}\n\n> # Q\n>\n> Text.`);
    expect(values).toEqual(['X']);
  });
});

describe('RPG Publisher US-021 AC-3, AC-7 the Typst of the folio row', () => {
  it('a book without a declaration is written as before', async () => {
    const source = '# A\n\nText.\n\n# B\n\nText.';
    // G4 follow-up (2026-12-22), owner decision A: the footer is drawn from the
    // built-in's slots, so its text changed while the page did not (old: the
    // text of the old footer rule; new: the footer calls the row with a page
    // number in the right slot and nothing of the marginalia is written; the
    // pages: rpgp-us-023-builtin-pdf goldens).
    const {typ} = await run(source, FOLIOS);
    expect(typ).toContain(
      'footer: context { let big = text.size; set text(size: 0.9em); o2t-folio-row("footer", (left: (), centre: (), right: ((k: "num"),)), true, true, big, false) }',
    );
    expect(typ).not.toContain('marginalia');
  });

  it('without folios nothing of a declaration is written', async () => {
    const {typ} = await run(`# A\n\n${mark('X')}\n\nText.`);
    expect(typ).not.toContain('marginalia');
  });

  it('reports a character that the body font lacks, at the declaration', async () => {
    const {warnings} = await run(`# A\n\nText.\n\n# B\n\n${mark('◆')}`, {
      settings: {
        ...FOLIOS.settings,
        fonts: (await import('../../src/core/fonts')).DEFAULT_FONTS,
      },
      fonts: {hasGlyph: (_family: string, code: number) => code !== 0x25c6},
    });
    expect(
      warnings
        .filter((w) => w.code === 'FONT_GLYPH_MISSING')
        .map((w) => w.line),
    ).toEqual([7]);
  });

  it('names its helpers for the template check (SCAR-011)', async () => {
    const {typ} = await run(`# A\n\n${mark('X')}\n\nText.`, FOLIOS);
    for (const name of [
      'o2t-marginalia',
      'o2t-marginalia-image',
      'o2t-folio-row',
    ]) {
      expect(typ.split(`#let ${name}(`)).toHaveLength(2);
      expect(PLUGIN_NAMES).toContain(name);
    }
    expect(typ).toContain('<o2t-marginalia-small>');
    expect(PLUGIN_NAMES).toContain('o2t-marginalia-small');
  });
});

describe('RPG Publisher US-021 AC-4 images in a declaration (#77)', () => {
  const MAP = '#o2t-marginalia-image("assets/map.png");';

  it.each([
    ['![[map.png]]', MAP],
    ['![[map.png|40]] pier', `${MAP} pier`],
    ['Watch ![](assets/map.png) pier', `Watch ${MAP} pier`],
    ['![A map](assets/map.png "Title")(x)', `${MAP}(x)`],
    ['![[map.png]]![[map.png]]', `${MAP}${MAP}`],
    ['A ![[map.png]].width', `A ${MAP}.width`],
  ])('writes %s as its picture, in order', async (value, typst) => {
    const {values, ignored, others} = await read(
      `# A\n\n${mark(value)}\n\nText.`,
    );
    expect(values).toEqual([typst]);
    expect([...ignored, ...others]).toEqual([]);
  });

  it.each([['[[map.png]]'], ['![[Harbour]]'], ['! [x](assets/map.png)']])(
    'keeps %s as text: it is no picture',
    async (value) => {
      const {values, others} = await read(`# A\n\n${mark(value)}\n\nText.`);
      expect(values[0]).not.toContain('o2t-marginalia-image');
      expect(values[0]).not.toBeNull();
      expect(others).toEqual([]);
    },
  );

  it.each([
    ['![[gone.png]]', 'ASSET_MISSING'],
    ['![](https://example.org/a.png)', 'ASSET_REMOTE'],
    ['![[map.tiff]]', 'ASSET_TYPE_UNSUPPORTED'],
  ])('%s warns %s at the declaration, once', async (value, code) => {
    const {values, others} = await read(
      `---\ntitle: T\nchapter-marginalia: "Watch ${value} ${value}"\n---\n# A\n\nText.`,
    );
    expect(values).toEqual(['Watch']);
    expect(others.map((w) => [w.code, w.line])).toEqual([[code, 3]]);
  });

  it('the same missing picture in two chapters warns at each declaration', async () => {
    const {values, others} = await read(
      `# A\n\n${mark('![[gone.png]]')}\n\n# B\n\n${mark('B ![[gone.png]]')}`,
    );
    expect(values).toEqual([null, 'B']);
    expect(others.map((w) => w.line)).toEqual([3, 7]);
  });

  it('a declaration that is not printed copies nothing and reports nothing', async () => {
    const overridden = await run(
      `---\nchapter-marginalia: "![[map.png]] ![[gone.png]]"\n---\n# A\n\n${mark('X')}\n\nText.`,
      FOLIOS,
    );
    expect(overridden.assets).toEqual([]);
    expect(overridden.warnings).toEqual([]);
    const off = await run(
      `# A\n\n${mark('![[map.png]] ![[gone.png]]')}\n\nText.`,
    );
    expect(off.assets).toEqual([]);
    expect(off.warnings).toEqual([]);
  });

  it('checks the glyphs of the printed text, not of a caption', async () => {
    const {warnings} = await run(
      `# A\n\n${mark('![◆](assets/map.png) X')}\n\nText.`,
      {
        settings: {
          ...FOLIOS.settings,
          fonts: (await import('../../src/core/fonts')).DEFAULT_FONTS,
        },
        fonts: {hasGlyph: (_family: string, code: number) => code !== 0x25c6},
      },
    );
    expect(warnings).toEqual([]);
  });
});

describe('RPG Publisher US-021 AC-4 the property carried by Compile (#78)', () => {
  const carried = (value: string): string =>
    `\`\`\`o2t-marginalia\n${value}\n\`\`\``;

  it('belongs to the level-1 heading after it, past other o2t blocks', async () => {
    const {values, ignored, others, typ} = await read(
      `${carried('X')}\n\n\`\`\`o2t-columns\n\`\`\`\n\n# A\n\nText.\n\n${carried('Y')}\n\n# B\n\nText.\n\n# C`,
    );
    expect(values).toEqual(['X', 'Y', null]);
    expect([...ignored, ...others]).toEqual([]);
    expect(typ).not.toContain('raw');
  });

  it.each([
    ['below the heading', 'C', 'C'],
    ['that is empty', '', null],
  ])('a comment %s wins', async (_, comment, value) => {
    const {values, ignored} = await read(
      `${carried('X')}\n\n# A\n\n${mark(comment)}\n\nText.\n\n${carried('Y')}\n\n# B`,
    );
    expect(values).toEqual([value, 'Y']);
    expect(ignored).toEqual([]);
  });

  it('a comment above the block wins too', async () => {
    const {values} = await read(`${mark('C')}\n\n${carried('X')}\n\n# A`);
    expect(values).toEqual(['C']);
  });

  it('of two blocks the one nearer the heading is used', async () => {
    const {values, ignored} = await read(
      `${carried('Outer')}\n\n${carried('Inner')}\n\n# A`,
    );
    expect(values).toEqual(['Inner']);
    expect(ignored).toEqual([]);
  });

  it('AC-9 (#100): before a level-2 heading it is used, where it warned before', async () => {
    const {typ, ignored} = await read(
      `# A\n\n${carried('X')}\n\n## B\n\nText.`,
    );
    expect(ignored).toEqual([]);
    expect(typ).toMatch(
      /== B[^\n]*\n#metadata\(\(line: 3, body: \[X\]\)\) <o2t-marginalia>/,
    );
  });

  it('wins over the property of the exported note', async () => {
    const {values} = await read(
      `---\nchapter-marginalia: P\n---\n${carried('X')}\n\n# A`,
    );
    expect(values).toEqual(['X']);
  });

  it.each([
    // AC-9 (#100): before a level-2 heading it is used now; level 4 warns.
    [
      'before a level-4 heading',
      `# A\n\n## B\n\n### C\n\n${carried('X')}\n\n#### D\n\nText.`,
      7,
    ],
    ['with no heading after it', `# A\n\nText.\n\n${carried('X')}`, 5],
    ['in a quote', `# A\n\n> \`\`\`o2t-marginalia\n> X\n> \`\`\``, 3],
  ])('warns once %s and prints nothing of it', async (_, source, line) => {
    const {values, ignored, others, typ} = await read(source);
    expect(values).toEqual([]);
    expect(ignored.map((w) => w.line)).toEqual([line]);
    expect(others).toEqual([]);
    expect(typ).not.toContain('marginalia');
  });

  it('its pictures are copied, and a missing one warns at the block', async () => {
    const {typ, assets, warnings} = await run(
      `# 0\n\n${carried('W ![](assets/map.png) ![[gone.png]]')}\n\n# A`,
      FOLIOS,
    );
    expect(typ).toContain('W #o2t-marginalia-image("assets/map.png");');
    expect(assets).toHaveLength(1);
    expect(warnings.map((w) => [w.code, w.line])).toEqual([
      ['ASSET_MISSING', 3],
    ]);
  });
});

describe('RPG Publisher US-021 AC-3 the warning of a row too small (#77)', () => {
  it('warns once per declaration with its smallest size, rounded down', () => {
    const found = marginaliaSmallWarnings([
      {line: 3, pt: 5.98},
      {line: 9, pt: 4.2},
      {line: 3, pt: 6.1},
    ]);
    expect(found.map((w) => [w.code, w.line])).toEqual([
      ['MARGINALIA_SMALL', 3],
      ['MARGINALIA_SMALL', 9],
    ]);
    expect(found[0]?.message).toContain('at 5.9 pt');
    expect(found[1]?.message).toContain('at 4.2 pt');
  });

  it('ignores facts of another shape', () => {
    expect(marginaliaSmallWarnings([null, 4, {line: 3}, {pt: 2}])).toEqual([]);
  });
});
