// US-012 #37: declarative Cards pages. The shell owns the settings index,
// data snapshot, Help and Copy debug info. All writes still use Cards' queue.
import {errorMessage} from '../../core/error';
import {
  AbstractInputSuggest,
  Notice,
  PluginSettingTab,
  type Setting,
  type SettingDefinition,
  type SettingDefinitionItem,
  type SettingDefinitionList,
  type SettingGroupItem,
  type App,
  type Plugin,
  type TextComponent,
} from 'obsidian';
import type {ReplaceDialog} from '../../core/run/confirm';
import type {NoteKind} from '../../core/run/kinds';
import type {CardsSettings} from '../../core/run/settings';
import {readSettingsFile} from '../settings-file';
import {TAB} from '../strings';
import {commitSetting, type CommitResult, type SettingsStore} from './commit';
import {
  fieldKey,
  FIELDS,
  groupsOf,
  isShown,
  redraws,
  valueOf,
  type FieldDef,
} from './fields';
import {
  dialogStart,
  folderDialogAvailable,
  homeFolder,
  pickOutputFolder,
  windowEnv,
  type DialogEnv,
} from './folder-dialog';
import {commitRule, suggestFolders} from './rules';
import {
  FEATURE_ROWS,
  firstProblemSection,
  sectionTitle,
  RESETTABLE,
  resetSection,
  resetSectionDialog,
  sectionOf,
  SECTIONS,
  type SectionId,
} from './sections';
import {gridLine, schemeLine, statusLine} from './status';

/** What `main.ts` hands to the tab. */
export interface TabDeps {
  store: SettingsStore;
  vaultRoot(): string;
  /** The vault's folders now (for the suggestions). */
  folders(): string[];
  folderExists(folder: string): boolean;
  /** US-009 AC-11: whether the vault has a note at this path now (read at each draw). */
  noteExists(path: string): boolean;
  /** Asks the question; `false` is Cancel. */
  confirm(dialog: ReplaceDialog): Promise<boolean>;
  /** Whether a folder of the disk exists (the dialog's start folder). */
  exists(path: string): Promise<boolean>;
}

/** The suggestions of the vault's folders under a rule's folder field. */
class FolderSuggest extends AbstractInputSuggest<string> {
  constructor(
    app: App,
    input: HTMLInputElement,
    private readonly folders: () => string[],
    private readonly picked: (folder: string) => void,
  ) {
    super(app, input);
  }
  protected override getSuggestions(query: string): string[] {
    return suggestFolders(query, this.folders());
  }
  override renderSuggestion(value: string, el: HTMLElement): void {
    el.setText(value);
  }
  override selectSuggestion(value: string): void {
    this.setValue(value);
    this.close();
    this.picked(value);
  }
}

/** A rule row that is not saved yet (its folder is still empty). */
interface PendingRule {
  kind: NoteKind;
}

const KIND_OPTIONS: Record<NoteKind, string> = {
  skill: 'skill',
  spell: 'spell',
  creature: 'creature',
};

/** The field definitions of `ids`, in the order given. */
const defsOf = (ids: readonly string[]): FieldDef[] =>
  ids.map((id) => FIELDS.find((f) => f.id === id)!);

export class GameCardCreatorSettingTab extends PluginSettingTab {
  private pending: PendingRule | null = null;
  private snapshot: () => unknown = () => null;
  private rebuild: () => void = () => this.update();
  private readonly feedback = new Set<(settings: CardsSettings) => void>();
  private readonly flush = new Set<() => void>();
  private visit = 0;

  constructor(
    app: App,
    plugin: Plugin,
    private readonly deps: TabDeps,
  ) {
    super(app, plugin);
  }

  /** US-012 AC-2: a child contributes definitions to the one registered tab. */
  connectSettings(read: () => unknown, refresh: () => void): void {
    this.snapshot = read;
    this.rebuild = refresh;
  }

  /** US-012 AC-6: indexing is synchronous and never writes a setting. */
  private current(): CardsSettings {
    return readSettingsFile(this.snapshot()).settings;
  }

  /** US-012 AC-3: flush before the host removes a focused editor. */
  override hide(): void {
    this.visit++;
    for (const fire of this.flush) fire();
    this.flush.clear();
    this.feedback.clear();
    this.pending = null;
  }

  /** US-012 AC-6: expose five pages and name the first one needing attention. */
  override getSettingDefinitions(): SettingGroupItem[] {
    const settings = this.current();
    const result: SettingGroupItem[] = [this.status()];
    for (const section of SECTIONS) {
      const items: SettingDefinitionItem[] = [];
      if (section.id === 'kinds') {
        items.push(this.status(), this.ruleList(settings));
      } else if (section.id === 'titles') {
        for (const feature of FEATURE_ROWS) {
          const sizes = defsOf(feature.fields);
          items.push({
            type: 'page',
            name: feature.title,
            items: [
              this.field(defsOf([feature.toggle])[0]!),
              ...sizes.map((def) => this.field(def)),
            ],
          });
        }
      } else {
        const page =
          section.id === 'output'
            ? 'main'
            : section.id === 'properties'
              ? 'properties'
              : 'layout';
        for (const {group, fields} of groupsOf(page)) {
          const rows = fields
            .filter((def) => sectionOf(def.id) === section.id)
            .map((def) => this.field(def));
          if (!rows.length) continue;
          if (group === 'Sheet')
            rows.push(this.line(TAB.grid, (s) => gridLine(s.sheet)));
          if (group === 'Scheme note')
            rows.push(
              this.line(TAB.scheme, (s) => {
                const path = s.schemeNote.trim();
                return (
                  schemeLine(
                    s,
                    path === '' ? null : this.deps.noteExists(path),
                  ) ?? ''
                );
              }),
            );
          items.push({type: 'group', heading: group, items: rows});
        }
      }
      if (RESETTABLE.includes(section.id))
        items.push({
          name: TAB.resetSection,
          render: (row) => {
            row.addButton((button) =>
              button
                .setButtonText(TAB.resetButton)
                .setDestructive()
                .onClick(() => this.reset(section.id)),
            );
          },
        });
      result.push({
        type: 'page',
        name: section.title,
        desc: section.description,
        items,
      });
    }
    return result;
  }

  /** US-012 AC-6: report the same readiness checks as the command. */
  private status(): SettingDefinition {
    return this.line(TAB.status, (settings) => {
      const root = this.deps.vaultRoot();
      const config = this.app.vault.configDir;
      const problem = firstProblemSection(settings, root, config);
      const status = statusLine(settings, root, config);
      return problem
        ? status + '\n' + TAB.firstProblem(sectionTitle(problem))
        : status;
    });
  }

  /** US-012 AC-6: update mounted lines without rebuilding a text editor. */
  private line(
    name: string,
    read: (settings: CardsSettings) => string,
  ): SettingDefinition {
    return {
      name,
      searchable: false,
      render: (row) => {
        const el = row.descEl.createDiv({cls: 'gcc-status'});
        const show = (settings: CardsSettings) => el.setText(read(settings));
        this.feedback.add(show);
        show(this.current());
        return () => {
          this.feedback.delete(show);
        };
      },
    };
  }

  /** US-012 AC-6: only offer sizes when their kind uses equal title bars. */
  private field(def: FieldDef): SettingDefinition {
    const shown = () => isShown(def, this.current());
    return {
      name: def.label,
      visible: shown,
      searchable: shown,
      render: (row) => {
        const error = row.descEl.createDiv({cls: 'gcc-error'});
        const value = valueOf(this.current(), def.id);
        if (def.kind === 'toggle') {
          row.addToggle((toggle) =>
            toggle.setValue(value === true).onChange(async (on) => {
              const result = await this.commit(def.id, on, error);
              if (!result.ok)
                toggle.setValue(valueOf(this.current(), def.id) === true);
              else if (redraws(def.id)) this.rebuild();
            }),
          );
          return;
        }
        let dispose = () => {};
        row.addText((text) => {
          text.setValue(String(value));
          dispose = this.bindInput(
            text.inputEl,
            text.getValue(),
            (typed) => void this.commit(def.id, typed, error),
          ).dispose;
          if (def.id === 'outputFolder') this.addChooser(row, text, error);
        });
        return dispose;
      },
    };
  }

  /** US-012 AC-6: one pending row, outside the stored priority order. */
  private ruleList(settings: CardsSettings): SettingDefinitionList {
    const rows = [...settings.kindRules];
    if (this.pending) rows.push({folder: '', kind: this.pending.kind});
    return {
      type: 'list',
      heading: sectionTitle('kinds'),
      items: rows.map(({folder, kind}, index) => ({
        name: TAB.rule(index + 1),
        render: (row) =>
          this.ruleRow(
            row,
            index,
            folder,
            kind,
            index === settings.kindRules.length,
          ),
      })),
      addItem: {
        name: TAB.addRule,
        action: () => {
          if (this.pending) return;
          this.pending = {kind: 'skill'};
          this.rebuild();
        },
      },
      onDelete: (index) =>
        void this.deleteRule(index, index === settings.kindRules.length),
    };
  }

  private env(): DialogEnv {
    return windowEnv();
  }

  /**
   * US-007 | AC-3 (SCAR-013, SCAR-017): the one place an input commits: on Enter (decided by
   * `fieldKey`: not during a composition) and when it loses the focus, once per typed change.
   */
  private bindInput(
    input: HTMLInputElement,
    last: string,
    commit: (typed: string) => void,
  ): {fire: () => void; dispose: () => void} {
    let committed = last;
    const fire = (): void => {
      if (!this.flush.has(fire) || input.value === committed) return;
      committed = input.value;
      commit(input.value);
    };
    input.addEventListener('keydown', (event) => {
      if (fieldKey(event) === 'commit') fire();
    });
    input.addEventListener('blur', fire);
    this.flush.add(fire);
    return {
      fire,
      dispose: () => {
        fire();
        this.flush.delete(fire);
      },
    };
  }

  /** US-007 | AC-4: the one place a field is committed. */
  private async commit(
    id: string,
    raw: string | boolean,
    error: HTMLElement,
  ): Promise<CommitResult> {
    const result = await commitSetting(
      {
        store: this.deps.store,
        vaultRoot: () => this.deps.vaultRoot(),
        configDir: () => this.app.vault.configDir,
      },
      id,
      raw,
    );
    error.setText(result.ok ? '' : result.message);
    const settings = this.current();
    for (const show of this.feedback) show(settings);
    return result;
  }

  /** US-007 | AC-5: `Choose folder…`, only when a system dialog could open. */
  private addChooser(
    row: Setting,
    text: TextComponent,
    error: HTMLElement,
  ): void {
    if (!folderDialogAvailable(this.env())) return;
    row.addButton((button) =>
      button.setButtonText(TAB.chooseFolder).onClick(async () => {
        const visit = this.visit;
        const initial = text.getValue();
        const outcome = await pickOutputFolder({
          env: this.env(),
          startAt: async () =>
            dialogStart(
              String(valueOf(this.current(), 'outputFolder')),
              this.homeFolder(),
              (path) => this.deps.exists(path),
            ),
          commit: (path) =>
            visit === this.visit &&
            text.getValue() === initial &&
            text.inputEl.isConnected
              ? this.commit('outputFolder', path, error)
              : Promise.resolve({ok: false, message: ''}),
        });
        if (
          outcome === null ||
          visit !== this.visit ||
          text.getValue() !== initial ||
          !text.inputEl.isConnected
        )
          return;
        if (outcome.path !== '') text.setValue(outcome.path);
        error.setText(outcome.message);
        if (outcome.saved) this.rebuild();
      }),
    );
  }

  private homeFolder(): string {
    return homeFolder(this.env());
  }

  /** US-007 | AC-6: one kind rule row; a pending one is saved when its folder is typed. */
  private ruleRow(
    row: Setting,
    index: number,
    folder: string,
    kind: NoteKind,
    isPending: boolean,
  ): () => void {
    let dispose = () => {};
    const note = row.descEl.createDiv({cls: 'gcc-error'});
    if (!isPending && folder.trim() !== '' && !this.deps.folderExists(folder)) {
      note.setText(TAB.folderNotInVault(folder.trim()));
      note.addClass('gcc-warning');
    }
    let chosen: NoteKind = kind;
    let typed = folder;
    const save = (text: string): void => {
      typed = text;
      void this.setRule(index, text, chosen, note, isPending);
    };
    row.addText((text) => {
      text.setValue(folder).setPlaceholder(TAB.folderPlaceholder);
      const binding = this.bindInput(text.inputEl, folder, save);
      const suggest = new FolderSuggest(
        this.app,
        text.inputEl,
        () => this.deps.folders(),
        (value) => {
          text.setValue(value);
          binding.fire();
        },
      );
      dispose = () => {
        binding.dispose();
        suggest.close();
      };
    });
    row.addDropdown((dropdown) =>
      dropdown
        .addOptions(KIND_OPTIONS)
        .setValue(kind)
        .onChange((value) => {
          chosen = value as NoteKind;
          if (isPending) {
            if (this.pending !== null) this.pending.kind = chosen;
          } else {
            void this.setRule(index, typed, chosen, note, false);
          }
        }),
    );
    return dispose;
  }

  private async setRule(
    index: number,
    folder: string,
    kind: NoteKind,
    note: HTMLElement,
    isPending: boolean,
  ): Promise<void> {
    const result = await commitRule(this.ruleDeps(), {
      op: 'set',
      index,
      rule: {folder, kind},
    });
    if (!result.ok) {
      note.removeClass('gcc-warning');
      note.setText(result.message);
      return;
    }
    if (isPending) this.pending = null;
    this.rebuild();
  }

  private async deleteRule(index: number, isPending: boolean): Promise<void> {
    if (isPending) {
      this.pending = null;
      this.rebuild();
      return;
    }
    const result = await commitRule(this.ruleDeps(), {op: 'delete', index});
    if (!result.ok) {
      new Notice(result.message);
      return;
    }
    this.rebuild();
  }

  private ruleDeps() {
    return {
      store: this.deps.store,
      vaultRoot: () => this.deps.vaultRoot(),
      configDir: () => this.app.vault.configDir,
      folderExists: (folder: string) => this.deps.folderExists(folder),
    };
  }

  /** US-013 | AC-10 (SCAR-014): asks first, the focus on Cancel; then only this section's keys. */
  private async reset(section: SectionId): Promise<void> {
    if (!(await this.deps.confirm(resetSectionDialog(section)))) return;
    try {
      await resetSection({store: this.deps.store}, section);
    } catch (error) {
      new Notice(errorMessage(error));
    }
    this.rebuild();
  }
}
