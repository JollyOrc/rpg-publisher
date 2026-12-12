// RPG Publisher US-010 AC-1: the 32 shorthand sites (`el.createEl('span', …)`
// → `el.createSpan(…)`) build the same elements as before. Every statblock,
// details row, notice and progress list below is drawn into `FakeEl` and its
// whole tree (tag, classes, attributes, text, children) is hashed; the list
// was taken from the code of 9337a97, before the first change
// (`RPG_SNAPSHOT=1` writes it; SCAR-018: taken once, then only read).
// SCAR-023: the reach table names each of the 32 sites by file and line (the
// lint run of 9337a97) with what only that site draws, so a case list that
// stops reaching a site fails here, not silently. `FakeEl.createSpan` builds
// through `createEl('span')`, so this test guards that nothing else changes;
// the shorthand itself is AC-5's lint check. Every name is invented (SCAR-035).
// Source of truth: docs/user-stories/US-010-popout-ready-views.md (repo root).
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {beforeAll, describe, expect, it} from 'vitest';
import {DETAILS_E} from '../support/details';
import {ENTRIES, FEN_HARE_YAML} from '../support/entries';
import {FakeEl} from '../support/fake-obsidian';
import {
  NO_SETTINGS,
  NO_STATS,
  createEntriesApi,
  createEntryProcessor,
} from '../../src/plugin/entries/processor';
import {
  NO_DETAILS,
  createDetailsApi,
  createDetailsProcessor,
} from '../../src/plugin/details/processor';
import {drawProgress} from '../../src/plugin/progress/draw';

const LIST = join(__dirname, '..', 'fixtures', 'rpgp-us-010-same-dom.sha256');

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10H0z" fill="#000"/></svg>';

const sha = (text: string): string =>
  createHash('sha256').update(text).digest('hex');

/** The drawn element tree as text: tag, classes, attributes, text, children. */
function tree(el: FakeEl, depth = 0): string {
  const self = [
    '  '.repeat(depth) + el.tag,
    [...el.classes].sort().join('.'),
    JSON.stringify(el.attrs),
    JSON.stringify(el.text),
  ].join(' ');
  return [self, ...el.children.map((c) => tree(c, depth + 1))].join('\n');
}

/** Statblock values with markup, one unset, one not text, marked skills. */
const MARKED_YAML = [
  'vigour: 3',
  'might: "**4**"',
  'speed: [1, 2]',
  'attacks:',
  '  - "Claw: 1d6"',
  'skills:',
  '  - "**Quick**\\nStep"',
  '  - Keen Nose',
];

function entryDeps(settings: unknown, inContainer = false) {
  return {
    settings: async () => settings,
    readIcon: async () => ICON,
    heading: () => 'Fen Hare',
    fileName: () => 'Rules',
    inContainer: () => inContainer,
  } as never;
}

function detailDeps(settings: unknown) {
  return {
    settings: async () => settings,
    readIcon: async () => ICON,
    heading: () => 'Reed Weaving',
    fileName: () => 'Rules',
    inContainer: () => false,
  } as never;
}

const WITH_ENTRIES = {entries: ENTRIES};
const WITH_DETAILS = {details: DETAILS_E};

/** Each case: its name and how it draws into a fresh element. */
const CASES: readonly (readonly [string, (el: FakeEl) => Promise<void>])[] = [
  [
    'entry/fen-hare',
    (el) =>
      createEntryProcessor(entryDeps(WITH_ENTRIES)).handler(
        FEN_HARE_YAML.join('\n') + '\n',
        el,
        {},
      ),
  ],
  [
    'entry/marked',
    (el) =>
      createEntryProcessor(entryDeps(WITH_ENTRIES)).handler(
        MARKED_YAML.join('\n') + '\n',
        el,
        {},
      ),
  ],
  [
    'entry/in-container',
    (el) =>
      createEntryProcessor(entryDeps(WITH_ENTRIES, true)).handler(
        'might: 4\n',
        el,
        {},
      ),
  ],
  [
    'api/no-settings',
    async (el) => {
      await createEntriesApi(entryDeps(null)).renderStatblock(el, {might: 4});
    },
  ],
  [
    'api/no-stats',
    async (el) => {
      await createEntriesApi(entryDeps(WITH_ENTRIES)).renderStatblock(el, {
        tags: ['beast'],
      });
    },
  ],
  [
    'details/badges',
    (el) =>
      createDetailsProcessor(detailDeps(WITH_DETAILS)).handler(
        'pace: brisk\nkind: craft\nneeds: Basket Knots\n',
        el,
        {},
      ),
  ],
  [
    'details/checks',
    (el) =>
      createDetailsProcessor(detailDeps(WITH_DETAILS)).handler(
        'pace: zippy\nneeds: "[[Rope Lore]] first"\n',
        el,
        {},
      ),
  ],
  [
    'details/api-no-group',
    async (el) => {
      await createDetailsApi(detailDeps(null)).renderDetails(el, {pace: 'slow'});
    },
  ],
  [
    'progress/warnings',
    async (el) => {
      drawProgress(
        el as never,
        {
          title: 'Export',
          heading: 'Converting',
          running: true,
          warnings: [
            {code: 'IMAGE_MISSING', message: 'Picture not found', line: 12},
            {code: 'FONT_FALLBACK', message: 'Font replaced', line: 0},
          ],
        },
        {cancel: () => undefined, close: () => undefined},
      );
    },
  ],
];

const all = (el: FakeEl): FakeEl[] => [el, ...el.descendants()];
const spans = (el: FakeEl): FakeEl[] => all(el).filter((x) => x.tag === 'span');
const under = (el: FakeEl, cls: string): FakeEl[] =>
  all(el)
    .filter((x) => x.classes.has(cls))
    .flatMap((x) => x.children.filter((c) => c.tag === 'span'));
const hasText = (els: FakeEl[], text: string): boolean =>
  els.some((x) => x.text === text);

/**
 * The 32 sites of the story (file:line at 9337a97), each with the case that
 * reaches it and what only that site draws there.
 */
const REACH: Record<string, readonly [string, (el: FakeEl) => boolean]> = {
  'details/processor.ts:83': [
    'details/badges',
    (el) => spans(el).some((x) => x.classes.has('o2t-dt-item')),
  ],
  'details/processor.ts:95': [
    'details/badges',
    (el) =>
      spans(el).some((x) => x.classes.has('o2t-dt-text') && x.text === 'Brisk'),
  ],
  'details/processor.ts:97': [
    'details/badges',
    (el) =>
      spans(el).some(
        (x) =>
          x.classes.has('o2t-dt-text') &&
          x.text === '' &&
          hasText(x.children, 'Basket Knots'),
      ),
  ],
  'details/processor.ts:103': [
    'details/checks',
    (el) =>
      under(el, 'o2t-sb-notice').some((x) =>
        x.text.startsWith('DETAIL_VALUE_UNMAPPED'),
      ),
  ],
  'details/processor.ts:191': [
    'details/api-no-group',
    (el) => hasText(under(el, 'o2t-sb-notice'), NO_DETAILS),
  ],
  'entries/processor.ts:72': [
    'entry/in-container',
    (el) => hasText(under(el, 'o2t-sb-notice'), 'ENTRY_BLOCK_IN_CONTAINER'),
  ],
  'entries/processor.ts:87': [
    'entry/fen-hare',
    (el) => hasText(under(el, 'o2t-sb-attackname'), 'Kick'),
  ],
  'entries/processor.ts:128': [
    'entry/marked',
    (el) => hasText(spans(el), ' '),
  ],
  'entries/processor.ts:165': [
    'entry/fen-hare',
    (el) => under(el, 'o2t-sb-attributes').some((x) => x.text.startsWith('Might 4')),
  ],
  'entries/processor.ts:169': [
    'entry/marked',
    (el) => hasText(under(el, 'o2t-sb-attributes'), ' · '),
  ],
  'entries/processor.ts:170': [
    'entry/marked',
    (el) => hasText(under(el, 'o2t-sb-attributes'), 'Might '),
  ],
  'entries/processor.ts:171': [
    'entry/marked',
    (el) => hasText(under(el, 'o2t-sb-attributes'), '—'),
  ],
  'entries/processor.ts:172': [
    'entry/marked',
    (el) =>
      under(el, 'o2t-sb-attributes').some(
        (x) => x.text === '' && x.children.length > 0,
      ),
  ],
  'entries/processor.ts:289': [
    'entry/fen-hare',
    (el) => under(el, 'o2t-sb-band')[0]?.classes.has('o2t-sb-mark') === true,
  ],
  'entries/processor.ts:290': [
    'entry/fen-hare',
    (el) => hasText(under(el, 'o2t-sb-band'), 'Fen Hare'),
  ],
  'entries/processor.ts:291': [
    'entry/fen-hare',
    (el) => under(el, 'o2t-sb-band')[2]?.classes.has('o2t-sb-mark') === true,
  ],
  'entries/processor.ts:300': [
    'entry/fen-hare',
    (el) =>
      under(el, 'o2t-sb-boxlabel').some(
        (x) => x.classes.size === 0 && x.text !== '',
      ),
  ],
  'entries/processor.ts:302': [
    'entry/fen-hare',
    (el) => spans(el).some((x) => x.classes.has('o2t-sb-boxvalue')),
  ],
  'entries/processor.ts:307': [
    'entry/fen-hare',
    (el) => spans(el).filter((x) => x.classes.has('o2t-sb-box')).length === 11,
  ],
  'entries/processor.ts:313': [
    'entry/fen-hare',
    (el) => hasText(under(el, 'o2t-sb-tracklabel'), 'STATE'),
  ],
  'entries/processor.ts:319': [
    'entry/fen-hare',
    (el) => spans(el).some((x) => x.classes.has('o2t-sb-cell')),
  ],
  'entries/processor.ts:348': [
    'entry/fen-hare',
    (el) => spans(el).some((x) => x.classes.has('o2t-sb-attackname')),
  ],
  'entries/processor.ts:350': [
    'entry/fen-hare',
    (el) => spans(el).some((x) => x.classes.has('o2t-sb-dice')),
  ],
  'entries/processor.ts:356': [
    'entry/fen-hare',
    (el) => under(el, 'o2t-sb-skills').some((x) => x.text.includes('Keen Nose')),
  ],
  'entries/processor.ts:361': [
    'entry/marked',
    (el) => hasText(under(el, 'o2t-sb-skills'), ', '),
  ],
  'entries/processor.ts:362': [
    'entry/marked',
    (el) =>
      under(el, 'o2t-sb-skills').some(
        (x) => x.text === '' && x.children.length > 0,
      ),
  ],
  'entries/processor.ts:367': [
    'entry/fen-hare',
    (el) => under(el, 'o2t-sb-tags').some((x) => x.text.includes('Beast')),
  ],
  'entries/processor.ts:377': [
    'entry/marked',
    (el) =>
      under(el, 'o2t-sb-notice').some((x) =>
        x.text.includes('ENTRY_VALUE_NOT_TEXT'),
      ),
  ],
  'entries/processor.ts:493': [
    'api/no-settings',
    (el) => hasText(under(el, 'o2t-sb-notice'), NO_SETTINGS),
  ],
  'entries/processor.ts:510': [
    'api/no-stats',
    (el) => hasText(under(el, 'o2t-sb-notice'), NO_STATS),
  ],
  'progress/draw.ts:25': [
    'progress/warnings',
    (el) => hasText(spans(el), 'Picture not found'),
  ],
  'progress/draw.ts:27': [
    'progress/warnings',
    (el) => hasText(spans(el), 'line 12'),
  ],
};

describe('RPG Publisher US-010 AC-1: the shorthand sites build the same elements', () => {
  const drawn = new Map<string, FakeEl>();
  const hashes: string[] = [];
  beforeAll(async () => {
    for (const [name, draw] of CASES) {
      const el = new FakeEl();
      await draw(el);
      drawn.set(name, el);
      hashes.push(`${sha(tree(el))}  ${name}`);
    }
    if (process.env.RPG_SNAPSHOT === '1') {
      writeFileSync(LIST, `${hashes.join('\n')}\n`);
    }
  });

  it('US-010 AC-1: the reach table names exactly the 32 sites of the story', () => {
    expect(Object.keys(REACH)).toHaveLength(32);
    const byFile = (file: string) =>
      Object.keys(REACH)
        .filter((k) => k.startsWith(`${file}:`))
        .map((k) => Number(k.split(':')[1]));
    expect(byFile('details/processor.ts')).toEqual([83, 95, 97, 103, 191]);
    expect(byFile('entries/processor.ts')).toEqual([
      72, 87, 128, 165, 169, 170, 171, 172, 289, 290, 291, 300, 302, 307, 313,
      319, 348, 350, 356, 361, 362, 367, 377, 493, 510,
    ]);
    expect(byFile('progress/draw.ts')).toEqual([25, 27]);
  });

  it.each(Object.entries(REACH))(
    'US-010 AC-1: the cases reach %s',
    (_site, [name, reached]) => {
      const el = drawn.get(name);
      expect(el, name).toBeDefined();
      expect(reached(el as FakeEl)).toBe(true);
    },
  );

  it('US-010 AC-1: every tree equals the list taken before the change', () => {
    expect(existsSync(LIST)).toBe(true);
    const before = readFileSync(LIST, 'utf8').trim().split('\n');
    expect(hashes).toHaveLength(CASES.length);
    expect(hashes).toEqual(before);
  });
});
