// RPG Publisher US-022 (#90) AC-5 to AC-8, Book side: the
// `o2t-glossary-entries` block as `convert` reads it. Compile writes the block
// at the end of the compiled note, one JSON object per line (`term`, `file`,
// `text`); its reader is Book (SCAR-039, SCAR-040). The same notes through
// Compile are in tests/integration/us-022-book-matter.test.ts. Source of
// truth: docs/user-stories/US-022-book-matter-from-notes.md (repo root). Not
// the Book part's own US-022 (SCAR-011).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import type {Warning} from '../../src/core/emit';
import {SETTINGS, run} from '../support/convert';

const convertWith = (source: string, rules?: Record<string, string>) =>
  run(source, {
    settings: {
      ...SETTINGS,
      ...(rules === undefined ? {} : {headingRules: rules}),
    } as unknown as ConvertSettings,
  });

interface Item {
  term: string;
  file?: string;
  text: string;
  notes?: unknown;
}
const block = (...items: Item[]): string =>
  `\`\`\`o2t-glossary-entries\n${items
    .map((i) => JSON.stringify({file: `${i.term}.md`, ...i}))
    .join('\n')}\n\`\`\`\n`;
const GLOSSARY = '# Book\n\n## Rules\n\nBody.\n\n## Glossary\n\n';
const terms = (typ: string): string[] =>
  [...typ.matchAll(/#glossary-term\[([^\]]+)\] <h-/g)].map((m) => m[1]!);
const codes = (warnings: readonly Warning[], prefix: string): string[] =>
  warnings.filter((w) => w.code.startsWith(prefix)).map((w) => w.code);

describe('RPG Publisher US-022 AC-7 the entries block (Book side)', () => {
  it('AC-7: the block is never printed and its entries are terms in the first glossary section, sorted with the hand-written ones', async () => {
    const source = `${GLOSSARY}### Tidal Basin\n\nThe pool.\n\n### Anchor\n\nHeld.\n\n${block({term: 'Gambit', text: 'A move.'}, {term: 'Éclat', text: 'Flair.'})}`;
    const {typ, warnings} = await convertWith(source);
    expect(terms(typ)).toEqual(['Anchor', 'Éclat', 'Gambit', 'Tidal Basin']);
    expect(typ).not.toContain('o2t-glossary-entries');
    expect(typ).not.toContain('"term"');
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(warnings).toEqual([]);
  });

  it('AC-7 control: without entries the hand-written order is kept', async () => {
    const {typ} = await convertWith(
      `${GLOSSARY}### Tidal Basin\n\nThe pool.\n\n### Anchor\n\nHeld.\n`,
    );
    expect(terms(typ)).toEqual(['Tidal Basin', 'Anchor']);
  });

  it('AC-7: when every entry is a duplicate nothing is added and the hand-written order is kept', async () => {
    const source = `${GLOSSARY}### Tidal Basin\n\nThe pool.\n\n### Anchor\n\nHeld.\n\n${block({term: 'anchor', file: 'anchor.md', text: 'Again.'})}`;
    const {typ, warnings} = await convertWith(source);
    expect(terms(typ)).toEqual(['Tidal Basin', 'Anchor']);
    expect(
      warnings
        .filter((w) => w.code === 'GLOSSARY_TERM_DUPLICATE')
        .map((w) => w.message),
    ).toEqual([
      'The glossary already has the term "Anchor"; "anchor.md" not added',
    ]);
  });

  it('AC-7: the entries go to the first glossary section, also one that holds only an intro: no HEADING_RULE_NO_TERMS, its heading unnumbered (AC-4)', async () => {
    const source = `# Book\n\n## Lexicon\n\nIntro only.\n\n## Glossary\n\n### Anchor\n\nHeld.\n\n${block({term: 'Gambit', text: 'A move.'}, {term: 'Éclat', text: 'Flair.'})}`;
    const {typ, warnings} = await convertWith(source, {Lexicon: 'glossary'});
    expect(terms(typ)).toEqual(['Éclat', 'Gambit', 'Anchor']);
    expect(codes(warnings, 'HEADING_RULE')).toEqual([]);
    expect(codes(warnings, 'GLOSSARY_')).toEqual([]);
    expect(typ).toMatch(/#heading\(level: 2, numbering: none\)\[Lexicon\]/);
  });

  it('AC-7: a glossary section with no terms and no entries still gives HEADING_RULE_NO_TERMS, numbered as today', async () => {
    const {typ, warnings} = await convertWith(
      '# Book\n\n## Glossary\n\nIntro only.\n',
    );
    expect(codes(warnings, 'HEADING_RULE')).toEqual(['HEADING_RULE_NO_TERMS']);
    expect(typ).not.toContain('numbering: none');
  });

  it('AC-7: no glossary section gives GLOSSARY_NO_SECTION once, with the count, and prints nothing', async () => {
    const {typ, warnings} = await convertWith(
      `# Book\n\n## Rules\n\nBody.\n\n${block({term: 'Gambit', text: 'A move.'}, {term: 'Éclat', text: 'Flair.'})}`,
    );
    expect(typ).not.toContain('glossary-term');
    expect(typ).not.toContain('A move.');
    expect(
      warnings
        .filter((w) => w.code === 'GLOSSARY_NO_SECTION')
        .map((w) => w.message),
    ).toEqual([
      '2 glossary entries found but the book has no glossary section; add a note with book-part: glossary',
    ]);
  });

  it('AC-7: one entry and no glossary section: the message says "1 glossary entry"', async () => {
    const {warnings} = await convertWith(
      `# Book\n\n## Rules\n\nBody.\n\n${block({term: 'Gambit', text: 'A move.'})}`,
    );
    expect(
      warnings
        .filter((w) => w.code === 'GLOSSARY_NO_SECTION')
        .map((w) => w.message),
    ).toEqual([
      '1 glossary entry found but the book has no glossary section; add a note with book-part: glossary',
    ]);
  });

  it('AC-7: a section inside a later heading of the same level is not part of the first: the blocks after the section stay after it', async () => {
    const source = `${GLOSSARY}### Zed\n\nLast.\n\n## Tides\n\nTides text.\n\n${block({term: 'Gambit', text: 'A move.'})}`;
    const {typ} = await convertWith(source);
    expect(terms(typ)).toEqual(['Gambit', 'Zed']);
    expect(typ.indexOf('Tides text.')).toBeGreaterThan(typ.indexOf('Last.'));
  });

  it('AC-7: an entry text is inline Markdown: bold and a link to a heading resolve', async () => {
    const source = `${GLOSSARY}### Anchor\n\nHeld.\n\n${block({term: 'Gambit', text: 'A **move**; see [Anchor](#Anchor).'})}`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).toMatch(
      /#glossary-term\[Gambit\] <h-gambit> A \*move\*; see #link\(<h-anchor>\)\[Anchor\];\./,
    );
    expect(codes(warnings, 'LINK_')).toEqual([]);
  });

  it('AC-8 (SCAR-011): an entry whose anchor equals a heading of the book gets a label of its own', async () => {
    const source = `${GLOSSARY}### Anchor\n\nHeld.\n\n## Gambit\n\nBody.\n\n${block({term: 'Gambit', text: 'A move.'})}`;
    const {typ} = await convertWith(source);
    const labels = [...typ.matchAll(/\s<(h-[a-z0-9-]+)>/g)].map((m) => m[1]);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain('h-gambit');
    expect(labels).toContain('h-gambit-2');
  });

  it('AC-7: a line that is no entry warns at its line and is dropped; the others stay', async () => {
    const source = `${GLOSSARY}### Anchor\n\nHeld.\n\n\`\`\`o2t-glossary-entries\nnot json\n{"term":"","file":"x.md","text":"t"}\n{"term":"Gambit","file":"Gambit.md","text":"A move."}\n\`\`\`\n`;
    const {typ, warnings} = await convertWith(source);
    expect(terms(typ)).toEqual(['Anchor', 'Gambit']);
    const bad = warnings.filter((w) => w.code === 'GLOSSARY_ENTRY_INVALID');
    expect(bad.map((w) => w.line)).toEqual([
      source.split('\n').indexOf('not json') + 1,
      source.split('\n').indexOf('{"term":"","file":"x.md","text":"t"}') + 1,
    ]);
  });

  it('AC-7 (SCAR-041): a block inside a quote is not read: it prints as code and adds nothing', async () => {
    const quoted = block({term: 'Gambit', text: 'A move.'})
      .split('\n')
      .map((l) => `> ${l}`)
      .join('\n');
    const {typ} = await convertWith(
      `${GLOSSARY}### Anchor\n\nHeld.\n\n${quoted}\n`,
    );
    expect(terms(typ)).toEqual(['Anchor']);
  });

  it('AC-7: a glossary in a keep region (a keep marker on its heading) holds the entries, in their sorted place', async () => {
    const source = `# Book\n\n## Glossary %% keep %%\n\n### Zed\n\nLast.\n\n## Tides\n\nTides text.\n\n${block({term: 'Gambit', text: 'A move.'})}`;
    const {typ} = await convertWith(source);
    expect(terms(typ)).toEqual(['Gambit', 'Zed']);
    expect(typ.indexOf('Tides text.')).toBeGreaterThan(typ.indexOf('Last.'));
  });

  it('AC-5: a direct export with no block is unchanged: a hand-written glossary keeps its order', async () => {
    const {typ, warnings} = await convertWith(
      `${GLOSSARY}### Zed\n\nLast.\n\n### Anchor\n\nHeld.\n`,
    );
    expect(terms(typ)).toEqual(['Zed', 'Anchor']);
    expect(codes(warnings, 'GLOSSARY_')).toEqual([]);
  });
});

describe('RPG Publisher US-022 AC-5 (#93) footnotes of an entry (Book side)', () => {
  const notes = (...n: Array<[string, string]>) =>
    n.map(([label, text]) => ({label, text}));

  it('AC-5: an entry\'s call takes the definition from its notes and prints it on the glossary page; the line holds no footnote text twice', async () => {
    const source = `${GLOSSARY}${block({term: 'Gambit', text: 'A move[^1] you may make.', notes: notes(['1', 'Twice per round.'])})}`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).toContain(
      '#glossary-term[Gambit] <h-gambit> A move#footnote[Twice per round.] you may make.',
    );
    expect(codes(warnings, 'FOOTNOTE')).toEqual([]);
    expect(typ.split('Twice per round.')).toHaveLength(2);
  });

  it('AC-5 (SCAR-011): the label [^1] of an entry is not the [^1] of a chapter before it or after it, nor of another entry', async () => {
    const source = `# Book\n\n## Rules\n\nBefore.[^1]\n\n[^1]: Chapter before.\n\n## Glossary\n\n### Anchor\n\nHeld.\n\n## Tides\n\nAfter.[^1] And[^2].\n\n[^1]: Chapter after.\n\n[^2]: Second.\n\n${block({term: 'Gambit', text: 'A move[^1].', notes: notes(['1', 'Gambit note.'])}, {term: 'Éclat', text: 'Flair[^2][^1].', notes: notes(['2', 'Eclat two.'], ['1', 'Eclat one.'])})}`;
    const {typ, warnings} = await convertWith(source);
    const line = (name: string) =>
      typ.split('\n').find((l) => l.startsWith(`#glossary-term[${name}]`))!;
    expect(line('Gambit')).toContain('#footnote[Gambit note.]');
    expect(line('Éclat')).toContain(
      'Flair#footnote[Eclat two.]#footnote[Eclat one.];.',
    );
    expect(typ).toContain('Before.#footnote[Chapter before.]');
    // The second [^1] of the chapters is a second definition, as today.
    expect(codes(warnings, 'FOOTNOTE')).toEqual(['FOOTNOTE_UNUSED']);
    expect(warnings.find((w) => w.code === 'FOOTNOTE_UNUSED')?.message).toBe(
      'Footnote "1" is defined again; the later definition is not used',
    );
  });

  it('AC-5: a call whose definition is not in the notes warns as the body does, once, and never borrows a chapter\'s footnote', async () => {
    const source = `# Book\n\n## Rules\n\nBody.[^1]\n\n[^1]: Chapter.\n\n## Glossary\n\n${block({term: 'Gambit', text: 'A move[^1] and again[^1].'})}`;
    const {typ, warnings} = await convertWith(source);
    expect(
      warnings
        .filter((w) => w.code === 'FOOTNOTE_UNDEFINED')
        .map((w) => w.message),
    ).toEqual(['Footnote "1" has no definition']);
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move and again.');
    expect(typ).toContain('Body.#footnote[Chapter.]');
  });

  it('AC-5: a notes value that is no list of label and text makes the line invalid, as any bad line', async () => {
    for (const bad of [
      'x',
      [{label: '1'}],
      [{label: 'a b', text: 'Spaced.'}],
      [{label: '1', text: ' '}],
    ]) {
      const source = `${GLOSSARY}${block({term: 'Gambit', text: 'A move.', notes: bad})}`;
      const {warnings} = await convertWith(source);
      expect(codes(warnings, 'GLOSSARY_ENTRY_INVALID')).toEqual([
        'GLOSSARY_ENTRY_INVALID',
      ]);
    }
  });

  it('AC-5 control: a line with no notes key is read as before', async () => {
    const {typ, warnings} = await convertWith(
      `${GLOSSARY}${block({term: 'Gambit', text: 'A move.'})}`,
    );
    expect(typ).toContain('#glossary-term[Gambit] <h-gambit> A move.');
    expect(typ).not.toContain('#footnote');
    expect(warnings).toEqual([]);
  });
});
