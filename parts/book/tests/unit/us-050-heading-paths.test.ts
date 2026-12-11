// US-050 — heading paths in links (`#Two#Intro`) and quoted headings in the
// level check (unit, pure core). Real parser (US-014), real emitter, the one
// link resolver of US-004 AC-8b, the heading index of US-002. Exact strings.
// The output is compiled in tests/integration/us-050-heading-paths-pdf.test.ts.
// Source of truth: docs/user-stories/US-050-heading-paths-and-quoted-headings.md.
// Every note is invented (SCAR-035).
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {parse, wikilinkTarget} from '../../src/core/parse';
import {blocks} from '../support/blocks';
import {SETTINGS, run} from '../support/convert';
import {all} from '../support/tree';

const w = (code: string, message: string, line: number) => ({
  code,
  message,
  line,
});
const unresolved = (what: string, line: number) =>
  w('LINK_UNRESOLVED', `No heading matches "${what}"`, line);
const ambiguous = (what: string, n: number, line: number) =>
  w(
    'LINK_AMBIGUOUS',
    `"${what}" matches ${n} headings; the first is used`,
    line,
  );
const skipped = (from: number, to: number, line: number) =>
  w('HEADING_LEVEL_SKIPPED', `Heading level jumps from ${from} to ${to}`, line);
const none: never[] = [];

/** The note of AC-1: two `Intro` headings, under `One` and under `Two`. */
const LANTERN = '# Lantern\n\n## One\n\n### Intro\n\n## Two\n\n### Intro';

/**
 * `md` after the headings `heads`: the Typst of `md` alone (the last block)
 * and the warnings of the whole note; `line` is `md`'s source line.
 */
function link(heads: string, md: string) {
  const result = blocks(`${heads}\n\n${md}`);
  const parts = result.typ.split('\n\n');
  return {
    typ: parts[parts.length - 1],
    warnings: result.warnings,
    line: heads.split('\n').length + 2,
  };
}

describe('US-050 AC-1 a path finds the heading below its parents', () => {
  it('US-050 AC-1: [x](#Two#Intro) and [[#Two#Intro]] go to the second Intro (h-intro-2), no warning', () => {
    expect(link(LANTERN, '[x](#Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    expect(link(LANTERN, '[[#Two#Intro]]')).toMatchObject({
      typ: '#link(<h-intro-2>)[Intro]',
      warnings: none,
    });
  });

  it('US-050 AC-1: path parts ignore case; the shown text is the last part as written', () => {
    expect(link(LANTERN, '[[#two#intro]]')).toMatchObject({
      typ: '#link(<h-intro-2>)[intro]',
      warnings: none,
    });
    expect(link(LANTERN, '[x](#TWO#INTRO)').typ).toBe('#link(<h-intro-2>)[x]');
  });

  it('US-050 AC-1: a path of three parts: #Lantern#Two#Intro → h-intro-2', () => {
    expect(link(LANTERN, '[x](#Lantern#Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
  });

  it('US-050 AC-1: a parent may be skipped: #Part B#Intro finds the Intro below Part B / Ch', () => {
    const heads =
      '# Book\n\n## Part A\n\n### Ch\n\n#### Intro\n\n## Part B\n\n### Ch\n\n#### Intro';
    expect(link(heads, '[x](#Part%20B#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    expect(link(heads, '[x](#Part%20A#Intro)').typ).toBe('#link(<h-intro>)[x]');
  });

  it('US-050 AC-1: a heading at the same level is no parent', () => {
    const heads = '# Lantern\n\n## Two\n\n## Intro';
    const result = link(heads, '[x](#Two#Intro)');
    expect(result.typ).toBe('x');
    expect(result.warnings).toEqual([unresolved('#Two#Intro', result.line)]);
  });

  it('US-050 AC-1: a part may use the slug and the leading-number rules of US-004 AC-8b', () => {
    // Rule 2: the slug of a part; rule 3: a leading number removed from the
    // part (from the link, not from the heading — US-004 AC-8b).
    const heads =
      '# Lantern\n\n## Second Part\n\n### Intro\n\n## Other\n\n### Intro';
    expect(link(heads, '[x](#second-part#intro)').typ).toBe(
      '#link(<h-intro>)[x]',
    );
    expect(link(heads, '[x](#2%20Second%20Part#Intro)').typ).toBe(
      '#link(<h-intro>)[x]',
    );
    expect(link(heads, '[x](#1.2-second-part#intro)').typ).toBe(
      '#link(<h-intro>)[x]',
    );
    expect(link(heads, '[x](#Other#Intro)').typ).toBe('#link(<h-intro-2>)[x]');
  });
});

describe('US-050 AC-2 the whole target is tried first', () => {
  const HEADS = '# Lantern\n\n## C# basics\n\n## Basics';

  it('US-050 AC-2: [x](#C%23%20basics) goes to the heading "C# basics", not to Basics (guard: whole match, as today)', () => {
    expect(link(HEADS, '[x](#C%23%20basics)')).toMatchObject({
      typ: '#link(<h-c-basics>)[x]',
      warnings: none,
    });
  });

  it('US-050 AC-2: the wikilink [[#C# basics]] goes to "C# basics" (today: the text after the last #, " basics")', () => {
    expect(link(HEADS, '[[#C# basics]]')).toMatchObject({
      typ: '#link(<h-c-basics>)[ basics]',
      warnings: none,
    });
  });
});

describe('US-050 AC-2 a heading whose text is a path', () => {
  it('US-050 AC-2: with a heading "Two#Intro" and an Intro below Two, [x](#Two%23Intro) goes to the heading "Two#Intro" (whole first)', () => {
    const heads = '# Two\n\n## Intro\n\n# Two#Intro';
    expect(link(heads, '[x](#Two%23Intro)')).toMatchObject({
      typ: '#link(<h-two-intro>)[x]',
      warnings: none,
    });
  });
});

describe('US-050 AC-3 every link form uses the path', () => {
  it('US-050 AC-3: the target of a wikilink is its whole anchor; the file part is ignored; a block reference has none', () => {
    const target = (md: string) => {
      const n = all(parse(md).root).find((x) => x.kind === 'wikilink');
      return n?.kind === 'wikilink' ? wikilinkTarget(n) : undefined;
    };
    expect(target('[[Lantern#Two#Intro]]')).toBe('Two#Intro');
    expect(target('[[#Two#Intro]]')).toBe('Two#Intro');
    expect(target('[[Lantern#Intro]]')).toBe('Intro');
    expect(target('[[Lantern]]')).toBe('Lantern');
    expect(target('[[Lantern#Two#^abc]]')).toBeNull();
  });

  it('US-050 AC-3: [[Lantern#Two#Intro]], [x](Lantern.md#Two#Intro) and an encoded parent find h-intro-2', () => {
    expect(link(LANTERN, '[[Lantern#Two#Intro]]')).toMatchObject({
      typ: '#link(<h-intro-2>)[Intro]',
      warnings: none,
    });
    expect(link(LANTERN, '[x](Lantern.md#Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    const chapter = LANTERN.replace('## Two', '## Chapter Two');
    expect(link(chapter, '[x](Lantern.md#Chapter%20Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    expect(link(chapter, '[x](#Chapter%20Two#Intro)').typ).toBe(
      '#link(<h-intro-2>)[x]',
    );
  });

  it('US-050 AC-3: regression — [[#Two#Intro]] no longer goes to the first Intro with LINK_AMBIGUOUS', () => {
    const result = link(LANTERN, '[[#Two#Intro]]');
    expect(result.typ).not.toContain('<h-intro>');
    expect(result.warnings.map((x) => x.code)).not.toContain('LINK_AMBIGUOUS');
  });
});

describe('US-050 AC-4 several fits', () => {
  it("US-050 AC-4: #Lantern#Intro fits both Intros: the first, with LINK_AMBIGUOUS in today's text", () => {
    const md = link(LANTERN, '[x](#Lantern#Intro)');
    expect(md.typ).toBe('#link(<h-intro>)[x]');
    expect(md.warnings).toEqual([ambiguous('#Lantern#Intro', 2, md.line)]);
    const wiki = link(LANTERN, '[[#Lantern#Intro]]');
    expect(wiki.typ).toBe('#link(<h-intro>)[Intro]');
    expect(wiki.warnings).toEqual([
      ambiguous('[[#Lantern#Intro]]', 2, wiki.line),
    ]);
  });
});

describe('US-050 AC-5 quoted headings in paths', () => {
  it('US-050 AC-5: a quoted heading can be the target (its parents are Two, Lantern)', () => {
    const heads = '# Lantern\n\n## One\n\n### Intro\n\n## Two\n\n> ### Intro';
    expect(link(heads, '[x](#Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
  });

  it('US-050 AC-5: a quoted heading is never a parent: #Two#Intro is unresolved when Two is quoted', () => {
    const heads = '# Lantern\n\n> ## Two\n\n> ### Intro\n\n## One\n\n### Intro';
    const result = link(heads, '[x](#Two#Intro)');
    expect(result.typ).toBe('x');
    expect(result.warnings).toEqual([unresolved('#Two#Intro', result.line)]);
  });

  it('US-050 AC-5: a quoted parent inside a callout is no parent either', () => {
    const heads =
      '# Lantern\n\n> [!note] N\n> ## Two\n\n### Intro\n\n## One\n\n### Intro';
    const result = link(heads, '[x](#Two#Intro)');
    expect(result.warnings).toContainEqual(
      unresolved('#Two#Intro', result.line),
    );
  });

  it('US-050 AC-5: a heading in a list item (not in a quote) is a parent like any other', () => {
    const heads = '# Lantern\n\n## One\n\n### Intro\n\n- ## Two\n\n### Intro';
    expect(link(heads, '[x](#Two#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
    });
  });
});

describe('US-050 AC-6 no fit', () => {
  it('US-050 AC-6: a path that fits nothing is its text with LINK_UNRESOLVED and the target as written', () => {
    const result = link(LANTERN, '[x](#Three#Intro)');
    expect(result.typ).toBe('x');
    expect(result.warnings).toEqual([unresolved('#Three#Intro', result.line)]);
  });

  it('US-050 AC-6: a block reference at the end of a path stays unresolved', () => {
    const result = link(LANTERN, '[[#Two#^abc]]');
    expect(result.typ).not.toContain('#link(');
    expect(result.warnings.map((x) => x.code)).toEqual(['LINK_UNRESOLVED']);
  });

  it('US-050 AC-6: empty parts are skipped and blanks around parts are ignored', () => {
    expect(link(LANTERN, '[x](#Two##Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    expect(link(LANTERN, '[x](#Two%20#%20Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
    // A part of blanks only is empty, too.
    expect(link(LANTERN, '[x](#Two#%20#Intro)')).toMatchObject({
      typ: '#link(<h-intro-2>)[x]',
      warnings: none,
    });
  });
});

describe('US-050 AC-7 composed: a path link wherever a link may stand', () => {
  const contains = (md: string) => {
    const result = blocks(`${LANTERN}\n\n${md}`);
    expect(result.typ, md).toContain('#link(<h-intro-2>)[x]');
    expect(
      result.warnings.filter((x) => x.code.startsWith('LINK_')),
      md,
    ).toEqual(none);
  };

  it('US-050 AC-7: in a heading, a quote, a callout, a list item, a table cell and a footnote', () => {
    contains('## See [x](#Two#Intro)');
    contains('> See [x](#Two#Intro)');
    contains('> [!note] N\n> See [x](#Two#Intro)');
    contains('- See [x](#Two#Intro)');
    contains('| a |\n| --- |\n| [x](#Two#Intro) |');
    contains('Text.[^1]\n\n[^1]: See [x](#Two#Intro)');
    contains('**[x](#Two#Intro)**');
  });

  it('US-050 AC-7: with page references on, the reference names the found heading', async () => {
    const {typ} = await run(`${LANTERN}\n\nSee [x](#Two#Intro).`, {
      settings: {
        ...SETTINGS,
        // Page references need folios, as in tests/unit/us-018-page-refs.test.ts.
        pageFurniture: {
          folios: true,
          runningHeader: false,
          runningHeaderLevel: 2,
        },
        linkPageNumbers: true,
        linkPageLevel: 3,
        linkPageWord: 'p.',
      } as ConvertSettings,
    });
    expect(typ).toContain('#link(<h-intro-2>)[x]#page-ref(<h-intro-2>)');
  });

  it('US-050 AC-7: a hidden part heading (US-026 AC-2) is a parent', async () => {
    const book =
      '# Rules\n\n## Printer\n\nBody.\n\n# Colophon\n\n## Printer\n\nPrinted in 2026.\n\n# Back\n\nSee [x](#Colophon#Printer).';
    const {typ, warnings} = await run(book, {settings: SETTINGS});
    expect(typ).toContain('#link(<h-printer-2>)[x]');
    expect(warnings.map((x) => x.code)).not.toContain('LINK_UNRESOLVED');
  });

  it('US-050 AC-7: a glossary term (US-017) is a parent', async () => {
    const note =
      '# Glossary\n\n## Moss\n\nA plant.\n\n### Note\n\nGreen.\n\n# Rules\n\n## Note\n\nSee [x](#Moss#Note).';
    const {typ} = await run(note, {
      settings: {
        ...SETTINGS,
        headingRules: {Glossary: 'glossary'},
      } as ConvertSettings,
    });
    expect(typ).toContain('#link(<h-note>)[x]');
  });

  it('US-050 AC-7: an empty heading (US-002 AC-7) is no parent: #One#Intro passes over it', () => {
    const heads =
      '# Lantern\n\n## One\n\n##\n\n### Intro\n\n## Two\n\n### Intro';
    const result = link(heads, '[x](#One#Intro)');
    expect(result.typ).toBe('#link(<h-intro>)[x]');
    expect(result.warnings.map((x) => x.code)).toEqual(['HEADING_EMPTY']);
  });
});

describe('US-050 AC-8 quoted headings and the level check', () => {
  const cases: [string, ReturnType<typeof skipped>[]][] = [
    ['# A\n\n### B', [skipped(1, 3, 3)]],
    ['# A\n\n> ### B', []],
    ['### A\n\n##### B\n\n> ### Notes\n\n##### C', [skipped(3, 5, 3)]],
    ['# A\n\n> ### B\n\n### C', [skipped(1, 3, 5)]],
    ['# A\n\n> [!note] N\n> ### B', []],
    ['# A\n\n- ### B', [skipped(1, 3, 3)]],
    ['# A\n\n- > ### B', []],
  ];

  for (const [md, expected] of cases) {
    it(`US-050 AC-8: ${JSON.stringify(md)} warns ${expected.length === 0 ? 'nothing' : expected.map((x) => x.message).join(', ')}`, () => {
      expect(
        blocks(md).warnings.filter((x) => x.code === 'HEADING_LEVEL_SKIPPED'),
      ).toEqual(expected);
    });
  }

  it('US-050 AC-8: a quoted heading is still written, numbered and labelled as before', () => {
    expect(blocks('# A\n\n> ### B').typ).toBe(
      '= A <h-a>\n\n#quote(block: true)[\n  === B <h-b>\n]',
    );
  });
});

describe('US-050 AC-9 docs', () => {
  const manual = (name: string) =>
    readFileSync(join(__dirname, '../../../../manual/book', name), 'utf8');

  it('US-050 AC-9: the manual describes heading paths in links', () => {
    expect(manual('markdown-support.md')).toMatch(/heading path/i);
    expect(manual('markdown-support.md')).toContain('#Two#Intro');
  });

  it('US-050 AC-9: the warnings page says quoted headings are left out of HEADING_LEVEL_SKIPPED', () => {
    const row = manual('warnings.md')
      .split('\n')
      .find((l) => l.startsWith('| `HEADING_LEVEL_SKIPPED`'));
    expect(row).toMatch(/quote|callout/i);
  });
});
