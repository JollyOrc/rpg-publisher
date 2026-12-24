// US-005 AC-2: the full path tables for publish-folder and vault-folder
// (SCAR-033: normalise before checking, "inside" by whole segments; SCAR-019:
// setting vs game-note value). AC-5 (#113): a refused vault folder names the
// setting it comes from; the expected texts are the story's.
import {describe, expect, it} from 'vitest';
import {
  checkPublishFolder,
  checkVaultFolder,
  type PathKind,
} from '../../src/core/publish/paths';

const VAULT = '/Users/x/Vaults/LC';

/** Invented disk: these absolute folders and files exist. */
function absKinds(dirs: string[], files: string[] = []) {
  return (p: string): PathKind =>
    dirs.includes(p) ? 'dir' : files.includes(p) ? 'file' : 'none';
}

const mac = {
  vaultPath: VAULT,
  platform: 'darwin' as const,
  kindOf: absKinds(
    [
      '/Users/x/Releases/LC',
      '/Users/x/Releases',
      '/Users/x/Desktop/Test',
      '/Users/x/Vaults/LC-releases',
      VAULT,
      `${VAULT}/Out`,
      `${VAULT}/.obsidian/x`,
    ],
    ['/Users/x/Releases/LC/notes.txt'],
  ),
};

const OUTSIDE = 'publish-folder: must be an absolute folder outside the vault';

describe('US-005 AC-2: publish-folder (macOS)', () => {
  it.each([
    ['/Users/x/Releases/LC', '/Users/x/Releases/LC'],
    ['/Users/x/Releases/LC/', '/Users/x/Releases/LC'],
    ['/Users/x/Releases/./LC', '/Users/x/Releases/LC'],
    ['/Users/x/Vaults/LC-releases', '/Users/x/Vaults/LC-releases'],
  ])('accepts %s as %s', (value, path) => {
    expect(checkPublishFolder(value, '', mac)).toEqual({ok: true, path});
  });

  it.each([
    ['', 'publish-folder: not set (game note or Settings → Publish)'],
    ['/Users/x/Releases/nope', 'publish-folder: folder does not exist'],
    ['/Users/x/Releases/LC/notes.txt', 'publish-folder: is a file'],
    ['Releases', OUTSIDE],
    ['~/Releases', OUTSIDE],
    [VAULT, OUTSIDE],
    [`${VAULT}/`, OUTSIDE],
    [`${VAULT}/Out`, OUTSIDE],
    [`${VAULT}/.obsidian/x`, OUTSIDE],
    ['/Users/x/Releases/../Vaults/LC/Out', OUTSIDE],
    ['/Users/x/Rel\\eases', 'publish-folder: use / between folders'],
  ])('refuses %j', (value, message) => {
    expect(checkPublishFolder(value, '', mac)).toEqual({ok: false, message});
  });

  it('a folder that does not exist inside the vault is refused as inside, not as missing', () => {
    expect(checkPublishFolder(`${VAULT}/New`, '', mac)).toEqual({
      ok: false,
      message: OUTSIDE,
    });
  });
});

describe('US-005 AC-2: publish-folder, setting vs game note (SCAR-019)', () => {
  it('uses the setting when the game note has none', () => {
    expect(checkPublishFolder(undefined, '/Users/x/Releases', mac)).toEqual({
      ok: true,
      path: '/Users/x/Releases',
    });
    expect(checkPublishFolder('', '/Users/x/Releases', mac)).toEqual({
      ok: true,
      path: '/Users/x/Releases',
    });
  });

  it('the game note wins over the setting', () => {
    expect(
      checkPublishFolder('/Users/x/Desktop/Test', '/Users/x/Releases', mac),
    ).toEqual({
      ok: true,
      path: '/Users/x/Desktop/Test',
    });
  });

  it('a bad setting is refused like a bad game-note value', () => {
    expect(checkPublishFolder(undefined, 'Releases', mac)).toEqual({
      ok: false,
      message: OUTSIDE,
    });
  });
});

describe('US-005 AC-2: publish-folder (Windows)', () => {
  const win = {
    vaultPath: 'C:\\Users\\x\\Vaults\\LC',
    platform: 'win32' as const,
    kindOf: absKinds(['C:/Releases/LC', 'C:/Users/x/Vaults/LC/Out']),
  };

  it('accepts C:\\Releases\\LC, backslash as separator', () => {
    expect(checkPublishFolder('C:\\Releases\\LC', '', win)).toEqual({
      ok: true,
      path: 'C:/Releases/LC',
    });
  });

  it('refuses a folder inside the vault written with backslashes', () => {
    expect(
      checkPublishFolder('C:\\Users\\x\\Vaults\\LC\\Out', '', win),
    ).toEqual({ok: false, message: OUTSIDE});
  });

  it('refuses a relative folder', () => {
    expect(checkPublishFolder('Releases', '', win)).toEqual({
      ok: false,
      message: OUTSIDE,
    });
  });
});

const INSIDE = 'vault-folder: must be a folder inside the vault';

function vaultEnv(
  over: Partial<{
    vaultPath: string;
    compileOutputFolder: string;
    platform: 'darwin' | 'win32';
  }> = {},
) {
  return {
    vaultPath: VAULT,
    compileOutputFolder: 'Export',
    configDir: '.obsidian',
    platform: 'darwin' as const,
    kindOf: (p: string): PathKind =>
      ['Out', 'Export', 'Handouts'].includes(p)
        ? 'dir'
        : p === 'Out/Map.png'
          ? 'file'
          : 'none',
    ...over,
  };
}

describe('US-005 AC-2: vault-folder (macOS)', () => {
  it.each([
    ['Out', 'Out'],
    ['Out/', 'Out'],
    ['Out/Handouts', 'Out/Handouts'],
    ['Out/./Sub', 'Out/Sub'],
  ])('accepts %s as %s', (value, path) => {
    expect(checkVaultFolder(value, '', vaultEnv())).toEqual({ok: true, path});
  });

  it.each([
    ['Out/../Cards', INSIDE],
    ['../x', INSIDE],
    ['/Out', INSIDE],
    ['/Users/x/Vaults/LC/Out', INSIDE],
    ['~', INSIDE],
    ['~/Out', INSIDE],
    ['.obsidian', INSIDE],
    ['.obsidian/x', INSIDE],
    ['.', 'vault-folder: name a folder, not the vault root'],
    ['./', 'vault-folder: name a folder, not the vault root'],
    ['Out/Map.png', 'vault-folder: is a file'],
    ['Out\\Sub', 'vault-folder: use / between folders'],
  ])('refuses %j', (value, message) => {
    expect(checkVaultFolder(value, '', vaultEnv())).toEqual({
      ok: false,
      message,
    });
  });

  it('a folder named like the config folder but longer is fine', () => {
    expect(checkVaultFolder('.obsidian-notes', '', vaultEnv())).toEqual({
      ok: true,
      path: '.obsidian-notes',
    });
  });
});

describe('US-005 AC-2: vault-folder defaults and overrides (SCAR-019)', () => {
  it('empty everywhere → the Compile output folder', () => {
    expect(checkVaultFolder(undefined, '', vaultEnv())).toEqual({
      ok: true,
      path: 'Export',
    });
  });

  it('setting Handouts, game note without → Handouts', () => {
    expect(checkVaultFolder(undefined, 'Handouts', vaultEnv())).toEqual({
      ok: true,
      path: 'Handouts',
    });
  });

  it('setting Handouts, game note Out → Out', () => {
    expect(checkVaultFolder('Out', 'Handouts', vaultEnv())).toEqual({
      ok: true,
      path: 'Out',
    });
  });

  it('Windows: Out\\Sub is Out/Sub', () => {
    expect(
      checkVaultFolder('Out\\Sub', '', vaultEnv({platform: 'win32'})),
    ).toEqual({ok: true, path: 'Out/Sub'});
  });
});

const NOT_SET =
  'vault-folder: not set (game note or Settings → Publish → Vault copy folder); the publish report is saved there';
const inherited = (source: string, value: string, reason: string): string =>
  `vault-folder: ${source} "${value}" ${reason}; set a folder in the game note or Settings → Publish → Vault copy folder`;
const SETTING = 'the setting Vault copy folder';
const COMPILE = 'the Compile output folder';

describe('US-005 AC-5 item 1: nothing set (#113)', () => {
  it.each([
    [undefined, '', ''],
    ['', '', ''],
    ['  ', ' ', '  '],
  ])('note %j, setting %j, Compile %j', (note, setting, compile) => {
    expect(
      checkVaultFolder(note, setting, vaultEnv({compileOutputFolder: compile})),
    ).toEqual({ok: false, message: NOT_SET});
  });
});

const ROOT = 'vault-folder: name a folder, not the vault root';
const SLASHES = 'vault-folder: use / between folders';

/**
 * Every reason of the AC-5 table, in its order, on macOS; `own` is the AC-2
 * text the same value gets in the game note.
 */
const REASONS: [value: string, reason: string, own: string][] = [
  ['Out\\Sub', 'uses \\, not / between folders', SLASHES],
  ['~\\Out', 'uses \\, not / between folders', SLASHES],
  ['~', 'starts with ~', INSIDE],
  ['~/Out', 'starts with ~', INSIDE],
  ['~/../Out', 'starts with ~', INSIDE],
  ['/', 'is the vault root', INSIDE],
  ['.', 'is the vault root', ROOT],
  ['./', 'is the vault root', ROOT],
  ['/./', 'is the vault root', INSIDE],
  [VAULT, 'is an absolute path; it must start from the vault root', INSIDE],
  [
    `${VAULT}/Out`,
    'is an absolute path; it must start from the vault root',
    INSIDE,
  ],
  [
    '/Users/x/Desktop/../Vaults/LC/Out',
    'is an absolute path; it must start from the vault root',
    INSIDE,
  ],
  ['/Out', 'is outside the vault', INSIDE],
  ['/Users/x/Desktop/Out', 'is outside the vault', INSIDE],
  ['/Users/x/Vaults/LC-releases', 'is outside the vault', INSIDE],
  [`${VAULT}/../Out`, 'is outside the vault', INSIDE],
  ['C:/Out', 'is outside the vault', INSIDE],
  ['../Out', 'has ".." in it', INSIDE],
  ['Out/../Cards', 'has ".." in it', INSIDE],
  ['..', 'has ".." in it', INSIDE],
  ['.obsidian', "is in Obsidian's config folder", INSIDE],
  ['./.Obsidian/x', "is in Obsidian's config folder", INSIDE],
  ['Out/Map.png', 'is a file', 'vault-folder: is a file'],
];

describe('US-005 AC-5 item 3: an inherited value names its setting (#113)', () => {
  it.each(REASONS)('setting Vault copy folder %j: %s', (value, reason) => {
    expect(checkVaultFolder(undefined, value, vaultEnv())).toEqual({
      ok: false,
      message: inherited(SETTING, value, reason),
    });
  });

  it.each(REASONS)('Compile output folder %j: %s', (value, reason) => {
    expect(
      checkVaultFolder('', '', vaultEnv({compileOutputFolder: value})),
    ).toEqual({ok: false, message: inherited(COMPILE, value, reason)});
  });

  it('the value is shown without the spaces around it', () => {
    expect(checkVaultFolder(undefined, '  ~/Out ', vaultEnv())).toEqual({
      ok: false,
      message: inherited(SETTING, '~/Out', 'starts with ~'),
    });
  });

  it('the whole text of the story example', () => {
    expect(
      checkVaultFolder(
        undefined,
        '',
        vaultEnv({compileOutputFolder: '/Users/x/Desktop/Out'}),
      ),
    ).toEqual({
      ok: false,
      message:
        'vault-folder: the Compile output folder "/Users/x/Desktop/Out" is outside the vault; set a folder in the game note or Settings → Publish → Vault copy folder',
    });
  });

  it.each([
    [
      'C:\\Users\\x\\Vaults\\LC\\Out',
      'is an absolute path; it must start from the vault root',
    ],
    [
      'c:/users/x/vaults/lc',
      'is an absolute path; it must start from the vault root',
    ],
    ['D:\\Out', 'is outside the vault'],
    ['\\', 'is the vault root'],
    ['..\\Out', 'has ".." in it'],
  ])('Windows: %j %s, shown as written', (value, reason) => {
    expect(
      checkVaultFolder(
        undefined,
        value,
        vaultEnv({
          platform: 'win32',
          vaultPath: 'C:\\Users\\x\\Vaults\\LC',
        }),
      ),
    ).toEqual({ok: false, message: inherited(SETTING, value, reason)});
  });
});

describe('US-005 AC-5 item 2: a value in the game note keeps the AC-2 texts (#113)', () => {
  it.each(REASONS)('game note %j, bad settings too', (value, _reason, own) => {
    expect(
      checkVaultFolder(
        value,
        '~/Setting',
        vaultEnv({compileOutputFolder: '/Users/x/Desktop/Out'}),
      ),
    ).toEqual({ok: false, message: own});
  });

  it('a bad setting is not looked at when the game note has a good folder', () => {
    expect(checkVaultFolder('Out', '~/Setting', vaultEnv())).toEqual({
      ok: true,
      path: 'Out',
    });
  });

  it('a bad Compile output folder is not looked at when the setting is good', () => {
    expect(
      checkVaultFolder(
        undefined,
        'Handouts',
        vaultEnv({compileOutputFolder: '~/Out'}),
      ),
    ).toEqual({ok: true, path: 'Handouts'});
  });
});
