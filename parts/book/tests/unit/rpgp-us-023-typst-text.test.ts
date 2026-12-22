// RPG Publisher US-023 (#107) AC-16, AC-18 (the Typst text) — what the
// emitter writes (test plan 6): the labels of the built-in's Typst are the
// golden file's (today's, `b758d8d`; SCAR-039: no label is added to a book
// that sets no new key), a part that the book does not have writes no marker,
// header and footer share one row drawing (`o2t-folio-row`, defined once,
// SCAR-017), and every character an owner can type into a `text` item reaches
// the PDF as typed (escaping: `}`, `#`, `*`, quote, backslash, `◆`, an emoji).
// Red until #107 is implemented (G2, 2026-12-22), by assertion; the controls
// (named so) pass today. Invented text only (SCAR-035); explicit time limits
// (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {compileBook, convertBook, disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {
  A5,
  chapterBook,
  geoOptions,
  HEAVY,
  labelsOf,
  LABEL_SCENARIOS,
  pageNote,
  PAGE_BREAKS,
  PICTURES,
  readGolden,
  roleBook,
  scenarioTyp,
  SCENARIOS,
  textsOf,
  withPreset,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const golden = readGolden();
const typOf = async (body: string, facing = true): Promise<string> =>
  (
    await convertBook(
      chapterBook('Watch', 4),
      withPreset(
        pageNote(body),
        geoOptions(A5, facing, {
          extra: {...PAGE_BREAKS},
          images: PICTURES,
        }),
      ),
    )
  ).typ;

describe('US-023 AC-18 the markers (SCAR-039)', HEAVY, () => {
  it.each(LABEL_SCENARIOS)(
    'AC-18 control: the labels of today’s Typst for “%s” are the golden file’s (nothing is added to a book that sets no new key)',
    async (id) => {
      const s = SCENARIOS.find((x) => x.id === id)!;
      expect(labelsOf(await scenarioTyp(s))).toEqual(golden.labels[id]);
    },
  );

  it('AC-18: a part override of a part the book does not have writes no marker of its own: the labels are today’s, while the override of a part it has is in the text', async () => {
    const base = labelsOf(await typOf('folios: true'));
    const typ = await typOf(
      [
        'parts:',
        '  backNotes:',
        '    footer:',
        '      centre: [{text: "ZqBack"}]',
        '  glossary:',
        '    footer:',
        '      centre: [{text: "ZqGloss"}]',
        '  chapterOpening:',
        '    footer:',
        '      centre: [{text: "ZqOpen"}]',
      ].join('\n'),
    );
    expect(typ, 'the part the book has is written').toContain('ZqOpen');
    expect(typ.includes('ZqBack'), 'a part the book has not is not').toBe(
      false,
    );
    expect(labelsOf(typ)).toEqual(base);
  });

  it('AC-18: in the role book (every part is there) an override of a part with a marker of its own writes it once, and the marginalia lookup’s labels `o2t-part-start`, `o2t-back-start` and `o2t-pad-start` are still written', async () => {
    const run = await roleBook(
      'parts:\n  glossary:\n    footer:\n      centre: [{text: "ZqGloss"}]',
      {facing: true},
    );
    const labels = labelsOf(run.result.typ);
    for (const l of ['<o2t-part-start>', '<o2t-back-start>', '<o2t-pad-start>'])
      expect(labels).toContain(l);
    const added = labels.filter(
      (l) =>
        !golden.labels[
          'roles facing roman=true fullImageHeader=false'
        ]!.includes(l),
    );
    expect(
      added.length,
      'a glossary marker is new: there is none today',
    ).toBeGreaterThan(0);
  });
});

describe('US-023 AC-16 one row drawing (SCAR-017)', HEAVY, () => {
  it('AC-16: `o2t-folio-row` is defined once, and both an explicit header and an explicit footer draw their rows with it', async () => {
    const typ = await typOf(
      'header:\n  left: [{text: "Lantern Coast"}]\n  right: [pageNumber]\nfooter:\n  left: [marginalia]\n  right: [pageNumber]',
    );
    expect(typ.match(/#let o2t-folio-row\b/g) ?? []).toHaveLength(1);
    const calls = typ.match(/o2t-folio-row\(/g) ?? [];
    // one definition line holds `o2t-folio-row(` once; each half calls it.
    expect(
      calls.length,
      'the definition and a call from each half',
    ).toBeGreaterThanOrEqual(3);
  });
});

describe('US-023 AC-1 text that reaches the PDF as typed', HEAVY, () => {
  const TEXTS = [
    'Tides } and {',
    'Fee #2 and #let',
    '*Lantern* _Coast_',
    'She said "Ahoy"',
    'Dock \\ Quay',
    'Harbour ◆ Watch',
    '$5 @ [Pier]',
  ];
  it.each(TEXTS)('AC-1: the text item “%s” prints exactly so', async (text) => {
    const yaml = JSON.stringify(text);
    const {pages} = await compileBook(
      chapterBook('Watch', 3),
      withPreset(
        pageNote(`footer:\n  centre: [{text: ${yaml}}]`),
        geoOptions(A5, false, {extra: {...PAGE_BREAKS}, images: PICTURES}),
      ),
    );
    expect(textsOf(pages[1]!.footerRuns).join(' ').replace(/\s+/g, ' ')).toBe(
      text.replace(/\s+/g, ' '),
    );
  });

  // G4 follow-up (2026-12-22): the PDF reader returns U+FFFD for a glyph the
  // bundled fonts do not hold, so a literal "🪶" can never be read back. The
  // oracle is the same text in a body paragraph of the same book and font: the
  // footer must print what the body prints (old: the literal text; new: the
  // reader string of the body paragraph).
  it('AC-1: the text item “Gull 🪶 Lamp” prints as the same text prints in a body paragraph of the same book and font', async () => {
    const text = 'Gull 🪶 Lamp';
    const {pages} = await compileBook(
      `${chapterBook('Watch', 3)}\n\n${text}`,
      withPreset(
        pageNote(`footer:\n  centre: [{text: ${JSON.stringify(text)}}]`),
        geoOptions(A5, false, {extra: {...PAGE_BREAKS}, images: PICTURES}),
      ),
    );
    const page = pages[2]!;
    const body = /Gull\s*(\S*)\s*Lamp/.exec(page.text);
    expect(body, 'the body paragraph is on the page').not.toBeNull();
    const foot = textsOf(page.footerRuns).join(' ').replace(/\s+/g, ' ');
    expect(foot).toBe(`Gull ${body![1]!} Lamp`);
  });
});
