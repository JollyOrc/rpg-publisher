// US-008 — the parts that only Obsidian can run are checked here as far as text
// can show (the rest is the manual checks M2 and M3 in
// docs/technical/manual-checks/M02.md and M03.md). Source of truth:
// docs/user-stories/US-008-presets-and-settings.md.
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {readCheck} from '../support/manual-checks';
import {settingsSource} from '../support/settings-source';
import {STRINGS} from '../../src/plugin/strings';

const main = readFileSync('src/plugin/main.ts', 'utf8');
const port = readFileSync('src/plugin/obsidian/vault-port.ts', 'utf8');
const tab = settingsSource();
const dialog = readFileSync('src/plugin/settings/dialog.ts', 'utf8');
const m2 = readCheck('M2');
const m3 = readCheck('M3');
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies?: Record<string, string>;
};

describe('US-008 AC-15 wiring in src/plugin/main.ts', () => {
  it('US-007 AC-1: registers the command Export current note with the id export-current-note', () => {
    expect(main).toMatch(/addCommand\(\{[^}]*id: 'export-current-note'/s);
    // US-042 AC-14 (amended at T6): the text is in the string table.
    expect(main).toContain('name: STRINGS.commands.exportNote');
    expect(STRINGS.commands.exportNote).toBe('Export current note');
  });

  it('US-008 AC-8: loads and saves plugin data and adds the settings tab', () => {
    expect(main).toContain('loadData(');
    expect(main).toContain('saveData(');
    expect(main).toContain('addSettingTab(');
    expect(main).toContain('RESET_NOTICE');
  });

  it('US-008 AC-3: starts the preset store at layout ready and disposes it on unload', () => {
    expect(main).toContain('onLayoutReady(');
    expect(main).toMatch(/onunload\(\)[^{]*\{[^}]*presets\.dispose\(\)/s);
  });
});

describe('US-008 AC-3 and AC-7 the vault port', () => {
  it('US-008 AC-7: renames and deletes through the file manager, so that links and the trash setting are respected', () => {
    expect(port).toContain('fileManager.renameFile(');
    expect(port).toContain('fileManager.trashFile(');
  });

  it('US-008 AC-7: never modifies or permanently deletes a vault file', () => {
    // US-022 AC-7 (2026-10-22): the one exception is the atomic write of a
    // preset field, `process`, called only by the `changePreset` action
    // after the question (text check in the US-022 tests); export and
    // preview never reach it.
    expect(port).not.toMatch(/vault\.(modify|delete|append)\(/);
    expect(port.match(/vault\.process\(/g) ?? []).toHaveLength(1);
    expect(port).not.toMatch(/adapter\.(write|remove|rmdir)\(/);
    // RPG Publisher US-007 AC-4 (2026-12-11): the developer command "Check
    // compiler" appends its line to `o2t-check.md` through the Vault API
    // (before: the adapter, which this check did not see); nothing else.
    expect(main).not.toMatch(/vault\.(modify|delete|append)\(/);
    expect(main.match(/vault\.process\(/g) ?? []).toHaveLength(1);
    expect(main).toMatch(/'o2t-check\.md'[\s\S]{0,200}vault\.process\(/);
  });

  it('US-008 AC-3: listens to create, modify, delete and rename events', () => {
    for (const event of ['create', 'modify', 'delete', 'rename']) {
      expect(port, event).toContain(`'${event}'`);
    }
  });
});

describe('US-008 AC-1 the settings tab', () => {
  // US-029 AC-1 (G2): the Defaults are no longer one section; their rows
  // are spread over Page, Text and Book (us-029-settings-tab tests the drawn
  // sections), so `Defaults` left this list.
  it('US-008 AC-1: has sections for the presets, the presets folder, strict mode and the warnings folder', () => {
    // US-042 AC-14 (amended at T6): the texts are in the string table.
    for (const [entry, text] of [
      [STRINGS.sections.presets, 'Presets'],
      [STRINGS.tab.presetsFolder, 'Presets folder'],
      [STRINGS.features.strictMode, 'Strict mode'],
      [STRINGS.tab.warningsFolder, 'Warnings note folder'],
    ]) {
      expect(entry).toBe(text);
    }
    for (const entry of [
      'STRINGS.sections.presets',
      'STRINGS.tab.presetsFolder',
      'STRINGS.features.strictMode',
      'STRINGS.tab.warningsFolder',
    ]) {
      expect(tab, entry).toContain(entry);
    }
  });

  it('US-008 AC-5: offers create, duplicate, rename and delete of a preset, and shows the error of an invalid one', () => {
    // US-042 AC-14 (amended at T6): the texts are in the string table.
    for (const [entry, text] of [
      ['STRINGS.tab.newPreset', 'New preset'],
      ['STRINGS.details.duplicate', 'Duplicate'],
      ['STRINGS.details.rename', 'Rename'],
      ['STRINGS.details.delete', 'Delete'],
    ] as const) {
      expect(tab, entry).toContain(entry);
      const [, group, key] = entry.split('.');
      expect(
        (STRINGS as unknown as Record<string, Record<string, string>>)[group!]![
          key!
        ],
      ).toBe(text);
    }
    expect(tab).toContain('formatPresetError');
  });

  it('US-008 AC-1: changes the Defaults only through setDefaults, so a refused value keeps the previous one', () => {
    expect(tab).toContain('setDefaults(');
  });
});

describe('US-008 AC-17 the dialogs use the tested rules', () => {
  it('US-008 AC-17: the name dialog confirms with Enter through isConfirmKey and focuses the field', () => {
    expect(tab).toContain('isConfirmKey(');
    expect(tab).toContain("'keydown'");
    expect(tab).toMatch(/\.focus\(\)/);
  });

  // US-029 AC-6 (#113): Delete moved from the tab's row into the preset
  // screen (`presetScreenActions`, used by main.ts's openDetails); the rule
  // is the same.
  it('US-008 AC-17: Delete goes through deletePreset and neither the tab nor the preset screen calls presets.remove itself', () => {
    const main = readFileSync('src/plugin/main.ts', 'utf8');
    const open = main.slice(main.indexOf('private openDetails('));
    expect(open.slice(0, open.indexOf('\n  }\n'))).toContain(
      'presetScreenActions(',
    );
    const actions = readFileSync(
      'src/plugin/settings/preset-actions.ts',
      'utf8',
    );
    expect(actions).toContain('deletePreset(');
    // `deps.remove(name)` in details.ts is the screen's call of this very
    // deletePreset path; the store's own remove is what is forbidden.
    expect(actions).not.toMatch(/(presets|store)\.remove\(/);
    expect(tab).not.toMatch(/(presets|store)\.remove\(/);
    expect(tab).toContain('deps.remove(name)');
    expect(dialog).toMatch(/store\.remove\(/);
  });

  it('US-008 AC-17: the confirmation focuses Cancel, not Delete', () => {
    expect(tab).toMatch(/cancel[A-Za-z.]*\.focus\(\)/i);
    expect(tab).not.toMatch(/delete[A-Za-z]*Button\.focus\(\)/i);
  });

  it('US-008 AC-17: dialog.ts does not import Obsidian, so the rules run in the tests', () => {
    expect(dialog).not.toMatch(/from 'obsidian'/);
  });
});

describe('US-008 manual procedures and dependencies', () => {
  it('US-008 AC-16: M2 names the preset folder, a live edit, an invalid preset and a rename on another device', () => {
    expect(m2).toContain('# M2 — ');
    expect(m2).toContain('Obsidian2Typst/presets');
    expect(m2).toMatch(/invalid/i);
    expect(m2).toMatch(/sync/i);
  });

  it('US-008 AC-16: M3 runs Export current note on a real note with a template and checks the files in the folder', () => {
    expect(m3).toContain('# M3 — ');
    expect(m3).toContain('Obsidian2Typst: Export current note');
    expect(m3).toContain('template.typ');
    expect(m3).toContain('export-warnings.md');
  });

  it('US-008 AC-17: M2 has steps for the keyboard, Cancel and Escape', () => {
    expect(m2).toMatch(/keyboard/i);
    expect(m2).toMatch(/Escape/);
    expect(m2).toContain('Cancel');
  });

  it('US-008 AC-4: package.json pins yaml to an exact version', () => {
    expect(pkg.dependencies?.['yaml']).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
