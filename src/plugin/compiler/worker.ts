// #4 (US-002 AC-1): the one worker entry. Built as an IIFE and embedded in
// main.js as text once (build/build-plugin.mjs, `embedded:worker-source` of
// both parts); started from a Blob URL by each part's own start-worker.ts.
import {createWorkerCore} from './worker-core';

/** The global scope of a dedicated worker (the DOM typings do not have it). */
const scope = self as unknown as {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: {data: unknown}) => void) | null;
};

const core = createWorkerCore((message, transfer = []) => {
  scope.postMessage(message, transfer);
});
scope.onmessage = (event) => {
  void core.handle(event.data);
};
