// US-024 (#122) AC-3: the invented vault *Coast Watch → Signal Tower*, built
// from test inputs only (SCAR-035). The game note embeds the chapter
// *Signal Tower*; Compile's own compiler joins them, so the two Book routes
// read the note a real Publish Game run hands to Book. Nothing is kept in the
// repository: each test writes its own copy.
import {resolve} from 'node:path';
import {ICONS} from './entries-pdf';
import {png} from './images';

export const SENTENCE = 'The lantern stays lit.';
export const FOOTNOTE = 'The watch log keeps the count of burned wicks.';
export const MAP_CAPTION = 'Map of the Signal Tower stairs';
export const KEEP_HEADING = 'Lamp oil ledger';
export const KEEP_LAST = 'KEPTLAST closes the ledger.';
export const COLUMN_FIRST = 'COLFIRST opens the column section.';
export const COLUMN_LAST = 'COLLAST ends the column section.';
export const SHEET_HEADING = 'Encounter Sheet';

/** `n` filler paragraphs (about two lines each on A5). */
const filler = (n: number, word: string): string =>
  Array.from(
    {length: n},
    (_, i) =>
      `${word} ${i} lantern oil and rope for the harbour watch, kept dry in the tower store through the long autumn gales.`,
  ).join('\n\n');

export const NOTES: Record<string, string> = {
  'Coast Watch Book.md': [
    '# Coast Watch',
    '',
    `The harbour keeps its watch at dusk.[^log]`,
    '',
    '![[Signal Tower]]',
    '',
    '# Harbour ledger',
    '',
    'The watch changes at dawn.',
    '',
    `[^log]: ${FOOTNOTE}`,
    '',
  ].join('\n'),
  'Signal Tower.md': [
    '# Signal Tower',
    '',
    SENTENCE,
    '',
    `![${MAP_CAPTION}](Maps/Signal Tower map.png)`,
    '',
    filler(11, 'Stair'),
    '',
    '```o2t-keep',
    '```',
    '',
    `### ${KEEP_HEADING}`,
    '',
    filler(4, 'Ledger'),
    '',
    KEEP_LAST,
    '',
    '## Gallery %% columns %%',
    '',
    COLUMN_FIRST,
    '',
    filler(14, 'Gallery'),
    '',
    COLUMN_LAST,
    '',
    '## Night watch roster',
    '',
    '```o2t-encounter',
    `title: ${SHEET_HEADING}`,
    'rows:',
    '  - name: Harbour Gull',
    '    count: "2"',
    '    note: circling the glass',
    '  - name: Fog Wraith',
    '    count: "1"',
    '```',
    '',
  ].join('\n'),
};

export const ASSETS: Record<string, Uint8Array> = {
  'Maps/Signal Tower map.png': png(420, 300),
};

/** A preset note: A5, with or without facing pages, the encounter sheet on. */
export function presetNote(facing: boolean): string {
  return [
    '---',
    'schemaVersion: 1',
    'page:',
    '  trimSize: A5',
    `  facingPages: ${facing}`,
    'images:',
    '  minDpi: 0',
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    '    traits: [{key: move, label: Move}]',
    '    boxes: vigour',
    '    track:',
    '      - {label: Fine, icon: "Icons/fine.svg"}',
    '      - {label: Hurt, icon: "Icons/hurt.svg"}',
    '      - {label: Gone, icon: "Icons/gone.svg"}',
    '    trackKey: states',
    '    trackLabel: STATE',
    '    trackDefault: [Fine, Hurt, Gone]',
    '  encounterSheetFile: true',
    '---',
    '',
  ].join('\n');
}

export const PRESET_NAMES = {single: 'Coast Single', facing: 'Coast Facing'};
export const PRESETS_FOLDER = 'RPG Publisher/presets';

/** The game note: Publish Game compiles the book note and exports both presets. */
function gameNote(publishFolder: string): string {
  return [
    '---',
    'rpg-publisher: game',
    'title: Coast Watch',
    'version: "1.0.0"',
    'compile:',
    '  start: "[[Coast Watch Book]]"',
    'books:',
    `  - preset: ${PRESET_NAMES.single}`,
    '    vault: true',
    `  - preset: ${PRESET_NAMES.facing}`,
    `publish-folder: ${publishFolder}`,
    'vault-folder: Out',
    '---',
    '',
    'The invented game Coast Watch, for the manual check M30.',
    '',
  ].join('\n');
}

/**
 * Every file of the invented vault, by vault path, for a person who opens it in
 * Obsidian (M30): the game note, the book note, the chapter, the map, the icons
 * of the encounter sheet and the two presets. `publishFolder` is absolute and
 * outside the vault.
 */
export function coastWatchVault(
  publishFolder: string,
): Record<string, string | Uint8Array> {
  const files: Record<string, string | Uint8Array> = {
    'Coast Watch.md': gameNote(publishFolder),
    ...NOTES,
    ...ASSETS,
    [`${PRESETS_FOLDER}/${PRESET_NAMES.single}.md`]: presetNote(false),
    [`${PRESETS_FOLDER}/${PRESET_NAMES.facing}.md`]: presetNote(true),
  };
  for (const [path, svg] of Object.entries(ICONS))
    files[path] = new TextEncoder().encode(svg);
  return files;
}

const COMPILE = resolve(process.cwd(), '../compile/plugin/src/compiler');
interface VaultCompiler {
  compile(start: string): {content: string};
  readonly sourceToAssetMap: ReadonlyMap<string, string>;
}

/**
 * The note Publish Game hands to Book: Compile's compiler joins the game note
 * and the embedded chapter. Returns the compiled text and the assets Compile
 * copies beside it (path below the output folder → bytes).
 */
export async function compiledCoastWatch(): Promise<{
  content: string;
  assets: Map<string, Uint8Array>;
}> {
  const module = (await import(/* @vite-ignore */ COMPILE)) as {
    InMemoryVaultCompiler: new (
      files: Record<string, string>,
      options: Record<string, unknown>,
    ) => VaultCompiler;
  };
  const sources: Record<string, string> = {...NOTES};
  for (const path of Object.keys(ASSETS)) sources[path] = '';
  const compiler = new module.InMemoryVaultCompiler(sources, {
    enableTextMapper: false,
    assetFolder: 'assets',
    ignoredFolders: ['Compiled'],
  });
  const {content} = compiler.compile('Coast Watch Book.md');
  const assets = new Map<string, Uint8Array>();
  for (const [source, asset] of compiler.sourceToAssetMap)
    assets.set(asset, ASSETS[source] as Uint8Array);
  return {content, assets};
}
