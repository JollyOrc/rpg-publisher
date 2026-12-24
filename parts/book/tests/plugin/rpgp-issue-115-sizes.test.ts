// RPG Publisher #115, US-023 AC-9 *Copied once*: the sizes reach the search in
// the plugin's own route (SCAR-031): Obsidian's file record gives them, and the
// preparation that export, preview and Publish Game share passes them on.
import {describe, expect, it, vi} from 'vitest';
import {createVaultFiles} from '../../src/plugin/obsidian/vault-access';
import {prepareNote, type PrepareDeps} from '../../src/plugin/prepare-note';
import {presetNote, previewRig} from '../support/book-rig';
import {png} from '../support/images';

vi.mock('obsidian', async () => await import('../support/fake-obsidian'));

const NOTE = 'Sample/Rules.md';
const LAMP = 'Layout/lamp.png';
const COPY = 'Sample/assets/lamp.png';

/** An `App` over `files`: what `createVaultFiles` asks of Obsidian. */
function appOver(files: Record<string, Uint8Array>) {
  const reads: string[] = [];
  const records = Object.entries(files).map(([path, data]) => ({
    path,
    stat: {ctime: 0, mtime: 0, size: data.length},
  }));
  const app = {
    vault: {
      getFiles: () => records,
      getFileByPath: (path: string) =>
        records.find((f) => f.path === path) ?? null,
      readBinary: async (file: {path: string}) => {
        reads.push(file.path);
        return files[file.path]!.slice().buffer;
      },
    },
  };
  return {app: app as never, reads};
}

describe('#115 the vault reader knows the sizes', () => {
  it('sizeOf is the size of Obsidian’s file record and reads nothing', () => {
    const {app, reads} = appOver({[LAMP]: new Uint8Array(1234)});
    const files = createVaultFiles(app);
    expect(files.sizeOf?.(LAMP)).toBe(1234);
    expect(files.sizeOf?.('Layout/gone.png')).toBeUndefined();
    expect(reads).toEqual([]);
  });
});

describe('#115 preparing a book with a header picture', () => {
  /** Prepares the note over the real vault reader; gives reads and copies. */
  async function prepared(files: Record<string, Uint8Array>) {
    const {app, reads} = appOver({[NOTE]: new Uint8Array(1), ...files});
    const rig = await previewRig(
      presetNote(
        'page:',
        '  header:',
        '    right:',
        `      - picture: {path: "${LAMP}"}`,
      ),
      '# Harbour Watch\n\n![](assets/lamp.png)\n',
    );
    const deps: PrepareDeps = {
      ...rig.deps,
      vault: {...createVaultFiles(app), readText: async () => null},
    };
    const result = await prepareNote(deps, NOTE);
    if (!result.ok) throw new Error(result.message);
    return {reads, copies: result.uses.map((a) => a.to).sort()};
  }

  const lamp = png(40, 30);
  const others = Object.fromEntries(
    Array.from({length: 20}, (_, i) => [
      `Sample/assets/a${i}.png`,
      new Uint8Array([...lamp, ...Array<number>(i + 1).fill(0)]),
    ]),
  );

  it('the other pictures of the folder are not read, the shared one is copied once', async () => {
    const {reads, copies} = await prepared({
      [LAMP]: lamp,
      [COPY]: lamp,
      ...others,
    });
    expect(reads.filter((path) => path in others)).toEqual([]);
    expect(copies).toEqual(['assets/lamp.png']);
  });

  it('control: another picture of the same size is copied beside it', async () => {
    const other = lamp.slice();
    other[other.length - 1] = other[other.length - 1]! ^ 1;
    const {copies} = await prepared({[LAMP]: lamp, [COPY]: other, ...others});
    expect(copies).toEqual(['assets/_external/lamp.png', 'assets/lamp.png']);
  });
});
