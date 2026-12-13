// US-001 AC-2 (commands) and AC-3 (D2, the ribbon): the tables the shell
// registers from. `was` is the old plugin's full command id
// (`<old plugin id>:<command id>`); null for a command that is new.

export interface CommandEntry {
  /** The old full id, or null for a new command. */
  was: string | null;
  /** Where a new command is registered when it comes from an embedded part. */
  registeredBy?: string;
  /** The new id; Obsidian shows it as `rpg-publisher:<id>`. */
  id: string;
  /** The new name; Obsidian shows it as `RPG Publisher: <name>`. */
  name: string;
}

/** US-001 | AC-2: every old command with its new id and name, then the new ones. */
export const COMMANDS: readonly CommandEntry[] = [
  {
    was: 'obsidian-vault-compiler:compile-vault',
    id: 'compile-vault',
    name: 'Compile vault',
  },
  {
    was: 'obsidian-vault-compiler:compile-vault-dialog',
    id: 'compile-vault-dialog',
    name: 'Compile vault…',
  },
  {
    was: null,
    registeredBy: 'obsidian-vault-compiler:cancel-map-rendering',
    id: 'cancel-map-rendering',
    name: 'Cancel map rendering',
  },
  {
    was: 'obsidian2typst:export-current-note',
    id: 'book-export-current-note',
    name: 'Export current note as book',
  },
  {
    was: 'obsidian2typst:export-dialog',
    id: 'book-export-dialog',
    name: 'Export book…',
  },
  {
    was: 'obsidian2typst:open-style-panel',
    id: 'book-open-style-panel',
    name: 'Open book style panel',
  },
  {
    was: 'obsidian2typst:check-compiler',
    id: 'check-compiler',
    name: 'Check compiler (developer)',
  },
  {
    was: 'game-card-creator:create-cards-dialog',
    id: 'cards-dialog',
    name: 'Create cards…',
  },
  {
    was: 'game-card-creator:create-cards-from-saved-selection',
    id: 'cards-from-saved-selection',
    name: 'Create cards from the saved selection',
  },
  {
    was: 'game-card-creator:create-cards-from-deck-note',
    id: 'cards-from-deck-note',
    name: 'Create cards from this deck note',
  },
  {was: null, id: 'publish-game', name: 'Publish game…'},
];

/** US-001 | AC-2: the entry for an embedded part's command, or null if it has none. */
export function commandFor(
  oldPluginId: string,
  oldCommandId: string,
): CommandEntry | null {
  const partCommand = `${oldPluginId}:${oldCommandId}`;
  return (
    COMMANDS.find((c) => (c.registeredBy ?? c.was) === partCommand) ?? null
  );
}

/** US-001 | AC-3 (D2): the one ribbon icon and the fixed items of its menu, before the book presets. */
export const RIBBON = {
  icon: 'book-open-check',
  title: 'RPG Publisher',
  items: [
    'Publish game…',
    'Compile vault…',
    'Export book…',
    'Create cards…',
    'Open book style panel',
  ],
};

/** US-001 | AC-3: the command each fixed ribbon item runs (by new id). */
export const RIBBON_COMMANDS: Readonly<Record<string, string>> = {
  'Publish game…': 'publish-game',
  'Compile vault…': 'compile-vault-dialog',
  'Export book…': 'book-export-dialog',
  'Create cards…': 'cards-dialog',
  'Open book style panel': 'book-open-style-panel',
};

/** US-001 | AC-4: the one section of RPG Publisher's items in the file, files and editor menus. */
export const MENU_SECTION = 'rpg-publisher';
