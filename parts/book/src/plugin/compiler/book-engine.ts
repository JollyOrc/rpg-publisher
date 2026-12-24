// RPG Publisher #122: the local setting and compiler selection shared by both Book routes.
import type {TypstCompiler} from './index';

export type BookEngine = 'bundled' | 'native';

export interface BookEngineConfig {
  mode: BookEngine;
  executable: string;
}

type Check = {ok: true; version: string} | {ok: false; error: string};

interface LocalEnginePort {
  read(): unknown;
  write(config: BookEngineConfig): void;
  check(executable: string): Promise<Check>;
}

/** US-024 AC-1: keep the choice in vault-scoped machine storage and scope Test results to a selection. */
export function createBookEngineSettings(port: LocalEnginePort) {
  let checked: {executable: string; result: Check} | null = null;
  let revision = 0;

  /** US-024 AC-1: read only the local record, interpreting malformed data as Bundled. */
  function current(): BookEngineConfig {
    const value = port.read();
    const executable =
      typeof value === 'object' &&
      value !== null &&
      'executable' in value &&
      typeof value.executable === 'string'
        ? value.executable
        : '';
    const mode: BookEngine =
      executable !== '' &&
      typeof value === 'object' &&
      value !== null &&
      'mode' in value &&
      value.mode === 'native'
        ? 'native'
        : 'bundled';
    return {mode, executable};
  }

  return {
    current,
    select(executable: string): void {
      const previous = current();
      if (previous.executable === executable) return;
      revision++;
      checked = null;
      port.write({mode: previous.mode, executable});
    },
    setMode(mode: BookEngine): void {
      port.write({...current(), mode});
    },
    async test(): Promise<Check> {
      const {executable} = current();
      const request = ++revision;
      checked = null;
      const result = await port.check(executable);
      if (request === revision && current().executable === executable) {
        checked = {executable, result};
      }
      return result;
    },
    checked(): Check | null {
      return checked?.executable === current().executable
        ? checked.result
        : null;
    },
  };
}

export type BookEngineSettings = ReturnType<typeof createBookEngineSettings>;

export type BookCompilerChoice =
  | {ok: true; engine: BookEngine; version?: string; compiler: TypstCompiler}
  | {ok: false; error: string};

interface SelectBookCompilerOptions {
  config: BookEngineConfig;
  bundled: TypstCompiler;
  prepareNative(
    executable: string,
  ): Promise<
    | {ok: true; version: string; compiler: TypstCompiler}
    | {ok: false; error: string}
  >;
}

/** US-024 AC-3: snapshot a Book engine before awaiting preflight and propagate Native errors. */
export async function selectBookCompiler(
  options: SelectBookCompilerOptions,
): Promise<BookCompilerChoice> {
  const {mode, executable} = options.config;
  if (mode === 'bundled')
    return {
      ok: true,
      engine: mode,
      compiler: options.bundled,
    };
  const prepared = await options.prepareNative(executable);
  return prepared.ok ? {...prepared, engine: mode} : prepared;
}
