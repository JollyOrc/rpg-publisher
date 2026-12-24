// US-024 (#122) AC-3, M30: the generator of the invented vault Coast Watch →
// Signal Tower. The tests check the files it would write. To make the vault
// for the manual check, run
//   RPGP_WRITE_COAST_WATCH_VAULT=/absolute/new/folder npx vitest run \
//     tests/tooling/us-024-coast-watch-vault.test.ts
// from `parts/book`; the folder must not exist or must be empty, so nothing
// of an author's vault is ever touched (SCAR-018).
import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {dirname, isAbsolute, join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  coastWatchVault,
  compiledCoastWatch,
  NOTES,
  SENTENCE,
} from '../support/coast-watch';

describe('US-024 M30 · the Coast Watch vault', () => {
  const files = coastWatchVault('/Users/example/Coast Watch releases');

  it('holds the game note, the book, the embedded chapter, the map, the icons and both presets', () => {
    expect(Object.keys(files).sort()).toEqual(
      [
        'Coast Watch.md',
        'Coast Watch Book.md',
        'Signal Tower.md',
        'Maps/Signal Tower map.png',
        'Icons/fine.svg',
        'Icons/hurt.svg',
        'Icons/down.svg',
        'Icons/fading.svg',
        'Icons/gone.svg',
        'RPG Publisher/presets/Coast Single.md',
        'RPG Publisher/presets/Coast Facing.md',
      ].sort(),
    );
    expect(files['Coast Watch Book.md']).toContain('![[Signal Tower]]');
    expect(files['Signal Tower.md']).toContain(SENTENCE);
    expect(files['Coast Watch.md']).toMatch(/rpg-publisher: game/);
    expect(files['RPG Publisher/presets/Coast Facing.md']).toContain(
      'facingPages: true',
    );
    expect(files['RPG Publisher/presets/Coast Single.md']).toContain(
      'facingPages: false',
    );
  });

  it('joins into the chapter path Coast Watch → Signal Tower', async () => {
    const {content} = await compiledCoastWatch();
    expect(content).toMatch(/^# Coast Watch\n[\s\S]*\n## Signal Tower\n/m);
    expect(Object.keys(NOTES)).toContain('Signal Tower.md');
  });

  it.runIf(process.env.RPGP_WRITE_COAST_WATCH_VAULT !== undefined)(
    'writes the vault where RPGP_WRITE_COAST_WATCH_VAULT says',
    async () => {
      const target = process.env.RPGP_WRITE_COAST_WATCH_VAULT as string;
      expect(isAbsolute(target)).toBe(true);
      const existing = await readdir(target).catch(() => []);
      expect(existing, 'the folder must be new or empty').toEqual([]);
      const made = coastWatchVault(join(dirname(target), 'Coast Watch releases'));
      for (const [path, data] of Object.entries(made)) {
        await mkdir(dirname(join(target, path)), {recursive: true});
        await writeFile(join(target, path), data);
      }
    },
  );
});
