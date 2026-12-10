// US-001 AC-9 (D5): RPG Publisher stays paused while any old plugin is
// enabled — they register the same note blocks and jump-link actions, and
// what Obsidian does with a block language registered twice is not measured
// (SCAR-024); the pause avoids depending on it.

/** The old plugins, in the order the notice names them. */
export const OLD_PLUGINS: readonly (readonly [id: string, name: string])[] = [
  ['obsidian-vault-compiler', 'Obsidian Vault Compiler'],
  ['obsidian2typst', 'Obsidian2Typst'],
  ['game-card-creator', 'Game Card Creator'],
];

/** US-001 | AC-9: the notice naming exactly the enabled old plugins, or null when none is. */
export function pauseNotice(enabledPluginIds: Iterable<string>): string | null {
  const enabled = new Set(enabledPluginIds);
  const names = OLD_PLUGINS.filter(([id]) => enabled.has(id)).map(
    ([, name]) => name,
  );
  if (names.length === 0) return null;
  return `RPG Publisher is paused: disable ${names.join(', ')} first (they register the same note blocks).`;
}
