// RPG Publisher #98 (shell): a link in a game note finds a note stored in
// another Unicode form (NFC/NFD), and the one helper `nameKey` is the only
// place in the repository that normalises a name. The game note names the
// Compile start, the Cards decks and the extra files by a link; Obsidian's own
// lookup answers first and the fallback of `findByName` only when it finds
// nothing, as Compile's resolver does (#95). Synthetic names only (SCAR-035);
// the bytes of both forms are asserted. Source of truth: Compile US-3.1
// "Unicode forms", RPG Publisher US-005 AC-1.
import {describe, expect, it} from 'vitest';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {nameFold, nameKey} from '../../src/core/merge/name-key';
import {findByName} from '../../src/core/publish/vault-link';
import {checkPublishFolder} from '../../src/core/publish/paths';
import {planRelease, type Game} from '../../src/core/publish/plan';
import {DEFAULT_TEMPLATES} from '../../src/core/publish/names';

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['link NFC, file NFD', NFC, NFD],
  ['link NFD, file NFC', NFD, NFC],
];

describe('RPG Publisher #98: the helper', () => {
  it('nameKey is NFC; nameFold is NFC in lower case', () => {
    expect(hex(nameKey(NFD('é')))).toBe('c3a9');
    expect(nameKey('Plain')).toBe('Plain');
    expect(nameKey('')).toBe('');
    expect(nameFold(NFD('ÉCLAT'))).toBe(NFC('éclat'));
  });
});

for (const [label, link, file] of PAIRS) {
  describe(`RPG Publisher #98 (US-005 AC-1): findByName, ${label}`, () => {
    it('the forms differ in bytes', () => {
      expect(hex(link('Éclat'))).not.toBe(hex(file('Éclat')));
    });

    it('a bare name finds the note, with or without `.md`', () => {
      const paths = [`Notes/${file('Éclat')}.md`, 'Notes/Other.md'];
      expect(findByName(link('Éclat'), paths)).toBe(paths[0]);
      expect(findByName(`${link('Éclat')}.md`, paths)).toBe(paths[0]);
    });

    it('a path finds the note, the folder too in the other form', () => {
      const paths = [`${file('Église')}/${file('Éclat')}.md`];
      expect(findByName(`${link('Église')}/${link('Éclat')}`, paths)).toBe(
        paths[0],
      );
    });

    it('case is ignored, as Obsidian ignores it', () => {
      const paths = [`${file('Éclat')}.md`];
      expect(findByName(link('éCLAT'), paths)).toBe(paths[0]);
    });

    it('the stored spelling is answered, not the written one', () => {
      const paths = [`${file('Éclat')}.md`];
      expect(hex(findByName(link('Éclat'), paths) ?? '')).toBe(hex(paths[0]!));
    });

    it('nothing is found for another name', () => {
      expect(findByName(link('Éclat'), [`${file('Épée')}.md`])).toBeNull();
    });
  });
}

describe('RPG Publisher #98 (US-005 AC-1): findByName with two spellings', () => {
  it('the exact spelling wins', () => {
    const paths = [`Z/${NFC('Éclat')}.md`, `A/${NFD('Éclat')}.md`];
    expect(findByName(NFC('Éclat'), paths)).toBe(paths[0]);
    expect(findByName(NFD('Éclat'), paths)).toBe(paths[1]);
  });

  it('with neither exact, the smallest path wins', () => {
    const paths = [`Z/${NFC('Éclat')}.md`, `A/${NFC('Éclat')}.md`];
    expect(findByName(NFD('Éclat'), paths)).toBe(paths[1]);
  });

  it('a path with a folder never matches a note of another folder', () => {
    expect(findByName('Notes/Éclat', ['Other/Éclat.md'])).toBeNull();
  });
});

const GAME: Game = {
  title: 'Lantern Coast',
  version: '1.2.0',
  compileStart: 'Book/Lantern Coast Book.md',
  books: [],
  cards: [
    {deck: `Decks/${NFC('Éclat')}.md`, name: NFC('Éclat'), vault: false},
    {deck: `Old/${NFD('Éclat')}.md`, name: NFD('Éclat'), vault: false},
  ],
  cardsPreset: 'A5 Lantern Print',
  extras: [],
  publishFolder: '/Users/x/Releases/Lantern Coast',
  vaultFolder: 'Out',
};

describe('RPG Publisher #98 (US-006 AC-2): the disk does not tell the two forms apart', () => {
  // Measured on APFS (macOS), 2026-12-17: a file written as `E` + U+0301 +
  // `clat` replaced the file `Éclat` and the directory listed one name. Two
  // release files whose names differ only in form would overwrite each other.
  it('two cards names that differ only in form clash, as two that differ in case do', () => {
    const r = planRelease(GAME, DEFAULT_TEMPLATES);
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.errors[0]).toMatch(/^cards\[2\]: same file name as cards\[1\]/);
  });

  it('the same two names written in one form are the control: they clash too', () => {
    const r = planRelease(
      {
        ...GAME,
        cards: GAME.cards.map((c) => ({...c, name: NFC('Éclat')})),
      },
      DEFAULT_TEMPLATES,
    );
    expect(r.ok).toBe(false);
  });

  it('a publish folder inside the vault in the other form is inside, on macOS and Windows', () => {
    const vault = `/Users/x/Vaults/${NFC('Éclat')}`;
    for (const platform of ['darwin', 'win32'] as const) {
      expect(
        checkPublishFolder(`/Users/x/Vaults/${NFD('Éclat')}/Out`, '', {
          vaultPath: vault,
          platform,
          kindOf: () => 'dir',
        }),
      ).toEqual({
        ok: false,
        message: 'publish-folder: must be an absolute folder outside the vault',
      });
    }
  });

  it('on Linux the two forms are two folders', () => {
    const r = checkPublishFolder(`/home/x/Vaults/${NFD('Éclat')}/Out`, '', {
      vaultPath: `/home/x/Vaults/${NFC('Éclat')}`,
      platform: 'linux',
      kindOf: () => 'dir',
    });
    expect(r.ok).toBe(true);
  });
});

describe('RPG Publisher #98 AC-3 (SCAR-017): one place normalises names', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (name === 'node_modules') return [];
      return statSync(path).isDirectory()
        ? files(path)
        : /\.tsx?$/.test(path)
          ? [path]
          : [];
    });
  const code = (path: string): string[] =>
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));

  it('`.normalize(` is called in `src/core/merge/name-key.ts` only', () => {
    const roots = [
      'src',
      'parts/compile/plugin/src',
      'parts/book/src',
      'parts/cards/src',
    ];
    const hits: string[] = [];
    for (const dir of roots)
      for (const path of files(join(root, dir)))
        if (code(path).some((l) => l.includes('.normalize(')))
          hits.push(relative(root, path));
    expect(hits).toEqual(['src/core/merge/name-key.ts']);
  });

  it('the shell calls `toLowerCase` nowhere: it folds through `nameFold`', () => {
    const hits: string[] = [];
    for (const path of files(join(root, 'src')))
      if (
        !path.endsWith('name-key.ts') &&
        code(path).some((l) => l.includes('toLowerCase'))
      )
        hits.push(relative(root, path));
    expect(hits).toEqual([]);
  });

  it('the shell resolves a game note link through `findByName` and compares preset names through `nameKey`', () => {
    const lines = code(join(root, 'src/plugin/publish/command.ts')).join('\n');
    expect(lines).toMatch(/findByName\(/);
    expect(lines).toMatch(/nameKey\(e\.name\) === nameKey\(name\)/);
    expect(lines).not.toMatch(/e\.name === name/);
  });
});
