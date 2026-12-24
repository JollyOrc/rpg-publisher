// RPG Publisher #6 (its US-006 step 4, AC-3, AC-5, AC-10): one book export
// for Publish Game — the compiled note with a named preset into a named
// folder. Unlike the export command it asks nothing and saves nothing: no
// dialog, no `activePreset`, no `lastExportFolders` (measured 2026-12-10:
// only the dialog path writes settings). The conversion and the run are the
// export command's own (`convertNote`, `runPrepared`), so strict mode and
// every warning apply as to a normal export. Nothing here imports Obsidian.
import {exportNames} from '../core/compile';
import {withoutDate} from '../core/compile/no-date';

export {withoutDate};
import type {ExportProgress} from '../core/export-progress';
import {warningsNoteName} from '../core/report';
import {
  runPrepared,
  type ExportCommandDeps,
  type ExportRequest,
} from './export-command';
import {compileFonts} from './compile-fonts';
import {createDiskWriter} from './disk-writer';
import {convertNote, noteNameOf, type PrepareDeps} from './prepare-note';
import {
  runExport,
  type ExportLock,
  type ExportResult,
  type RunExportOptions,
} from './run-export';
import {STRINGS} from './strings';

/** What a publish export needs: the preparation's deps and a run. */
export interface PublishExportDeps extends PrepareDeps {
  /**
   * Runs a converted export into `request.exportDir`; the run's notices go
   * to `notice` (they become the failure's reason), and its warnings note
   * goes into the export folder, not the vault (US-006 AC-3).
   */
  run(
    request: ExportRequest,
    notice: (text: string) => void,
  ): Promise<ExportResult>;
}

export interface PublishExportRequest {
  /** The compiled note's vault path. */
  notePath: string;
  preset: string;
  /** Absolute folder (the release's `_build/book/<preset>`). */
  folder: string;
}

export type PublishExportOutcome =
  | {
      ok: true;
      /** Absolute paths of what the run writes; the sheet may be absent. */
      pdf: string;
      sheet: string;
      /** The warnings note written into `folder` (links to the lines). */
      warningsNote: string;
      warnings: number;
    }
  | {ok: false; reason: string};

/** The last notice, without its leading mark (❌, ⚠️), as a failure's reason. */
function reasonOf(notices: string[], fallback: string): string {
  const last = notices[notices.length - 1];
  return last === undefined ? fallback : last.replace(/^[^\p{L}\p{N}]+/u, '');
}

/**
 * RPG Publisher #6 | US-006 step 4, AC-5, AC-10: exports the note at
 * `request.notePath` with the preset `request.preset` into `request.folder`.
 * The warnings are counted through the run's progress hook (the conversion's
 * and the run's lists); the progress never cancels (publish cancels between
 * artefacts, AC-11). A refused preset, a refused conversion, a strict-mode
 * stop, a compile error or a busy export is `{ok: false}` with the reason.
 */
export async function exportBookForPublish(
  deps: PublishExportDeps,
  request: PublishExportRequest,
): Promise<PublishExportOutcome> {
  const used = deps.presets.use(request.preset);
  if (!used.ok) return {ok: false, reason: used.error};
  const prepared = await convertNote(
    deps,
    request.notePath,
    request.preset,
    used.preset,
  );
  if (!prepared.ok) return {ok: false, reason: prepared.message};

  let warnings = 0;
  const progress: ExportProgress = {
    step: () => undefined,
    warnings: (list) => void (warnings += list.length),
    end: () => undefined,
    cancel: () => undefined,
    cancelled: false,
    onCancel: () => () => undefined,
  };
  const notices: string[] = [];
  const commandDeps: ExportCommandDeps = {
    ...deps,
    exportDialog: async () => null,
    notice: (text) => void notices.push(text),
    run: (r) => deps.run(r, (text) => void notices.push(text)),
  };
  const result = await runPrepared(commandDeps, {
    path: request.notePath,
    selected: {active: request.preset, preset: used.preset},
    prepared,
    folder: request.folder,
    progress,
  });
  const folder = request.folder.replace(/\/+$/, '');
  const names = exportNames(noteNameOf(request.notePath));
  switch (result.status) {
    case 'exported':
      return {
        ok: true,
        pdf: `${folder}/${names.pdf}`,
        sheet: `${folder}/${names.sheetPdf}`,
        warningsNote: `${folder}/${warningsNoteName(request.notePath)}`,
        warnings,
      };
    case 'busy':
      return {ok: false, reason: STRINGS.publish.busy};
    case 'cancelled':
      return {ok: false, reason: 'cancelled'};
    case 'aborted':
      return {ok: false, reason: reasonOf(notices, STRINGS.publish.strict)};
    default:
      return {ok: false, reason: reasonOf(notices, result.status)};
  }
}

/**
 * RPG Publisher #6 | US-006 AC-3: the `run` of a publish export — the export
 * run (`runExport`) with a host that writes everything into the export
 * folder: the files as always, and the warnings note there too (by its own
 * name) instead of into the vault; notices go to the caller. One lock with
 * the plugin's exports (one export at a time, US-007 AC-3). The plugin and
 * the integration test both build their run with this. Its PDFs carry
 * no creation date (`withoutDate`, AC-6).
 */
export function publishExportRun(options: {
  compiler: RunExportOptions['compiler'];
  bundledFonts: () => Promise<Uint8Array[]>;
  lock: ExportLock;
  prepareEngine?: RunExportOptions['prepareEngine'];
  lifetime?: AbortSignal;
  started?: () => void;
  finished?: () => void;
}): PublishExportDeps['run'] {
  return async (request, notice) => {
    const dir = request.exportDir.replace(/\/+$/, '');
    const disk = createDiskWriter(dir);
    const fallback = request.fallback;
    return runExport({
      ...request,
      typ: withoutDate(request.typ),
      ...(request.sheetTyp === undefined || request.sheetTyp === null
        ? {}
        : {sheetTyp: withoutDate(request.sheetTyp)}),
      ...(fallback === undefined
        ? {}
        : {
            fallback: async () => {
              const note = await fallback();
              return note === null
                ? null
                : {...note, typ: withoutDate(note.typ)};
            },
          }),
      host: {
        notice,
        writeExportFile: (path, text) => disk.writeText(path, text),
        writeExportBytes: (path, data) => disk.writeBytes(path, data),
        writeVaultFile: (path, text) =>
          disk.writeText(
            `${dir}/${path.slice(path.lastIndexOf('/') + 1)}`,
            text,
          ),
      },
      compiler: options.compiler,
      fonts: compileFonts(await options.bundledFonts(), request.fonts),
      lock: options.lock,
      prepareEngine: options.prepareEngine,
      lifetime: options.lifetime,
      started: options.started,
      finished: options.finished,
    });
  };
}
