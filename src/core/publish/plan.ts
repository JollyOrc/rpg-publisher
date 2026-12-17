// US-006 AC-1, AC-2, AC-7: what a publish run will write — the release
// folder, the zip, every release file and vault copy — decided before
// anything is asked or written. Two files with the same name are refused,
// never numbered (SCAR-011), compared as the disk compares them: ignoring case.
import {cleanName, fillTemplate, type Templates} from './names';
import type {Game} from './game-note';
import {nameFold} from '../merge/name-key';

export type {Game} from './game-note';

export interface BookArtefact {
  entry: string;
  part: 'book';
  preset: string;
  releaseName: string;
  /** Used only when the book has encounters. */
  sheetReleaseName: string;
  vaultPath: string | null;
  sheetVaultPath: string | null;
}

export type CardsArtefact = {
  entry: string;
  part: 'cards';
  name: string;
  cardsPreset: string;
  releaseName: string;
  vaultPath: string | null;
} & ({deck: string} | {folder: string});

export interface ExtraArtefact {
  entry: string;
  part: 'extra';
  file: string;
  releaseName: string;
  vaultPath: string | null;
  /** The file already is its vault copy: it is not copied onto itself. */
  alreadyInVaultFolder: boolean;
}

export type Artefact = BookArtefact | CardsArtefact | ExtraArtefact;

export interface Plan {
  title: string;
  version: string;
  publishFolder: string;
  releaseFolder: string;
  zipPath: string;
  vaultFolder: string;
  artefacts: Artefact[];
}

export type PlanResult = {ok: true; plan: Plan} | {ok: false; errors: string[]};

const SHEET = ' - Encounter Sheet';

/** The encounter sheet's name: the book's name + ` - Encounter Sheet`. */
const sheetName = (bookName: string): string =>
  `${bookName.replace(/\.pdf$/, '')}${SHEET}.pdf`;

const baseName = (path: string): string => path.split('/').pop() ?? path;
const folderOf = (path: string): string =>
  path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';

/** `folder` and `name` joined by one `/` (SCAR-010). */
const join = (folder: string, name: string): string =>
  `${folder.replace(/\/+$/, '')}/${name}`;

/** US-006 | AC-6, AC-8: the report note's name in the vault folder, reserved. */
export const reportName = (title: string): string =>
  `${cleanName(title)} publish report.md`;

/** US-006 | AC-1: `<title> <version>`, each cleaned, for the release folder and zip. */
export const releaseBaseName = (title: string, version: string): string =>
  cleanName(`${cleanName(title)} ${cleanName(version)}`);

interface Named {
  entry: string;
  name: string;
  artefact: Artefact | null;
}

/** Why two artefacts got the same name, as a hint after the message (AC-2). */
function hint(
  a: Artefact | null,
  b: Artefact,
  template: (part: 'book' | 'cards') => string,
): string {
  if (a === null || a.part !== b.part) return '';
  if (a.part === 'book' && b.part === 'book') {
    if (!template('book').includes('<preset>'))
      return '; add <preset> to the name template';
    return nameFold(a.preset) === nameFold(b.preset)
      ? '; the same preset twice'
      : '';
  }
  if (a.part === 'cards') {
    return template('cards').includes('<deck>')
      ? '; set name:'
      : '; add <deck> to the name template';
  }
  return '';
}

/**
 * The first earlier name equal to `name`, ignoring case and the Unicode form
 * (NFC/NFD): a Mac disk does not tell `É` and `E` + U+0301 apart either, so
 * two such names would overwrite each other (RPG Publisher #98, measured).
 */
const clash = (seen: Named[], name: string): Named | undefined =>
  seen.find((s) => nameFold(s.name) === nameFold(name));

/** US-006 | AC-1, AC-2, AC-7: the plan for `game`, or every name clash. */
export function planRelease(game: Game, templates: Templates): PlanResult {
  const base = releaseBaseName(game.title, game.version);
  const values = {title: game.title, version: game.version};
  const vaultFolder = game.vaultFolder;
  const artefacts: Artefact[] = [];

  game.books.forEach((book, i) => {
    const v = {...values, preset: book.preset};
    const releaseName = fillTemplate(templates.releaseBookName, v);
    const vaultName = fillTemplate(templates.vaultBookName, v);
    artefacts.push({
      entry: `books[${i + 1}]`,
      part: 'book',
      preset: book.preset,
      releaseName,
      sheetReleaseName: sheetName(releaseName),
      vaultPath: book.vault ? join(vaultFolder, vaultName) : null,
      sheetVaultPath: book.vault
        ? join(vaultFolder, sheetName(vaultName))
        : null,
    });
  });
  game.cards.forEach((cards, i) => {
    const v = {...values, deck: cards.name};
    const source =
      'deck' in cards ? {deck: cards.deck} : {folder: cards.folder};
    artefacts.push({
      entry: `cards[${i + 1}]`,
      part: 'cards',
      ...source,
      name: cards.name,
      cardsPreset: game.cardsPreset,
      releaseName: fillTemplate(templates.releaseCardsName, v),
      vaultPath: cards.vault
        ? join(vaultFolder, fillTemplate(templates.vaultCardsName, v))
        : null,
    });
  });
  game.extras.forEach((extra, i) => {
    const name = baseName(extra.file);
    artefacts.push({
      entry: `extras[${i + 1}]`,
      part: 'extra',
      file: extra.file,
      releaseName: name,
      vaultPath: extra.vault ? join(vaultFolder, name) : null,
      alreadyInVaultFolder:
        extra.vault && nameFold(folderOf(extra.file)) === nameFold(vaultFolder),
    });
  });

  const errors: string[] = [];
  const release: Named[] = [];
  const vault: Named[] = [
    {entry: 'the publish report', name: reportName(game.title), artefact: null},
  ];
  const releaseTemplate = (part: 'book' | 'cards') =>
    part === 'book' ? templates.releaseBookName : templates.releaseCardsName;
  const vaultTemplate = (part: 'book' | 'cards') =>
    part === 'book' ? templates.vaultBookName : templates.vaultCardsName;

  for (const a of artefacts) {
    const names = [
      a.releaseName,
      ...(a.part === 'book' ? [a.sheetReleaseName] : []),
    ];
    const hit = names
      .map((name) => ({name, other: clash(release, name)}))
      .find((h) => h.other !== undefined);
    if (hit !== undefined)
      errors.push(
        `${a.entry}: same file name as ${hit.other!.entry} ("${hit.name}")${hint(hit.other!.artefact, a, releaseTemplate)}`,
      );
    for (const name of names) release.push({entry: a.entry, name, artefact: a});

    const paths = [
      a.vaultPath,
      ...(a.part === 'book' ? [a.sheetVaultPath] : []),
    ]
      .filter((p): p is string => p !== null)
      .map(baseName);
    const vaultHit = paths
      .map((name) => ({name, other: clash(vault, name)}))
      .find((h) => h.other !== undefined);
    if (vaultHit !== undefined)
      errors.push(
        `${a.entry}: same vault copy name as ${vaultHit.other!.entry} ("${vaultHit.name}")${hint(vaultHit.other!.artefact, a, vaultTemplate)}`,
      );
    for (const name of paths) vault.push({entry: a.entry, name, artefact: a});
  }
  if (errors.length > 0) return {ok: false, errors};

  return {
    ok: true,
    plan: {
      title: game.title,
      version: game.version,
      publishFolder: game.publishFolder,
      releaseFolder: join(game.publishFolder, base),
      zipPath: join(game.publishFolder, `${base}.zip`),
      vaultFolder,
      artefacts,
    },
  };
}
