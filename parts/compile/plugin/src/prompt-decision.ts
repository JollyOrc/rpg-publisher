// US-7.3 AC-5 (SCAR-013), US-007 AC-11: the decision logic of the one-line
// prompt modal. No Obsidian import, so a unit test reaches it.
import {isConfirmKey} from './prompt-keys.ts';

/** The answer: the typed text, or null when the prompt was cancelled. */
export type PromptAnswer = string | null;

/**
 * US-007 | AC-11: What a prompt answers, as `window.prompt` did: OK or Enter
 * gives the typed text (empty included), Cancel, Escape, the X or a click
 * outside give null. The answer is given once, the first one wins.
 */
export class PromptDecision {
  private done = false;
  private text: string;

  constructor(
    initial: string,
    private readonly settle: (answer: PromptAnswer) => void,
  ) {
    this.text = initial;
  }

  /** The text the field holds, prefilled with the default value. */
  get value(): string {
    return this.text;
  }

  /** The field changed. */
  edit(text: string): void {
    this.text = text;
  }

  /** A key was pressed in the field; Enter confirms unless an input method composes. */
  key(event: {key: string; isComposing: boolean; keyCode: number}): boolean {
    if (!isConfirmKey(event)) return false;
    this.confirm();
    return true;
  }

  /** The OK button: answers the typed text. */
  confirm(): void {
    this.answer(this.text);
  }

  /** The Cancel button, Escape, the X, a click outside: answers null. */
  cancel(): void {
    this.answer(null);
  }

  private answer(answer: PromptAnswer): void {
    if (this.done) return;
    this.done = true;
    this.settle(answer);
  }
}
