import {typstString} from './escape';
import type {Block, Run} from '../skill/read';

/** US-002 "The card": gap after each element and rule stroke, in pt. */
export const GAP_PT = 2;
export const RULE_PT = 0.4;

/** A run as markup: its text as a string literal, wrapped for its formatting. */
function runCode(run: Run): string {
  let code = typstString(run.text);
  if (run.italic === true) code = `emph(${code})`;
  if (run.bold === true) code = `strong(${code})`;
  return `#${code}`;
}

/** US-002 AC-4: a block as markup; blocks are separated by a blank line. */
function blockCode(block: Block): string {
  switch (block.kind) {
    case 'paragraph':
      return block.runs.map(runCode).join('');
    case 'rule':
      return `#line(length: 100%, stroke: ${RULE_PT}pt)`;
    case 'list': {
      const items = block.items.map((item) => `[${blocksCode(item)}]`);
      return `#${block.ordered ? 'enum' : 'list'}(${items.join(', ')})`;
    }
  }
}

export function blocksCode(blocks: readonly Block[]): string {
  return blocks.map(blockCode).join('\n\n');
}
