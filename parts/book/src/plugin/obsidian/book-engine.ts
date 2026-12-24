// RPG Publisher #122: wire the machine-local store, native validation and bundled services.
import type {App} from 'obsidian';
import type {TypstCompiler} from '../compiler';
import {
  createBookEngineSettings,
  selectBookCompiler,
} from '../compiler/book-engine';
import {nativeBookAvailable} from '../compiler/book-native-capability';
import {
  createNativeBookCompiler,
  prepareNativeTypst,
  validateNativeTypst,
} from '../compiler/native-book';
import type {NativeExecute, OfflineProxy} from '../compiler/native-process';
import {STRINGS} from '../strings';
import {chooseTypstExecutable} from './folder-dialog';

const LOCAL_ENGINE_KEY = 'rpg-publisher:book-typst-engine';

/** The seams of the process and the build; the plugin passes none (tests only). */
export interface BookEngineSeams {
  available?: boolean;
  execute?: NativeExecute;
  workRoot?: string;
  bindOffline?: () => Promise<OfflineProxy>;
  choose?: (initial: string) => Promise<string | null>;
}

/**
 * US-024 AC-1/3: build Book-only ports over Obsidian's machine-local vault
 * storage (`app.loadLocalStorage`, scoped to this vault and this computer).
 * The engine and the path are stored nowhere else.
 */
export function bookEnginePorts(
  app: App,
  bundled: TypstCompiler,
  lifetime: AbortSignal,
  seams: BookEngineSeams = {},
) {
  const available =
    seams.available ?? nativeBookAvailable(process.platform, process.arch);
  const settings = createBookEngineSettings({
    read: (): unknown => app.loadLocalStorage(LOCAL_ENGINE_KEY) as unknown,
    write: (config) => app.saveLocalStorage(LOCAL_ENGINE_KEY, config),
    check: (executable) =>
      available
        ? validateNativeTypst({
            executable,
            signal: lifetime,
            ...(seams.execute === undefined ? {} : {execute: seams.execute}),
          })
        : Promise.resolve({
            ok: false,
            error: STRINGS.nativeTypst.unavailable,
          }),
  });

  return {
    settings,
    available,
    choose: () =>
      (seams.choose ?? chooseTypstExecutable)(settings.current().executable),
    prepare: (signal: AbortSignal) =>
      selectBookCompiler({
        config: settings.current(),
        bundled,
        async prepareNative(executable) {
          if (!available)
            return {ok: false, error: STRINGS.nativeTypst.unavailable};
          const checked = await prepareNativeTypst({
            executable,
            signal,
            ...(seams.execute === undefined ? {} : {execute: seams.execute}),
          });
          if (!checked.ok) return checked;
          const native = createNativeBookCompiler({
            ...checked,
            ...(seams.execute === undefined ? {} : {execute: seams.execute}),
            ...(seams.workRoot === undefined ? {} : {workRoot: seams.workRoot}),
            ...(seams.bindOffline === undefined
              ? {}
              : {bindOffline: seams.bindOffline}),
          });
          // US-024 AC-3: the font inventory and the bundled word-gap scan
          // stay with the bundled service; only compile and query are native.
          return {
            ok: true,
            version: checked.version,
            compiler: {
              ...native,
              fontInfo: bundled.fontInfo.bind(bundled),
              ...(bundled.scanWordGaps === undefined
                ? {}
                : {scanWordGaps: bundled.scanWordGaps.bind(bundled)}),
            },
          };
        },
      }),
  };
}
