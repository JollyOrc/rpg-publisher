// RPG Publisher US-023 (#107) AC-9, AC-16, G4 (#111): one picture reached by
// two paths is copied once (SCAR-046). Compile copies a vault picture to
// `assets/<name>` beside the compiled note, a header picture is written as a
// vault path: the same bytes, two paths. `findIdenticalFiles` finds the pairs
// by their bytes and the resolver copies the first path's file only. Known
// inputs first (SCAR-028); invented names (SCAR-035).
import {describe, expect, it} from 'vitest';
import {createAssetResolver, findIdenticalFiles} from '../../src/core/assets';

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
const PNG = [0x89, 0x50, 0x4e, 0x47, 1, 2, 3];
const OTHER = [0x89, 0x50, 0x4e, 0x47, 9, 9, 9];

/** A vault of `files` (path → bytes); counts the reads. */
const vault = (files: Record<string, number[]>) => {
  const reads: string[] = [];
  return {
    reads,
    index: {
      files: Object.keys(files),
      readHead: async (path: string, length = 16) => {
        reads.push(path);
        return bytes(...files[path]!).subarray(0, length);
      },
    },
  };
};

describe('US-023 AC-9, AC-16 the same picture by two paths', () => {
  it('AC-16: a picture outside the note’s folder maps to the file with the same bytes inside it', async () => {
    const {index} = vault({
      'Pier Light.png': PNG,
      'Compiled/assets/pier_light.png': PNG,
      'Compiled/assets/other.png': OTHER,
    });
    const map = await findIdenticalFiles(index, 'Compiled/Book.md', [
      'Pier Light.png',
    ]);
    expect([...map]).toEqual([
      ['Pier Light.png', 'Compiled/assets/pier_light.png'],
    ]);
  });

  it('AC-16: other bytes, or another extension, are another picture', async () => {
    const other = vault({
      'Pier Light.png': PNG,
      'Compiled/assets/pier_light.png': OTHER,
    });
    expect(
      (
        await findIdenticalFiles(other.index, 'Compiled/Book.md', [
          'Pier Light.png',
        ])
      ).size,
    ).toBe(0);
    const ext = vault({
      'Pier Light.png': PNG,
      'Compiled/assets/pier_light.jpg': PNG,
    });
    expect(
      (
        await findIdenticalFiles(ext.index, 'Compiled/Book.md', [
          'Pier Light.png',
        ])
      ).size,
    ).toBe(0);
  });

  it('AC-16: a note at the vault root has no outside file and nothing is read', async () => {
    const {index, reads} = vault({'Pier Light.png': PNG, 'a.png': PNG});
    const map = await findIdenticalFiles(index, 'Book.md', ['Pier Light.png']);
    expect(map.size).toBe(0);
    expect(reads).toEqual([]);
  });

  it('AC-16: a picture inside the folder is not outside; a file that cannot be read is no match', async () => {
    const inside = vault({'Compiled/assets/pier.png': PNG});
    expect(
      (
        await findIdenticalFiles(inside.index, 'Compiled/Book.md', [
          'Compiled/assets/pier.png',
        ])
      ).size,
    ).toBe(0);
    const broken = {
      files: ['Pier Light.png', 'Compiled/assets/pier_light.png'],
      readHead: async () => {
        throw new Error('unreadable');
      },
    };
    expect(
      (await findIdenticalFiles(broken, 'Compiled/Book.md', ['Pier Light.png']))
        .size,
    ).toBe(0);
  });

  it('AC-16: the first inside file by name wins; a file is read once', async () => {
    const {index, reads} = vault({
      'Pier Light.png': PNG,
      'Compiled/assets/b.png': PNG,
      'Compiled/assets/a.png': PNG,
    });
    const map = await findIdenticalFiles(index, 'Compiled/Book.md', [
      'Pier Light.png',
      'Pier Light.png',
    ]);
    expect(map.get('Pier Light.png')).toBe('Compiled/assets/a.png');
    expect(reads.filter((r) => r === 'Pier Light.png')).toHaveLength(1);
  });

  it('AC-16: the resolver copies one file when the map says two paths are one', () => {
    const files = new Map([
      ['Pier Light.png', bytes(...PNG)],
      ['Compiled/assets/pier_light.png', bytes(...PNG)],
    ]);
    const make = (sameAs?: Map<string, string>) =>
      createAssetResolver({notePath: 'Compiled/Book.md', files, sameAs});
    const plain = make();
    plain.resolve({source: 'image', target: '/Pier Light.png', line: 0});
    plain.resolve({source: 'image', target: 'assets/pier_light.png', line: 0});
    expect(plain.uses().map((u) => u.to)).toEqual([
      'assets/_external/Pier Light.png',
      'assets/pier_light.png',
    ]);
    const joined = make(
      new Map([['Pier Light.png', 'Compiled/assets/pier_light.png']]),
    );
    const first = joined.resolve({
      source: 'image',
      target: '/Pier Light.png',
      line: 0,
    });
    joined.resolve({source: 'image', target: 'assets/pier_light.png', line: 0});
    expect(first).toEqual({status: 'found', path: 'assets/pier_light.png'});
    expect(joined.uses()).toEqual([
      {
        from: 'Compiled/assets/pier_light.png',
        to: 'assets/pier_light.png',
      },
    ]);
  });
});

/**
 * RPG Publisher #115, US-023 AC-9 *Copied once*: a vault that knows its file
 * sizes. `unknown` paths have none; `open` is the largest number of reads that
 * ran at the same time.
 */
const sized = (files: Record<string, number[]>, unknown: string[] = []) => {
  const reads: string[] = [];
  const state = {open: 0, most: 0};
  return {
    reads,
    state,
    index: {
      files: Object.keys(files),
      sizeOf: (path: string) =>
        unknown.includes(path) ? undefined : files[path]?.length,
      readHead: async (path: string, length = 16) => {
        reads.push(path);
        state.most = Math.max(state.most, ++state.open);
        await Promise.resolve();
        state.open--;
        return bytes(...files[path]!).subarray(0, length);
      },
    },
  };
};

const LAMP = 'Layout/lamp.png';
const NOTE = 'Compiled/Book.md';
/** 91 pictures below `Compiled/`, none of the lamp's size. */
const FOLDER = Object.fromEntries(
  Array.from({length: 91}, (_, i) => [
    `Compiled/assets/p${String(i).padStart(2, '0')}.png`,
    [...PNG, ...Array<number>(i + 1).fill(i)],
  ]),
);

describe('US-023 AC-9 Copied once: sizes before bytes (#115)', () => {
  it('91 files of other sizes: nothing is read, no match', async () => {
    const {index, reads} = sized({[LAMP]: PNG, ...FOLDER});
    expect((await findIdenticalFiles(index, NOTE, [LAMP])).size).toBe(0);
    expect(reads).toEqual([]);
  });

  it('the same with the copy among them: the two files are read', async () => {
    const copy = 'Compiled/assets/zz lamp.png';
    const {index, reads} = sized({[LAMP]: PNG, ...FOLDER, [copy]: PNG});
    expect([...(await findIdenticalFiles(index, NOTE, [LAMP]))]).toEqual([
      [LAMP, copy],
    ]);
    expect(reads).toEqual([LAMP, copy]);
  });

  it('the same size with other bytes is read and is no match', async () => {
    const coast = 'Compiled/assets/coast.png';
    const {index, reads} = sized({[LAMP]: PNG, ...FOLDER, [coast]: OTHER});
    expect((await findIdenticalFiles(index, NOTE, [LAMP])).size).toBe(0);
    expect(reads).toEqual([LAMP, coast]);
  });

  it('coast.png (other bytes) before lamp.png (the same): three reads, one after the other', async () => {
    const {index, reads, state} = sized({
      [LAMP]: PNG,
      'Compiled/assets/coast.png': OTHER,
      'Compiled/assets/lamp.png': PNG,
    });
    expect([...(await findIdenticalFiles(index, NOTE, [LAMP]))]).toEqual([
      [LAMP, 'Compiled/assets/lamp.png'],
    ]);
    expect(reads).toEqual([
      LAMP,
      'Compiled/assets/coast.png',
      'Compiled/assets/lamp.png',
    ]);
    expect(state.most).toBe(1);
  });

  it('a file of unknown size is read; so is every file when the picture’s own size is unknown', async () => {
    const copy = 'Compiled/assets/lamp.png';
    const one = sized({[LAMP]: PNG, ...FOLDER, [copy]: PNG}, [copy]);
    expect((await findIdenticalFiles(one.index, NOTE, [LAMP])).get(LAMP)).toBe(
      copy,
    );
    expect(one.reads).toEqual([LAMP, copy]);
    const own = sized({[LAMP]: PNG, ...FOLDER}, [LAMP]);
    expect((await findIdenticalFiles(own.index, NOTE, [LAMP])).size).toBe(0);
    expect(own.reads).toHaveLength(92);
  });

  it('a same-size file with another extension is not read; an empty picture matches nothing', async () => {
    const ext = sized({[LAMP]: PNG, 'Compiled/assets/lamp.jpg': PNG});
    expect((await findIdenticalFiles(ext.index, NOTE, [LAMP])).size).toBe(0);
    expect(ext.reads).toEqual([]);
    const empty = sized({[LAMP]: [], 'Compiled/assets/lamp.png': []});
    expect((await findIdenticalFiles(empty.index, NOTE, [LAMP])).size).toBe(0);
  });

  it('two slot pictures each find their own copy', async () => {
    const {index} = sized({
      'Layout/a.png': PNG,
      'Layout/b.png': OTHER,
      'Compiled/assets/x.png': OTHER,
      'Compiled/assets/y.png': PNG,
    });
    expect([
      ...(await findIdenticalFiles(index, NOTE, [
        'Layout/a.png',
        'Layout/b.png',
      ])),
    ]).toEqual([
      ['Layout/a.png', 'Compiled/assets/y.png'],
      ['Layout/b.png', 'Compiled/assets/x.png'],
    ]);
  });

  it('a note at the vault root: nothing is read', async () => {
    const {index, reads} = sized({[LAMP]: PNG, 'assets/lamp.png': PNG});
    expect((await findIdenticalFiles(index, 'Book.md', [LAMP])).size).toBe(0);
    expect(reads).toEqual([]);
  });

  it('sizes known or not, the map is the same (generated vaults)', async () => {
    let state = 115;
    const next = (n: number): number => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
    };
    const picture = () => Array.from({length: next(4)}, () => next(2));
    let matches = 0;
    const seen = new Set<string>();
    for (let round = 0; round < 2000; round++) {
      const files: Record<string, number[]> = {
        'Layout/a.png': picture(),
        'Layout/b.jpg': picture(),
      };
      for (let i = 0; i < 6; i++)
        files[`Compiled/assets/${i}.${next(3) === 0 ? 'jpg' : 'png'}`] =
          picture();
      seen.add(JSON.stringify(files));
      const wanted = ['Layout/a.png', 'Layout/b.jpg'];
      const plain = await findIdenticalFiles(vault(files).index, NOTE, wanted);
      const known = await findIdenticalFiles(sized(files).index, NOTE, wanted);
      expect([...known]).toEqual([...plain]);
      matches += plain.size;
    }
    expect(seen.size).toBeGreaterThan(1900);
    expect(matches).toBeGreaterThan(500);
  });
});
