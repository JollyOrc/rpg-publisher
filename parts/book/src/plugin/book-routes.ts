// US-024 AC-3 (#122): the two Book routes — Export current note and the Book
// artefact of Publish Game — over one set of ports: the shared lock, the
// engine selector, the plugin's lifetime and the preview pause. The plugin
// entry point supplies the dependencies; nothing here imports Obsidian, so
// the tests drive the same functions the plugin calls (SCAR-003, SCAR-023).
import type {BookCompilerChoice} from './compiler/book-engine';
import type {TypstCompiler} from './compiler';
import {compileFonts} from './compile-fonts';
import type {ExportRequest} from './export-command';
import {publishExportRun, type PublishExportDeps} from './publish-export';
import {
  runExport,
  type ExportLock,
  type ExportResult,
  type RunExportHost,
} from './run-export';

/** What both Book routes are built over. */
export interface BookRouteDeps {
  /** The bundled service; the native one is chosen per artefact. */
  compiler: TypstCompiler;
  lock: ExportLock;
  /** Chooses and validates the engine of one artefact (cancellable). */
  prepareEngine: (signal: AbortSignal) => Promise<BookCompilerChoice>;
  /** Aborted when the plugin unloads. */
  lifetime: AbortSignal;
  /** US-012 AC-9: the preview waits while a Book export runs. */
  preview: {exportStarted(): void; exportFinished(): void};
  bundledFonts: () => Promise<Uint8Array[]>;
}

/**
 * US-024 AC-3 | US-008 AC-15, US-007 AC-1: Export current note. `host` writes
 * into the vault and the export folder. The run holds the lock from its start
 * and chooses its engine under it.
 */
export function directBookRoute(
  deps: BookRouteDeps,
  host: (request: ExportRequest) => RunExportHost,
): (request: ExportRequest) => Promise<ExportResult> {
  return async (request) =>
    runExport({
      ...request,
      host: host(request),
      compiler: deps.compiler,
      lock: deps.lock,
      prepareEngine: deps.prepareEngine,
      lifetime: deps.lifetime,
      started: () => deps.preview.exportStarted(),
      finished: () => deps.preview.exportFinished(),
      fonts: compileFonts(await deps.bundledFonts(), request.fonts),
    });
}

/**
 * US-024 AC-3 | RPG Publisher #6: the Book artefact of Publish Game; the same
 * ports as the direct route, the publish writer and date policy of
 * `publishExportRun`.
 */
export function publishBookRoute(
  deps: BookRouteDeps,
): PublishExportDeps['run'] {
  return publishExportRun({
    compiler: deps.compiler,
    bundledFonts: deps.bundledFonts,
    lock: deps.lock,
    prepareEngine: deps.prepareEngine,
    lifetime: deps.lifetime,
    started: () => deps.preview.exportStarted(),
    finished: () => deps.preview.exportFinished(),
  });
}
