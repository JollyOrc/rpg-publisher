// #1 (US-002 AC-6), #3 (US-004 AC-4): the one data.json, one key per part.
// Each part keeps calling loadData/saveData as before; they read and write
// only their own key (`withPart`). The whole file is loaded once and written
// in order, so two parts saving at the same moment cannot overwrite each other.
import {readAll, withPart} from '../core/merge/settings-store';

export type PartKey = 'compile' | 'book' | 'cards' | 'publish' | 'advanced';

export interface PartStore {
  load(part: PartKey): Promise<unknown>;
  save(part: PartKey, data: unknown): Promise<void>;
  /** The whole file as last read or written (US-003 AC-5: the import record). */
  all(): Promise<Record<string, unknown>>;
}

/** US-004 AC-4: a part's save changes only its key; writes run one after another. */
export function partStore(
  readAllData: () => Promise<unknown>,
  writeAll: (data: Record<string, unknown>) => Promise<void>,
): PartStore {
  let text: Promise<string> | null = null;
  let queue: Promise<void> = Promise.resolve();
  const current = () =>
    (text ??= readAllData().then((d) => JSON.stringify(d ?? {}, null, 2)));
  return {
    async load(part) {
      return readAll(await current())[part] ?? null;
    },
    async all() {
      return readAll(await current());
    },
    save(part, data) {
      const run = queue.then(async () => {
        const next = withPart(await current(), part, data);
        await writeAll(readAll(next));
        text = Promise.resolve(next);
      });
      // A failed write is the caller's to report; the next save still runs.
      queue = run.catch(() => undefined);
      return run;
    },
  };
}
