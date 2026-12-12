// US-7.4 AC-12: a settings text field is saved on Enter or leaving it, not while typing.
import {isConfirmKey} from './prompt-keys.ts';

/** The part of a keyboard event the rule reads (a DOM event has all of it). */
export interface CommitKeyEvent {
  key: string;
  isComposing: boolean;
  keyCode: number;
}

/** The part of an input element the rule uses. */
export interface CommitInput {
  value: string;
  addEventListener(
    type: string,
    listener: (event: Partial<CommitKeyEvent>) => void,
  ): void;
}

/**
 * US-7.4 | AC-12: Saves the input's value on Enter (not while an input method
 * composes) and on blur, only when it changed since the last save; `flush`
 * saves a value still being typed (the tab closing, the plugin unloading).
 */
export function attachCommit(
  input: CommitInput,
  save: (value: string) => void,
): {flush(): void; sync(): void} {
  let saved = input.value;
  const commit = () => {
    if (input.value === saved) return;
    saved = input.value;
    save(saved);
  };
  input.addEventListener('keydown', (event) => {
    if (
      isConfirmKey({
        key: event.key ?? '',
        isComposing: event.isComposing ?? false,
        keyCode: event.keyCode ?? 0,
      })
    )
      commit();
  });
  input.addEventListener('blur', () => commit());
  // US-012 AC-8: a confirmed reset already persisted this new baseline.
  return {
    flush: commit,
    sync: () => {
      saved = input.value;
    },
  };
}
