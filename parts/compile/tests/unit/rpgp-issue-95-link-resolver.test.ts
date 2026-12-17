/**
 * RPG Publisher #95, the plugin's lookup (`ObsidianLinkResolver`): when
 * Obsidian's link database finds nothing, the fallback search over the vault's
 * files compares names in NFC, as `InMemoryVaultCompiler` does. Obsidian's own
 * answer (`getFirstLinkpathDest`) is faked here as "nothing", which is the
 * case the issue reports; what the real one answers for a name in the other
 * form was not measured (needs Obsidian). Synthetic names only (SCAR-035).
 */
import {describe, it, vi} from 'vitest';
import assert from 'node:assert/strict';

vi.mock('obsidian', () => ({TFile: class TFile {}}));

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');

const load = async () =>
  (await import('../../plugin/src/resolver.ts')).ObsidianLinkResolver;

const appWith = (paths: string[]) =>
  ({
    metadataCache: {getFirstLinkpathDest: () => null},
    vault: {
      getFiles: () =>
        paths.map((path) => ({path, name: path.split('/').pop() ?? path})),
    },
  }) as never;

describe('RPG Publisher #95: the fallback search of the plugin lookup', () => {
  for (const [label, written, stored] of [
    ['link NFC, file NFD', NFC, NFD],
    ['link NFD, file NFC', NFD, NFC],
  ] as const) {
    it(`finds a file named in the other form: ${label}`, async () => {
      const Resolver = await load();
      const path = `Notes/${stored('Éclat')}.md`;
      const resolver = new Resolver(appWith([path, 'Notes/Other.md']));
      assert.equal(resolver.resolve(`${written('Éclat')}.md`, 'Book.md'), path);
      assert.equal(
        resolver.resolve(`${written('éclat')}.md#Heading`, 'x.md'),
        path,
      );
    });
  }

  it('still answers null for a name that is not there', async () => {
    const Resolver = await load();
    const resolver = new Resolver(appWith(['Notes/Other.md']));
    assert.equal(resolver.resolve(`${NFC('Éclat')}.md`, 'Book.md'), null);
  });
});
