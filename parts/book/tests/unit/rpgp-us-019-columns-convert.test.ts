// RPG Publisher US-019 (#48, ticket #69) AC-11, D8 — a placed picture in a
// `%% columns %%` section as `convert` writes it: the section is cut at the
// picture (the stretch above closes, the `#o2t-place(…)` call stands outside
// every stretch, the next stretch opens after it). Added at #69; the PDF
// examples of the story are in rpgp-us-019-place-pdf.test.ts and
// rpgp-us-019-columns-pdf.test.ts. The cases the story does not settle are
// marked "chosen" and listed in docs/technical/tests.md ("#69 coded").
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md.
import {describe, expect, it} from 'vitest';
import {
  convert,
  type ConvertResult,
  type ConvertSettings,
} from '../../src/core/convert';
import {DEFAULT_COVER} from '../../src/core/cover';
import {A5_PRINT, FakeIndex, NOTE_PATH, SETTINGS} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {png} from '../support/images';

const NAMES = ['harbour', 'chart', 'plate'];
const FILES = [NOTE_PATH, ...NAMES.map((n) => `Sample/assets/${n}.png`)];

interface Opts {
  entries?: boolean;
  kinds?: Record<string, unknown>;
}

const convertWith = (
  source: string,
  opts: Opts = {},
): Promise<ConvertResult> => {
  const index = new FakeIndex(FILES);
  for (const name of NAMES) {
    index.images.set(`Sample/assets/${name}.png`, png(300, 200));
  }
  const settings = {
    ...SETTINGS,
    page: A5_PRINT,
    cover: DEFAULT_COVER,
    images: {minScale: 70, ...(opts.kinds ? {kinds: opts.kinds} : {})},
    ...(opts.entries === true ? {entries: ENTRIES} : {}),
  } as unknown as ConvertSettings;
  return convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings,
    assets: index,
  });
};

/** A plain stretch, from its call to its end record and closing bracket. */
const STRETCH = /^#o2t-columns\([^\n]*\n[\s\S]*?<o2t-columns-end>\]\n\]/gm;

/**
 * The marked section of the note, read back: its stretches and placed calls
 * in order (`C`, `P:bleed`, `P:page`), the number of stretches that hold a
 * placed call (must be 0), and the words of the stretches.
 */
function outline(typ: string): {
  seq: string[];
  inside: number;
  words: string[];
  ids: number[];
} {
  const tail = typ.slice(typ.indexOf('Shoals <h-shoals>'));
  const stretches = [...tail.matchAll(STRETCH)].map((m) => m[0]);
  const flat = tail.replace(STRETCH, '@C');
  return {
    seq: [...flat.matchAll(/@C|#o2t-place\("(bleed|page)"/g)].map((m) =>
      m[1] ? `P:${m[1]}` : 'C',
    ),
    inside: stretches.filter((s) => s.includes('o2t-place')).length,
    words: stretches
      .join('\n')
      .replace(/#o2t-columns\([^\n]*\n/g, '')
      .replace(/#context \[#metadata\([^\n]*\n/g, '')
      .split(/\s+/)
      .filter((w) => w !== '' && w !== ']'),
    ids: [...tail.matchAll(/^#o2t-columns\(line: \d+, id: (\d+)/gm)].map((m) =>
      Number(m[1]),
    ),
  };
}

const SECTION = (...blocks: string[]): string =>
  ['# Harbour', '', '## Shoals %% columns %%', '', blocks.join('\n\n')].join(
    '\n',
  );

describe('RPG Publisher US-019 AC-11 (#69) a placed picture cuts a column section', () => {
  for (const piece of ['bleed', 'page']) {
    it(`AC-11: an own \`${piece}\` between two paragraphs: a stretch, the picture, a stretch; the picture in no stretch`, async () => {
      const {typ} = await convertWith(
        SECTION('One.', `![[harbour.png|${piece}]]`, 'Two.'),
      );
      const o = outline(typ);
      expect(o.seq).toEqual(['C', `P:${piece}`, 'C']);
      expect(o.inside).toBe(0);
      expect(o.words).toEqual(['One.', 'Two.']);
      expect(o.ids).toEqual([0, 1]);
    });
  }

  it('AC-11: the placement of a region, and of a kind, cuts the section alike', async () => {
    const own = await convertWith(
      SECTION('One.', '![[harbour.png|bleed]]', 'Two.'),
    );
    const region = await convertWith(
      SECTION(
        'One.',
        '%% images bleed %%',
        '![[harbour.png]]',
        '%% /images %%',
        'Two.',
      ),
    );
    const kind = await convertWith(
      SECTION('One.', '![[harbour.png|kind plate]]', 'Two.'),
      {kinds: {plate: {place: 'bleed'}}},
    );
    for (const {typ} of [own, region, kind]) {
      const o = outline(typ);
      expect(o.seq).toEqual(['C', 'P:bleed', 'C']);
      expect(o.inside).toBe(0);
      expect(o.words).toEqual(['One.', 'Two.']);
    }
  });

  it('AC-11: a picture before the first or after the last paragraph of the section leaves no empty stretch', async () => {
    const {typ} = await convertWith(
      SECTION('![[harbour.png|bleed]]', 'One.', '![[chart.png|page]]'),
    );
    const o = outline(typ);
    expect(o.seq).toEqual(['P:bleed', 'C', 'P:page']);
    expect(o.words).toEqual(['One.']);
  });

  it('AC-11 (chosen): a section of nothing but a picture writes the picture and no stretch', async () => {
    const {typ} = await convertWith(SECTION('![[harbour.png|bleed]]'));
    expect(outline(typ).seq).toEqual(['P:bleed']);
  });

  it('AC-11 (chosen): two pictures in a row cut once between them: stretch, bleed, page, stretch', async () => {
    const {typ} = await convertWith(
      SECTION('One.', '![[harbour.png|bleed]]', '![[chart.png|page]]', 'Two.'),
    );
    expect(outline(typ).seq).toEqual(['C', 'P:bleed', 'P:page', 'C']);
  });

  it('AC-11 (chosen): a paragraph with text on both sides of its pictures stays in the columns: every word once, in order, no stretch holds a call', async () => {
    const {typ} = await convertWith(
      SECTION(
        'One.',
        'Before ![[harbour.png|bleed]] between ![[chart.png|page|Cap]] after.',
        'Two.',
      ),
    );
    const o = outline(typ);
    expect(o.seq).toEqual(['C', 'P:bleed', 'C', 'P:page', 'C']);
    expect(o.inside).toBe(0);
    expect(o.words).toEqual(['One.', 'Before', 'between', 'after.', 'Two.']);
    expect(o.ids).toEqual([0, 1, 2]);
    // The calls are the unplaced-section's calls: path, line, caption.
    expect(typ).toContain(
      '#o2t-place("page", "assets/chart.png", line: 7, caption: [Cap])',
    );
  });

  it('AC-11: a table, then a picture: the stretch with the table closes before the picture', async () => {
    const table = '| A | B |\n|---|---|\n| 1 | 2 |';
    const {typ} = await convertWith(
      SECTION('One.', table, '![[harbour.png|bleed]]', 'Two.'),
    );
    const tail = typ.slice(typ.indexOf('Shoals <h-shoals>'));
    const place = tail.indexOf('#o2t-place(');
    const first = tail.indexOf('#o2t-columns(');
    const second = tail.indexOf('#o2t-columns(', first + 1);
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(place);
    expect(place).toBeGreaterThan(first);
    // Nothing of the first stretch is after the call, and the call is not in it.
    expect(tail.slice(first, place)).not.toContain('Two.');
    expect(tail.slice(first, place)).toContain('<o2t-columns-end>');
    expect(tail.slice(place, second)).not.toContain('<o2t-columns-end>');
  });

  it('AC-11: an entry in the section: the picture after it cuts the stretch that follows the entry', async () => {
    const {typ} = await convertWith(
      SECTION(
        'One.',
        entry('### Fen Hare', ['might: 4', 'wits: 2', 'speed: 5']),
        '### Shore',
        'Two.',
        '![[harbour.png|bleed]]',
        'Three.',
      ),
      {entries: true},
    );
    const o = outline(typ);
    expect(o.inside).toBe(0);
    expect(o.seq.filter((s) => s === 'P:bleed')).toHaveLength(1);
    expect(o.seq.at(-1)).toBe('C');
    expect(o.seq[o.seq.indexOf('P:bleed') - 1]).toBe('C');
    expect(o.words).toEqual(expect.arrayContaining(['One.', 'Two.', 'Three.']));
  });

  it('AC-11: two sections, each with a picture: every stretch has its own id, the second is cut independently', async () => {
    const src = [
      '# Harbour',
      '',
      '## Shoals %% columns %%',
      '',
      'One.',
      '',
      '![[harbour.png|bleed]]',
      '',
      'Two.',
      '',
      '## Tides %% columns %%',
      '',
      'Three.',
      '',
      '![[chart.png|page]]',
      '',
      'Four.',
    ].join('\n');
    const {typ} = await convertWith(src);
    const ids = [...typ.matchAll(/^#o2t-columns\(line: \d+, id: (\d+)/gm)].map(
      (m) => Number(m[1]),
    );
    expect(ids).toEqual([0, 1, 2, 3]);
    expect(
      [...typ.matchAll(/#o2t-place\("(bleed|page)"/g)].map((m) => m[1]),
    ).toEqual(['bleed', 'page']);
  });
});

describe('RPG Publisher US-019 AC-11 (#69) a picture that is not placed does not cut the section', () => {
  const YAML = ['might: 4', 'wits: 2', 'speed: 5'];

  it('AC-11: a picture in a callout, a quote or a list item of the section: one stretch, set as an unplaced picture, IMAGE_PLACE_IGNORED once', async () => {
    const contexts: [string, (r: string) => string][] = [
      ['callout', (r) => `> [!note] Tide table\n> Text.\n>\n> ${r}`],
      ['quote', (r) => `> Quoted.\n>\n> ${r}`],
      ['list item', (r) => `- First.\n- ${r}`],
    ];
    for (const [where, make] of contexts) {
      const src = SECTION('One.', make('![[harbour.png|bleed]]'), 'Two.');
      const plain = SECTION('One.', make('![[harbour.png]]'), 'Two.');
      const {typ, warnings} = await convertWith(src);
      const today = await convertWith(plain);
      expect(outline(typ).seq, where).toEqual(['C']);
      expect(typ, where).toBe(today.typ);
      expect(
        warnings.filter((w) => w.code === 'IMAGE_PLACE_IGNORED'),
        where,
      ).toHaveLength(1);
    }
  });

  it('AC-11: a picture in a creature entry of the section does not cut it, in its own place: the entry is the interruption', async () => {
    const src = SECTION(
      'One.',
      entry('### Fen Hare', YAML, ['![[harbour.png|bleed]]']),
      'Two.',
    );
    const plain = SECTION(
      'One.',
      entry('### Fen Hare', YAML, ['![[harbour.png]]']),
      'Two.',
    );
    const {typ} = await convertWith(src, {entries: true});
    const today = await convertWith(plain, {entries: true});
    expect(typ).toBe(today.typ);
    expect(typ).not.toContain('o2t-place');
  });

  it('AC-11: a placement dropped in a kept passage inside the section: KEEP_BREAK_DROPPED, one stretch, the output of an unplaced picture', async () => {
    const keep = (r: string) =>
      `%% keep %%\n\nKept text.\n\n${r}\n\n%% /keep %%`;
    const src = SECTION('One.', keep('![[harbour.png|bleed]]'), 'Two.');
    const plain = SECTION('One.', keep('![[harbour.png]]'), 'Two.');
    const {typ, warnings} = await convertWith(src);
    const today = await convertWith(plain);
    expect(outline(typ).seq).toEqual(['C']);
    expect(typ).toBe(today.typ);
    expect(
      warnings.filter((w) => w.code === 'KEEP_BREAK_DROPPED'),
    ).toHaveLength(1);
  });

  it('AC-11: the same with a kind: the dropped placement of a kind does not cut the section', async () => {
    const src = SECTION(
      'One.',
      '%% keep %%\n\nKept text.\n\n![[harbour.png|kind plate]]\n\n%% /keep %%',
      'Two.',
    );
    const {typ} = await convertWith(src, {kinds: {plate: {place: 'bleed'}}});
    expect(outline(typ).seq).toEqual(['C']);
    expect(typ).not.toContain('o2t-place');
  });

  it('AC-11: a missing file is not placed and does not cut the section: ASSET_MISSING only, no helper', async () => {
    const {typ, warnings} = await convertWith(
      SECTION('One.', '![[nowhere.png|bleed]]', 'Two.'),
    );
    expect(outline(typ).seq).toEqual(['C']);
    expect(typ).not.toContain('o2t-place');
    expect(typ).toContain('Missing image: nowhere.png');
    expect(warnings.map((w) => w.code)).toEqual(['ASSET_MISSING']);
  });

  it('AC-11 (SCAR-039): the balance reader reads records by label: a placed call carries none of the column labels, and every stretch ends with exactly one end record', async () => {
    const {typ} = await convertWith(
      SECTION(
        'One.',
        '![[harbour.png|bleed]]',
        'Two.',
        '![[chart.png|page]]',
        'Three.',
      ),
    );
    for (const call of typ.match(/#o2t-place\("[^\n]*/g) ?? []) {
      expect(call).not.toContain('o2t-columns');
    }
    const o = outline(typ);
    expect(o.seq).toEqual(['C', 'P:bleed', 'C', 'P:page', 'C']);
    expect(typ.match(/<o2t-columns-end>/g)).toHaveLength(3);
    // Only the stretches write balance records (in the helper, by key).
    expect(typ.match(/^#o2t-columns\(line: \d+, id: \d+/gm)).toHaveLength(3);
  });

  it('AC-11 (guard): a section without a placed picture has no placed call and one stretch', async () => {
    const {typ} = await convertWith(
      SECTION('One.', '![[harbour.png]]', 'Two.'),
    );
    expect(typ).not.toContain('#o2t-place(');
    expect(typ.match(/^#o2t-columns\(/gm)).toHaveLength(1);
  });
});
