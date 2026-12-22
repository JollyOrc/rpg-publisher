// RPG Publisher US-023 (#107) AC-11, AC-12, AC-13 (parts) — one override per
// part, the replace rule, the order of two roles, the cover (test plan 22 to
// 24 and 26). The role book (support/rpgp-us-023.ts `ROLE_SOURCE`, 24 pages
// facing and single, the pages of each role pinned by the golden file and the
// control test) gets one override with a text of its own per part, and the text
// must stand on exactly the pages of the part and on no page of another
// definite role. The pages the G2 left open are decided by the owner's answers
// (2026-12-22, G2-1 to G2-4, in the story's AC-11 "Open pages") and checked in
// the last block: the blank after the glossary is `addedBlank`; the colophon,
// contents and back notes are never `chapterOpening`; the full-image page is
// `fullImagePage` only; the tail after the last entry is `entriesChapter`.
// Red until #107 is implemented (G2, 2026-12-22): `page.parts` is ignored
// today, so no override text is printed and every check fails at the text that
// is missing; the controls (named so) pass today. Invented text only
// (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  edges,
  footerBaseline,
  GLOSSARY_BLANK_SOURCE,
  HEAVY,
  headerBaseline,
  pageSize,
  PARTS,
  roleBook,
  ROLES,
  slotBook,
  snapshot,
  textsOf,
  type Part,
  type RolePages,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

type Table = 'facing' | 'single';
const TABLES: Table[] = ['facing', 'single'];
const F9 = footerBaseline(pageSize(A5).h, 25, 9);
const H9 = headerBaseline(21);

const tag = (part: string, half: 'header' | 'footer'): string =>
  `Zq${half === 'header' ? 'H' : 'F'}${part}`;
/** The YAML of one part override: both halves with a text of their own. */
const override = (part: string, indent = ''): string =>
  [
    `${indent}${part}:`,
    `${indent}  header:`,
    `${indent}    centre: [{text: "${tag(part, 'header')}"}]`,
    `${indent}  footer:`,
    `${indent}    centre: [{text: "${tag(part, 'footer')}"}]`,
  ].join('\n');
const parts = (...names: string[]): string =>
  `parts:\n${names.map((n) => override(n, '  ')).join('\n')}`;

const has = (page: PdfPage, text: string, half: 'header' | 'footer'): boolean =>
  textsOf(half === 'header' ? page.headerRuns : page.footerRuns).includes(text);

/** The page indexes of a role of a table (nulls dropped). */
const at = (t: Table, ...names: (keyof RolePages)[]): number[] =>
  names.flatMap((n) => {
    const v = ROLES[t][n];
    return Array.isArray(v) ? v : v === null ? [] : [v as number];
  });

/** Pages that carry the part's text (on) and pages that must not (off). */
const EXPECT: Record<Part, (t: Table) => {on: number[]; off: number[]}> = {
  cover: (t) => ({
    on: at(t, 'cover', 'coverBlank'),
    off: at(t, 'chapterPages', 'entryPage', 'tail', 'glossaryNext'),
  }),
  colophon: (t) => ({
    on: at(t, 'colophon'),
    off: at(
      t,
      'chapterPages',
      'contents',
      'backNotes',
      'glossaryNext',
      'entryPage',
    ),
  }),
  contents: (t) => ({
    on: at(t, 'contents'),
    off: at(t, 'colophon', 'chapterPages', 'backNotes', 'entryPage'),
  }),
  chapterOpening: (t) => ({
    on: at(
      t,
      'chapterOpening',
      'glossaryOpening',
      'pierOpening',
      'entriesOpener',
    ),
    // G2-2: the colophon, contents and back notes are never openings.
    off: at(
      t,
      'chapterPages',
      'glossaryNext',
      'entryPage',
      'entryPage2',
      'tail',
      'colophon',
      'contents',
      'backNotes',
    ),
  }),
  addedBlank: (t) => ({
    on: at(t, 'blankBeforeHarbour', 'blankBeforeGlossary', 'blankInEntries'),
    off: at(t, 'chapterPages', 'chapterOpening', 'entryPage', 'glossaryNext'),
  }),
  padding: (t) => ({
    on: at(t, 'padding'),
    off: at(t, 'backNotes', 'chapterPages', 'entryPage', 'tail'),
  }),
  glossary: (t) => ({
    on: at(t, 'glossaryOpening', 'glossaryNext'),
    off: at(t, 'pierOpening', 'placed', 'chapterPages', 'blankBeforeGlossary'),
  }),
  // G2-4: the pages after the last entry are the chapter's; G2-3: the
  // full-image page is `fullImagePage`'s alone.
  entriesChapter: (t) => ({
    on: at(
      t,
      'entriesOpener',
      'fullImageText',
      'entryPage',
      'overflow',
      'entryPage2',
      'tail',
    ),
    off: at(
      t,
      'chapterPages',
      'glossaryNext',
      'pierOpening',
      'placed',
      'fullImage',
    ),
  }),
  backNotes: (t) => ({
    on: at(t, 'backNotes'),
    off: at(t, 'padding', 'chapterPages', 'entryPage'),
  }),
  placedPicture: (t) => ({
    on: at(t, 'placed'),
    off: at(t, 'chapterPages', 'entryPage', 'pierOpening'),
  }),
  fullImagePage: (t) => ({
    on: at(t, 'fullImage'),
    off: at(t, 'fullImageText', 'entryPage', 'chapterPages'),
  }),
};

describe('US-023 AC-11, AC-12 one override per part', HEAVY, () => {
  describe.each(TABLES)('%s pages', (t) => {
    it.each([...PARTS])(
      'AC-11, AC-12: `page.parts.%s` with a text of its own in the header and in the footer: they print on exactly the pages of the part',
      async (part) => {
        const {pages} = await roleBook(parts(part), {facing: t === 'facing'});
        const {on, off} = EXPECT[part](t);
        if (part === 'addedBlank' && t === 'single') {
          // G4 follow-up (owner, 2026-12-22): without facing pages no break
          // adds a page (US-025 AC-2: every side acts as a new page), so the
          // single role book has no added blank; the override is the one of
          // "a part with no page" and prints on no page.
          expect(on, 'the single role book has no added blank').toEqual([]);
          for (const [i, page] of pages.entries())
            for (const half of ['header', 'footer'] as const)
              expect(
                has(page, tag(part, half), half),
                `${part}: page ${i + 1} does not print the ${half} text`,
              ).toBe(false);
          return;
        }
        expect(on.length, 'the table has pages for the part').toBeGreaterThan(
          0,
        );
        for (const i of on)
          for (const half of ['header', 'footer'] as const)
            expect(
              has(pages[i]!, tag(part, half), half),
              `${part}: page ${i + 1} prints its ${half} text`,
            ).toBe(true);
        for (const i of off)
          for (const half of ['header', 'footer'] as const)
            expect(
              has(pages[i]!, tag(part, half), half),
              `${part}: page ${i + 1} does not print the ${half} text`,
            ).toBe(false);
      },
    );
  });

  it('AC-12: an override of the cover prints over the picture at the baselines of a body page (header 41.67 pt, footer 568.60 pt from the top), on the cover and its blank page; a cover has no furniture of its own today', async () => {
    const {pages} = await roleBook(parts('cover'), {facing: true});
    for (const i of [ROLES.facing.cover, ROLES.facing.coverBlank]) {
      const h = pages[i]!.headerRuns.find(
        (r) => r.text.trim() === tag('cover', 'header'),
      );
      const f = pages[i]!.footerRuns.find(
        (r) => r.text.trim() === tag('cover', 'footer'),
      );
      expect(h && f, `page ${i + 1} prints both`).toBeTruthy();
      expect(Math.abs(h!.top - H9)).toBeLessThan(0.06);
      expect(Math.abs(f!.top - F9)).toBeLessThan(0.06);
    }
  });

  it('AC-12 control: `page.parts.cover: none` changes nothing (a cover has no furniture today)', async () => {
    const a = await roleBook('parts:\n  cover: none', {facing: true});
    const b = await roleBook('folios: true', {facing: true});
    expect(snapshot(a.pages)).toEqual(snapshot(b.pages));
  });

  it('AC-12: a written slot replaces that slot only: an override with only `right` keeps the global `left` and `centre`; `none` or `[]` empties a slot; `none` on a half empties it; a half not written is the global one', async () => {
    const global =
      'footer:\n  left: [{text: "GL"}]\n  centre: [{text: "GC"}]\n  right: [pageNumber]';
    const base = (extra: string) =>
      roleBook(`${global}\n${extra}`, {facing: false});
    const opening = ROLES.single.chapterOpening;
    // The folio is the one of the same book without an override (the front
    // matter is roman and the counter restarts at the first chapter).
    const control = await base('');
    const folio = (i: number): string =>
      textsOf(control.pages[i]!.footerRuns).at(-1)!;
    const only = await base(
      'parts:\n  chapterOpening:\n    footer:\n      right: [{text: "ZqR"}]',
    );
    expect(textsOf(only.pages[opening]!.footerRuns)).toEqual([
      'GL',
      'GC',
      'ZqR',
    ]);
    const cleared = await base(
      'parts:\n  chapterOpening:\n    footer:\n      right: none\n      centre: []',
    );
    expect(textsOf(cleared.pages[opening]!.footerRuns)).toEqual(['GL']);
    const half = await base('parts:\n  chapterOpening:\n    footer: none');
    expect(textsOf(half.pages[opening]!.footerRuns)).toEqual([]);
    expect(
      textsOf(half.pages[ROLES.single.chapterPages[0]!]!.footerRuns),
      'other pages keep the global footer',
    ).toEqual(['GL', 'GC', folio(ROLES.single.chapterPages[0]!)]);
    const header = await base(
      'parts:\n  chapterOpening:\n    header:\n      centre: [{text: "ZqHdr"}]',
    );
    expect(
      textsOf(header.pages[opening]!.footerRuns),
      'footer is the global one',
    ).toEqual(['GL', 'GC', folio(opening)]);
    expect(textsOf(header.pages[opening]!.headerRuns)).toEqual(['ZqHdr']);
  });

  it('AC-12 (E3): `chapterOpening` with `footer: {centre: [◆, pageNumber, ◆], right: none}` and `header: none` prints *◆ 12 ◆* centred on a chapter opening, no outer number and no marginalia; every other page is unchanged', async () => {
    const body =
      'parts:\n  chapterOpening:\n    header: none\n    footer:\n      centre: [{text: "◆"}, pageNumber, {text: "◆"}]\n      right: none';
    const now = await roleBook(body, {facing: true});
    const today = await roleBook('folios: true', {facing: true});
    const i = ROLES.facing.chapterOpening;
    // The folio of the opening in today's book (roman front matter: it is 1).
    const folio = textsOf(today.pages[i]!.footerRuns).find((t) =>
      /^\d+$/.test(t),
    )!;
    expect(textsOf(now.pages[i]!.footerRuns)).toEqual(['◆', folio, '◆']);
    expect(now.pages[i]!.headerRuns).toHaveLength(0);
    const e = edges(A5, i, true);
    const runs = now.pages[i]!.footerRuns;
    const mid = (runs[0]!.x + runs[runs.length - 1]!.x) / 2;
    expect(Math.abs(mid - e.centre)).toBeLessThan(8);
    const a = snapshot(now.pages);
    const b = snapshot(today.pages);
    for (let p = 0; p < a.length; p++) {
      if (EXPECT.chapterOpening('facing').on.includes(p)) continue;
      expect(a[p], `page ${p + 1} is unchanged`).toEqual(b[p]);
    }
  });

  it('AC-11: a part named in `page.parts` that has no page in the book changes nothing and warns nothing', async () => {
    const plain = await slotBook('folios: true', {n: 3});
    const named = await slotBook(parts('backNotes', 'glossary', 'cover'), {
      n: 3,
    });
    expect(
      named.pages.every((p) => !has(p, tag('backNotes', 'footer'), 'footer')),
    ).toBe(true);
    expect(named.result.warnings.length).toBe(plain.result.warnings.length);
    // The slot book has no cover: no page prints the cover's text, and every
    // page is the plain book's (G4 follow-up, owner 2026-12-22).
    expect(
      named.pages.some((p) => has(p, tag('cover', 'footer'), 'footer')),
    ).toBe(false);
    expect(snapshot(named.pages)).toEqual(snapshot(plain.pages));
  });
});

describe('US-023 AC-13 a page with two roles', HEAVY, () => {
  it('AC-13: the opening page of a glossary with `glossary` and `chapterOpening` overrides prints `chapterOpening`’s; the next glossary page prints `glossary`’s', async () => {
    const {pages} = await roleBook(parts('glossary', 'chapterOpening'), {
      facing: true,
    });
    expect(
      has(
        pages[ROLES.facing.glossaryOpening]!,
        tag('chapterOpening', 'footer'),
        'footer',
      ),
    ).toBe(true);
    expect(
      has(
        pages[ROLES.facing.glossaryOpening]!,
        tag('glossary', 'footer'),
        'footer',
      ),
    ).toBe(false);
    expect(
      has(
        pages[ROLES.facing.glossaryNext]!,
        tag('glossary', 'footer'),
        'footer',
      ),
    ).toBe(true);
  });

  it('AC-13: the opener of an entries chapter prints `chapterOpening`’s, the next entry page `entriesChapter`’s; a full-image page prints `fullImagePage`’s; an added blank inside the chapter prints `addedBlank`’s', async () => {
    const {pages} = await roleBook(
      parts('entriesChapter', 'chapterOpening', 'fullImagePage', 'addedBlank'),
      {facing: true},
    );
    const r = ROLES.facing;
    expect(
      has(pages[r.entriesOpener]!, tag('chapterOpening', 'footer'), 'footer'),
    ).toBe(true);
    expect(
      has(pages[r.entryPage]!, tag('entriesChapter', 'footer'), 'footer'),
    ).toBe(true);
    expect(
      has(pages[r.fullImage]!, tag('fullImagePage', 'footer'), 'footer'),
    ).toBe(true);
    expect(
      has(pages[r.blankInEntries!]!, tag('addedBlank', 'footer'), 'footer'),
    ).toBe(true);
  });

  it('AC-13: with `padding` and `backNotes` overrides a padding page prints `padding`’s; with only `backNotes` it prints the global slots, not `backNotes`’s', async () => {
    const global = 'footer:\n  right: [pageNumber]';
    for (const t of TABLES) {
      const both = await roleBook(
        `${global}\n${parts('padding', 'backNotes')}`,
        {facing: t === 'facing'},
      );
      const only = await roleBook(`${global}\n${parts('backNotes')}`, {
        facing: t === 'facing',
      });
      const control = await roleBook(global, {facing: t === 'facing'});
      for (const i of ROLES[t].padding) {
        expect(
          has(both.pages[i]!, tag('padding', 'footer'), 'footer'),
          `${t} padding ${i + 1}`,
        ).toBe(true);
        expect(has(only.pages[i]!, tag('backNotes', 'footer'), 'footer')).toBe(
          false,
        );
        // The page's folio is the one of the book without any override.
        expect(textsOf(only.pages[i]!.footerRuns)).toEqual(
          textsOf(control.pages[i]!.footerRuns),
        );
      }
      expect(
        has(
          only.pages[ROLES[t].backNotes]!,
          tag('backNotes', 'footer'),
          'footer',
        ),
      ).toBe(true);
    }
  });

  it('AC-13: the header and the footer of a page are decided separately: a `chapterOpening` override of the footer alone does not change that page’s header (the global header prints on the opening)', async () => {
    const {pages} = await roleBook(
      'header:\n  centre: [{text: "GH"}]\nparts:\n  chapterOpening:\n    footer:\n      centre: [{text: "ZqF"}]',
      {facing: true},
    );
    const page = pages[ROLES.facing.chapterOpening]!;
    const control = await roleBook('header:\n  centre: [{text: "GH"}]', {
      facing: true,
    });
    expect(textsOf(page.headerRuns)).toEqual(['GH']);
    // AC-12: a written slot replaces that slot only: `centre` is ZqF and the
    // built-in footer's right slot (folio, marginalia) stays.
    expect(textsOf(page.footerRuns)).toEqual([
      ...textsOf(control.pages[ROLES.facing.chapterOpening]!.footerRuns),
      'ZqF',
    ]);
  });

  it('AC-13: global slots reach every body page of a part with no override (added blanks, colophon, contents, padding, back notes) and not a cover, a placed picture’s page or a full-image page', async () => {
    const {pages} = await roleBook('header:\n  left: [{text: "GH"}]', {
      facing: true,
    });
    const r = ROLES.facing;
    for (const i of [
      r.blankBeforeHarbour!,
      r.colophon,
      r.contents,
      ...r.padding,
      r.backNotes,
    ])
      expect(
        has(pages[i]!, 'GH', 'header'),
        `page ${i + 1} prints the global slot`,
      ).toBe(true);
    for (const i of [r.cover, r.coverBlank, r.placed, r.fullImage])
      expect(has(pages[i]!, 'GH', 'header'), `page ${i + 1} prints none`).toBe(
        false,
      );
  });

  it('AC-11: a full-image page prints the global slots with `entries.fullImageHeader` (today’s rule), and none without', async () => {
    const without = await roleBook('header:\n  left: [{text: "GH"}]', {
      facing: true,
    });
    const withHeader = await roleBook('header:\n  left: [{text: "GH"}]', {
      facing: true,
      fullImageHeader: true,
    });
    const i = ROLES.facing.fullImage;
    expect(has(without.pages[i]!, 'GH', 'header')).toBe(false);
    expect(has(withHeader.pages[i]!, 'GH', 'header')).toBe(true);
  });

  it('AC-8, AC-13 control: the overflow page of an entry is not a part: it keeps "(continued)" inside the `runningHeader` item under a global slot', async () => {
    const {pages} = await roleBook('header:\n  centre: [runningHeader]', {
      facing: true,
    });
    expect(pages[ROLES.facing.overflow]!.header).toContain('(continued)');
  });
});

describe('US-023 AC-18 no stray roles', HEAVY, () => {
  it.each([...PARTS])(
    'AC-18: a header-only override of `%s` leaves every footer, the page numbering and the body text of the book as it was, and the override is visible',
    async (part) => {
      const over = await roleBook(
        `parts:\n  ${part}:\n    header:\n      centre: [{text: "${tag(part, 'header')}"}]`,
        {facing: true},
      );
      const today = await roleBook('folios: true', {facing: true});
      expect(
        over.pages.some((p) => has(p, tag(part, 'header'), 'header')),
        'the override is visible',
      ).toBe(true);
      const a = snapshot(over.pages);
      const b = snapshot(today.pages);
      expect(
        a.map((p) => p.fr),
        'footers',
      ).toEqual(b.map((p) => p.fr));
      expect(a.map((p) => p.footer)).toEqual(b.map((p) => p.footer));
      expect(
        a.map((p) => p.shown),
        'page labels',
      ).toEqual(b.map((p) => p.shown));
      expect(
        a.map((p) => p.body),
        'body text',
      ).toEqual(b.map((p) => p.body));
      expect(over.bookmarks).toEqual(today.bookmarks);
    },
  );
});

describe(
  'US-023 AC-11, AC-13 the open pages, decided (G2-1 to G2-4)',
  HEAVY,
  () => {
    it('G2-1: the blank page a break adds after the glossary is an `addedBlank` page: with `glossary` and `addedBlank` overrides it prints `addedBlank`’s text in both halves and not `glossary`’s; the glossary’s own page prints `glossary`’s (facing: the next chapter starts on a right-hand page)', async () => {
      const {pages} = await roleBook(parts('glossary', 'addedBlank'), {
        facing: true,
        source: GLOSSARY_BLANK_SOURCE,
      });
      const g = pages.findIndex((p) => p.text.startsWith('Glossary Terms.'));
      expect(g, 'the glossary is on a page').toBeGreaterThan(0);
      // The fixture is read where the case claims to test (SCAR-023): a blank
      // page between the glossary and the next chapter.
      expect(pages[g + 1]!.text, 'the page after the glossary is blank').toBe(
        '',
      );
      expect(
        pages[g + 2]!.text.startsWith('2 Pier'),
        'then the next chapter',
      ).toBe(true);
      for (const half of ['header', 'footer'] as const) {
        expect(
          has(pages[g]!, tag('glossary', half), half),
          `the glossary page prints its ${half}`,
        ).toBe(true);
        expect(
          has(pages[g + 1]!, tag('addedBlank', half), half),
          `the blank prints addedBlank’s ${half}`,
        ).toBe(true);
        expect(
          has(pages[g + 1]!, tag('glossary', half), half),
          `the blank does not print glossary’s ${half}`,
        ).toBe(false);
      }
    });

    it.each(TABLES)(
      'G2-2 (%s pages): a `chapterOpening` override reaches the openings of *Harbour*, the glossary, *Pier* and the entries chapter and not the colophon, the contents or the back notes, whose furniture is that of a book without it; with an override of their own they print that',
      async (t) => {
        const facing = t === 'facing';
        const r = ROLES[t];
        const only = await roleBook(parts('chapterOpening'), {facing});
        for (const i of at(
          t,
          'chapterOpening',
          'glossaryOpening',
          'pierOpening',
          'entriesOpener',
        ))
          expect(
            has(only.pages[i]!, tag('chapterOpening', 'footer'), 'footer'),
            `page ${i + 1} is an opening`,
          ).toBe(true);
        const today = await roleBook('folios: true', {facing});
        for (const i of [r.colophon, r.contents, r.backNotes])
          for (const half of ['header', 'footer'] as const) {
            expect(
              has(only.pages[i]!, tag('chapterOpening', half), half),
              `page ${i + 1} does not print the opening’s ${half}`,
            ).toBe(false);
            expect(
              snapshot([only.pages[i]!])[0]![half === 'header' ? 'hr' : 'fr'],
              `page ${i + 1} keeps today’s ${half}`,
            ).toEqual(
              snapshot([today.pages[i]!])[0]![half === 'header' ? 'hr' : 'fr'],
            );
          }
        const own = await roleBook(
          parts('chapterOpening', 'colophon', 'contents', 'backNotes'),
          {facing},
        );
        for (const [i, name] of [
          [r.colophon, 'colophon'],
          [r.contents, 'contents'],
          [r.backNotes, 'backNotes'],
        ] as const) {
          expect(has(own.pages[i]!, tag(name, 'footer'), 'footer'), name).toBe(
            true,
          );
          expect(
            has(own.pages[i]!, tag('chapterOpening', 'footer'), 'footer'),
            `${name}: not the opening’s`,
          ).toBe(false);
        }
      },
    );

    it.each([false, true])(
      'G2-3 (entries.fullImageHeader %s): a creature’s full-image page is `fullImagePage` only: with only `entriesChapter` overridden it prints none of its text and has today’s furniture (none, or the built-in one with the header option); the entry pages print it',
      async (fullImageHeader) => {
        const {pages} = await roleBook(parts('entriesChapter'), {
          facing: true,
          fullImageHeader,
        });
        const today = await roleBook('folios: true', {
          facing: true,
          fullImageHeader,
        });
        const r = ROLES.facing;
        expect(
          has(pages[r.entryPage]!, tag('entriesChapter', 'footer'), 'footer'),
          'the override is in effect on an entry page',
        ).toBe(true);
        for (const half of ['header', 'footer'] as const) {
          expect(
            has(pages[r.fullImage]!, tag('entriesChapter', half), half),
            `the full-image page does not print entriesChapter’s ${half}`,
          ).toBe(false);
          expect(
            snapshot([pages[r.fullImage]!])[0]![
              half === 'header' ? 'hr' : 'fr'
            ],
            `and keeps today’s ${half}`,
          ).toEqual(
            snapshot([today.pages[r.fullImage]!])[0]![
              half === 'header' ? 'hr' : 'fr'
            ],
          );
        }
      },
    );

    it.each(TABLES)(
      'G2-4 (%s pages): the page after the last entry is an `entriesChapter` page, not a `chapterOpening` one: it prints `entriesChapter`’s text in both halves, and a `chapterOpening` override alone leaves it as it is',
      async (t) => {
        const facing = t === 'facing';
        const tail = ROLES[t].tail;
        const both = await roleBook(parts('entriesChapter', 'chapterOpening'), {
          facing,
        });
        for (const half of ['header', 'footer'] as const) {
          expect(
            has(both.pages[tail]!, tag('entriesChapter', half), half),
            `the tail prints entriesChapter’s ${half}`,
          ).toBe(true);
          expect(
            has(both.pages[tail]!, tag('chapterOpening', half), half),
            `and not chapterOpening’s ${half}`,
          ).toBe(false);
        }
        const opening = await roleBook(parts('chapterOpening'), {facing});
        const today = await roleBook('folios: true', {facing});
        expect(
          has(
            opening.pages[ROLES[t].entriesOpener]!,
            tag('chapterOpening', 'footer'),
            'footer',
          ),
          'the override is in effect on the opener',
        ).toBe(true);
        expect(snapshot([opening.pages[tail]!])).toEqual(
          snapshot([today.pages[tail]!]),
        );
      },
    );
  },
);

describe(
  'US-023 AC-4, AC-12 a page number only in a part override counts (G3, SCAR-002)',
  HEAVY,
  () => {
    it('AC-4, AC-12: with `page.folios: false` and no page number item anywhere else, `pageNumber` in the footers of the colophon, the contents and a chapter opening counts as page numbers on: roman numerals in the roman front matter (iii, iv) and the chapter restarting at 1', async () => {
      const body = `folios: false
parts:
  colophon:
    footer:
      right: [pageNumber]
  contents:
    footer:
      right: [pageNumber]
  chapterOpening:
    footer:
      right: [pageNumber]`;
      for (const facing of [true, false]) {
        const {pages} = await roleBook(body, {facing});
        const t = facing ? 'facing' : 'single';
        const r = ROLES[t];
        expect(textsOf(pages[r.colophon]!.footerRuns), `${t} colophon`).toEqual(
          ['iii'],
        );
        expect(textsOf(pages[r.contents]!.footerRuns), `${t} contents`).toEqual(
          ['iv'],
        );
        expect(
          textsOf(pages[r.chapterOpening]!.footerRuns),
          `${t} the first chapter restarts at 1`,
        ).toEqual(['1']);
      }
    });
  },
);
