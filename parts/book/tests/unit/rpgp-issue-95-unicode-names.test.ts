// RPG Publisher #95, Book side: names compare in Unicode NFC, in every place
// Book matches names (the heading rule keys of a preset, glossary terms, links
// to headings, image files); the output keeps the author's spelling. Most of
// the places already compared in NFC (US-002 AC-2b, US-003 AC-8, US-004); they
// are here as guards, with the bytes of both forms asserted. The heading rule
// key was the one place that did not. Source of truth: US-017 AC-2 (this
// repository's `parts/book`), US-022 AC-6/AC-7 (repository root). Synthetic
// notes only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import {headingRuleKey} from '../../src/core/markers';
import {SETTINGS, run} from '../support/convert';

const NFC = (text: string): string => text.normalize('NFC');
const NFD = (text: string): string => text.normalize('NFD');
const hex = (text: string): string => Buffer.from(text).toString('hex');

/** [label, the form of the setting or link, the form of the heading or file]. */
const PAIRS: [string, (t: string) => string, (t: string) => string][] = [
  ['written NFC, stored NFD', NFC, NFD],
  ['written NFD, stored NFC', NFD, NFC],
];

const withRules = (rules: Record<string, string>) =>
  ({...SETTINGS, headingRules: rules}) as unknown as ConvertSettings;

describe('RPG Publisher #95: the test names are in two forms', () => {
  it('NFC and NFD of the same word differ in bytes', () => {
    expect(hex(NFC('Éclat'))).toBe('c389636c6174');
    expect(hex(NFD('Éclat'))).toBe('45cc81636c6174');
  });
});

describe('RPG Publisher #95 AC-1: the heading rule key (US-017 AC-2)', () => {
  it('the comparison form is NFC, case ignored, blanks collapsed', () => {
    expect(headingRuleKey(NFD('Éclat'))).toBe(headingRuleKey(NFC('Éclat')));
    expect(headingRuleKey(NFD('  ÉCLAT   notes '))).toBe(
      headingRuleKey(NFC('éclat notes')),
    );
    expect(headingRuleKey('Plain  Text')).toBe('plain text');
    expect(headingRuleKey('')).toBe('');
  });

  for (const [label, written, stored] of PAIRS) {
    it(`a rule key finds the heading: ${label}`, async () => {
      const book = (heading: string) => `# Book\n\n## ${heading}\n\nText\n`;
      const none = await run(book(stored('Épée')), {
        settings: withRules({Other: 'colophon'}),
      });
      const matched = await run(book(stored('Épée')), {
        settings: withRules({[written('Épée')]: 'colophon'}),
      });
      const control = await run(book(NFC('Épée')), {
        settings: withRules({[NFC('Épée')]: 'colophon'}),
      });
      expect(hex(written('Épée'))).not.toBe(hex(stored('Épée')));
      expect(matched.typ).not.toBe(none.typ);
      expect(matched.warnings).toEqual(control.warnings);
    });
  }
});

describe('RPG Publisher #95 AC-1: guards for the places that compared in NFC already', () => {
  for (const [label, written, stored] of PAIRS) {
    it(`a link to a heading finds it: ${label}`, async () => {
      const link = encodeURI(written('Éclat'));
      const {warnings, typ} = await run(
        `# Book\n\n## ${stored('Éclat')}\n\nText.\n\nSee [[#${written('Éclat')}]], [x](#${link}) and [[Rules#${written('Éclat')}]].\n`,
      );
      expect(warnings.filter((w) => w.code.startsWith('LINK_'))).toEqual([]);
      expect(typ).toContain('#link(<h-clat>)');
    });

    it(`an image is found by a name in the other form: ${label}`, async () => {
      const {warnings} = await run(
        `# Book\n\n![x](assets/${written('Éclat')}.png)\n\n![[${written('Éclat')}.png]]\n`,
        {},
        ['Sample/Rules.md', `Sample/assets/${stored('Éclat')}.png`],
      );
      expect(warnings.filter((w) => /ASSET|IMAGE/.test(w.code))).toEqual([]);
    });
  }
});
