/**
 * US-007 | AC-11 (#11): the output-folder question is a modal, not
 * `window.prompt`; its decision logic gives what `prompt` gave: the typed text
 * on OK or Enter, null on Cancel or Escape (SCAR-013 for Enter).
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PromptDecision} from '../../plugin/src/prompt-decision.ts';

const key = (k: string, extra: {isComposing?: boolean; keyCode?: number} = {}) => ({
  key: k,
  isComposing: false,
  keyCode: 13,
  ...extra,
});

function make(initial: string) {
  const answers: Array<string | null> = [];
  return {decision: new PromptDecision(initial, (a) => answers.push(a)), answers};
}

describe('US-007 AC-11: PromptDecision', () => {
  it('the default value is prefilled', () => {
    assert.equal(make('Notes/Out').decision.value, 'Notes/Out');
  });
  it('Enter confirms with the typed value', () => {
    const {decision, answers} = make('a');
    decision.edit('b/c');
    assert.equal(decision.key(key('Enter')), true);
    assert.deepEqual(answers, ['b/c']);
  });
  it('OK without typing answers the default', () => {
    const {decision, answers} = make('a');
    decision.confirm();
    assert.deepEqual(answers, ['a']);
  });
  it('an empty text is answered as empty, as prompt did', () => {
    const {decision, answers} = make('a');
    decision.edit('');
    decision.confirm();
    assert.deepEqual(answers, ['']);
  });
  it('Cancel and the modal closing (Escape, X, outside) answer null', () => {
    const {decision, answers} = make('a');
    decision.edit('typed');
    decision.cancel();
    assert.deepEqual(answers, [null]);
  });
  it('Escape is not a confirm key', () => {
    const {decision, answers} = make('a');
    assert.equal(decision.key(key('Escape')), false);
    assert.deepEqual(answers, []);
  });
  it('Enter while an input method composes does not confirm', () => {
    const {decision, answers} = make('a');
    assert.equal(decision.key(key('Enter', {isComposing: true})), false);
    assert.equal(decision.key(key('Enter', {keyCode: 229})), false);
    assert.deepEqual(answers, []);
  });
  it('answers once: OK followed by the close that follows it stays OK', () => {
    const {decision, answers} = make('a');
    decision.confirm();
    decision.cancel();
    assert.deepEqual(answers, ['a']);
  });
  it('main.ts no longer calls window.prompt', () => {
    const main = readFileSync(
      new URL('../../plugin/src/main.ts', import.meta.url),
      'utf8',
    );
    assert.doesNotMatch(main, /window\.prompt/);
  });
});
