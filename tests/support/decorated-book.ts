// US-021 AC-7 (#81): one invented book that uses every decoration together,
// as chapter notes and as one note, and its two presets.
import {png} from '../../parts/book/tests/support/images';

/** The outer margin both presets set, in mm, and the bleed of the print one. */
export const OUTSIDE_MM = 18;
export const BLEED_MM = 3;

/** The margin icon of the callouts: not the headings' ornament. */
export const ICON = '¶';
/** Not ◆: a statblock's band has that one. */
export const ORNAMENT = '§';

export const OPENINGS = {
  Harbour:
    'The harbour bell rings as the watch comes down to the sea. Lanterns swing along the waterfront while the tide turns slowly by the stone steps. A keeper checks the boats and walks back along the wall. Behind the shutters the cooks light their stoves, and the first smell of bread drifts down over the nets and the barrels on the quay.',
  Watch:
    'Every night two keepers climb the stair with oil and rope. They count the ships, write the names in the long book and wait for the fog. Nobody sleeps before the last lamp is lit and the gate is barred. When the ships are in, they share a pot of tea at the top and listen to the waves that beat against the rock far below the long stair.',
  Fog: 'Fog rolls over the pier before dawn and hides the steps. The gulls fall silent, the bell sounds dull, and every boat stays at its rope until the sun has warmed the stones of the old wall again. Then the nets go out, the children run along the quay to count the masts, and the keepers climb down at last to sleep until the evening.',
};

export const PICTURE = 'Pier Light.png';
export const pictureBytes = (): Uint8Array => png(30, 20);

const prose = (name: string, count: number): string =>
  Array.from(
    {length: count},
    (_, i) =>
      `${name} ${i} passes while the keepers mend nets, trim wicks and tell each other of the winter storms.`,
  ).join('\n\n');

const box = (title: string): string =>
  `> [!note] ${title}\n> Keep the east lantern lit.`;

const CREATURE = [
  '### Fen Hare',
  '```o2t-entry',
  'might: 4',
  'wits: 2',
  'attacks:',
  ...['Kick: 2d6', 'Bite: 1d6', 'Leap: 1d4', 'Dash: 1d4'].map(
    (attack) => `  - "${attack}"`,
  ),
  'skills:',
  '  - Quick Step',
  '  - Keen Nose',
  '```',
  'Fen hares are quick and shy and flee at the first sound.',
  '',
  box('Hare watch'),
].join('\n');

/** The titles of the book's callouts, in order. */
export const TITLES = ['Tide watch', 'Night watch', 'Hare watch', 'Fog watch'];

const property = `---\nchapter-marginalia: "Pier ◆ ![[${PICTURE}]] east"\n---\n`;
const comment = `%% chapter-marginalia: Bell ![[${PICTURE}]] %%\n\n`;

/** The chapter notes; without declarations when `decorated` is false. */
export function chapters(decorated = true): Record<string, string> {
  return {
    '1 Harbour': `${decorated ? property : ''}# Harbour\n\n${OPENINGS.Harbour}\n\n${box('Tide watch')}\n\n${prose('Harbour', 60)}\n`,
    '2 Watch': `# Watch\n\n${decorated ? comment : ''}${OPENINGS.Watch}\n\n${prose('Watch', 12)}\n\n${box('Night watch')}\n\n${prose('Lamp', 50)}\n\n## Creatures\n\n${CREATURE}\n`,
    '3 Fog': `# Fog\n\n${OPENINGS.Fog}\n\n${box('Fog watch')}\n\n${prose('Fog', 60)}\n`,
  };
}

/** The starting note that embeds them. */
export const START = '![[1 Harbour]]\n\n![[2 Watch]]\n\n![[3 Fog]]\n';

/** The same book as one note: what a direct export reads. */
export const oneNote = (decorated = true): string =>
  Object.values(chapters(decorated)).join('\n');

/** The text of a preset note; `decorated` adds the decoration settings. */
export const presetText = (facing: boolean, decorated = true): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    `  trimSize: ${facing ? 'A5' : 'A4'}`,
    `  facingPages: ${facing}`,
    `  bleed: ${facing ? BLEED_MM : 0}`,
    '  slug: 0',
    '  gutter: 0',
    '  folios: true',
    '  runningHeader: true',
    `  margins: {top: 18, bottom: 22, inside: 20, outside: ${OUTSIDE_MM}}`,
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    ...(decorated
      ? [
          'decoration:',
          '  headings:',
          `    1: {ornament: "${ORNAMENT}", rule: true}`,
          '  dropCaps: true',
          'callouts:',
          `  note: {marginIcon: "${ICON}"}`,
        ]
      : []),
    '---',
    '',
  ].join('\n');
