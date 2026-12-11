/**
 * US-007 (#11): `utf8BinaryString` replaces the deprecated
 * `unescape(encodeURIComponent(text))` with identical output.
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {utf8BinaryString} from '../../plugin/src/textmapper.ts';

describe('utf8BinaryString equals unescape(encodeURIComponent())', () => {
  const samples = [
    '',
    'plain ascii <svg x="1"/> 100% & more',
    'Küstenstraße – Ærø, ñandú, Ελλάδα',
    '灯台の港 🏮 𝄞 ✅',
    '%41 %u0041 literal percent',
  ];
  for (const text of samples) {
    it(JSON.stringify(text), () => {
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- the reference the replacement must equal
      const expected = unescape(encodeURIComponent(text));
      assert.equal(utf8BinaryString(text), expected);
    });
  }
});
