// US-004 AC-3 (amended 2026-12-02): the statblock answer the creature tests
// use is the copy of Obsidian2Typst's kept answer
// (`tests/fixtures/contract/o2t-statblock-answer.json`, its US-046 AC-2),
// not a hand-kept text. The two files' hashes are compared by the control
// project.
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {FEN_HARE_ANSWER} from '../support/creature-fixtures';

describe('US-004 AC-3: the answer is the contract copy', () => {
  it('FEN_HARE_ANSWER equals the copy of the kept answer', () => {
    const kept = JSON.parse(
      readFileSync('tests/fixtures/contract/o2t-statblock-answer.json', 'utf8'),
    ) as {files: {path: string; bytes: {base64: string}}[]};
    expect(FEN_HARE_ANSWER).toEqual({
      ...kept,
      files: kept.files.map((f) => ({
        path: f.path,
        bytes: Uint8Array.from(Buffer.from(f.bytes.base64, 'base64')),
      })),
    });
  });
});
