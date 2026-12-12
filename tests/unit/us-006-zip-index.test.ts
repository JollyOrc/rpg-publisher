// US-006 AC-6: the zip — release files at its root, in name order, fixed
// file date, same input → same bytes; checked with the system's `unzip -l`
// (SCAR-040), and that reader checked first (SCAR-028).
// US-006 run step 3: waiting for Obsidian's index of the compiled note
// (SCAR-022).
import {describe, expect, it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeZip} from '../../src/core/publish/zip';
import {waitIndexed} from '../../src/core/publish/index-wait';

const enc = new TextEncoder();
const FILES = [
  {
    name: 'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
    bytes: enc.encode('%PDF cards'),
  },
  {
    name: 'Character Sheet - Lantern Coast.pdf',
    bytes: enc.encode('%PDF sheet'),
  },
  {
    name: 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
    bytes: enc.encode('%PDF book ' + 'x'.repeat(5000)),
  },
];

/** `unzip -l` / `unzip -p` on a zip written to a private temp dir (SCAR-047). */
function unzip(zip: Uint8Array, flag: string, member?: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'rpg-zip-'));
  const path = join(dir, 'r.zip');
  writeFileSync(path, zip);
  return execFileSync('unzip', member ? [flag, path, member] : [flag, path], {
    encoding: 'utf8',
  });
}

function listed(zip: Uint8Array): {name: string; size: number; date: string}[] {
  return unzip(zip, '-l')
    .split('\n')
    .map((l) => l.match(/^\s*(\d+)\s+(\S+)\s+(\S+)\s+(.+)$/))
    .filter((m): m is RegExpMatchArray => m !== null && m[4] !== 'Name')
    .map((m) => ({
      size: Number(m[1]),
      // Info-ZIP prints the date as MM-DD-YYYY on macOS and YYYY-MM-DD on
      // Linux (US-009 AC-6 run, 2026-12-12); read both as YYYY-MM-DD.
      date: `${(m[2] as string).replace(/^(\d\d)-(\d\d)-(\d{4})$/, '$3-$1-$2')} ${m[3]}`,
      name: m[4]!.trim(),
    }));
}

describe('US-006 AC-6: the reader (SCAR-028)', () => {
  it('unzip -l sees a missing file: two files list as two', () => {
    expect(listed(makeZip(FILES.slice(0, 2)))).toHaveLength(2);
  });
});

describe('US-006 AC-6: the zip', () => {
  it('holds exactly the files, at the root, in name order, with their sizes', () => {
    expect(listed(makeZip(FILES)).map((e) => [e.name, e.size])).toEqual([
      ['Character Sheet - Lantern Coast.pdf', 10],
      ['Lantern Coast 1.2.0 - A5 Lantern Print.pdf', 5010],
      ['Lantern Coast 1.2.0 - Spell Deck cards.pdf', 10],
    ]);
  });

  it('the contents come back byte-equal', () => {
    expect(
      unzip(makeZip(FILES), '-p', 'Character Sheet - Lantern Coast.pdf'),
    ).toBe('%PDF sheet');
  });

  it('every entry has the same fixed date, the zip epoch 1980-01-01 00:00', () => {
    expect(new Set(listed(makeZip(FILES)).map((e) => e.date))).toEqual(
      new Set(['1980-01-01 00:00']),
    );
  });

  it('same input, same bytes — also given in another order and later in time', async () => {
    const a = makeZip(FILES);
    // > 2 s: zip dates count in 2-second steps (mutation check, G2)
    await new Promise((r) => setTimeout(r, 2100));
    const b = makeZip([...FILES].reverse());
    expect(Buffer.from(b).equals(Buffer.from(a))).toBe(true);
  });

  it('a name with non-ASCII letters survives', () => {
    expect(
      listed(
        makeZip([
          {name: 'Küstenlaterne 1.0 - Karten.pdf', bytes: enc.encode('x')},
        ]),
      )[0]?.name,
    ).toBe('Küstenlaterne 1.0 - Karten.pdf');
  });

  it("passes the zip tool's own test", () => {
    expect(unzip(makeZip(FILES), '-t')).toMatch(/No errors detected/);
  });
});

describe('US-006 step 3: wait for the index (SCAR-022)', () => {
  const FILE = {mtime: 1000, size: 50};

  function clock() {
    let now = 0;
    return {now: () => now, sleep: async (ms: number) => void (now += ms)};
  }

  it('the index already matches → true at once, no sleep', async () => {
    const c = clock();
    expect(
      await waitIndexed(() => ({mtime: 1000, size: 50}), FILE, 10_000, c),
    ).toBe(true);
    expect(c.now()).toBe(0);
  });

  it('the index catches up after a while → true', async () => {
    const c = clock();
    const probe = () =>
      c.now() >= 300 ? {mtime: 1000, size: 50} : {mtime: 900, size: 40};
    expect(await waitIndexed(probe, FILE, 10_000, c)).toBe(true);
    expect(c.now()).toBeLessThan(1000);
  });

  it('same time but another size is not a match', async () => {
    const c = clock();
    expect(
      await waitIndexed(() => ({mtime: 1000, size: 49}), FILE, 10_000, c),
    ).toBe(false);
  });

  it('no index entry at all within 10 s → false, after about 10 s and not much more', async () => {
    const c = clock();
    expect(await waitIndexed(() => null, FILE, 10_000, c)).toBe(false);
    expect(c.now()).toBeGreaterThanOrEqual(10_000);
    expect(c.now()).toBeLessThan(10_500);
  });
});
