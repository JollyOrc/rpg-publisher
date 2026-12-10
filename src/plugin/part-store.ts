// #1 (US-002 AC-6, US-003 groundwork): the one data.json, one key per part.
// Each part keeps calling loadData/saveData as before; they read and write
// only their own key. The whole file is loaded once and written in order, so
// two parts saving at the same moment cannot overwrite each other (the
// settings import and the one tab come with #3).

export type PartKey = 'compile' | 'book' | 'cards';

export interface PartStore {
  load(part: PartKey): Promise<unknown>;
  save(part: PartKey, data: unknown): Promise<void>;
}

/** US-004 AC-4: a part's save changes only its key; writes run one after another. */
export function partStore(
  readAll: () => Promise<unknown>,
  writeAll: (data: Record<string, unknown>) => Promise<void>,
): PartStore {
  let all: Promise<Record<string, unknown>> | null = null;
  let queue: Promise<void> = Promise.resolve();
  const current = () =>
    (all ??= readAll().then((d) =>
      d !== null && typeof d === 'object' && !Array.isArray(d)
        ? {...(d as Record<string, unknown>)}
        : {},
    ));
  return {
    async load(part) {
      const d = await current();
      return d[part] ?? null;
    },
    save(part, data) {
      queue = queue.then(async () => {
        const d = await current();
        d[part] = data;
        await writeAll(d);
      });
      return queue;
    },
  };
}
