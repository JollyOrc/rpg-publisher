// #4 (US-002 AC-1, AC-3, AC-4): the one compile worker of RPG Publisher. One
// worker source, one compiler WASM and one copy of each font serve the Book
// and the Cards part. A worker serves one part for its whole life; which one
// is told by its first message: Cards starts its worker with an `init` that
// carries the compiler as text (`compilerText`, decoded in the worker, its
// US-008 AC-13); every Book worker starts with an `init` carrying the
// decoded bytes, or with a `scan`. From then on every message goes to that
// part's own worker logic, unchanged, so books and cards compile exactly as
// in Obsidian2Typst 0.27.2 and Game Card Creator 0.7.0.
import {createWorkerCore as createBookCore} from '../../../parts/book/src/plugin/compiler/worker-core';
import {createWorkerCore as createCardsCore} from '../../../parts/cards/src/plugin/compiler/worker-core';

/** Sends a message to the plugin; `transfer` lists buffers that move. */
export type Post = (message: unknown, transfer?: Transferable[]) => void;

export type WorkerClient = 'book' | 'cards';

/** The part a worker serves, from its first message. */
export function clientOf(first: unknown): WorkerClient {
  const m = first as {type?: unknown; compilerText?: unknown} | null;
  return m?.type === 'init' && typeof m.compilerText === 'string'
    ? 'cards'
    : 'book';
}

/** The worker logic: the first message picks the part; `client` says which (tests). */
export function createWorkerCore(post: Post): {
  handle(message: unknown): Promise<void>;
  client(): WorkerClient | null;
} {
  let core: {handle(message: unknown): Promise<void>} | null = null;
  let client: WorkerClient | null = null;
  return {
    handle(message) {
      if (core === null) {
        client = clientOf(message);
        core =
          client === 'cards' ? createCardsCore(post) : createBookCore(post);
      }
      return core.handle(message);
    },
    client: () => client,
  };
}
