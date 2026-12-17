// RPG Publisher #98, Cards side: the names that two texts of the author share
// compare in Unicode NFC, so `é` typed precomposed (c3 a9) and `e` + U+0301
// (65 cc 81) are one name: the property names of the settings against the
// note's header (skill and spell cards), the three section headings of a
// creature card, the tags of the scheme table against the note's tags, and
// the notes that bear a name (the deck's ambiguity warning). Case is still
// ignored where it was ignored; the output keeps the author's spelling.
// Source of truth: Compile US-3.1 "Unicode forms" (RPG Publisher #95, #98).
// Synthetic names only (SCAR-035); the bytes of both forms are asserted.
import {describe, expect, it} from 'vitest';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readCreature} from '../../src/core/creature/read';
import {DEFAULT_CREATURE} from '../../src/core/creature/settings';
import {branchesOf, tagKey} from '../../src/core/scheme/branches';
import {readSkill} from '../../src/core/skill/read';
import {
  DEFAULT_SKILL,
  checkSkillSettings,
  type SkillSettings,
} from '../../src/core/skill/settings';
import {vaultAccess, type AppLike} from '../../src/plugin/obsidian-deps';
import {suggestFolders} from '../../src/plugin/settings/rules';

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

/** [label, the settings' form, the note's form]. */
const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['setting NFC, note NFD', NFC, NFD],
  ['setting NFD, note NFC', NFD, NFC],
];

describe('RPG Publisher #98: the test names are in two forms', () => {
  it('NFC and NFD of the same letter differ in bytes', () => {
    expect(hex(NFC('é'))).toBe('c3a9');
    expect(hex(NFD('é'))).toBe('65cc81');
  });
});

for (const [label, setting, note] of PAIRS) {
  describe(`RPG Publisher #98 (US-002): skill properties, ${label}`, () => {
    const s = (over: Partial<SkillSettings>): SkillSettings => ({
      ...DEFAULT_SKILL,
      ...over,
    });

    it('the forms differ in bytes', () => {
      expect(hex(setting('étiquettes'))).not.toBe(hex(note('étiquettes')));
    });

    it('the tags property in the other form is found', () => {
      const {card} = readSkill(
        'skills/Reed Sweep.md',
        `---\n${note('étiquettes')}:\n  - Melee\n---\nText.\n`,
        s({tagsProperty: setting('étiquettes')}),
      );
      expect(card.tags).toEqual(['Melee']);
    });

    it('a details property in the other form is found, and its label is the setting’s', () => {
      const {card} = readSkill(
        'skills/Reed Sweep.md',
        `---\n${note('durée')}: action\n---\nText.\n`,
        s({timingProperty: setting('durée')}),
      );
      expect(card.details.map((d) => d.value)).toContain('action');
    });
  });

  describe(`RPG Publisher #98 (US-004): creature headings, ${label}`, () => {
    it('a section heading in the other form is found; nothing is missing', () => {
      const text = `---\nvigour: 1\n---\n### ${note('Réflexes')}\nRun.\n\n### Actions\nBite.\n`;
      const {card, warnings} = readCreature('creatures/Fen Hare.md', text, {
        ...DEFAULT_CREATURE,
        instinctsHeading: setting('Réflexes'),
      });
      expect(card.instincts.length).toBe(1);
      expect(warnings.map((w) => w.code)).not.toContain(
        'CREATURE_SECTION_MISSING',
      );
    });
  });

  describe(`RPG Publisher #98 (US-009): scheme tags, ${label}`, () => {
    it('a tag in the other form selects the row; the row keeps its own spelling', () => {
      const rows = [
        {tag: setting('Sortilège'), colour: '#e4f0a8', icon: 'skull', line: 3},
      ];
      expect(tagKey(setting('Sortilège'))).toBe(tagKey(note('Sortilège')));
      expect(branchesOf([`#${note('sortilège')}`], rows)).toEqual(rows);
    });
  });

  describe(`RPG Publisher #98 (US-007): the folder suggestions, ${label}`, () => {
    it('a typed name finds the folder stored in the other form', () => {
      const folders = [`Decks/${note('Éclat')}`, 'Decks/Other'];
      expect(suggestFolders(setting('éclat'), folders)).toEqual([folders[0]]);
    });
  });

  describe(`RPG Publisher #98 (US-005): notes named like a link, ${label}`, () => {
    // Two notes whose names differ only in form: a bare link finds both.
    const file = (path: string) => {
      const base = path.replace(/^.*\//, '').replace(/\.md$/, '');
      return {path, basename: base, extension: 'md'};
    };
    const app = (files: string[]): AppLike => ({
      vault: {
        read: async () => '',
        getMarkdownFiles: () => files.map(file),
        getAbstractFileByPath: () => null,
        adapter: {},
        configDir: '.obsidian',
      },
      metadataCache: {getFirstLinkpathDest: () => null},
    });

    it('a name in the other form lists the note, sorted by path', () => {
      const files = [
        `Spells/${note('Éclat')}.md`,
        `Skills/${note('Éclat')}.md`,
      ];
      expect(vaultAccess(app(files)).notesNamed(setting('Éclat'))).toEqual([
        `Skills/${note('Éclat')}.md`,
        `Spells/${note('Éclat')}.md`,
      ]);
    });

    it('both forms are listed together (the ambiguity is not hidden)', () => {
      const files = [`Skills/${NFC('Éclat')}.md`, `Spells/${NFD('Éclat')}.md`];
      expect(vaultAccess(app(files)).notesNamed(setting('Éclat'))).toEqual(
        files,
      );
    });
  });
}

describe('RPG Publisher #98 (US-002): two settings that name one property in two forms', () => {
  it('are refused as one property', () => {
    const issues = checkSkillSettings({
      ...DEFAULT_SKILL,
      timingProperty: NFC('durée'),
      kindProperty: NFD('durée'),
    });
    expect(issues.some((i) => /both name/.test(i))).toBe(true);
  });
});

describe('RPG Publisher #98 AC-3 (SCAR-017): no name is normalised outside the helper', () => {
  const root = fileURLToPath(new URL('../../src', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? files(path)
        : path.endsWith('.ts')
          ? [path]
          : [];
    });
  const code = (path: string): string[] =>
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));

  it('`normalize(` is not called anywhere in Cards', () => {
    for (const path of files(root)) {
      expect(
        code(path).filter((line) => line.includes('.normalize(')),
        path,
      ).toEqual([]);
    }
  });

  it('the files that match names call `toLowerCase` nowhere but on a file extension: they fold through `nameFold`', () => {
    for (const name of [
      'core/skill/read.ts',
      'core/skill/settings.ts',
      'core/creature/read.ts',
      'core/scheme/branches.ts',
      'plugin/obsidian-deps.ts',
      'plugin/settings/rules.ts',
    ]) {
      expect(
        code(join(root, name)).filter(
          (line) =>
            line.includes('toLowerCase') && !line.includes('.extension.'),
        ),
        name,
      ).toEqual([]);
    }
  });
});
