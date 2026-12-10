// US-005 AC-3, US-006 step 2, AC-4 (#6): the two dialogs of Publish Game —
// the game-note chooser and the replace question. Both work with the
// keyboard alone (SCAR-013); the question's focus is on Cancel and Escape is
// Cancel (SCAR-014).
import {FuzzySuggestModal, Modal, type App} from 'obsidian';
import type {Question} from '../../core/publish/run';

/**
 * US-005 | AC-3: lists the game notes (vault paths) with Obsidian's fuzzy
 * suggest; Enter chooses, Escape closes. Resolves the path, or null.
 */
export function chooseGameNote(
  app: App,
  paths: readonly string[],
): Promise<string | null> {
  return new Promise((resolve) => {
    let chosen: string | null = null;
    const modal = new (class extends FuzzySuggestModal<string> {
      getItems(): string[] {
        return [...paths];
      }
      getItemText(item: string): string {
        return item.replace(/\.md$/i, '');
      }
      onChooseItem(item: string): void {
        chosen = item;
      }
      override onClose(): void {
        super.onClose();
        // Obsidian calls onChooseItem after onClose: settle on the next turn.
        window.setTimeout(() => resolve(chosen), 0);
      }
    })(app);
    modal.setPlaceholder('Publish which game?');
    modal.open();
  });
}

/** The author's answer to the replace question. */
export type Answer = 'cancel' | 'publish' | 'publish-dont-ask';

/**
 * US-006 | step 2, AC-4: shows `question` (one line each) with its three
 * buttons, Cancel first and focused; Escape or closing is Cancel.
 */
export function askReplace(app: App, question: Question): Promise<Answer> {
  return new Promise((resolve) => {
    let answer: Answer = 'cancel';
    const modal = new (class extends Modal {
      override onOpen(): void {
        this.titleEl.setText('Publish game');
        for (const line of question.lines)
          this.contentEl.createEl('p', {text: line});
        const row = this.contentEl.createDiv({cls: 'modal-button-container'});
        const button = (text: string, value: Answer, cta = false) => {
          const el = row.createEl('button', {text});
          if (cta) el.addClass('mod-cta');
          el.addEventListener('click', () => {
            answer = value;
            this.close();
          });
          return el;
        };
        const cancel = button(question.buttons[0], 'cancel');
        button(question.buttons[1], 'publish', true);
        button(question.buttons[2], 'publish-dont-ask');
        window.setTimeout(() => cancel.focus(), 0);
      }
      override onClose(): void {
        this.contentEl.empty();
        resolve(answer);
      }
    })(app);
    modal.open();
  });
}
