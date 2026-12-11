// US-005 AC-4, AC-5, AC-7, AC-8, AC-9 (SCAR-014, SCAR-016, SCAR-022, SCAR-031):
// the runner the commands call. Every decision lives here, with injected
// dependencies; `main.ts` (US-008) only builds the dependencies. Settings, the
// output folder and what exists in it are read when a run starts, never earlier.
import {errorMessage} from '../core/error';
import {planDeck} from '../core/run/deck';
import {outputNames, runName} from '../core/run/names';
import {checkOutputFolder} from '../core/run/output';
import {warningsFile} from '../core/run/report';
import {runCards, type CompileExtra} from '../core/run/run';
import type {StatblockApi} from '../core/creature/statblock';
import {expandSelection, type SelectedItem} from '../core/run/select';
import {checkCardsSettings, type CardsSettings} from '../core/run/settings';
import type {CardWarning} from '../core/skill/read';
import type {DiskWriter} from './disk-writer';
import {
  firstProblemSection,
  sectionTitle,
  type SectionId,
} from './settings/sections';
import {RUN} from './strings';

/** RPG Publisher US-001 AC-8: the Book part's statblock answer over a preset (null: the active one). */
export type StatblockSource = (
  preset: string | null,
) => StatblockApi | undefined;

/** US-005 AC-9: what the runner needs from the outside. Nothing here writes the vault (AC-10). */
export interface RunnerDeps {
  /** The settings, read when the run starts. */
  settings(): Promise<CardsSettings> | CardsSettings;
  /** The vault's own folder on disk (never an output folder). */
  vaultRoot(): string;
  /** The vault's config folder (`Vault#configDir`). */
  configDir(): string;
  /** The text of a note; rejects when it cannot be read. */
  readNote(path: string): Promise<string>;
  /** Obsidian's lookup of a link target from a note. */
  resolve(
    target: string,
    deckPath: string,
  ): {path: string; isNote: boolean} | null;
  /** The paths of all notes with this name. */
  notesNamed(name: string): string[];
  /** The files below a folder of the vault. */
  notesBelow(folder: string): string[];
  /**
   * US-004 AC-3 (RPG Publisher US-001 AC-8): the Book part's statblock answer
   * over the book preset `preset` (null: the active one); read at each run,
   * never kept. Optional, and may give nothing: then creature cards are
   * refused (`NO_BOOK`).
   */
  statblockApi?: StatblockSource;
  /**
   * Compiles Typst: the PDF (null when none), the fit facts, a message. `extra`
   * (US-004 AC-12) is the files and fonts of a creature sheet, for this compile.
   */
  compile(
    source: string,
    extra?: CompileExtra,
  ): Promise<{
    pdf: Uint8Array | null;
    facts: unknown[];
    message?: string;
  }>;
  /**
   * US-010 AC-4: the faces of the compile's fonts (the compile service's
   * answer: the faces, or why there are none). Optional: without it there is no
   * glyph check.
   */
  coverage?(
    fonts: readonly Uint8Array[],
  ): Promise<
    | {ok: true; faces: {family: string; coverage: number[]}[]}
    | {ok: false; message: string}
  >;
  /** True when the path (the output folder) is a file. */
  isFile(path: string): Promise<boolean>;
  /** The one writer for an output folder. */
  writerFor(folder: string): DiskWriter;
  /** Asks to replace the files (both are named); false is `Cancel`. */
  confirmReplace(files: string[]): Promise<boolean>;
  notice(text: string): void;
  /**
   * US-008 AC-4: the path of the settings file; a refusal for a setting names
   * it. Optional: without it the notices are as before.
   */
  settingsFile?(): string;
}

/** RPG Publisher #6 (its US-006 step 5): one card run for Publish Game. */
export interface PublishCardsRequest {
  /** A deck note, or the items of a folder run. */
  deck?: {path: string; name: string};
  items?: readonly SelectedItem[];
  /** The name of the files (`<name> cards.pdf`). */
  name: string;
  /** Absolute folder replacing the `outputFolder` setting for this run. */
  outputFolder: string;
  /** RPG Publisher US-006 step 5 (D9): the book preset of the statblock look. */
  cardsPreset: string;
}

/** RPG Publisher #6: how a publish card run ended. */
export type PublishCardsOutcome =
  | {
      ok: true;
      pdf: string;
      warningsFile: string;
      pages: number;
      warnings: number;
    }
  | {ok: false; reason: string};

/** US-005 AC-9: the runner. */
export interface CardsRunner {
  runDeck(deck: {path: string; name: string}): Promise<void>;
  runSelection(items: readonly SelectedItem[]): Promise<void>;
  isRunning(): boolean;
}

/** RPG Publisher #6: the runner with the publish entry (the commands need only `CardsRunner`). */
export interface PublishingCardsRunner extends CardsRunner {
  /**
   * RPG Publisher #6 (its US-006 step 5, AC-10): a run into `outputFolder`
   * that asks nothing (the folder is the release's fresh `_build/cards`),
   * shows no notice (they become the reason) and saves no setting.
   */
  runForPublish(request: PublishCardsRequest): Promise<PublishCardsOutcome>;
}

/** A path in `folder`, with the separator the folder uses. */
const inFolder = (folder: string, name: string): string =>
  `${folder}${folder.includes('\\') && !folder.includes('/') ? '\\' : '/'}${name}`;

/**
 * US-005 AC-4 to AC-9: a runner over `deps`. One run at a time; a run starts
 * with the refusals (settings, output folder), then the replace question, and
 * only then reads a note; a run that gives no PDF writes nothing.
 */
export function createCardsRunner(deps: RunnerDeps): PublishingCardsRunner {
  let running = false;

  /**
   * US-008 AC-4, US-013 AC-11: a refusal for a setting, naming the section that holds the
   * problem and the settings file when the file is known.
   */
  const refuse = (
    text: string,
    section: SectionId,
    say: (text: string) => void = (t) => deps.notice(t),
  ): PublishCardsOutcome => {
    say(
      deps.settingsFile
        ? RUN.seeSettings(text, sectionTitle(section), deps.settingsFile())
        : text,
    );
    return {ok: false, reason: text};
  };

  /** The notes of a run and the warnings of finding them. */
  type Plan = {notes: string[]; warnings: CardWarning[]};

  /** RPG Publisher #6: the publish run's folder and its notice sink. */
  type Publish = {
    outputFolder: string;
    cardsPreset: string;
    say: (text: string) => void;
  };

  async function go(
    name: string,
    plan: () => Promise<Plan>,
    publish?: Publish,
  ): Promise<PublishCardsOutcome> {
    const say = publish?.say ?? ((t: string) => deps.notice(t));
    const fail = (text: string): PublishCardsOutcome => {
      say(text);
      return {ok: false, reason: text};
    };
    if (running) return fail(RUN.busy);
    running = true;
    try {
      const saved = await deps.settings();
      const settings =
        publish === undefined
          ? saved
          : {...saved, outputFolder: publish.outputFolder};
      const issues = checkCardsSettings(
        settings,
        deps.vaultRoot(),
        deps.configDir(),
      );
      if (issues.length > 0) {
        return refuse(
          RUN.cannot(issues.join('; ')),
          firstProblemSection(settings, deps.vaultRoot(), deps.configDir()) ??
            'output',
          say,
        );
      }
      const checked = checkOutputFolder(
        settings.outputFolder,
        deps.vaultRoot(),
        deps.configDir(),
      );
      if (!checked.ok) {
        return refuse(RUN.cannot(checked.message), 'output', say);
      }
      const folder = checked.folder;
      if (await deps.isFile(folder)) {
        return refuse(RUN.cannot(RUN.outputIsFile(folder)), 'output', say);
      }

      const names = outputNames(name);
      const pdfPath = inFolder(folder, names.pdf);
      const reportPath = inFolder(folder, names.warnings);
      const writer = deps.writerFor(folder);
      // RPG Publisher #6: a publish run writes into a fresh build folder; no question.
      if (publish === undefined) {
        const exists = await Promise.all([
          writer.exists(pdfPath),
          writer.exists(reportPath),
        ]);
        if (
          exists.some(Boolean) &&
          !(await deps.confirmReplace([pdfPath, reportPath]))
        ) {
          return fail(RUN.cancelled);
        }
      }

      const planned = await plan();
      const result = await runCards(planned.notes, settings, {
        read: (path) => deps.readNote(path),
        ...(deps.statblockApi === undefined
          ? {}
          : {
              statblockApi: () =>
                deps.statblockApi!(publish?.cardsPreset ?? null),
            }),
        compile: (source, extra) => deps.compile(source, extra),
        // US-010 AC-4: a refusal of the service is the run's "coverage cannot be read".
        ...(deps.coverage === undefined
          ? {}
          : {
              coverage: async (fonts: readonly Uint8Array[]) => {
                const answer = await deps.coverage!(fonts);
                if (!answer.ok) throw new Error(answer.message);
                return answer.faces;
              },
            }),
      });
      if (!result.ok) {
        say(RUN.failed(result.message));
        return {ok: false, reason: result.message};
      }
      const warnings = [...planned.warnings, ...result.warnings];
      await writer.ensureFolder();
      await writer.writeBytes(pdfPath, result.pdf);
      await writer.writeText(reportPath, warningsFile(name, warnings));
      say(RUN.done(result.cards, result.pages, warnings.length, folder));
      return {
        ok: true,
        pdf: pdfPath,
        warningsFile: reportPath,
        pages: result.pages,
        warnings: warnings.length,
      };
    } catch (error) {
      const message = errorMessage(error);
      say(RUN.failed(message));
      return {ok: false, reason: message};
    } finally {
      running = false;
    }
  }

  /** The plan of a deck note's run. */
  const deckPlan = (deck: {path: string}) => async (): Promise<Plan> => {
    const text = await deps.readNote(deck.path);
    return planDeck(deck.path, text, {
      resolve: (target, from) => deps.resolve(target, from),
      notesNamed: (n) => deps.notesNamed(n),
    });
  };
  /** The plan of a run over files and folders. */
  const selectionPlan =
    (items: readonly SelectedItem[]) => async (): Promise<Plan> => ({
      notes: expandSelection(items, (folder) => deps.notesBelow(folder)),
      warnings: [],
    });

  return {
    isRunning: () => running,
    runDeck: async (deck) => void (await go(deck.name, deckPlan(deck))),
    runSelection: async (items) =>
      void (await go(runName(items), selectionPlan(items))),
    runForPublish: (request) => {
      const publish: Publish = {
        outputFolder: request.outputFolder,
        cardsPreset: request.cardsPreset,
        say: () => undefined,
      };
      if (request.deck !== undefined)
        return go(request.name, deckPlan(request.deck), publish);
      return go(request.name, selectionPlan(request.items ?? []), publish);
    },
  };
}
