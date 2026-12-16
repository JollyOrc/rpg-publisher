// RPG Publisher US-021 (#49, #76) AC-2, AC-3, AC-7 — reading the chapter
// declarations, the warnings of misplaced ones, and the Typst written.
import {describe, expect, it} from 'vitest';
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
      ...typ.matchAll(/^#metadata\((?:none|\[(.*)\])\) <o2t-marginalia>$/gm),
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
    expect(typ).toMatch(/= A <[^>]*>\n#metadata\(\[X\]\) <o2t-marginalia>/);
  });

  it.each([
    ['a quote', `# A\n\n> Quote.\n>\n> ${mark('X')}`, 5],
    ['a list item', `# A\n\n- Item.\n\n  ${mark('X')}`, 5],
    ['a line of text', `# A\n\nText ${mark('X')} here.`, 3],
    ['the heading line', `# A ${mark('X')}\n\nText.`, 1],
    ['a level-2 heading', `# A\n\nText.\n\n## B\n\n${mark('X')}\n\nText.`, 7],
    ['the middle of a chapter', `# A\n\nText.\n\n${mark('X')}\n\nText.`, 5],
    ['a table cell', `# A\n\n| K |\n| --- |\n| V ${mark('X')} |`, 5],
  ])('warns once in %s, at its line', async (_, source, line) => {
    const {values, ignored, others, typ} = await read(source);
    expect(values).toEqual([]);
    expect(ignored.map((w) => w.line)).toEqual([line]);
    expect(others).toEqual([]);
    expect(typ).not.toContain('marginalia');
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
    expect((await run(source, FOLIOS)).typ).toContain(
      'footer: context { set text(size: 0.9em); align(if calc.even(here().page()) { left } else { right }, counter(page).display()) }',
    );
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
    for (const name of ['o2t-marginalia', 'o2t-folio-row']) {
      expect(typ.split(`#let ${name}(`)).toHaveLength(2);
      expect(PLUGIN_NAMES).toContain(name);
    }
  });
});
