// US-005 AC-3, US-006 AC-4, AC-8, AC-11 (#6): the pure decisions of the
// publish wiring (`src/core/publish/wiring.ts`).
import {describe, expect, it} from 'vitest';
import {
  busyReason,
  dateText,
  gameNoteChoices,
  isGameFrontmatter,
  progressView,
  warningsLink,
} from '../../src/core/publish/wiring';

describe('US-005 AC-3: which notes are game notes in the menus', () => {
  it('only `rpg-publisher: game` counts', () => {
    expect(isGameFrontmatter({'rpg-publisher': 'game'})).toBe(true);
    expect(isGameFrontmatter({'rpg-publisher': 'Game'})).toBe(false);
    expect(isGameFrontmatter({'rpg-publisher': ['game']})).toBe(false);
    expect(isGameFrontmatter({title: 'Lantern Coast'})).toBe(false);
    expect(isGameFrontmatter(undefined)).toBe(false);
    expect(isGameFrontmatter(null)).toBe(false);
    expect(isGameFrontmatter('rpg-publisher: game')).toBe(false);
  });

  it('the chooser lists every game note, by path, in name order', () => {
    expect(
      gameNoteChoices([
        {
          path: 'Games/Lantern Coast.md',
          frontmatter: {'rpg-publisher': 'game'},
        },
        {path: 'Notes/Harbour.md', frontmatter: {tags: ['x']}},
        {path: 'Games/Copper Fog.md', frontmatter: {'rpg-publisher': 'game'}},
        {path: 'Loose.md', frontmatter: undefined},
      ]),
    ).toEqual(['Games/Copper Fog.md', 'Games/Lantern Coast.md']);
    expect(gameNoteChoices([])).toEqual([]);
  });
});

describe('US-006 AC-11: one publish at a time, not during a part run', () => {
  const idle = {publishing: false, bookExporting: false, cardsRunning: false};
  it('starts when nothing runs', () => {
    expect(busyReason(idle)).toBeNull();
  });
  it('refuses with the reason of what runs, a publish first', () => {
    expect(busyReason({...idle, publishing: true, bookExporting: true})).toBe(
      'A publish is already running.',
    );
    expect(busyReason({...idle, bookExporting: true})).toBe(
      'A book export is running; publish when it has finished.',
    );
    expect(busyReason({...idle, cardsRunning: true})).toBe(
      'A card run is running; publish when it has finished.',
    );
  });
});

describe('US-006 AC-4: the date of an existing release', () => {
  it('is written YYYY-MM-DD HH:MM with leading zeros', () => {
    expect(
      dateText({year: 2026, month: 12, day: 10, hour: 14, minute: 2}),
    ).toBe('2026-12-10 14:02');
    expect(dateText({year: 2027, month: 1, day: 5, hour: 0, minute: 0})).toBe(
      '2027-01-05 00:00',
    );
  });
});

describe('US-006 AC-8: the link to a part warnings file', () => {
  it('a file:// URL with each segment encoded (spaces, #, ü)', () => {
    expect(
      warningsLink(
        '/Users/x/Releases/Lantern Coast 1.2.0/_build/cards/Küste #2 cards warnings.md',
        'darwin',
      ),
    ).toBe(
      '[warnings](file:///Users/x/Releases/Lantern%20Coast%201.2.0/_build/cards/K%C3%BCste%20%232%20cards%20warnings.md)',
    );
  });
  it('Windows: drive letter kept, backslashes become /', () => {
    expect(
      warningsLink('C:\\Releases\\LC 1.2.0\\_build\\book\\w.md', 'win32'),
    ).toBe('[warnings](file:///C:/Releases/LC%201.2.0/_build/book/w.md)');
  });
});

describe('US-006 AC-11: the progress tab', () => {
  it('one row per step, the current step as heading; Done at the end', () => {
    const lines = ['Compile Book.md', 'Book A5 Lantern Print'];
    expect(progressView('Lantern Coast 1.2.0', lines, true)).toEqual({
      title: 'Publishing Lantern Coast 1.2.0',
      heading: 'Book A5 Lantern Print',
      rows: [
        {code: '1.', message: 'Compile Book.md', line: 0},
        {code: '2.', message: 'Book A5 Lantern Print', line: 0},
      ],
    });
    expect(progressView('Lantern Coast 1.2.0', lines, false).heading).toBe(
      'Done',
    );
    expect(progressView('Lantern Coast 1.2.0', [], true).heading).toBe(
      'Starting',
    );
  });
});
