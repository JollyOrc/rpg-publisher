// US-007 AC-7 (#8): the community fixes change no output. One publish of the
// invented game Lantern Coast, the release files, the zip, the vault copies
// and the compiled note hashed and compared with the list taken from the
// code before US-007 (`RPG_SNAPSHOT=1` writes the list; SCAR-018: the list
// is taken once, before the first change, and only read afterwards).
// Files that carry the time of the run (the publish report) or its
// temporary folder (the game note's `publish-folder`) are left out.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {publishRig} from '../support/publish-rig';

const HEAVY = 240_000;
const LIST = join(__dirname, '..', 'fixtures', 'us-007-same-output.sha256');
const TIMED = /publish report\.md$|^Lantern Coast Vault\/Lantern Coast\.md$/;

const walk = (dir: string): string[] =>
  readdirSync(dir, {withFileTypes: true}).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );

describe('US-007 AC-7: the same output as before the community fixes', () => {
  let rig: Awaited<ReturnType<typeof publishRig>>;
  let hashes: string[];
  beforeAll(async () => {
    rig = await publishRig();
    await rig.publish();
    hashes = walk(rig.base)
      .map((p) => relative(rig.base, p))
      .filter((p) => !TIMED.test(p) && !p.startsWith('data'))
      .sort()
      .map((p) => {
        const sum = createHash('sha256')
          .update(readFileSync(join(rig.base, p)))
          .digest('hex');
        return `${sum}  ${p}`;
      });
    if (process.env.RPG_SNAPSHOT === '1') {
      writeFileSync(LIST, `${hashes.join('\n')}\n`);
    }
  }, HEAVY);
  afterAll(() => rig.dispose());

  it('every file equals the list taken before the change', () => {
    expect(existsSync(LIST)).toBe(true);
    const before = readFileSync(LIST, 'utf8').trim().split('\n');
    expect(hashes.length).toBeGreaterThan(10);
    expect(hashes).toEqual(before);
  });
});
