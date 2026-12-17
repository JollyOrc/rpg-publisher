/**
 * Tests for RPG Publisher US-022 (#47) AC-5, AC-6, Compile side: notes with a
 * `glossary` property. Compile hands the entries to Book and Book places
 * them (AC-7, amended 2026-12-17), so what Compile writes for an entry is
 * not pinned here: only its own warnings, word for word, and which links
 * still warn. Placement, order, duplicates and the no-section warning are
 * asserted end to end on Book's output in tests/integration/us-022-book-
 * matter.test.ts. Each case runs with Normalise headings on and off
 * (SCAR-019).
 *
 * Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
 * root). Red until US-022 is implemented (G2, 2026-12-17). "control" cases
 * describe what exists today and are green now.
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;

const GAMBIT_TEXT = 'A move you may make twice per round.';
const GLOSSARY = `${FM('book-part: glossary')}# Glossary\n\nTerms of the coast.\n\n## Tidal Basin\n\nThe pool of dice.\n\n## Anchor\n\nHeld fast.\n`;
const GAMBIT = `${FM(`glossary: ${GAMBIT_TEXT}`)}# Gambit\n\nLong essay on gambits.\n`;
const ECLAT = `${FM('glossary: true')}# Éclat\n\nFlair in the face of danger.\n\nSecond paragraph of Éclat.\n`;
const RULES = '# Rules\n\nSee [[Gambit]] and [[Éclat]].\n';
const BOOK = '# Book\n\n![[Rules]]\n\n![[Glossary]]\n';

function compile(files: Files, normaliseHeadings: boolean): CompileResult {
  return new InMemoryVaultCompiler(files, {normaliseHeadings}).compile(
    'Book.md',
  );
}
const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

/** The entries of the o2t-glossary-entries block Compile writes (Book reads it). */
const entriesOf = (
  r: CompileResult,
): Array<{
  term: string;
  file: string;
  text: string;
  notes?: unknown;
}> => {
  const found = /```o2t-glossary-entries\n([\s\S]*?)\n```\n$/.exec(r.content);
  return found === null
    ? []
    : found[1]!.split('\n').map((line) => JSON.parse(line));
};

const LINK_WARNING = (target: string): string =>
  `link target '${target}' not embedded in compiled output`;

for (const normalise of [false, true]) {
  const tag = `normalise ${normalise}`;
  const base: Files = {
    'Book.md': BOOK,
    'Rules.md': RULES,
    'Glossary.md': GLOSSARY,
    'Gambit.md': GAMBIT,
    'Éclat.md': ECLAT,
  };
  const one = (props: string[], rules = '# Rules\n\nSee [[Gambit]].\n') =>
    compile(
      {
        ...base,
        'Rules.md': rules,
        'Gambit.md': `${FM(...props)}# Gambit\n\nEssay.\n`,
      },
      normalise,
    );

  describe(`RPG Publisher US-022 AC-5 the property (${tag})`, () => {
    for (const [label, lines] of [
      ['false', ['glossary: false']],
      ['an empty text', ['glossary: ""']],
    ] as Array<[string, string[]]>) {
      it(`AC-5: glossary: ${label} is no entry and gives no warning of this story`, () => {
        // As today: a link to a note that is not embedded warns.
        assert.deepEqual(messages(one(lines)), [LINK_WARNING('Gambit')]);
      });
    }

    for (const [label, line] of [
      ['a number', 'glossary: 2'],
      ['a list', 'glossary: [Gambit]'],
    ]) {
      it(`AC-5: ${label} warns in the story words at the note's first line`, () => {
        const r = one([line]);
        const w = r.warningDetails.filter((x) =>
          x.message.startsWith('The property glossary'),
        );
        assert.deepEqual(
          w.map((x) => x.message),
          [
            'The property glossary of "Gambit.md" must be text or true; not added',
          ],
        );
        assert.equal(w[0]!.file, 'Gambit.md');
        assert.equal(w[0]!.line, 4);
      });
    }

    it('AC-5: glossary: true on a note without a first paragraph warns in the story words', () => {
      const r = compile(
        {
          ...base,
          'Rules.md': '# Rules\n\nSee [[Gambit]].\n',
          'Gambit.md': `${FM('glossary: true')}# Gambit\n\n- only a list\n- of items\n`,
        },
        normalise,
      );
      const warning = r.warningDetails.find((w) =>
        w.message.startsWith('The note "Gambit.md" is marked'),
      );
      assert.equal(
        warning?.message,
        'The note "Gambit.md" is marked as a glossary entry but has no first paragraph; not added',
      );
      assert.equal(warning?.file, 'Gambit.md');
    });

    it('AC-5 control: the glossary property never reaches the output frontmatter', () => {
      const r = compile(
        {'Book.md': `${FM('glossary: x')}# Book\n\nText.\n`},
        normalise,
      );
      const front = /^---\n([\s\S]*?)\n---\n/.exec(r.content)?.[1] ?? '';
      assert.ok(!front.includes('glossary'), r.content);
    });
  });

  describe(`RPG Publisher US-022 AC-6 links to marked notes (${tag})`, () => {
    it('AC-6: a link to a marked note that is not embedded gives no link-target warning', () => {
      const r = compile(base, normalise);
      assert.deepEqual(messages(r), []);
      assert.ok(!r.content.includes("link target 'Gambit'"), r.content);
    });

    it('AC-6: a markdown link [x](Gambit.md) to a marked note gives none either', () => {
      const r = compile(
        {...base, 'Rules.md': '# Rules\n\nSee [a move](Gambit.md).\n'},
        normalise,
      );
      assert.ok(
        !messages(r).some((m) => m.includes('link target')),
        messages(r).join('\n'),
      );
    });

    it('AC-6: a marked note that is neither embedded nor linked gives no warning', () => {
      const r = compile(
        {...base, 'Rules.md': '# Rules\n\nNothing linked.\n'},
        normalise,
      );
      assert.deepEqual(messages(r), []);
    });

    it('AC-6 control: a link to a note without the property still warns as today', () => {
      const r = compile(
        {
          ...base,
          'Rules.md': '# Rules\n\nSee [[Plain]].\n',
          'Plain.md': '# Plain\n\nText.\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), [LINK_WARNING('Plain')]);
    });
  });
  describe(`RPG Publisher US-022 AC-5 (#93) footnotes and pictures in an entry (${tag})`, () => {
    const entryNote = (props: string, body: string): Files => ({
      ...base,
      'Rules.md': '# Rules\n\nSee [[Gambit]].\n',
      'Gambit.md': `${FM(props)}# Gambit\n\n${body}`,
    });
    const picture = (note: string): string =>
      `The glossary entry of "${note}" holds a picture; it is left out`;

    it('AC-5: a footnote the text calls travels with the entry: label and definition, in order of use', () => {
      const r = compile(
        entryNote(
          'glossary: true',
          'A move[^1] and a[^b] feint[^1].\n\n[^b]: Second, with [[Éclat]].\n\n[^1]: Twice\n    per round.\n\n[^9]: Never called.\n',
        ),
        normalise,
      );
      assert.deepEqual(messages(r).filter((m) => m.includes('link')), []);
      assert.deepEqual(entriesOf(r)[0], {
        term: 'Gambit',
        file: 'Gambit.md',
        text: 'A move[^1] and a[^b] feint[^1].',
        notes: [
          {label: '1', text: 'Twice per round.'},
          {label: 'b', text: 'Second, with [Éclat](#Éclat).'},
        ],
      });
    });

    it('AC-5: the text form takes its definitions from the note body; a call with no definition carries none', () => {
      const r = compile(
        entryNote(
          'glossary: A move[^1] and[^2] more.',
          'Essay.\n\n[^1]: Twice per round.\n',
        ),
        normalise,
      );
      assert.deepEqual(entriesOf(r)[0], {
        term: 'Gambit',
        file: 'Gambit.md',
        text: 'A move[^1] and[^2] more.',
        notes: [{label: '1', text: 'Twice per round.'}],
      });
      assert.deepEqual(messages(r), []);
    });

    it('AC-5: an inline note ^[text], a code span holding [^1] and a definition inside code are read as written', () => {
      const r = compile(
        entryNote(
          'glossary: A move^[Inline.] with `[^1]`.',
          'Essay.\n\n```\n[^1]: In code.\n```\n',
        ),
        normalise,
      );
      assert.deepEqual(entriesOf(r)[0], {
        term: 'Gambit',
        file: 'Gambit.md',
        text: 'A move^[Inline.] with `[^1]`.',
      });
    });

    for (const [form, text] of [
      ['an embed', 'A move ![[pic.png]] you may make.'],
      ['a Markdown image', 'A move ![a lamp](pic.png) you may make.'],
    ]) {
      it(`AC-5: ${form} is left out of the text, one paragraph, one warning, no asset`, () => {
        const r = compile(
          {...entryNote(`glossary: ${text}`, 'Essay.\n'), 'pic.png': 'png'},
          normalise,
        );
        assert.equal(entriesOf(r)[0]!.text, 'A move you may make.');
        assert.deepEqual(messages(r), [picture('Gambit.md')]);
        assert.equal(r.stats.assetsCopied, 0);
        assert.ok(!r.content.includes('pic.png'), r.content);
      });
    }

    it('AC-5: pictures at the ends, in the first paragraph and in a footnote text warn once for the note; the body embed of the same file still copies it', () => {
      const r = compile(
        {
          ...entryNote(
            'glossary: true',
            '![[pic.png]] A move[^1] ![[pic.png]] here ![[pic.png]].\n\n[^1]: Twice ![x](pic.png) per round.\n\n![[pic.png]]\n',
          ),
          'Rules.md': '# Rules\n\nSee [[Gambit]].\n\n![[pic.png]]\n',
          'pic.png': 'png',
        },
        normalise,
      );
      assert.deepEqual(
        messages(r).filter((m) => m.includes('picture')),
        [picture('Gambit.md')],
      );
      const [entry] = entriesOf(r);
      assert.equal(entry!.text, 'A move[^1] here.');
      assert.deepEqual(entry!.notes, [{label: '1', text: 'Twice per round.'}]);
      assert.equal(r.stats.assetsCopied, 1);
      assert.ok(r.content.includes('assets/pic.png'), r.content);
    });

    it('AC-5 control: an entry without footnotes or pictures has no notes key and no picture warning', () => {
      const r = compile(base, normalise);
      for (const line of /```o2t-glossary-entries\n([\s\S]*?)\n```\n$/
        .exec(r.content)![1]!
        .split('\n')) {
        assert.deepEqual(Object.keys(JSON.parse(line) as object), [
          'term',
          'file',
          'text',
        ]);
      }
      assert.deepEqual(messages(r), []);
    });
  });
  describe(`RPG Publisher US-022 AC-5, AC-6 the entries handed to Book (${tag})`, () => {
    it('AC-5: an entry whose text links to another marked note: the link resolves, both are entries, no loop', () => {
      const r = compile(
        {
          ...base,
          'Rules.md': '# Rules\n\nSee [[Gambit]].\n',
          'Gambit.md': `${FM('glossary: A move; see [[Éclat]] and [[Gambit]].')}# Gambit\n\nEssay.\n`,
          'Éclat.md': `${FM('glossary: Flair, the cousin of [[Gambit]].')}# Éclat\n\nEssay.\n`,
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.deepEqual(entriesOf(r), [
        {
          term: 'Gambit',
          file: 'Gambit.md',
          text: 'A move; see [Éclat](#Éclat) and [Gambit](#Gambit).',
        },
        {
          term: 'Éclat',
          file: 'Éclat.md',
          text: 'Flair, the cousin of [Gambit](#Gambit).',
        },
      ]);
    });

    it('AC-6: a marked note that is embedded and also linked is one entry; its body text is unchanged', () => {
      const r = compile(
        {
          ...base,
          'Book.md': '# Book\n\n![[Rules]]\n\n![[Gambit]]\n\n![[Glossary]]\n',
        },
        normalise,
      );
      assert.deepEqual(messages(r), []);
      assert.deepEqual(
        entriesOf(r).map((e) => e.term),
        ['Gambit', 'Éclat'],
      );
      assert.equal(r.content.split('Long essay on gambits.').length, 2);
      assert.ok(r.content.includes('See [Gambit](#Gambit)'), r.content);
    });

    it('AC-5: the term is the note name as Compile writes it: number removed, first letter a capital', () => {
      const r = compile(
        {
          ...base,
          'Rules.md': '# Rules\n\nSee [[12 tidal gambit]].\n',
          '12 tidal gambit.md': `${FM('glossary: A move.')}Essay.\n`,
        },
        normalise,
      );
      assert.deepEqual(entriesOf(r).slice(0, 1), [
        {term: 'Tidal gambit', file: '12 tidal gambit.md', text: 'A move.'},
      ]);
      assert.deepEqual(messages(r), []);
    });

    it('AC-6: [[Glossary#Gambit]] points to the entry and does not warn; an unknown term still warns', () => {
      const r = compile(
        {
          ...base,
          'Rules.md':
            '# Rules\n\nSee [[Glossary#Gambit]] and [[Glossary#Nothing]].\n',
        },
        normalise,
      );
      assert.ok(r.content.includes('See [Gambit](#Gambit)'), r.content);
      assert.deepEqual(
        entriesOf(r).map((e) => e.term),
        ['Gambit'],
      );
      assert.deepEqual(messages(r), [
        'Missing heading anchor: Glossary#Nothing',
      ]);
    });

    it('AC-6: `glossary: true` with no first paragraph still warns that the link target is not embedded (only an entry is exempt, SCAR-026)', () => {
      const r = compile(
        {
          ...base,
          'Gambit.md': `${FM('glossary: true')}# Gambit\n\n- a list\n`,
        },
        normalise,
      );
      assert.ok(
        messages(r).includes(LINK_WARNING('Gambit')),
        messages(r).join('\n'),
      );
      assert.deepEqual(
        entriesOf(r).map((e) => e.term),
        ['Éclat'],
      );
    });

    it('AC-5: glossary: true takes the first paragraph after the first heading, skipping a list and a quote; a book with no marked note has no block', () => {
      const r = compile(
        {
          ...base,
          'Gambit.md': `${FM('glossary: true')}# Gambit\n\n> a quote\n\n- a list\n\nThe real\nparagraph. ^id1\n\nLater.\n`,
        },
        normalise,
      );
      assert.equal(entriesOf(r)[0]?.text, 'The real paragraph.');
      const plain = compile({'Book.md': '# Book\n\nText.\n'}, normalise);
      assert.ok(!plain.content.includes('o2t-glossary-entries'));
    });
  });
}
