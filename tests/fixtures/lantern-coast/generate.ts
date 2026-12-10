// The invented game *Lantern Coast* as a vault on disk (SCAR-035: no real
// notes, names or book text). Generator only: each test writes its own copy
// into a temporary folder (SCAR-018, SCAR-047); nothing is kept in the repo.
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';

/** Sentences the tests look for inside the PDFs (SCAR-015). */
export const SENTENCES = {
  harbour:
    'The tide brings lantern oil to the harbour of Saltmere every second dawn.',
  lighthouse: 'Keeper Odrin trims the great wick while gulls circle the glass.',
  tideWhisper: 'A thin current carries your voice along the shore.',
  ropeSwing: 'You swing across a gap on a tarred rope.',
};

export const BOOK_PRESETS = ['A5 Lantern Print', 'A4 Lantern Screen'];
export const PRESETS_FOLDER = 'Obsidian2Typst/presets';
export const GAME_NOTE = 'Lantern Coast.md';
export const COMPILED_NOTE = 'Compiled/Lantern Coast Book.md';
export const EXTRA = 'Handouts/Character Sheet - Lantern Coast.pdf';

/** A one-page PDF with a correct cross-reference table (A4, empty page). */
export function onePagePdf(): Uint8Array {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>',
  ];
  let text = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(text.length);
    text += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = text.length;
  text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const at of offsets)
    text += `${String(at).padStart(10, '0')} 00000 n \n`;
  text += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(text);
}

/** The game note's text; `publishFolder` is absolute, outside the vault. */
export function gameNote(publishFolder: string, version = '1.2.0'): string {
  return [
    '---',
    'rpg-publisher: game',
    'title: Lantern Coast',
    `version: "${version}"`,
    'compile:',
    '  start: "[[Lantern Coast Book]]"',
    'books:',
    '  - preset: A5 Lantern Print',
    '    vault: true',
    '  - preset: A4 Lantern Screen',
    'cards:',
    '  - deck: "[[Spell Deck]]"',
    '    vault: true',
    '  - folder: Cards/Skills',
    '    name: Skills',
    'extras:',
    '  - file: "[[Character Sheet - Lantern Coast.pdf]]"',
    `publish-folder: ${publishFolder}`,
    'vault-folder: Out',
    '---',
    '',
    'The release of Lantern Coast.',
    '',
  ].join('\n');
}

const preset = (trimSize: string): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    `  trimSize: ${trimSize}`,
    '---',
    '',
  ].join('\n');

const card = (tags: string[], text: string): string =>
  ['---', 'tags:', ...tags.map((t) => `  - ${t}`), '---', text, ''].join('\n');

/** Every file of the vault, by vault path. */
export function lanternCoast(
  publishFolder: string,
): Record<string, string | Uint8Array> {
  return {
    [GAME_NOTE]: gameNote(publishFolder),
    'Lantern Coast Book.md': [
      '# Lantern Coast',
      '',
      '![[The Harbour]]',
      '',
      '![[The Lighthouse]]',
      '',
    ].join('\n'),
    'Chapters/The Harbour.md': `## The Harbour\n\n${SENTENCES.harbour}\n\nNets dry on the quay; the fishmongers sing in rounds.\n`,
    'Chapters/The Lighthouse.md': `## The Lighthouse\n\n${SENTENCES.lighthouse}\n\nThe stair has three hundred steps and one that creaks.\n`,
    [`${PRESETS_FOLDER}/A5 Lantern Print.md`]: preset('A5'),
    [`${PRESETS_FOLDER}/A4 Lantern Screen.md`]: preset('A4'),
    'Spell Deck.md': '- [[Tide Whisper]]\n- [[Lamp Ward]]\n',
    'Cards/Spells/Tide Whisper.md': card(['Tidecraft'], SENTENCES.tideWhisper),
    'Cards/Spells/Lamp Ward.md': card(
      ['Tidecraft', 'Warding'],
      'A ring of lamplight keeps the fog at arm’s length.',
    ),
    'Cards/Skills/Rope Swing.md': card(['Rigging'], SENTENCES.ropeSwing),
    'Cards/Skills/Net Cast.md': card(
      ['Rigging'],
      'You throw a weighted net over one target within reach.',
    ),
    [EXTRA]: onePagePdf(),
  };
}

/** Writes the vault into `root` (created). */
export function writeVault(
  root: string,
  files: Record<string, string | Uint8Array>,
): void {
  for (const [path, content] of Object.entries(files)) {
    const at = join(root, path);
    mkdirSync(dirname(at), {recursive: true});
    writeFileSync(at, content);
  }
}
