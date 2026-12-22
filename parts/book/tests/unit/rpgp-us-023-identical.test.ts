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
