// #201: the export of the open note, as the command and the ribbon menu run it
// (`plugin/actions.ts`: `exportNoteAt` with the active path; US-008 AC-15,
// US-042 AC-1). Moved here from `src/plugin/export-command.ts`, where only the
// tests used it.
import {
  exportNoteAt,
  type CommandStatus,
  type ExportCommandDeps,
} from '../../src/plugin/export-command';
import type {ExportResult} from '../../src/plugin/run-export';

/** US-008 AC-15: exports the note `deps.notes.activePath()` names. */
export function exportCurrentNote(
  deps: ExportCommandDeps,
): Promise<{status: CommandStatus} | ExportResult> {
  return exportNoteAt(deps, deps.notes.activePath());
}
