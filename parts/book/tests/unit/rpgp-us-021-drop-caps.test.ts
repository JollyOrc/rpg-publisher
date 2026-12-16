// RPG Publisher US-021 (#49, #79) AC-5, AC-7 — which paragraphs are written
// as a drop-cap opening, and the Typst that is written.
// Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
import {describe, expect, it} from 'vitest';
import type {ConvertSettings} from '../../src/core/convert';
import {PLUGIN_NAMES} from '../../src/core/template/plugin-names';
import {SETTINGS, run} from '../support/convert';
import {DETAILS_E, details} from '../support/details';

const TEXT =
  'The harbour bell rings as the watch comes down to the sea and on.';
const typst = async (
  source: string,
  levels: readonly number[] | null,
  more: Partial<ConvertSettings> = {},
) =>
  run(source, {
    settings: {
      ...SETTINGS,
      ...more,
      ...(levels === null ? {} : {decoration: {dropCaps: {levels}}}),
    },
  });
const calls = (typ: string): string[] =>
  typ.split('\n').filter((line) => line.includes('#o2t-drop-cap('));

describe('RPG Publisher US-021 AC-5 the openings', () => {
  it('AC-5: the paragraph after a chosen heading is a call with the letter apart', async () => {
    const {typ, warnings} = await typst(
      `# Harbour\n\n${TEXT}\n\n${TEXT}\n\n## Pier\n\n${TEXT}`,
      [1],
    );
    expect(calls(typ)).toEqual([
      `#o2t-drop-cap(113mm, "T")[he harbour${TEXT.slice(11)}]`,
    ]);
    expect(typ.match(/#let o2t-drop-cap\(/g)).toHaveLength(1);
    expect(warnings).toEqual([]);
    expect(PLUGIN_NAMES).toContain('o2t-drop-cap');
    expect(PLUGIN_NAMES).toContain('o2t-cap-atoms');
  });

  it.each([
    ['an image', '![](assets/map.png)'],
    ['an image in the text', 'The ![](assets/map.png) harbour bell rings.'],
    ['a list', `- ${TEXT}`],
    ['a numbered list', `1. ${TEXT}`],
    ['a callout', `> [!note] Tide\n> ${TEXT}`],
    ['a quote', `> ${TEXT}`],
    ['a table', '| The | Sea |\n| --- | --- |\n| A | B |'],
    ['code', '```\nThe harbour\n```'],
    ['a rule', `---\n\n${TEXT}`],
    ['a link', `[The harbour](https://example.org) bell rings.`],
    ['an internal link', `[[#Harbour|The harbour]] bell rings.`],
    ['emphasis', `*The harbour* bell rings.`],
    ['bold', `**The harbour** bell rings.`],
    ['inline code', '`The` harbour bell rings.'],
    ['a quotation mark', `"${TEXT}"`],
    ['a typographic quotation mark', `„${TEXT}“`],
    ['a number', `12 bells ring as the watch comes down.`],
    ['a small letter', `the harbour bell rings.`],
    ['a letter of a script without capitals', `港の鐘が鳴る。`],
    ['a line break of its own', `The harbour  \nbell rings.`],
    ['a line break as a tag', 'The harbour<br>bell rings.'],
    ['a line break in bold', 'The **harbour  \nbell** rings.'],
    ['a picture in bold', 'The **harbour ![](assets/map.png)** rings.'],
    ['a deeper heading', `## Pier\n\n${TEXT}`],
  ])(
    'AC-5: an opening with %s is written as without the setting',
    async (_, text) => {
      const source = `# Harbour\n\n${text}\n\n${TEXT}`;
      const plain = await typst(source, null);
      const {typ, warnings} = await typst(source, [1]);
      expect(typ).toBe(plain.typ);
      expect(warnings).toEqual(plain.warnings);
    },
  );

  it('AC-5: a comment or a footnote definition between them does not count', async () => {
    for (const between of ['%% a note %%', '<!-- a note -->', '[^1]: Note.']) {
      const {typ} = await typst(`# Harbour\n\n${between}\n\n${TEXT}[^1]`, [1]);
      expect(calls(typ), between).toHaveLength(1);
    }
  });

  it('AC-5: a picture inside a footnote does not stand in the opening', async () => {
    const {typ} = await typst(
      '# Harbour\n\nThe harbour^[See ![](assets/map.png)] bell rings.',
      [1],
    );
    expect(typ).toContain('#o2t-drop-cap(113mm, "T")[he harbour#footnote[');
  });

  it('AC-5: what is printed between heading and text takes the cap away', async () => {
    const picture = await typst(
      `# Harbour ![](assets/map.png)\n\n${TEXT}`,
      [1],
    );
    expect(calls(picture.typ)).toEqual([]);
    const rows = '```o2t-encounter\nrows:\n  - name: Gull\n```';
    const encounter = await typst(`# Harbour\n\n${rows}\n\n${TEXT}`, [1]);
    expect(encounter.typ).toContain('#o2t-encounter(');
    expect(calls(encounter.typ)).toEqual([]);
    const row = await typst(
      details('# Harbour', ['pace: slow'], ['', TEXT]),
      [1],
      {
        details: DETAILS_E,
      } as unknown as Partial<ConvertSettings>,
    );
    expect(row.typ).toContain('#o2t-details(');
    expect(calls(row.typ)).toEqual([]);
    // An empty heading is not printed at all.
    expect(calls((await typst(`#\n\n${TEXT}`, [1])).typ)).toEqual([]);
  });

  it('AC-5: an initial written with a combining accent stays whole', async () => {
    const {typ} = await typst(`# Harbour\n\nÉtienne keeps watch.`, [1]);
    expect(calls(typ)[0]).toContain('"É")[tienne keeps watch.]');
  });

  it('AC-5: text after the letter is escaped as at the start of a line', async () => {
    const {typ} = await typst(`# Harbour\n\nA - bell rings.`, [1]);
    expect(calls(typ)[0]).toContain('"A")[ \\- bell rings.]');
  });

  it('AC-5: in a column section the call has the width of a column', async () => {
    const {typ} = await typst(
      `# Harbour\n\n## Pier %% columns %%\n\n${TEXT}\n\n# Wall\n\n${TEXT}`,
      [1, 2],
    );
    expect(calls(typ).map((line) => /\(([\d.]+mm)/.exec(line)?.[1])).toEqual([
      '54mm',
      '113mm',
    ]);
  });

  it('AC-5: hidden headings, glossary terms and creature entries have none', async () => {
    const ordinary = async (
      source: string,
      more: Partial<ConvertSettings> = {},
    ) => {
      const levels = [1, 2, 3];
      const plain = await typst(source, null, more);
      expect(calls(plain.typ)).toEqual([]);
      return calls((await typst(source, levels, more)).typ);
    };
    expect(
      await ordinary(`# Imprint\n\n${TEXT}\n\n# Harbour\n\n- Item`, {
        headingRules: {Imprint: 'colophon'},
      } as unknown as Partial<ConvertSettings>),
    ).toEqual([]);
    expect(
      await ordinary(
        `# Glossary\n\n## Bell\n\n${TEXT}\n\n### Sound\n\n${TEXT}`,
        {
          headingRules: {Glossary: 'glossary'},
        } as unknown as Partial<ConvertSettings>,
      ),
    ).toEqual([]);
    expect(
      await ordinary(
        `# Beasts\n\n- Item\n\n## Gull\n\n\`\`\`o2t-entry\nhp: 4\n\`\`\`\n\n${TEXT}\n\n### Habits\n\n${TEXT}`,
      ),
    ).toEqual([]);
  });

  it('AC-7: without an opening to decorate the Typst is that of a plain book', async () => {
    const source = `# Harbour\n\n${TEXT}`;
    const plain = await typst(source, null);
    expect(plain.typ).not.toContain('o2t-drop-cap');
    expect((await typst(source, [2])).typ).toBe(plain.typ);
  });

  it('AC-5: the line map still names the source lines', async () => {
    const source = `# Harbour\n\n${TEXT}\n\n${TEXT}`;
    const plain = await typst(source, null);
    const {typ, lineMap} = await typst(source, [1]);
    expect(lineMap.map((entry) => entry.sourceLine)).toEqual(
      plain.lineMap.map((entry) => entry.sourceLine),
    );
    const entry = lineMap.find(({sourceLine}) => sourceLine === 3)!;
    expect(typ.split('\n')[entry.typLine - 1]).toContain('#o2t-drop-cap(');
  });
});
