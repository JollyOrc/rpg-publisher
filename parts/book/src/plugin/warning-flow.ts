// US-006: what the plugin does with the warnings of an export: strict-mode
// check, report file, vault note, notice, and the protocol handler's logic.
// The host (notices, file writes) is injected; nothing here imports Obsidian.
import type {Warning} from '../core/emit';
import {
  buildReport,
  escapeCell,
  finishedNotice,
  strictNotice,
  warningsNotePath,
} from '../core/report';
import type {TypstCompiler} from './compiler';
import {STRINGS} from './strings';
import {GOTO_ACTION, parseGoto} from '../../../../src/core/merge/goto-link';

/** The settings of US-006 (the screen that edits them is US-008). */
export interface WarningSettings {
  /** US-006 AC-4: any warning aborts the export. Off by default. */
  strictMode: boolean;
  /** US-006 AC-2b: vault folder of the warnings note; empty = vault root. */
  warningsNoteFolder: string;
}

export const DEFAULT_WARNING_SETTINGS: WarningSettings = {
  strictMode: false,
  warningsNoteFolder: '',
};

/** What `finishExport` needs from the plugin. */
export interface ExportHost {
  notice(text: string): void;
  /** Writes a file below the export folder (creates folders as needed). */
  writeExportFile(path: string, text: string): Promise<void>;
  /** Writes a note into the vault (creates folders as needed). */
  writeVaultFile(path: string, text: string): Promise<void>;
}

/** The note that is exported. */
export interface ExportSource {
  path: string;
  /** True when `path` is a vault path (the report can link to its lines). */
  inVault: boolean;
}

export interface FinishExportOptions {
  warnings: readonly Warning[];
  source: ExportSource;
  exportDir: string;
  settings: WarningSettings;
  host: ExportHost;
  /**
   * Writes the `.typ`, the assets and the PDF; not called on a strict abort.
   * Returns `{failed: true}` when the export did not succeed (US-007 AC-4):
   * the report files are still written, the success notice is not shown.
   * US-028 AC-5: may return `{warnings}` found by the compile (the image fit
   * warnings); they join the report and the notice, never the strict check.
   */
  writeOutput: () => Promise<
    void | {failed: true} | {cancelled: true} | {warnings: readonly Warning[]}
  >;
  /** US-042 AC-11: the PDF's file name, named by the finished notice. */
  pdfName: string;
  /** US-024 AC-4: report metadata does not change warning counts or line links. */
  diagnostic?: () =>
    | {identity: NonNullable<TypstCompiler['identity']>; failure?: string}
    | undefined;
  cancelled?: () => boolean;
}

/**
 * US-006 AC-2, AC-2b, AC-3, AC-4, AC-7, AC-9: in strict mode a warning aborts
 * before anything is written; otherwise the output, the report file, the vault
 * note and the notice follow, in this order.
 */
export async function finishExport(
  options: FinishExportOptions,
): Promise<{aborted: boolean; failed?: true; cancelled?: true}> {
  const {warnings, source, host, settings} = options;
  const notePath = warningsNotePath(source.path, settings.warningsNoteFolder);
  if (settings.strictMode && warnings.length > 0) {
    host.notice(strictNotice(warnings));
    return {aborted: true};
  }
  const output = await options.writeOutput();
  // US-042 AC-9 (P4): after a cancel nothing more is written.
  if (
    options.cancelled?.() ||
    (output !== undefined && 'cancelled' in output)
  ) {
    return {aborted: false, cancelled: true};
  }
  // US-028 AC-5 (decision 8): the compile's warnings after the strict check,
  // merged by line (stable: the conversion's first on a tie).
  const all =
    output !== undefined && 'warnings' in output
      ? [...warnings, ...output.warnings].sort((a, b) => a.line - b.line)
      : warnings;
  const reportPath = `${options.exportDir.replace(/\/+$/, '')}/export-warnings.md`;
  const diagnostic = options.diagnostic?.();
  const messages = STRINGS.nativeTypst;
  const suffix =
    diagnostic === undefined
      ? ''
      : [
          '',
          `- ${messages.reportEngine}: ${messages.diagnosticEngine(
            diagnostic.identity.engine === 'native'
              ? messages.native
              : messages.bundled,
            diagnostic.identity.version,
          )}`,
          ...(diagnostic.failure === undefined
            ? []
            : [
                `- ${messages.reportFailure}: ${escapeCell(diagnostic.failure).replace(/[<>*_`]/g, '\\$&')}`,
              ]),
          '',
        ].join('\n');
  await host.writeExportFile(reportPath, buildReport(all) + suffix);
  if (options.cancelled?.()) return {aborted: false, cancelled: true};
  await host.writeVaultFile(
    notePath,
    buildReport(all, {linkFile: source.inVault ? source.path : null}) + suffix,
  );
  if (options.cancelled?.()) return {aborted: false, cancelled: true};
  if (output !== undefined && 'failed' in output)
    return {aborted: false, failed: true};
  // US-042 AC-11: the finished notice, with or without warnings.
  host.notice(
    finishedNotice({
      pdf: options.pdfName,
      folder: options.exportDir.replace(/\/+$/, ''),
      warnings: all.length,
    }),
  );
  return {aborted: false};
}

/** US-006 AC-2b: where a click on a report line goes. */
export interface GotoTarget {
  file: string;
  line: number;
}

/** The parameters of `obsidian://rpg-publisher-goto` (and the old `obsidian2typst-goto`). */
export type GotoParams = Readonly<Record<string, string | undefined>>;

/** US-006 AC-2b: file and line of a link; null without a file; line 1 if invalid. */
export function gotoTarget(params: GotoParams): GotoTarget | null {
  // RPG Publisher #2: the one reader of the link (its US-001 AC-7), same rules.
  return parseGoto(GOTO_ACTION, params);
}

/**
 * US-006 AC-2b: the body of the protocol handler; `openAt` opens the note.
 * Gives what `openAt` gives (#203: the promise of the opening), or undefined
 * when the link has no file.
 */
export function handleGoto<T>(
  params: GotoParams,
  openAt: (file: string, line: number) => T,
): T | undefined {
  const target = gotoTarget(params);
  return target === null ? undefined : openAt(target.file, target.line);
}
