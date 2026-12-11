// US-007 AC-11: the output-folder question as an Obsidian modal, in place of
// `window.prompt`. OK and Enter answer the typed text; Cancel and Escape null.
import {Modal, Setting, type App} from 'obsidian';
import {PromptDecision, type PromptAnswer} from './prompt-decision.ts';
import {STRINGS} from './strings.ts';

/** US-007 | AC-11: asks `question` with `initial` prefilled; null when cancelled. */
export function askText(
  app: App,
  question: string,
  initial: string,
): Promise<PromptAnswer> {
  return new Promise((resolve) => {
    new PromptModal(app, question, new PromptDecision(initial, resolve)).open();
  });
}

class PromptModal extends Modal {
  constructor(
    app: App,
    private readonly question: string,
    private readonly decision: PromptDecision,
  ) {
    super(app);
  }

  /** US-007 | AC-11: the question, the field, then Cancel first and OK (SCAR-017). */
  onOpen(): void {
    this.setTitle(this.question);
    let input: HTMLInputElement | undefined;
    new Setting(this.contentEl).addText((t) => {
      input = t.inputEl;
      t.setValue(this.decision.value).onChange((v) => this.decision.edit(v));
      t.inputEl.addEventListener('keydown', (event) => {
        if (this.decision.key(event)) {
          event.preventDefault();
          this.close();
        }
      });
    });
    new Setting(this.contentEl)
      .addButton((b) =>
        b.setButtonText(STRINGS.dialog.promptCancel).onClick(() => {
          this.decision.cancel();
          this.close();
        }),
      )
      .addButton((b) =>
        b
          .setButtonText(STRINGS.dialog.promptOk)
          .setCta()
          .onClick(() => {
            this.decision.confirm();
            this.close();
          }),
      );
    input?.focus();
    input?.select();
  }

  /** Escape, the X and a click outside answer null (a no-op after OK). */
  onClose(): void {
    this.contentEl.empty();
    this.decision.cancel();
  }
}
