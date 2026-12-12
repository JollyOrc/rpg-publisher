// #1 (US-002 AC-6), #3 (US-004 AC-4): the one data.json, one key per part.
// Each part keeps calling loadData/saveData as before; they read and write
// only their own key (`withPart`). The whole file is loaded once and written
// in order, so two parts saving at the same moment cannot overwrite each other.
import {readAll, withPart} from '../core/merge/settings-store';

export type PartKey = 'compile' | 'book' | 'cards' | 'publish' | 'advanced';

export interface PartStore {
  /** US-012 AC-9: synchronous after the initial load, for native controls. */
  snapshot(): Record<string, unknown>;
  /** US-012 AC-9: merge only the edited field when its write reaches the queue. */
  patch(
    part: 'publish' | 'advanced',
    fields: Record<string, unknown>,
  ): Promise<void>;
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
  let text: string | undefined;
  let loading: Promise<void> | undefined;
  let queue: Promise<void> = Promise.resolve();
  const ready = () =>
    (loading ??= readAllData().then((data) => {
      text = JSON.stringify(data ?? {}, null, 2);
    }));
  const snapshot = () => readAll(text ?? '{}');
  /** US-012 AC-9: compute against the last successful write, even after a failure. */
  function enqueue(
    part: PartKey,
    change: (previous: unknown) => unknown,
  ): Promise<void> {
    const run = queue.then(async () => {
      await ready();
      const next = withPart(text ?? '{}', part, change(snapshot()[part]));
      await writeAll(readAll(next));
      text = next;
    });
    queue = run.catch(() => undefined);
    return run;
  }
  return {
    snapshot,
    async load(part) {
      await ready();
      return snapshot()[part] ?? null;
    },
    async all() {
      await ready();
      return snapshot();
    },
    save(part, data) {
      return enqueue(part, () => data);
    },
    patch(part, fields) {
      return enqueue(part, (previous) => ({
        ...(previous && typeof previous === 'object' && !Array.isArray(previous)
          ? previous
          : {}),
        ...fields,
      }));
    },
  };
}
