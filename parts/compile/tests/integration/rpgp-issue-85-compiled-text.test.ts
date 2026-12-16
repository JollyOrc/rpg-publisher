/**
 * Tests for Compile US-1.4 AC-2 and AC-8, US-1.2, US-2.1 and US-8.5 AC-6
 * (RPG Publisher #85): text that is already compiled is not searched for
 * embeds again. An example of a markdown embed shown in code stays as written
 * when the note holding it is embedded with `![[…]]`, at every depth; so does
 * an embed that a chapter declaration leaves as written. Both embed syntaxes
 * of a line are read once, left to right. Synthetic notes only (SCAR-035).
 * The first test is the ticket's own example with its exact notes (SCAR-023).
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {
  CompileResult,
  CompilerOptions,
} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const compile = (
  files: Files,
  normaliseHeadings: boolean,
  options: Partial<CompilerOptions> = {},
  start = 'Book.md',
): CompileResult =>
  new InMemoryVaultCompiler(files, {normaliseHeadings, ...options}).compile(
    start,
  );

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

/** What Obsidian's resolver answers: the file of that name, found anywhere. */
const OBSIDIAN_LIKE = (files: Files): CompilerOptions['resolve'] => {
  return (raw: string) => {
    const name = decodeURIComponent(raw.split('#')[0]).trim();
    const found = Object.keys(files).find(
      (path) =>
        path === name ||
        path === `${name}.md` ||
        path.endsWith(`/${name}`) ||
        path.endsWith(`/${name}.md`),
    );
    return found ?? null;
  };
};

const NOTE = '# Note\n\nSECRET.\n';
const BASE: Files = {'Note.md': NOTE, 'pic.png': 'x'};

describe('#85 the ticket example, exactly', () => {
  const files = {
    'Book.md': '# B\n\n![[A]]\n',
    'A.md': '# A\n\n```\n![x](Note.md)\n```\n',
    'Note.md': '# Note\n\nSECRET.\n',
  };
  for (const normalise of [true, false]) {
    it(`the code block of A holds ![x](Note.md), normalise ${normalise}`, () => {
      const r = compile(files, normalise);
      assert.equal(r.content, '# B\n\n## A\n```\n![x](Note.md)\n```\n');
      assert.deepEqual(r.warnings, []);
      assert.deepEqual(r.warningDetails, []);
      assert.equal(r.stats.filesProcessed, 2);
      assert.equal(r.stats.assetsCopied, 0);
    });
  }
});

/** The written examples (AC-2): the first three were replaced at depth. */
const EXAMPLES: [string, string][] = [
  ['markdown note', '![x](Note.md)'],
  ['markdown section', '![x](Note.md#Note)'],
  ['markdown picture', '![x](pic.png)'],
  ['wiki note', '![[Note]]'],
  ['wiki picture', '![[pic.png]]'],
  ['wiki link', '[[Note]]'],
];

const WRAPS: [string, (text: string) => string][] = [
  ['backtick fence', (t) => '```\n' + t + '\n```'],
  ['tilde fence', (t) => '~~~\n' + t + '\n~~~'],
  ['longer fence', (t) => '````md\n' + t + '\n````'],
  ['inline code', (t) => 'Write `' + t + '` so.'],
  ['double backticks', (t) => 'Write ``' + t + '`` so.'],
];

type Form = 'wiki' | 'markdown' | 'mixed';
const embed = (name: string, form: Form, level: number): string =>
  form === 'wiki' || (form === 'mixed' && level % 2 === 0)
    ? `![[${name}]]`
    : `![${name}](${name}.md)`;

/** Book embeds M1, M2, … and the last note, `A`, holds `body`. */
function chain(body: string, depth: number, form: Form): Files {
  const names = ['Book', ...['M1', 'M2'].slice(0, depth - 1), 'A'];
  const files: Files = {...BASE};
  names.forEach((name, i) => {
    files[`${name}.md`] =
      i === names.length - 1
        ? `# ${name}\n\n${body}\n`
        : `# ${name}\n\n${embed(names[i + 1], form, i)}\n`;
  });
  return files;
}

describe('#85 code is printed as written at every depth', () => {
  for (const normalise of [true, false]) {
    for (const [wrapName, wrap] of WRAPS) {
      for (const [exampleName, example] of EXAMPLES) {
        const body = wrap(example);
        // The starting note itself (guard: this always held), then one to
        // three levels deep, by wiki embeds, markdown embeds and a mix.
        it(`${exampleName} in a ${wrapName}, in the starting note, normalise ${normalise}`, () => {
          const r = compile(
            {...BASE, 'Book.md': `# Book\n\n${body}\n`},
            normalise,
          );
          assert.ok(r.content.includes(body), r.content);
          assert.deepEqual(messages(r), []);
          assert.equal(r.stats.assetsCopied, 0);
        });
        for (const depth of [1, 2, 3]) {
          for (const form of ['wiki', 'markdown', 'mixed'] as const) {
            if (depth === 1 && form === 'mixed') continue;
            it(`${exampleName} in a ${wrapName}, ${depth} deep by ${form} embeds, normalise ${normalise}`, () => {
              const r = compile(chain(body, depth, form), normalise);
              assert.ok(r.content.includes(body), r.content);
              assert.ok(!r.content.includes('SECRET'), r.content);
              assert.deepEqual(messages(r), []);
              assert.equal(r.stats.assetsCopied, 0);
              assert.equal(r.stats.missingReferences, 0);
              // Book and the notes of the chain only: Note.md is not read.
              assert.equal(r.stats.filesProcessed, 1 + depth);
            });
          }
        }
      }
    }
  }

  it('with the lookup of Obsidian (SCAR-045): the ticket example', () => {
    const files = chain('```\n![x](Note.md)\n```', 2, 'wiki');
    const r = compile(files, true, {resolve: OBSIDIAN_LIKE(files)});
    assert.ok(r.content.includes('```\n![x](Note.md)\n```'), r.content);
    assert.ok(!r.content.includes('SECRET'), r.content);
    assert.deepEqual(messages(r), []);
  });
});

describe('#85 every way a note holding code is embedded', () => {
  const FENCE = '```\n![x](Note.md)\n![x](pic.png)\n```';
  const INLINE = 'Write `![x](Note.md)` so.';
  for (const normalise of [true, false]) {
    const cases: [string, string, Files][] = [
      [
        'wiki section embed',
        '![[A#A]]',
        {'A.md': `# A\n\nProse.\n\n${FENCE}\n\n## B\n\nOther.\n`},
      ],
      [
        'markdown section embed',
        '![x](A.md#A)',
        {'A.md': `# A\n\nProse.\n\n${FENCE}\n\n## B\n\nOther.\n`},
      ],
      [
        'section of a section holder',
        '![[A#B]]',
        {'A.md': `# A\n\nProse.\n\n## B\n\n${FENCE}\n`},
      ],
      [
        'quoted wiki embed',
        '> ![[A]]',
        {'A.md': `# A\n\nProse.\n\n${FENCE}\n`},
      ],
      [
        'quoted markdown embed',
        '> ![x](A.md)',
        {'A.md': `# A\n\nProse.\n\n${FENCE}\n`},
      ],
      [
        'quoted section embed',
        '> ![[A#A]]',
        {'A.md': `# A\n\nProse.\n\n${FENCE}\n`},
      ],
      [
        'sentence embed, wiki',
        'See ![[A]] here.',
        {'A.md': `# A\n\n${INLINE}\n`},
      ],
      [
        'sentence embed, markdown',
        'See ![x](A.md) here.',
        {'A.md': `# A\n\n${INLINE}\n`},
      ],
      [
        'wrapper, wiki',
        '![[W]]',
        {'W.md': '# W\n\n![[A]]\n', 'A.md': `# A\n\n${FENCE}\n`},
      ],
      [
        'wrapper, markdown',
        '![x](W.md)',
        {'W.md': '# W\n\n![a](A.md)\n', 'A.md': `# A\n\n${FENCE}\n`},
      ],
      [
        'wrapper of a section',
        '![[W]]',
        {'W.md': '# W\n\n![[A#A]]\n', 'A.md': `# A\n\n${FENCE}\n`},
      ],
      [
        'quoted wrapper',
        '> ![[W]]',
        {'W.md': '# W\n\n![[A]]\n', 'A.md': `# A\n\n${FENCE}\n`},
      ],
      [
        'ToC list item',
        '- [[A]]\n- [[B2]]',
        {'A.md': `# A\n\n${FENCE}\n`, 'B2.md': '# B2\n\nSecond.\n'},
      ],
      [
        'markdown ToC list item',
        '- [a](A.md)\n- [b](B2.md)',
        {'A.md': `# A\n\n${FENCE}\n`, 'B2.md': '# B2\n\nSecond.\n'},
      ],
    ];
    for (const [name, line, more] of cases) {
      it(`${name}, normalise ${normalise}`, () => {
        const r = compile(
          {...BASE, 'Book.md': `# Book\n\n${line}\n`, ...more},
          normalise,
        );
        assert.ok(!r.content.includes('SECRET'), r.content);
        assert.deepEqual(messages(r), []);
        assert.equal(r.stats.assetsCopied, 0);
        // The code of the holder as written (quoted: after `> `).
        const sentence = name.startsWith('sentence');
        const code = FENCE.split('\n');
        const expected = sentence
          ? '`![x](Note.md)`'
          : name.startsWith('quoted')
            ? code.map((l) => `> ${l}`).join('\n')
            : code.join('\n');
        assert.ok(r.content.includes(expected), r.content);
      });
    }

    it(`a note held twice, code in both places, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# Book\n\n![[A]]\n\n![x](A.md#A)\n',
          'A.md': `# A\n\n${FENCE}\n`,
        },
        normalise,
      );
      assert.equal(r.content.split('![x](Note.md)').length - 1, 2, r.content);
      assert.ok(!r.content.includes('SECRET'), r.content);
    });
  }
});

describe('#85 guards: real embeds outside code still expand at every depth', () => {
  for (const normalise of [true, false]) {
    for (const depth of [1, 2, 3]) {
      for (const form of ['wiki', 'markdown', 'mixed'] as const) {
        if (depth === 1 && form === 'mixed') continue;
        it(`a markdown note embed and a picture next to code, ${depth} deep by ${form}, normalise ${normalise}`, () => {
          const body =
            '```\n![x](Note.md)\n```\n\n![x](Note.md)\n\n![p](pic.png)\n\n![[pic.png]]';
          const r = compile(chain(body, depth, form), normalise);
          // The code block as written, the note once, the picture linked.
          assert.ok(r.content.includes('```\n![x](Note.md)\n```'), r.content);
          assert.equal(r.content.split('SECRET.').length - 1, 1, r.content);
          assert.ok(r.content.includes('![p](assets/pic.png)'), r.content);
          assert.ok(r.content.includes('![](assets/pic.png)'), r.content);
          assert.equal(r.stats.assetsCopied, 1);
          assert.equal(r.stats.assetsDeduplicated, 1);
          assert.deepEqual(messages(r), []);
          assert.equal(r.stats.filesProcessed, 2 + depth);
        });
      }
    }

    it(`a section embed by markdown form three deep, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# Book\n\n![[M1]]\n\n![x](Note.md#Note)\n',
          'M1.md': '# M1\n\n![x](M2.md#M2)\n',
          'M2.md': '# M2\n\n```\n![x](Note.md)\n```\n',
        },
        normalise,
      );
      assert.ok(r.content.includes('```\n![x](Note.md)\n```'), r.content);
      assert.equal(r.content.split('SECRET.').length - 1, 1, r.content);
      assert.deepEqual(messages(r), []);
    });

    it(`a missing markdown embed deep inside is reported once, at its own note, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# Book\n\n![[M1]]\n',
          'M1.md': '# M1\n\n![[M2]]\n',
          'M2.md': '# M2\n\n![x](Gone.md)\n\n![y](gone.png)\n',
        },
        normalise,
      );
      assert.deepEqual(
        r.warningDetails.map((w) => [w.message, w.link, w.file, w.line]),
        [
          ['Missing asset', 'Gone.md', 'M2.md', 3],
          ['Missing asset', 'gone.png', 'M2.md', 5],
        ],
      );
      assert.equal(r.stats.missingReferences, 2);
    });

    it(`a web picture and a picture with a title keep as before, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# Book\n\n![[A]]\n',
          'A.md':
            '# A\n\n![w](https://example.com/a.png)\n\n![t](pic.png "Cap")\n',
        },
        normalise,
      );
      assert.ok(r.content.includes('![w](https://example.com/a.png)'));
      assert.ok(r.content.includes('![t](assets/pic.png "Cap")'), r.content);
    });
  }
});

describe('#85 a chapter declaration or property keeps its embed, at every depth (the "To check" question)', () => {
  const DECL = '%% chapter-marginalia: See ![x](Rel.md) %%';
  const REL: Files = {
    'Rel.md': '# Rel\n\nROOT REL.\n',
    'sub/Rel.md': '# Rel\n\nSUB REL.\n',
  };
  for (const normalise of [true, false]) {
    it(`a declaration with a note embed, the note embedded by wiki, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...REL,
          'Book.md': '# B\n\n![[C]]\n',
          'sub/C.md': `# C\n\n${DECL}\n\nText.\n`,
        },
        normalise,
      );
      assert.ok(r.content.includes(DECL), r.content);
      assert.ok(!r.content.includes('REL.'), r.content);
      assert.deepEqual(messages(r), []);
      assert.equal(r.stats.filesProcessed, 2);
    });

    it(`the same note direct and embedded give the same declaration line, normalise ${normalise}`, () => {
      const files = {
        ...REL,
        'Book.md': '# B\n\n![[C]]\n',
        'sub/C.md': `# C\n\n${DECL}\n\nText.\n`,
      };
      const direct = compile(files, normalise, {}, 'sub/C.md');
      const embedded = compile(files, normalise);
      assert.ok(direct.content.includes(DECL));
      assert.ok(embedded.content.includes(DECL));
      assert.deepEqual(messages(direct), messages(embedded));
    });

    for (const depth of [1, 2, 3]) {
      it(`a declaration, ${depth} deep, a missing note: no warning, as direct, normalise ${normalise}`, () => {
        const body = '%% chapter-marginalia: See ![x](Gone.md) %%\n\nText.';
        const r = compile(chain(body, depth, 'wiki'), normalise);
        assert.ok(r.content.includes('See ![x](Gone.md) %%'), r.content);
        assert.deepEqual(messages(r), []);
        assert.equal(r.stats.missingReferences, 0);
      });
    }

    it(`an ambiguous name in a declaration: no warning, normalise ${normalise}`, () => {
      const r = compile(
        {
          'a/Rel.md': '# A\n',
          'b/Rel.md': '# B\n',
          'sub/C.md': `# C\n\n${DECL}\n`,
          'Book.md': '# B\n\n![[C]]\n',
        },
        normalise,
      );
      assert.ok(r.content.includes(DECL), r.content);
      assert.deepEqual(messages(r), []);
    });

    it(`the HTML form of a declaration, normalise ${normalise}`, () => {
      const decl = '<!-- chapter-marginalia: See ![x](Rel.md) -->';
      const r = compile(
        {
          ...REL,
          'Book.md': '# B\n\n![[C]]\n',
          'sub/C.md': `# C\n\n${decl}\n`,
        },
        normalise,
      );
      assert.ok(r.content.includes(decl), r.content);
      assert.deepEqual(messages(r), []);
    });

    it(`a declaration's picture is still compiled, a web address and a note stay, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# B\n\n![[C]]\n',
          'C.md':
            '# C\n\n%% chapter-marginalia: ![a](pic.png) ![b](https://e.com/b.png) ![c](Note.md) %%\n',
        },
        normalise,
      );
      assert.ok(
        r.content.includes(
          '%% chapter-marginalia: ![a](assets/pic.png) ![b](https://e.com/b.png) ![c](Note.md) %%',
        ),
        r.content,
      );
      assert.equal(r.stats.assetsCopied, 1);
      assert.deepEqual(messages(r), []);
    });

    it(`the property chapter-marginalia with a note embed, embedded by wiki, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md': '# B\n\n![[C]]\n',
          'C.md':
            '---\nchapter-marginalia: "See ![x](Note.md)"\n---\n# C\n\nText.\n',
        },
        normalise,
      );
      assert.ok(r.content.includes('See ![x](Note.md)'), r.content);
      assert.ok(!r.content.includes('SECRET'), r.content);
      assert.deepEqual(messages(r), []);
    });

    it(`a quoted wiki embed of a note with a declaration, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...REL,
          'Book.md': '# B\n\n> ![[C]]\n',
          'sub/C.md': `# C\n\n${DECL}\n\nText.\n`,
        },
        normalise,
      );
      assert.ok(r.content.includes(`> ${DECL}`), r.content);
      assert.ok(!r.content.includes('REL.'), r.content);
    });
  }
});

describe('#85 embeds of both syntaxes on one line are read from left to right', () => {
  const ONE = (a: string, b: string): Files => ({
    ...BASE,
    'one/dup.png': 'x',
    'two/dup.png': 'x',
    'pic2.png': 'y',
    'Entry.md': '---\nvigour: 3\n---\n# Entry\n\nBody.\n',
    'Book.md': `# Book\n\n${a} ${b}\n`,
  });
  for (const normalise of [true, false]) {
    it(`a note by markdown, then by wiki: both are carried out once each, normalise ${normalise}`, () => {
      const r = compile(ONE('![x](Note.md)', '![[Note]]'), normalise);
      assert.equal(r.content.split('SECRET.').length - 1, 2, r.content);
      assert.deepEqual(messages(r), []);
    });

    it(`two pictures of one name: the first written is registered first, markdown first, normalise ${normalise}`, () => {
      const r = compile(
        ONE('![x](one/dup.png)', '![[two/dup.png]]'),
        normalise,
      );
      assert.ok(
        r.content.includes('![x](assets/dup.png) ![](assets/dup_1.png)'),
        r.content,
      );
    });

    it(`two pictures of one name: wiki first, normalise ${normalise}`, () => {
      const r = compile(
        ONE('![[one/dup.png]]', '![x](two/dup.png)'),
        normalise,
      );
      assert.ok(
        r.content.includes('![](assets/dup.png) ![x](assets/dup_1.png)'),
        r.content,
      );
    });

    it(`an entry embedded twice on a line: the entry stands first, the repeat after it, normalise ${normalise}`, () => {
      const r = compile(ONE('![x](Entry.md)', '![[Entry]]'), normalise, {
        entryMarkerKeys: ['vigour'],
      });
      const entry = r.content.indexOf('vigour: 3');
      const repeat = r.content.indexOf('<!-- repeat of "Entry" omitted -->');
      assert.ok(entry !== -1 && repeat !== -1 && entry < repeat, r.content);
      assert.deepEqual(
        r.warningDetails.map((w) => [w.message, w.link]),
        [['Duplicate entry omitted', '![x](Entry.md) ![[Entry]]']],
      );
    });

    it(`two problems on one line are reported in the order written, normalise ${normalise}`, () => {
      const r = compile(ONE('![x](Gone.png)', '![[Gone2]]'), normalise);
      assert.deepEqual(
        r.warningDetails.map((w) => [w.message, w.link]),
        [
          ['Missing asset', 'Gone.png'],
          ['Missing include', 'Gone2'],
        ],
      );
      const wikiFirst = compile(ONE('![[Gone2]]', '![x](Gone.png)'), normalise);
      assert.deepEqual(
        wikiFirst.warningDetails.map((w) => [w.message, w.link]),
        [
          ['Missing include', 'Gone2'],
          ['Missing asset', 'Gone.png'],
        ],
      );
    });

    it(`a line with code, a real embed of each form and a link, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...BASE,
          'Book.md':
            '# Book\n\n`![x](Note.md)` ![p](pic.png) [[Note]] `![[Note]]` ![[pic2.png]] ![n](Note.md)\n',
          'pic2.png': 'y',
        },
        normalise,
      );
      assert.ok(r.content.includes('`![x](Note.md)` ![p](assets/pic.png)'));
      assert.ok(r.content.includes('`![[Note]]` ![](assets/pic2.png)'));
      assert.equal(r.content.split('SECRET.').length - 1, 1, r.content);
    });

    it(`an embed form inside the other's text is not read twice, normalise ${normalise}`, () => {
      // A wiki picture inside a markdown alt text: the wiki embed is read,
      // its picture is not read again, and the rest stays text.
      const a = compile(ONE('![a ![[pic.png]] b](Note.md)', ''), normalise);
      assert.ok(
        a.content.includes('![a ![](assets/pic.png) b](Note.md)'),
        a.content,
      );
      assert.equal(a.stats.assetsCopied, 1);
      assert.deepEqual(messages(a), []);
      // A markdown embed inside a wiki alias: only the markdown embed is one.
      const b = compile(ONE('![[pic.png|![x](Note.md)]]', ''), normalise);
      assert.equal(b.content.split('SECRET.').length - 1, 1, b.content);
      assert.equal(b.stats.assetsCopied, 0);
    });
  }
});

describe("#85 what the compiler wrote itself is not read again; the author's own assets/ path is", () => {
  const MAP = '```text-mapper\n0101 grass\n```';
  const OWN: Files = {'assets/own.png': 'x', 'assets/sub/deep.png': 'y'};
  for (const normalise of [true, false]) {
    it(`a map picture is left as it is, also deep and with another asset folder, normalise ${normalise}`, () => {
      for (const assetFolder of ['assets', 'media']) {
        const files = {'Book.md': '# B\n\n![[A]]\n', 'A.md': `# A\n\n${MAP}\n`};
        const r = compile(files, normalise, {assetFolder});
        assert.match(
          r.content,
          new RegExp(
            `!\\[[^\\]]*\\]\\(${assetFolder}/textmapper/[^)]+\\.png\\)`,
          ),
        );
        assert.deepEqual(messages(r), []);
        assert.equal(r.stats.missingReferences, 0);
      }
    });

    it(`the author's own assets/ path is resolved and copied like the wiki embed, normalise ${normalise}`, () => {
      const md = compile(
        {...OWN, 'Book.md': '# B\n\n![x](assets/own.png)\n'},
        normalise,
      );
      const wiki = compile(
        {...OWN, 'Book.md': '# B\n\n![[assets/own.png]]\n'},
        normalise,
      );
      assert.ok(md.content.includes('![x](assets/own.png)'), md.content);
      assert.equal(md.stats.assetsCopied, 1);
      assert.equal(wiki.stats.assetsCopied, 1);
      assert.deepEqual(messages(md), []);
    });

    it(`./assets/ and a deeper folder, embedded, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...OWN,
          'Book.md': '# B\n\n![[A]]\n',
          'A.md':
            '# A\n\n![x](./assets/own.png)\n\n![y](assets/sub/deep.png)\n',
        },
        normalise,
      );
      assert.ok(r.content.includes('![x](assets/own.png)'), r.content);
      assert.ok(r.content.includes('![y](assets/deep.png)'), r.content);
      assert.equal(r.stats.assetsCopied, 2);
    });

    it(`an author's assets/ path that is missing is reported, normalise ${normalise}`, () => {
      const r = compile(
        {'Book.md': '# B\n\n![x](assets/none.png)\n'},
        normalise,
      );
      assert.deepEqual(
        r.warningDetails.map((w) => [w.message, w.link, w.file, w.line]),
        [['Missing asset', 'assets/none.png', 'Book.md', 3]],
      );
    });

    it(`a map and an own picture in one note, normalise ${normalise}`, () => {
      const r = compile(
        {
          ...OWN,
          'Book.md': `# B\n\n${MAP}\n\n![x](assets/own.png)\n`,
        },
        normalise,
      );
      assert.equal(r.stats.assetsCopied, 1);
      assert.deepEqual(messages(r), []);
    });
  }
});

describe('#85 the name of a map picture shown in code is no map (US-1.4 AC-2, found in the class search)', () => {
  const REF = '![x](assets/textmapper/abc12345_2cb44a0b.png)';
  const CODE = `\`\`\`\n${REF}\n\`\`\`\n\nWrite \`${REF}\` so.\n\n~~~\n${REF}\n~~~`;
  const MAP = '```text-mapper\n0101 grass\n```';
  const renderer = (calls: string[]) => ({
    isAvailable: () => true,
    render: (code: string) => {
      calls.push(code);
      return Promise.resolve();
    },
  });
  for (const normalise of [true, false]) {
    for (const depth of [0, 1, 2]) {
      for (const available of [true, false]) {
        it(`${depth} deep, renderer ${available ? 'available' : 'missing'}: not drawn, counted or reported, normalise ${normalise}`, async () => {
          const files =
            depth === 0
              ? {'Book.md': `# B\n\n${CODE}\n`}
              : chain(CODE, depth, 'wiki');
          const calls: string[] = [];
          const r = await new InMemoryVaultCompiler(files, {
            normaliseHeadings: normalise,
            renderer: available ? renderer(calls) : undefined,
          }).compileAsync('Book.md');
          assert.equal(r.content.split(REF).length - 1, 3, r.content);
          assert.deepEqual(messages(r), []);
          assert.deepEqual(calls, []);
          assert.equal(r.stats.mapsRendered, 0);
          assert.equal(r.stats.mapsDeduplicated, 0);
        });
      }
    }

    it(`guard: a real map beside the example is still drawn once, normalise ${normalise}`, async () => {
      const calls: string[] = [];
      const r = await new InMemoryVaultCompiler(
        {
          'Book.md': '# B\n\n![[A]]\n',
          'A.md': `# A\n\n${MAP}\n\n${CODE}\n`,
        },
        {normaliseHeadings: normalise, renderer: renderer(calls)},
      ).compileAsync('Book.md');
      assert.deepEqual(calls, ['0101 grass']);
      assert.equal(r.stats.mapsRendered, 1);
      assert.equal(r.content.split(REF).length - 1, 3, r.content);
      assert.deepEqual(messages(r), []);
    });
  }
});
